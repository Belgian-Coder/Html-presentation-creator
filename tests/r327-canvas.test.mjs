// Round 327: late file imports, Enter in a locked list, Reset the layout, cancelled drags, typed values and drawn paths.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { load, sourceOf } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const ui = key => key;
const tick = () => new Promise(done => setTimeout(done, 0));
const has = (name, file) => { try { sourceOf(name, file); return true; } catch (error) { return false; } };
/** Loads the methods that exist (the helpers a method calls come with it). */
const pick = (names, file, stubs) => load(names.filter(name => has(name, file)).map(name => [name, file]), stubs);
/** A method whose first line the helpers' loader cannot read (a default value, a comment after it), evaluated with `stubs`. */
function method(name, file, stubs) {
  const lines = readFileSync(new URL('../src/js/' + file, import.meta.url), 'utf8').split(/\r?\n/);
  const at = lines.findIndex(line => line.startsWith('    ' + name + '('));
  const end = lines.findIndex((line, k) => k > at && line === '    },');
  const context = vm.createContext(stubs);
  vm.runInContext('globalThis.found = ({ ' + lines.slice(at, end + 1).join('\n') + ' }).' + name + ';', context);
  return context.found;
}
const IMPORT = ['importTarget', 'backForImport', 'importLost', 'placeOf'];

/** Slide "a" was asked for, slide "b" is open: going back draws a's canvas again with `redrawn` as its parts. */
function canvas(redrawn, gone = false) {
  const state = { open: 'b', said: [] };
  const canvasObject = { scene: { contains: () => false, querySelectorAll: () => [] } };
  const editorTools = { backToSlide: name => {
    if (gone || name !== 'a') return false;
    if (state.open !== 'a') { state.open = 'a'; canvasObject.scene = { contains: () => false, querySelectorAll: () => redrawn }; }
    return true;
  } };
  const stubs = { editorTools, ui, showToast: text => state.said.push(text), mediaShrink: { offerFor() {} } };
  return { state, canvasObject, stubs };
}
const methods = (context, canvasObject) => { ['importTarget', 'backForImport', 'importLost', 'placeOf'].forEach(name => { canvasObject[name] = context[name]; }); return canvasObject; };

test('a picture chosen for a placeholder lands on its own slide after another slide was opened', async () => {
  const fresh = { id: 'fresh' }, { state, canvasObject, stubs } = canvas([fresh]);
  const context = load([['useForPlaceholder', '18-canvas-select-numbers.js'], ...IMPORT.filter(name => has(name, '18-canvas-files.js')).map(name => [name, '18-canvas-files.js'])], { ...stubs, editorLayers: { refuses: () => false } });
  let into = null;
  Object.assign(methods(context, canvasObject), { decodePicture: () => Promise.resolve(true), placeholderPicture: target => { into = target; } });
  context.useForPlaceholder.call(canvasObject, { isConnected: false }, { name: 'p.png' }, 'data:x', { slide: 'a', tag: '.image-placeholder', index: 0 });
  await tick();
  assert.equal(state.open, 'a');
  assert.equal(into, fresh);
});

test('a new clip for a video lands on its slide, and a slide that is gone is said', () => {
  const fresh = { getAttribute: () => 'old' }, replay = { slide: 'a', tag: 'video', index: 0, asset: 'old' };
  for (const gone of [false, true]) {
    const { state, canvasObject, stubs } = canvas([fresh], gone);
    const context = pick(['useReplacementMedia', ...IMPORT], '18-canvas-files.js', stubs);
    let into = null;
    Object.assign(methods(context, canvasObject), { applyReplacement: media => { into = media; } });
    context.useReplacementMedia.call(canvasObject, { matches: () => false, isConnected: false }, { name: 'v.mp4' }, 'data:v', undefined, replay);
    assert.equal(into, gone ? null : fresh);
    assert.deepEqual(state.said, gone ? ['editor.importPlaceGone'] : []);
  }
});

