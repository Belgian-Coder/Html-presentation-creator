// Round 334: Check my slides, Shrink to fit, Split slide, Ready to present, chapters and the notes row.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { load, plain, uiStub, readRepo } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const FIT = '19-tools-check-fit.js';
const ui = uiStub();

/** The pieces of editorTools a test needs, as one object. */
function tools(names, stubs, extra = {}) {
  const context = load(names, stubs);
  const object = { ...extra };
  names.forEach(name => { object[Array.isArray(name) ? name[0] : name] = context[Array.isArray(name) ? name[0] : name]; });
  return object;
}

/** A text element with its own size in %. */
function sized(size) {
  return { size, getAttribute() { return null; }, setAttribute() {}, removeAttribute() {} };
}
const sizeStubs = { textSizeOf: element => (element.size === 100 ? '' : element.size + '%'), writeTextSize: (element, value) => { element.size = value ? parseFloat(value) : 100; } };

/** shrinkToFit on a block that fits from `boxAt` percent down, next to a block that is off the slide above `otherAt` percent (0: always off). */
function shrink(parts, boxAt, otherAt) {
  const toasts = [];
  const largest = () => Math.max(...parts.map(part => part.size));
  const other = {}, block = { closest: () => ({}) };
  const names = ['shrinkToFit', 'largestFitting', 'writeFitSize', 'shrinkSizeOf', 'shrinkFloorOf'];
  const stubs = { ...sizeStubs, ui, showToast: text => toasts.push(text), editorLayers: { refuses: () => false }, editor: {},
    editorCanvas: { selected: block, isFree: () => false, change: run => run() } };
  const object = tools(names, stubs, {
    fitBlockOf: () => block, textOf: () => 'words', misfitOf: () => (largest() > boxAt ? 'box' : ''),
    blocksOffSlide: () => (otherAt === 0 || largest() > otherAt ? [other] : []),
    blockOffSlide: () => (otherAt === 0 || largest() > otherAt ? other : null),
    sizeTargetsOf: () => parts, sizeAttributesOf: () => { const before = parts.map(part => part.size); return () => parts.forEach((part, index) => { part.size = before[index]; }); },
    shownSizesOf: () => parts.map(part => part.size).join(' '),
  });
  return { result: object.shrinkToFit(), toasts };
}

test('Shrink to fit stops where the block fits, also with another block off the slide', () => {
  const part = sized(100);
  assert.equal(shrink([part], 85, 0).result, 'done');
  assert.equal(part.size, 85);
  const pushed = sized(100);   // (the other block comes back at 70: shrinking goes that far)
  shrink([pushed], 85, 70);
  assert.equal(pushed.size, 70);
});

test('Shrink to fit never makes a smaller text larger', () => {
  const small = sized(100), big = sized(150);
  assert.equal(shrink([small, big], 135, 1000).result, 'done');
  assert.deepEqual([small.size, big.size], [100, 135]);
});

test('the measurements of Check my slides are dropped with another slide language or another picture', () => {
  let code = '', files = { 'a.png': 'data:image/png;base64,AAAA' };
  const { measureEnvironment } = load(['measureEnvironment'], { ui, document: { documentElement: { getAttribute: () => '', className: '' } },
    editorLanguages: { code: () => code, originalCode: () => 'en' },
    editor: { modelAssets: () => files, model: { getElementById: () => null } } });
  const first = measureEnvironment();
  code = 'fr';
  const french = measureEnvironment();
  assert.notEqual(french, first);
  files = { 'a.png': 'data:image/png;base64,BBBBBBBB' };
  assert.notEqual(measureEnvironment(), french);
});

/** fixContrast on a box with a colour of its own around a small text; `ratios` gives the child's and the box's ratio per colour. */
function contrast(ratios, need = { child: 4.5, box: 3 }) {
  const toasts = [], element = { name: 'box', style: { color: 'gray' }, isConnected: true }, child = { name: 'child' };
  const ratioOf = text => (ratios[element.style.color] || {})[text.name];
  const { fixContrast } = load(['fixContrast'], { ui, showToast: text => toasts.push(text), editor: {}, editorLayers: { refuses: () => false },
    editorCanvas: { selected: element, scene: {}, change: run => run() }, getComputedStyle: () => ({}) });
  const object = { fixContrast,
    contrastOf: text => (ratioOf(text) === undefined ? null : { ratio: ratioOf(text), need: need[text.name] }),
    contrastNeedOf: () => need.box,
    contrastProblems: () => new Map(ratioOf(child) < need.child ? [[element, { element: child, texts: [child] }]] : []) };
  return { result: object.fixContrast(), colour: element.style.color, toasts };
}

