// Round 325: Code tab, Form view, dropped pictures, spreading, themes and the formula reader.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const ui = key => key;

test('one readable picture of a multi-file drop lands on the slide it was dropped on', async () => {
  let name = 'a', home = null;
  const { pasteGallery } = load([['pasteGallery', '19-tools-clipboard.js']], {
    editor: { selected: { getAttribute: () => name } }, editorLayers: { refusesInto: () => false },
    editorCanvas: { scene: {}, readFile: (file, done, replay, failed) => (file === 'good' ? done('data:x') : failed()) },
  });
  pasteGallery.call({ pasteImageData: (file, url, at, dropped, slide) => { home = slide; } }, ['good', 'bad']);
  name = 'b';
  await new Promise(done => setTimeout(done, 0));
  assert.equal(home, 'a');
});

/** The editorCode pieces of Run, with one field that holds `value` (drawn as `drawn`). */
function run(dataset, value, drawn = '') {
  let played = 0, said = '';
  const editorTools = { playSlide: () => { played++; } };
  const context = load([['unwrittenProblem', '20e-editor-code-tab.js'], ['runOnCanvas', '20e-editor-code-tab.js']].filter(([name]) => name === 'runOnCanvas' || hasMethod(name)), {
    editor: { element: { querySelectorAll: () => [{ dataset, value, defaultValue: drawn }], querySelector: () => null }, renderPanel() {} },
    editorCanvas: { scene: null }, editorTools, ui, showToast: text => { said = text; },
  });
  context.runOnCanvas.call({
    unwrittenProblem: context.unwrittenProblem, stopOnCanvas() {}, htmlProblem: (place, result) => result.error, htmlBase: { element: '<p></p>' },
    jsProblem: text => (text.includes('(') ? 'bad' : ''), staysOnElement: text => !text.includes('}'), staysInSlide: text => !text.includes('}'), parseHtml: () => ({ error: 'broken' }),
  });
  return { played, said };
}
function hasMethod(name) { try { load([[name, '20e-editor-code-tab.js']]); return true; } catch (error) { return false; } }

test('Run keeps typed code that was not written: it says why and does not redraw the tab', () => {
  assert.deepEqual(run({ js: 'slide' }, 'x(', ''), { played: 0, said: 'editor.jsBroken' });
  assert.deepEqual(run({ code: 'rules' }, 'a }'), { played: 0, said: 'editor.codeRulesBroken' });
  assert.deepEqual(run({ code: 'slide' }, 'a }'), { played: 0, said: 'editor.codeSlideBroken' });
  assert.deepEqual(run({ html: 'element' }, '<p>', ''), { played: 0, said: 'broken' });
  assert.equal(run({ js: 'slide' }, 'x(', 'x(').played, 1);   // (a script that was in the file already: Run reports it, as before)
  assert.equal(run({ code: 'slide' }, 'a }', 'a }').played + run({ code: 'rules' }, 'a }', 'a }').played, 2);   // (CSS nobody touched: a browser without @scope cannot check it)
});

test('the HTML of a slide with a name that is taken, or changed elsewhere, is refused the same way by Run and on leaving the field', () => {
  const named = name => ({ getAttribute: () => name }), open = named('a');
  const { htmlProblem } = load([['htmlProblem', '20e-editor-code-2.js']], { ui, editor: { selected: open, modelScenes: () => [open, named('b')] } });
  const at = (name, now = 'x') => htmlProblem.call({ currentHtml: () => now, htmlBase: { slide: 'x' } }, 'slide', { node: named(name) });
  assert.deepEqual([at('a'), at('c'), at('b'), at('B 1'), at('a', 'y')], ['', '', 'editor.nameTaken', 'editor.badName', 'editor.htmlChangedMeanwhile']);
});

test('a copied picture keeps its Code-tab rules through HTML', () => {
  const doc = parseDocument('<section><img data-css="c1"><style data-element-css="c1">@scope {[data-css="c1"] {opacity: .5}}</style></section>');
  const scene = doc.querySelector('section'), make = tag => doc.createElement(tag);
  const { carryRules, adoptRules, unpackCarried } = load(['childKind', 'noTags', ['carryRules', '20e-editor-code-2.js'], ['unpackCarried', '20e-editor-code-2.js'], ['adoptRules', '20e-editor-code-2.js']], {
    editorCanvas: { scene }, CSS: { escape: text => text }, document: { createElement: make, createElementNS: (namespace, tag) => make(tag) }, editorCode: { safeInStyle: text => text },
  });
  const copy = scene.querySelector('img').cloneNode();
  carryRules(copy);
  const pasted = make('img');   // (the HTML of a picture keeps its attributes only: no children)
  copy.attributes.forEach(({ name, value }) => pasted.setAttribute(name, value));
  adoptRules.call({ unpackCarried, newCssId: () => 'c2', safeInStyle: text => text }, pasted, scene);
  const block = scene.querySelector('style[data-element-css="c2"]');
  assert.equal(pasted.getAttribute('data-css'), 'c2');
  assert.ok(block && block.textContent.includes('[data-css="c2"]'));
  assert.equal(pasted.hasAttribute('data-carried-rules') || pasted.hasAttribute('data-carried-css'), false);
});