test('a new video is put on the slide it was chosen on', async () => {
  const { state, canvasObject, stubs } = canvas([]);
  const context = pick(IMPORT, '18-canvas-files.js', stubs);
  const readFile = method('readFile', '18-canvas-files.js', Object.assign(stubs, {
    CONFIG: { editor: { largeFileBytes: 100 } }, editor: { whenModelFree: () => Promise.resolve(true) },
    FileReader: class { readAsDataURL() { this.result = 'data:video/mp4,'; this.onload(); } },
  }));
  let landedOn = '';
  Object.assign(methods(context, canvasObject), { isPictureFile: () => false });
  readFile.call(canvasObject, { size: 1, name: 'v.mp4' }, () => { landedOn = state.open; }, { kind: 'insert-media', slide: 'a' });
  await tick();
  assert.equal(landedOn, 'a');
});

test('a device screen chosen for a slide that is gone changes nothing and is said', async () => {
  const { state, canvasObject, stubs } = canvas([], true);
  const context = pick(['useDeviceScreen', ...IMPORT], '18-canvas-files.js', stubs);
  let changes = 0;
  const device = { closest: selector => (selector === '.fx-device' ? device : null), isConnected: false };
  Object.assign(methods(context, canvasObject), { change: () => { changes++; }, decodePicture: () => Promise.resolve(true) });
  context.useDeviceScreen.call(canvasObject, device, { name: 's.png' }, 'data:image/png,', { slide: 'a', tag: '.fx-device', index: 0 });
  await tick();
  assert.equal(changes, 0);
  assert.deepEqual(state.said, ['editor.importPlaceGone']);
});

test('Enter in the middle of a locked list point cuts no words', () => {
  let cut = 0;
  const { newPointAfter } = load([['newPointAfter', '18-editor-canvas-4.js']], { editorLayers: { refuses: () => true }, editor: {}, ui });
  const own = { textContent: 'one two' };
  newPointAfter.call({ takeTail: () => { cut++; return 'two'; }, selectElement() {}, runAction() {}, selected: null }, { contains: () => true, querySelectorAll: () => [] }, 'LI', 3, own);
  assert.equal(cut, 0);
});

test('Reset the layout leaves a row with a locked part, and puts a row with a copy back in order', () => {
  const doc = parseDocument('<section><div><p data-editor-home="1">b</p><p data-editor-home="0" data-editor-locked="">a</p></div><div><p data-editor-home="1">d</p><p>copy</p><p data-editor-home="0">c</p></div></section>');
  const scene = doc.querySelector('section'), [locked, copied] = scene.querySelectorAll('div');
  const { resetLayout } = load([['resetLayout', '18-canvas-outline.js']], { ui, showToast() {}, editor: { undoToast() {} }, editorLayers: { isLocked: element => !!element.closest('[data-editor-locked]') } });
  resetLayout.call({ scene, selectElement() {}, change: run => run(), setFree() {}, isFree: () => false });
  assert.equal(locked.textContent, 'ba');
  assert.equal(locked.querySelectorAll('[data-editor-home]').length, 2);
  assert.equal(copied.textContent, 'ccopyd');
});

test('dragging the Animations ruler follows the pointer after the panel was drawn again', () => {
  const listeners = {}, times = [];
  let drawn = false;
  const ruler = { dataset: { total: '1000' }, getBoundingClientRect: () => (drawn ? { left: 0, width: 0 } : { left: 100, width: 200 }) };
  const newRuler = { isConnected: true, getBoundingClientRect: () => ({ left: 100, width: 200 }) };
  const { startScrub } = load([['startScrub', '20b-motion-timeline.js']], {
    clamp: (value, low, high) => Math.max(low, Math.min(high, value)),
    editor: { renderPanel() {}, element: { querySelector: () => newRuler } },
    window: { addEventListener: (type, run) => { listeners[type] = run; }, removeEventListener() {} },
  });
  startScrub.call({ scrubTo: ms => { times.push(ms); drawn = true; } }, { clientX: 150 }, ruler);
  listeners.pointermove({ clientX: 200 });
  assert.deepEqual(times, [250, 500]);
});