test('Use text colour judges the text that is hard to read, not the box that carries the colour', () => {
  const done = contrast({ gray: { child: 2, box: 2 }, 'var(--color-text)': { child: 3.5, box: 8 }, 'var(--color-background)': { child: 7, box: 3.2 } });
  assert.equal(done.colour, 'var(--color-background)');
  assert.equal(done.result, true);
});

test('Use text colour changes nothing and says so when neither colour can be judged', () => {
  const done = contrast({ gray: { child: 2 } });
  assert.equal(done.colour, 'gray');
  assert.equal(done.result, false);
  assert.deepEqual(done.toasts, ['editor.contrastNoBetter']);
});

test('Ready to present names only what was removed, and cleans both slides that share a name', () => {
  const slide = () => ({ isConnected: true, getAttribute: () => 'same' });
  const item = (text, locked) => ({ textContent: text, isConnected: true, locked, original: true });
  const first = item('Locked words', true), second = item('Example words', false), translated = { textContent: 'My own words', isConnected: true, original: false };
  const groups = [{ scene: slide(), kind: 'sample', items: [[null, first, '', ['remove']]] }, { scene: slide(), kind: 'sample', items: [[null, second, '', ['remove']]] },
    { scene: slide(), kind: 'sample', items: [[null, translated, '', ['remove']]] }];
  const removed = new Set();
  const { cleanUp } = load([['cleanUp', '20e-editor-ready.js']], { ui, editor: { selected: null, asOneStep: (label, run) => run() }, editorTools: {
    deckFindings: () => [], checkGroups: () => groups.filter(group => !removed.has(group.items[0][1])),
    isSampleSafe: () => true, canvasTwinsOf: (scene, elements) => elements,
    isSampleElement: element => element.original, sampleInTranslation: () => 'Titre exemple',
    removeSampleTexts: targets => { if (targets[0].locked) return null; removed.add(targets[0]); return { removed: 1, emptied: 0 }; } } });
  const done = cleanUp.call({ unfinishedSlides: () => [] });
  assert.equal(done.samples, 2);
  assert.deepEqual(plain(done.items.map(each => each.text)), ['Example words', 'Titre exemple']);
});

/** splitSlide on a slide with a heading, a list and comments; `locked` refuses the list. */
function split(locked) {
  const doc = parseDocument('<div id="stage"><section class="scene" data-title="Plan" data-tr-nl="Plan NL" data-editor-note="slide note" data-narration="a.mp3">' +
    '<h2 data-tr-nl="Het &lt;em&gt;plan&lt;/em&gt;">The plan</h2><ul><li data-editor-note="one">one</li><li data-editor-note="two">two</li></ul></section></div>');
  const first = doc.querySelector('section'), model = doc.querySelector('ul'), list = { setAttribute() {}, removeAttribute() {} };
  let second = null;
  doc.createTreeWalker = root => { const texts = root.childNodes.filter(node => node.nodeType === 3); texts.forEach(node => Object.defineProperty(node, 'nodeValue', { configurable: true, get: () => node.text, set: value => { node.text = value; } })); let at = -1; return { nextNode: () => ++at < texts.length, get currentNode() { return texts[at]; } }; };
  const context = load([['splitSlide', FIT], 'dropOwnMarks'], { editorTalkView: { joinWith() {} }, ui, showToast() {}, Node: { TEXT_NODE: 3 }, NodeFilter: { SHOW_TEXT: 4 },
    editorLayers: { refuses: () => locked, refusesRemoval: () => locked },
    editorCanvas: { selected: list, finishTyping() {}, writeBack: () => model.setAttribute('data-split-list', '') },   // (the canvas list is another element than the model's)
    editor: { model: doc, selected: first, edit: run => run(), insertSlide: source => { second = source.cloneNode(); source.after(second); return second; }, changed() {}, renderAll() {}, undoToast() {} } });
  context.editor.dropOwnMarks = context.dropOwnMarks;
  const extra = load([['translationAttributesOf', '19-tools-check-go.js']], {});
  const own = {};
  for (const name of ['dropCopiedMarks', 'markTranslations']) { try { own[name] = load([[name, FIT]], { editor: context.editor })[name]; } catch (error) { /* not there before round 334 */ } }
  const object = { splitSlide: context.splitSlide, splitListOf: () => list, closeClickGaps() {}, translationAttributesOf: extra.translationAttributesOf, ...own };
  const result = object.splitSlide();
  return { result, first, second };
}

