// Round 19 of the loop: Form view edits that waited, drops between two slides, two slides of one name, a zoom made for typing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';

const names = list => list.map(scene => scene.getAttribute('data-name'));
const slide = name => ({ getAttribute: key => (key === 'data-name' ? name : null), hasAttribute: () => false });

test('Form view: an effect change that still waits is written by a flush, once, and not again by its timer', () => {
  const timers = []; let written = 0;
  const editor = { selected: 'one' };
  const { onEffectChange, flushPending } = load([['onEffectChange', '20g-editor-form-2.js'], ['flushPending', '20g-editor-form-2.js']],
    { editor, editorLayers: { refuses: () => false }, editorEffects: { apply: () => { written++; } }, historyLabel: text => text, setTimeout: run => { timers.push(run); } });
  const form = { on: true, pending: null, flushPending, cards: [{ element: 'card' }], modelOf: () => 'one', activate() {}, atPath: () => ({}) };
  const input = { closest: selector => (selector === '.editor-form-card' ? 'card' : null) };
  onEffectChange.call(form, input);
  assert.equal(written, 0);
  form.flushPending();
  assert.equal(written, 1);
  timers[0]();
  assert.equal(written, 1);
  onEffectChange.call(form, input); onEffectChange.call(form, input);
  assert.equal(written, 2, 'the change before goes in first');
  timers[1]();
  assert.equal(written, 2, 'the older timer leaves the newer change to its own');
  timers[2]();
  assert.equal(written, 3);
});

test('Form view: the waiting change goes in before a view change, Undo, Redo, a save and Close', () => {
  assert.match(sourceOf('setView', '20g-editor-form.js'), /active\.blur\(\);[^\n]*\n\s*this\.flushPending\(\);[\s\S]*this\.on = form;/);
  assert.match(sourceOf('undo', '17-editor-undo.js'), /editorForm\.flushPending\(\);[\s\S]*this\.history\.pop\(\)/);
  assert.match(sourceOf('redo', '17-editor-undo.js'), /editorForm\.flushPending\(\);[\s\S]*this\.future\.pop\(\)/);
  assert.match(sourceOf('runSave', '17-editor-save.js'), /editorForm\.flushPending\(\);[\s\S]*this\.saveQueue =/);
  assert.match(sourceOf('close', '17-editor-core-editor.js'), /formField\.blur\(\);[^\n]*\n\s*editorForm\.flushPending\(\);[\s\S]*this\.flushDraft\(\)/);
});

test('Ctrl+S in a Form view chart field: the field is left and its change written before the save', () => {
  const log = [];
  const field = { matches: css => css.includes('input, textarea') || css.includes('[data-form-chart]'), closest: css => (css === '.editor-form' ? {} : null), blur: () => log.push('blur') };
  const { onKeyDown } = load(['onKeyDown'], { document: { activeElement: field }, settingsPanel: { isOpen: () => false }, editorTimeline: { onKey: () => false },
    editorCommands: { onKey: () => false, onAppKey: () => false }, editorTools: { onMenuKey: () => false, onZoomKey: () => false }, editorLayers: { onHistoryKey: () => false },
    editorOutline: { on: false }, editorForm: { flushPending: () => log.push('flush') } });
  const self = { keysBackToSlide() {}, element: { querySelector: () => ({ hidden: true }) }, save: () => log.push('save'), saveAs: () => log.push('saveAs') };
  onKeyDown.call(self, { key: 's', ctrlKey: true, preventDefault() {} });
  onKeyDown.call(self, { key: 'S', ctrlKey: true, shiftKey: true, preventDefault() {} });
  assert.deepEqual(log, ['blur', 'flush', 'save', 'blur', 'flush', 'saveAs']);
});

/** A list of slides 20 high with 10 between them (slide i at 30 * i). */
function lines(count) {
  return Array.from({ length: count }, (_, at) => {
    const marks = new Set();
    return { dataset: { index: String(at) }, marks, classList: { add: name => marks.add(name), contains: () => false }, offsetHeight: 20, getClientRects: () => [1], getBoundingClientRect: () => ({ top: 30 * at, height: 20, bottom: 30 * at + 20 }) };
  });
}