/** startDrag with the real cancel path and everything else stubbed; returns what happened. */
function drag() {
  const listeners = {}, log = { ended: 0, redrawn: 0 };
  const editor = { history: ['before'], future: ['redo'], takeStepBack() { return this.history.pop(); }, element: { classList: { add() {}, remove() {} } }, record() { this.history.push('drag'); this.future = []; }, renderAll: () => { log.redrawn++; } };
  const context = pick(['startDrag', 'dragCancel', 'dragTidy'], '18-canvas-drag.js', {
    editor, ui, showToast() {}, editorMotion: { records: () => false }, editorLayers: { refuses: () => false, leaveCopies: () => [] }, editorTools: { group: [] },
    editorCommands: { placeBar() {} }, requestAnimationFrame: run => run(),
    window: { addEventListener: (type, run) => { listeners[type] = run; }, removeEventListener: type => { delete listeners[type]; } },
  });
  const element = { getAttribute: () => null, removeAttribute() {}, hasAttribute: () => false, style: {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1, height: 1 }) };
  context.startDrag.call({
    selected: element, movesAsGroup: () => false, canFreeResize: () => false, canFreeMove: () => false, isFree: () => true, finishTyping() {}, stageElement: { querySelector: () => null },
    dragStartOf: () => ({}), dragTargetsOf: () => ({}), freeValue: () => 0, freeOrigin: () => ({}), turnAbove: () => 0, showGuides() {}, copyBadge() {}, dragMove() {}, dragTidy: context.dragTidy,
    dragCancel: context.dragCancel, dragEnd: () => { log.ended++; },
  }, { preventDefault() {}, clientX: 0, clientY: 0 }, 'move');
  return { listeners, log, editor };
}

test('a drag the browser takes over leaves no undo step, keeps Redo and draws the slide as it was', () => {
  const { listeners, log, editor } = drag();
  listeners.pointercancel({ type: 'pointercancel' });
  assert.equal(log.ended, 0);
  assert.equal(log.redrawn, 1);
  assert.deepEqual(Array.from(editor.history), ['before']);
  assert.deepEqual(Array.from(editor.future), ['redo']);
});

test('a mouse drag whose release was lost ends at the next move without a button', () => {
  const { listeners, log } = drag();
  listeners.pointermove({ pointerType: 'mouse', buttons: 0 });
  assert.equal(log.ended, 1);
  assert.equal(listeners.pointermove, undefined);
});

test('a cancelled trim drag puts the clip times back and writes nothing', () => {
  const listeners = {};
  const { drag: trimDrag } = load([['drag', '18-canvas-video-trim.js']], { clamp: (v, low, high) => Math.max(low, Math.min(high, v)) });
  const strip = { getBoundingClientRect: () => ({ left: 0, width: 100 }), querySelector: () => ({ focus() {} }), setPointerCapture() {}, classList: { add() {}, remove() {} },
    addEventListener: (type, run) => { listeners[type] = run; }, removeEventListener() {} };
  const state = { strip, duration: 10, start: 0, end: 10 };
  let written = 0;
  trimDrag.call({ move: (s, name, time) => { s[name] = time; }, commit: () => { written++; }, place() {}, show() {} }, { button: 0, clientX: 30, pointerId: 1, preventDefault() {}, target: { closest: () => null } }, state);
  listeners.pointercancel({ type: 'pointercancel' });
  assert.deepEqual([state.start, state.end, written], [0, 10, 0]);
});