test('Split slide leaves narration and comments on the original, keeps the comments of the moved points, and numbers the translations', () => {
  const { result, first, second } = split(false);
  assert.equal(result, true);
  assert.equal(second.getAttribute('data-narration'), null);
  assert.equal(second.getAttribute('data-editor-note'), null);
  assert.equal(second.querySelector('li').getAttribute('data-editor-note'), 'two');
  assert.equal(first.getAttribute('data-narration'), 'a.mp3');
  assert.equal(first.getAttribute('data-tr-nl'), 'Plan NL (1/2)');
  assert.equal(second.getAttribute('data-tr-nl'), 'Plan NL (2/2)');
  assert.ok(second.querySelector('h2').getAttribute('data-tr-nl').endsWith(' (2/2)'));
});

test('a locked list is not split, and a locked block is not moved to a new slide', () => {
  const { result, second } = split(true);
  assert.equal(result, false);
  assert.equal(second, null);
  let edits = 0;
  // (cut from the part by hand: its first line ends in a comment, which sourceOf does not read)
  const source = /^ {4}moveToNewSlide\([\s\S]*?\n {4}\},\r?$/m.exec(readRepo('src/js/' + FIT))[0];
  const { moveToNewSlide } = vm.runInNewContext('({ ' + source + ' })', { ui, runSafely: (what, run) => run(), editorLayers: { refusesRemoval: () => true }, editorCanvas: { finishTyping() {}, writeBack() {} },
    editor: { edit: () => { edits++; }, select() {} }, requestAnimationFrame() {} });
  moveToNewSlide({ closest: () => ({}), setAttribute() {}, removeAttribute() {} });
  assert.equal(edits, 0);
});

test('Put it on a new slide and the example points that go with leaving the first slide are one undo step', () => {
  const steps = [];
  const source = /^ {4}moveToNewSlide\([\s\S]*?\n {4}\},\r?$/m.exec(readRepo('src/js/' + FIT))[0];
  const editor = { oneStep: null, record(what) { if (this.oneStep) { if (this.oneStep.recorded) return; this.oneStep.recorded = true; } steps.push(what); }, edit() { this.record('new slide'); }, select() { this.record('examples'); } };
  const { moveToNewSlide } = vm.runInNewContext('({ ' + source + ' })', { ui, runSafely: (what, run) => run(), editorLayers: { refusesRemoval: () => false }, editorCanvas: { finishTyping() {}, writeBack() {} }, editor, requestAnimationFrame() {} });
  moveToNewSlide({ closest: () => ({}), setAttribute() {}, removeAttribute() {} });
  assert.deepEqual([steps, editor.oneStep], [['new slide'], null]);
});

test('Start a new chapter here marks its slides as changed, so Undo of a later edit keeps the chapter', () => {
  const scenes = [0, 1, 2].map(() => ({ getAttribute: () => 'Results', setAttribute() {}, removeAttribute() {} }));
  const changedNodes = new Set();
  const { startHere } = load(['startHere'], { chapterRunAt: () => 0, ui, announce() {}, requestAnimationFrame() {}, showToast() {},
    editorLanguages: { originalCode: () => 'en', list: () => [] },
    editor: { modelScenes: () => scenes, sampleWord: () => null, edit: run => run(), changedNodes } });
  startHere.call({ runs: () => [{ first: 0, last: 2 }] }, 1);
  assert.deepEqual([...changedNodes].map(scene => scenes.indexOf(scene)), [1, 2]);
});

test('the Undo of "chapters joined" is tied to the join', () => {
  const said = [];
  const scenes = ['One', 'Two'].map(title => ({ title, getAttribute: () => title }));
  const { renameRun } = load(['renameRun'], { chapterRunAt: () => 1, ui, showToast: text => said.push('plain ' + text),
    editorLanguages: { titleOf: scene => scene.title, code: () => '', writeTitle() {} },
    editor: { modelScenes: () => scenes, edit: run => run(), changed() {}, undoToast: text => said.push('tied ' + text) } });
  renameRun.call({ runs: () => [{ first: 0, last: 0 }, { first: 1, last: 1 }], folds: () => new Set() }, scenes[1], 'One');
  assert.deepEqual(said, ['tied editor.chapterJoined']);
});

test('a click picked for an empty notes line stays in the row, without a step for nothing', () => {
  const calls = [];
  const { pickStep } = load(['pickStep'], { editorCanvas: { finishTyping: () => calls.push('finish') } });
  const object = { pickStep, closeSteps() {}, collect: () => [{ step: 0, text: '' }], redraw: (lines, index, offset, unwritten) => calls.push({ step: lines[0].step, unwritten: !!unwritten }) };
  object.pickStep(0, 2);
  assert.deepEqual(calls, ['finish', { step: 2, unwritten: true }]);
});