/** The form's handlers with `locked` elements; gives what was changed and whether it said so. */
function form(extra = {}) {
  const log = { changed: 0, refused: 0 };
  const editorLayers = { isLocked: element => !!element.locked, refuses: list => { const locked = list.some(item => item.locked); if (locked) log.refused++; return locked; } };
  const context = load(['onInput', 'onChartRows', 'addPoint', 'changePoint'].map(name => [name, '20g-editor-form-2.js']), {
    editorLayers, ui, showToast() {}, historyLabel: text => text, writeTextItem: () => { log.changed++; }, parseCountUpValue: Number,
    editorCanvas: { scene: {}, noteTyping: () => { log.changed++; } }, ...extra,
  });
  return { log, context };
}

test('Form view moves no point past a locked one, and removes none with a locked part in it', () => {
  const { log, context } = form({ editorLayers: { refuses: list => list.some(item => item.locked), refusesRemoval: list => list.some(item => item.locked || item.holds) } });
  const list = {}, free = {}, locked = { locked: true }, holder = { holds: true }, points = { list, free, holder };
  const self = { atPath: path => points[path], pointsOf: () => [locked, free, holder], pointChange: () => { log.changed++; } };
  context.changePoint.call(self, 'up', 'list', 'free');
  context.changePoint.call(self, 'remove', 'list', 'holder');
  assert.equal(log.changed, 0);
  context.changePoint.call(self, 'down', 'list', 'free');
  assert.equal(log.changed, 1);
});

test('Form view shows the settings of a locked effect without letting them be used', () => {
  let later = null, written = 0;
  const host = { locked: true }, editor = { selected: 'one' };
  const { onEffectChange } = load([['onEffectChange', '20g-editor-form-2.js']], { editor, editorLayers: { refuses: list => list.some(item => item.locked) }, editorEffects: { apply: () => { written++; } }, historyLabel: text => text, setTimeout: run => { later = run; } });
  const input = { closest: selector => (selector === '.editor-form-card' ? 'card' : null) };
  const self = { on: true, cards: [{ element: 'card' }], modelOf: () => 'one', activate() {}, atPath: () => host };
  onEffectChange.call(self, input); later();
  assert.equal(written, 0);
  host.locked = false; onEffectChange.call(self, input); later();
  assert.equal(written, 1);
});

test('Form view changes nothing in a locked text, chart or list', () => {
  const { log, context } = form();
  const locked = { locked: true, matches: () => true, children: [], getAttribute: () => '', classList: { remove() {} }, removeAttribute() {} };
  const self = { atPath: () => locked, on: true, activate() {}, pointChange: () => { log.changed++; }, pointsOf: () => [locked, locked], fieldHtmlOf: () => 'new', thumbLater() {} };
  context.onInput.call(self, { dataset: { formKey: 't:0' }, closest: () => true });
  context.onChartRows.call(self, { closest: () => null, dataset: { formChart: '0' }, value: 'a: 1' });
  context.addPoint.call(self, '0', null);
  context.changePoint.call(self, 'remove', '0', '0/1');
  assert.equal(log.changed, 0);
  assert.equal(log.refused, 3);
});

test('Form view draws the field of a locked text read-only', () => {
  const { fieldHtml } = load([['fieldHtml', '20g-editor-form-fields.js']], {
    editorTables: { writtenBy: () => null }, editorLayers: { isLocked: () => true }, escapeHtml: text => String(text), ui,
  });
  const self = { labelNumber: 0, cardId: 'c', langAttribute: () => '' };
  assert.match(fieldHtml.call(self, { kind: 't', key: 't:0', element: {} }, 'Title'), /contenteditable="false" aria-readonly="true"/);
  assert.match(fieldHtml.call(self, { kind: 'n', key: 'n:0', element: {} }, 'Number'), /readonly/);
  assert.match(fieldHtml.call(self, { kind: 'a', key: 'a:0', element: {} }, 'Link'), /readonly/);
});