test('a drag in Record mode keeps Redo when no keyframe is added', () => {
  const editor = { history: ['before', 'drag'], future: [], takeStepBack() { return this.history.pop(); }, element: null };
  const context = pick(['dragEnd', 'dragTidy'], '18-canvas-drag.js', { editor, editorMotion: { records: () => true, recordDrag: () => true }, editorCommands: { placeBar() {} }, requestAnimationFrame: run => run() });
  let outlined = 0;
  context.dragEnd.call({ showGuides() {}, dragTidy: context.dragTidy, drawSelection: () => { outlined++; } },
    { element: { getAttribute: () => 'x' }, mode: 'move', start: {}, rotation: {}, copies: [], moved: true, future: ['redo'] });
  assert.deepEqual(Array.from(editor.future), ['redo']);
  assert.equal(outlined, 1);
});

test('a typed number or clip time that cannot be read records nothing', () => {
  for (const field of ['countUp', 'trimStart']) {
    let changes = 0;
    const context = pick(['onPanelChange', 'refusedTyped'], '18-canvas-element-2.js', {
      editor: { renderPanel() {} }, editorLayers: { refuses: () => false }, ui, showToast() {}, splitCountUpTyped: () => null, trimTimeParse: () => null,
    });
    const nothing = () => ({});
    context.onPanelChange.call({
      selected: {}, panelChangeElsewhere: () => false, refusedTyped: context.refusedTyped, badNumberText: () => 'bad', change: () => { changes++; },
      mediaChanges: () => ({ [field]() {} }), chartChanges: nothing, contentChanges: nothing, lessonAndLinkChanges: nothing, placeAndAppearChanges: nothing, withPlaceFollowUps: (element, name, run) => run,
    }, { target: { matches: () => false, dataset: { elementField: field }, value: 'abc' } });
    assert.equal(changes, 0, field);
  }
});

test('a cancelled timeline bar drag draws the bar again and opens no easing menu', () => {
  const listeners = {};
  let drawn = 0, opened = 0;
  const context = pick(['follow', 'startBarDrag'], '20d-editor-timeline-2.js', {
    ui, editorTools: { staggerMs: () => 100 }, editorMotion: { openEase: () => { opened++; } },
    window: { addEventListener: (type, run) => { listeners[type] = run; }, removeEventListener() {} },
  });
  const bar = { style: {}, classList: { add() {}, remove() {} } };
  const rowBox = { dataset: { path: '0' }, querySelector: () => bar, querySelectorAll: () => [] };
  const part = { closest: () => rowBox, dataset: { tl: 'seg', index: '0' } };
  context.startBarDrag.call({ rowOf: () => ({ definition: {}, path: '0', timing: { start: 0, length: 100 }, element: { style: { getPropertyValue: () => '' } } }), whatDragDoes: () => ({ bar: 'delay' }), scale: { px: 1 },
    follow: context.follow, box: () => ({ querySelector: () => ({}) }), snapLine() {}, pull: ms => ({ ms }), readout() {}, render: () => { drawn++; }, write() {} }, { clientX: 0 }, part);
  listeners.pointermove({ clientX: 50 });
  listeners.pointercancel({ type: 'pointercancel' });
  assert.deepEqual([drawn, opened], [1, 0]);
});

test('a drawn path keeps its last point when the one before it rounds to 100 %', () => {
  let definition = null;
  const makePath = method('makePath', '20b-motion-path-2.js', {
    ui, CONFIG: { editor: { pathTolerancePx: 1, pathMaxKeys: 50 } }, showToast() {}, runSafely() {},
    editor: { animations: () => ({}), saveAnimations() {} }, editorCanvas: { change: run => run() },
  });
  makePath.call({ ownDefinition: () => (definition = {}) }, { style: {}, getAttribute: () => 'x' }, [{ x: 0, y: 0 }, { x: 10000, y: 0 }, { x: 10000, y: 4 }], true);
  assert.deepEqual(Array.from(definition.keyframes, frame => frame.at), [0, 100]);
  assert.equal(definition.keyframes.at(-1).y, 4);
});