test('the notes row is not drawn again over an empty line that has its click', () => {
  const box = { contains: () => false, set innerHTML(value) { this.drawn = true; } };
  const scene = {};
  const { render } = load([['render', '20f-editor-notes-pane.js']], { document: { activeElement: null }, editor: { selected: scene, notesToText: () => '' },
    noteLinesText: lines => lines.map(line => (line.step ? line.step + ': ' : '') + line.text).join('\n'), noteLinesOf: () => [] });
  render.call({ open: true, element: { querySelector: () => box }, shownFor: scene, syncField() {}, showTime() {}, light() {}, lineHtml: () => '', collect: () => [{ step: 2, text: '' }] });
  assert.equal(box.drawn, undefined);
});

test('Delete all says nothing was deleted over a locked picture', () => {
  const pictures = [{ locked: true }, { locked: false }].map((each, index) => ({ ...each, index, isConnected: true, querySelector: () => null }));
  const toasts = [], deleted = [];
  const { checkFix } = load(['checkFix'], { ui, showToast: text => toasts.push(text), editorCaptions: {}, editorCommands: {}, mediaInventory: {}, mediaShrink: {},
    editorLayers: { isLocked: element => element.locked, refusesRemoval: () => { toasts.push('locked'); return true; } },
    editor: { asOneStep: (label, run) => run(), renderPanel() {} },
    editorCanvas: { pathOf: element => element.index, elementAtPath: path => pictures[path], selectElement(element) { this.selected = element; }, runAction() { if (!this.selected.locked) deleted.push(this.selected.index); } } });
  const items = pictures.map(picture => [null, picture]);
  checkFix.call({ checkTargets: [{ scene: { isConnected: true }, items }], groupFixes: () => [['delete', items]], canvasTwinsOf: () => pictures, CHECK_FIXES_ALL: {}, backToCheck() {} }, 0, 'delete');
  assert.deepEqual(deleted, [1]);
  assert.deepEqual(toasts, ['locked']);
});

test('renaming a chapter keeps the non-breaking spaces of its French name', () => {
  const french = 'Et ensuite\u202f?', renamed = [], listeners = {};
  const box = () => ({ left: 0, top: 0, width: 100, height: 20 });
  const field = { style: {}, setAttribute() {}, addEventListener(type, run) { listeners[type] = run; }, remove() {}, focus() {}, select() {} };
  const head = { scrollIntoView() {}, getBoundingClientRect: box };
  const host = { querySelectorAll: () => [], getBoundingClientRect: box, clientLeft: 0, clientTop: 0, scrollTop: 0, clientWidth: 300, appendChild() {} };
  const list = { parentElement: host, children: [{ querySelector: () => head }] };
  const scenes = [french, 'Et ensuite ?'].map(title => ({ title, getAttribute: () => 'chapter' }));
  const { rename, retitle, renameRun } = load([['rename', '20f-editor-chapters.js'], ['retitle', '20f-editor-chapters.js'], ['renameRun', '20f-editor-chapters.js']], {
    ui, chapterRunAt: () => 0, setTimeout: work => work(),
    document: { createElement: () => field, activeElement: null, body: null },
    editorLanguages: { code: () => 'fr', titleOf: scene => scene.title, writeTitle: (scene, value) => { scene.title = value; } },
    editor: { modelScenes: () => scenes, changed() {}, edit: work => { renamed.push('edit'); work(); },
      element: { querySelector: selector => (selector === '.editor-slide-list' ? list : null) } },
  });
  const chapters = { runs: () => [{ first: 0, last: 1 }], folds: () => new Set(), renameRun };
  rename.call(chapters, 0);
  assert.equal(field.lang, 'fr');
  listeners.keydown({ key: 'Enter', stopPropagation() {}, preventDefault() {} });
  assert.deepEqual(renamed, []);
  assert.equal(scenes[1].title, 'Et ensuite ?');
  rename.call(chapters, 0);
  field.value = '  Où   aller\u00a0: ensuite\u202f? ';
  listeners.keydown({ key: 'Enter', stopPropagation() {}, preventDefault() {} });
  assert.deepEqual(renamed, ['edit']);
  assert.equal(scenes[1].title, 'Où aller\u00a0: ensuite\u202f?');
  retitle.call(chapters, scenes[0], '  Et   ensuite\u202f? ', null);
  assert.equal(scenes[1].title, french);
  const edits = renamed.length;
  rename.call(chapters, 0);
  field.value = '';
  listeners.blur();
  assert.equal(renamed.length, edits, 'empty blur must leave the chapter alone');
  assert.deepEqual(scenes.map(scene => scene.title), [french, french]);
  rename.call(chapters, 0);
  field.value = '';
  listeners.keydown({ key: 'Enter', stopPropagation() {}, preventDefault() {} });
  assert.deepEqual(scenes.map(scene => scene.title), ['', '']);
});