test('A finger in a gap drops the slide there; past the last slide at the end; on its own place nothing moves', () => {
  const { markSlideDrop, dropPlace } = load([['markSlideDrop', '20f-editor-touch-slides.js'], ['dropPlace', '20f-editor-touch-slides.js']],
    { clamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)), document: { elementsFromPoint: () => [] } });
  const items = lines(5), list = { getBoundingClientRect: () => ({ top: 0, bottom: 400, left: 0, right: 100 }), querySelectorAll: () => items, contains: () => true };
  const axis = { across: false, start: box => box.top, end: box => box.bottom, slideItem: 'li[data-index]' };
  const at = (from, pos) => { const current = { item: items[from], pos }; markSlideDrop.call({ clearDropMarks() {} }, list, current, axis); return current.before; };
  assert.equal(at(1, 85), 3, 'the gap between slides 3 and 4');
  assert.equal(at(1, 300), null, 'past the last');
  const scenes = ['a', 'b', 'c', 'd', 'e'];
  for (const pos of [25, 40, 55]) assert.equal(dropPlace(scenes, 1, at(1, pos)), undefined, 'its own place at ' + pos);
  assert.equal(dropPlace(scenes, 4, at(4, 130)), undefined, 'the last slide on its own place');
});

test('A desktop drop in a gap between two slides goes to that gap', () => {
  const all = ['1', '2', '3', '4'].map(slide), handlers = [], moves = [], items = lines(4);
  items.forEach(item => { item.contains = () => false; item.querySelector = () => ({ offsetWidth: 10, cloneNode: () => ({ classList: { add() {} }, style: {}, dataset: {}, remove() {} }) }); });
  const list = { addEventListener: (type, run) => handlers.push([type, run]), querySelectorAll: css => (css === 'li[data-index]' ? items : []) };
  const { setUpSlideDrag } = load(['setUpSlideDrag'], { setTimeout() {}, slideChapters: {} });
  setUpSlideDrag.call({ modelScenes: () => all, pickedSlides: () => null, moveSlide: (scene, target) => moves.push(target && target.getAttribute('data-name')), element: { appendChild() {} } }, list);
  const run = (type, item, clientY) => handlers.filter(([name]) => name === type).forEach(([, handler]) => handler({ target: { closest: () => item }, clientY, preventDefault() {}, dataTransfer: { setData() {}, setDragImage() {} } }));
  const drag = (from, y) => { run('dragstart', items[from], 0); run('drop', null, y); };
  drag(0, 55);
  drag(0, 200);
  assert.deepEqual(moves, ['3', null]);
});

test('Form view: two slides of one name each keep their own card and slide', () => {
  const scenes = [slide('a'), slide('a'), slide('b')];
  const { modelOf, buildCards } = load([['modelOf', '20g-editor-form.js'], ['buildCards', '20g-editor-form.js']], { editor: { modelScenes: () => scenes } });
  const form = { cards: [], addButton: {}, doc: { replaceChildren() {} }, watcher: null, newCard: name => ({ name, element: {} }), modelOf };
  buildCards.call(form, scenes);
  const first = form.cards.slice();
  assert.equal(new Set(first).size, 3);
  assert.equal(form.modelOf(first[1]), scenes[1]);
  buildCards.call(form, scenes);
  assert.deepEqual(form.cards.map(card => first.indexOf(card)), [0, 1, 2], 'the cards are kept');
  assert.deepEqual(names(scenes), ['a', 'a', 'b']);
});

test('The slide row on a tablet: two slides of one name have a cell each', () => {
  const rows = sourceOf('render', '20f-editor-touch.js');
  assert.match(rows, /this\.filmLine\(scene, index, scenes\[index - 1\], marks\[index\], key\)/);
  assert.match(sourceOf('filmLine', '20f-editor-touch.js'), /this\.kept\.get\(key\)[\s\S]*this\.kept\.set\(key, line\)/);
});

test('Closing the editor ends the zoom made for typing; a zoom of your own stays', () => {
  const editorCanvas = { zoom: 2 };
  const { onClose } = load([['onClose', '20f-editor-touch-start.js']], { interfaceTexts: {}, document: { getElementById: () => null }, history: {}, editorCanvas });
  const touch = { autoZoomed: true };
  onClose.call(touch);
  assert.deepEqual(plain([touch.autoZoomed, editorCanvas.zoom]), [false, 1]);
  editorCanvas.zoom = 3;
  onClose.call(touch);
  assert.equal(editorCanvas.zoom, 3);
});