test('Spread is refused inside a turned group, like the other arrangements', () => {
  let changed = 0;
  const { spreadGroup } = load([['spreadGroup', '19-tools-arrange.js']], { editorCanvas: { change: () => { changed++; } }, showToast() {}, ui });
  const members = [0, 10, 100].map(left => ({ item: {}, box: { left, top: 0, width: 5, height: 5 } }));
  spreadGroup.call({ refusesInTurnedGroup: () => true, freeMembers: () => members, shift() {} }, 'x');
  assert.equal(changed, 0);
});

test('the placeholder of a snippet list adds nothing', () => {
  for (const [name, file, table, dataset] of [['onJsChange', '20e-editor-code-tab.js', 'JS_SNIPPETS', { jsSnippet: 'slide' }], ['onChange', '20e-editor-code-2.js', 'CODE_SNIPPETS', { codeSnippet: 'element' }]]) {
    const field = { value: '', dataset: {} };
    const handler = load([[name, file]], { [table]: { slide: [['a', 'first()']], element: [['a', 'x: 1;']] }, editor: { element: { querySelector: () => field } } })[name];
    try { handler.call({ jsProblem: () => 'stop', preview() {} }, { value: '', dataset, matches: () => true }); } catch (error) { /* past the snippet: stubs end here */ }
    assert.equal(field.value, '', name);
  }
});

test('Formula: \\{ and \\} inside \\text are words, and a wrong \\end is said', () => {
  const { latexToMathml } = load(['LATEX', 'latexToMathml']);
  const text = latexToMathml('\\text{cost \\} eur}');
  assert.equal(text.errors.length, 0);
  assert.match(text.html, /cost \} eur/);
  assert.equal(latexToMathml('\\begin{pmatrix} a \\end{bmatrix}').errors.map(error => error.code).join(), 'end');
  assert.equal(latexToMathml('\\begin{pmatrix} a \\end{pmatrix}').errors.length, 0);
});

test('a reusable block of a picture gives its rules to the slide, and leaves no carried attributes', () => {
  const document = parseDocument('<html><body><section></section><img data-css="c1" data-carried-css="c1" data-carried-rules="[data-css=&quot;c1&quot;] { opacity: .5 }"></body></html>');
  const scene = document.querySelector('section'), picture = document.querySelector('img');
  Object.defineProperty(scene, 'ownerDocument', { value: document });
  const queryAll = scene.querySelectorAll.bind(scene);
  scene.querySelectorAll = selector => queryAll(selector.replace(':scope > ', ''));
  const { unpackCarried } = load(['childKind', ['unpackCarried', '20e-editor-code-2.js']], { document, editorCode: { safeInStyle: text => text } });
  const { adoptRules } = load(['noTags', ['adoptRules', '19c-blocks.js']], { document, CSS: { escape: String }, editorCode: { unpackCarried, safeInStyle: text => text } });
  adoptRules.call({}, picture, scene, 'logo');
  assert.equal(picture.hasAttribute('data-carried-css') || picture.hasAttribute('data-carried-rules'), false);
  assert.match(scene.querySelector('style').textContent, /opacity/);
});

test('a picture with rules inside a bigger block: its newer rules take the place of the older ones', () => {
  const document = parseDocument('<html><body><div><p><img data-css="c1" data-carried-css="c1" data-carried-rules="new"></p><style data-carried-css="c1">old</style></div></body></html>');
  const { unpackCarried } = load(['childKind', ['unpackCarried', '20e-editor-code-2.js']], { document, editorCode: { safeInStyle: text => text } }), box = document.querySelector('div');
  unpackCarried(box);
  assert.deepEqual(box.querySelectorAll('style').map(style => style.textContent), ['new']);
  assert.equal(box.querySelector('img').hasAttribute('data-carried-rules'), false);
});

test('Enter on a text locked in the Layers tab says so and does not start typing', () => {
  let focused = 0, said = 0;
  const picked = { isContentEditable: true, matches: () => false, focus() { focused += 1; } };
  const { typeByKey } = load([['typeByKey', '17-editor-keys.js']], { editorCanvas: { selected: picked }, editorTools: { group: [] }, editorLayers: { refuses: () => { said += 1; return true; } }, document: {}, window: {} });
  assert.equal(typeByKey.call({}, { key: 'Enter', preventDefault() {} }, true, false), true);
  assert.deepEqual([focused, said], [0, 1]);
});
