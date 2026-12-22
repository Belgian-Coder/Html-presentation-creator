// Round 324: words waiting in the Outline view, PowerPoint and reading-version words, notes nested deeper, outline edits, export windows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

/** A minidom page whose elements have a tagName, as in the browser. */
function page(html) {
  const made = parseDocument(html);
  Object.defineProperty(Object.getPrototypeOf(made), 'tagName', { configurable: true, get() { return this.tag.toUpperCase(); } });
  return made;
}
const Node = { ELEMENT_NODE: 1, TEXT_NODE: 3 };

test('Outline view: waiting words go in with finishTyping, before a change and before an action; one step, the next step keeps its name', () => {
  const calls = [];
  const editorOutline = { flush: () => calls.push('flush') };
  const { finishTyping } = load([['finishTyping', '18-editor-canvas-4.js']], { videoTrim: {}, editorOutline, editor: {}, editorTools: {} });
  finishTyping.call({});
  const { record } = load([['record', '17-editor-undo.js']], { editorOutline });
  record.call({ oneStep: { recorded: true } });
  const { withCommandLabel } = load([['withCommandLabel', '17-editor-slides-2.js']], { editorOutline });
  withCommandLabel.call({ nextLabel: 'Delete' }, 'delete', () => calls.push('work'));
  assert.deepEqual(calls, ['flush', 'flush', 'flush', 'work']);

  const steps = [], editor = { model: 1, nextLabel: 'Delete slide', oneStep: { recorded: false }, edit: () => steps.push(editor.nextLabel), renderAll() {} };
  let changed = true;
  const { commit, flush } = load([['commit', '17-editor-outline-view-2.js'], ['flush', '17-editor-outline-view-2.js']], { editor, ui: key => key, outlinePlan: () => ({ changed }), clearTimeout() {} });
  const view = { commit, flush, on: true, doc: {}, model: 1, timer: 5, readRows: () => [], renumber() {} };
  view.flush();
  view.flush();   // (nothing waits any more: no second step)
  assert.deepEqual(steps, ['editor.historyOutlineView']);
  assert.deepEqual([editor.nextLabel, editor.oneStep.recorded], ['Delete slide', false]);
  changed = false;
  view.timer = 5;
  view.flush();
  assert.equal(steps.length, 1);
});

test('PowerPoint: an embedded picture gives its description, never "not included"', () => {
  const assets = { 'img/a.png': 'data:image/png;base64,AA' };
  let context;
  const readingText = { text: () => '', context: own => own, render: (scene, cx) => {
    context = cx;
    return { html: '<figure><img alt=""><figcaption class="no-description">No description</figcaption></figure><figure><img alt="Team photo"><figcaption>Team photo</figcaption></figure>' };
  } };
  const scene = page('<section data-title="One"></section>').querySelector('section');
  const { textsOf } = load([['textsOf', '17-editor-pptx.js'], 'pptxLinesOf', 'pptxAltText'], { readingText, editor: { modelAssets: () => assets }, editorLanguages: { bakedScene: node => node }, readingVersion: {}, ui: key => key, Node: { DOCUMENT_POSITION_FOLLOWING: 4 } });
  const made = textsOf(scene, 1, false);
  assert.deepEqual(plain(made.body), ['Team photo']);
  assert.equal(context.assets, assets);
  assert.equal(context.imageUrl(page('<img data-asset="img/a.png">').querySelector('img')), 'img/a.png');
});

test('Reading version: English words are marked for the language of the file, not of the page', async () => {
  const root = { getAttribute: () => 'en' };
  const model = { documentElement: { getAttribute: () => 'en' } };
  const scene = { hasAttribute: () => false, getAttribute: () => null, querySelectorAll: () => [] };
  const { build } = load([['build', '17-editor-reading-version.js'], 'shownLanguage', 'asLanguage', 'slidesNotEnglish', 'englishHtml'], {
    root, editor: { model, modelAssets: () => ({}), modelScenes: () => [scene] }, editorLanguages: { bakedScene: node => node, code: () => 'nl' },
    readingText: { context: own => own }, escapeHtml: text => String(text), ui: key => key, editorTitle: () => 'Talk', readingDate: () => 'today', assetUrl: () => '', document: model });
  const html = await build.call({ slideHtml: () => '', creditsHtml: () => '', css: () => '' });
  assert.match(html, /<html lang="nl">/);
  assert.match(html, /<span lang="en">reading\.contents<\/span>/);
});

test('Outline view: a counted number inside a span is not plain text', () => {
  const made = page('<ul><li><span><span class="count-up" data-to="42">42</span>% faster</span></li><li><span>plain</span></li></ul>');
  const [counted, simple] = made.querySelectorAll('li');
  const stubs = { INLINE_TAGS: new Set(['SPAN', 'B']), OUTLINE_SKIP: '.speaker-notes', Node };
  const { pointOf } = load([['pointOf', '17-editor-outline-view.js']], stubs);
  const view = { nestedOf: () => null };
  assert.equal(pointOf.call(view, counted), null);
  assert.ok(pointOf.call(view, simple));
  const { headingOf } = load([['headingOf', '17-editor-outline-view.js']], { editorLanguages: { isTextUnit: () => true } });
  const slide = page('<section><h2><b><span class="count-up" data-to="42">42</span>%</b> faster</h2></section>').querySelector('section');
  assert.equal(headingOf.call({ skipped: () => false }, slide), null, 'a title with a counted number is not typed over here');
  const { inlineOnly } = load([['inlineOnly', '17-editor-languages.js']], stubs);
  assert.equal(inlineOnly(counted), true, 'for a translation the line is one text, as on the canvas and in deck.py: it never gets lost');
  assert.equal(inlineOnly(counted.querySelector('span')), false);
});

const NESTED = '<section data-name="a" data-title="A"><div class="content"><aside class="speaker-notes"><p>secret words</p></aside></div></section>';

test('PowerPoint and Reading version: notes inside a wrapper are taken when asked, and only then', () => {
  const common = { notesWithoutSamples: node => node, ui: key => key };
  const { textsOf } = load([['textsOf', '17-editor-pptx.js'], 'pptxLinesOf', 'pptxAltText'], { ...common, editor: { modelAssets: () => ({}) }, editorLanguages: { bakedScene: node => node }, readingVersion: {},
    readingText: { context: own => own, render: () => ({ html: '' }) }, noteLinesOfNotes: aside => [{ text: aside.textContent }] });
  const scene = page(NESTED).querySelector('section');
  assert.deepEqual(plain(textsOf(scene, 1, true).notes), ['secret words']);
  assert.deepEqual(plain(textsOf(scene, 1, false).notes), []);
  const { slideHtml } = load([['slideHtml', '17-editor-reading-version.js']], { ...common, escapeHtml: text => String(text), englishHtml: text => text, wrapLooseNoteWords: node => node, noteLineNodes: node => node.querySelectorAll('p'),
    readingText: { SKIP: '.speaker-notes', render: () => ({ heading: null, title: '', html: '' }), within: (context, read) => read(), inlineHtml: node => node.textContent } });
  const context = notes => ({ notes, fallbackLang: '', anchors: new Map([['a', 'slide-1']]) });
  assert.match(slideHtml(scene, 0, context(true)), /secret words/);
  assert.doesNotMatch(slideHtml(scene, 0, context(false)), /secret words/);
});

test('Outline view chips: notes inside a wrapper are a notes chip, not slide text', () => {
  const scene = page(NESTED).querySelector('section');
  const { chipsOf } = load([['chipsOf', '17-editor-outline-view.js']]);
  const chips = chipsOf.call({ wordsOf: node => node.textContent, kindOf: () => 'text' }, scene, []);
  assert.deepEqual(plain(chips.map(chip => chip.kind)), ['notes']);
});

test('PowerPoint: a slide picture saved as JPEG gets a background under its see-through parts', async () => {
  const drawn = [];
  const context = { globalCompositeOperation: 'source-over', fillRect() { drawn.push(this.globalCompositeOperation); }, drawImage() {} };
  const { rasterize } = load([['rasterize', '17-editor-outline-pictures-2.js']], {
    blobToDataUrl: async () => 'data:x', Blob: class {}, Image: class { decode() { return Promise.resolve(); } },
    document: { createElement: () => ({ getContext: () => context }), body: {} }, getComputedStyle: () => ({ backgroundColor: 'rgb(1, 2, 3)' }),
    canvasToBlob: async (canvas, type) => ({ type, size: type === 'image/png' ? 1000 : 100 }), ui: key => key });
  const blob = await rasterize('<svg/>', 10, 10, { above: 500, quality: 0.8 });
  assert.equal(blob.type, 'image/jpeg');
  assert.deepEqual(drawn, ['destination-over']);
});

test('Outline view: leaving it drops the waiting slide switch, and a row drawn anew switches nothing', () => {
  const timers = new Map(), selected = [];
  let next = 0;
  const stubs = { setTimeout: run => { timers.set(++next, run); return next; }, clearTimeout: id => timers.delete(id), requestAnimationFrame() {}, playAgain() {},
    editor: { element: { classList: { remove() {} }, querySelector: () => null }, focusRegion() {}, selected: null, select: scene => selected.push(scene) } };
  const { setView, followCaret } = load([['setView', '17-editor-outline-view.js'], ['followCaret', '17-editor-outline-view.js']], stubs);
  const row = { isConnected: true, closest: () => row };
  const view = { on: true, element: {}, followTimer: 0, commit() {}, sceneOf: () => ({ isConnected: true }) };
  followCaret.call(view, row);
  setView.call(view, false);
  assert.equal(timers.size, 0);
  view.on = true;
  row.isConnected = false;
  followCaret.call(view, row);
  [...timers.values()].forEach(run => run());
  assert.equal(selected.length, 0);
});

test('Outline view: a new point takes no translation state from the point before it', () => {
  const list = page('<ul><li data-trans-state="nl:1:mt" class="x">one</li></ul>').querySelector('ul');
  const model = list.querySelector('li');
  const { newPoint } = load([['newPoint', '17-editor-outline-view-2.js']], { revealStepOf: () => 0, outlineNewStep: () => 0, editorCanvas: {} });
  const made = newPoint.call({ pointOf: item => ({ item, unit: item }) }, list, model, null);
  assert.deepEqual([made.item.getAttribute('data-trans-state'), made.item.getAttribute('class')], [null, 'x']);
});

test('Export windows: a finished export closes its own window only, never one opened since', async () => {
  const windows = [['17-editor-pptx.js', '.pptx-go'], ['17-editor-carousel.js', '.carousel-go'], ['17-editor-reading-version.js', '.reading-save'], ['17-editor-outline-pictures-2.js', '.pic-go']];
  for (const [file, button] of windows) {
    for (const [open, expected] of [[true, 1], [false, 0]]) {
      let closed = 0, box;
      const handlers = new Map();
      /** A stand-in for any element: every part asked of it is another one. */
      const element = () => {
        const parts = new Map();
        return { isConnected: true, hidden: false, value: '10x10', checked: false, classList: { add() {} }, nextElementSibling: { }, appendChild() {}, replaceChildren() {},
          querySelector(selector) { if (!parts.has(selector)) parts.set(selector, element()); if (selector === '.reading-box') box = parts.get(selector); return parts.get(selector); },
          addEventListener(type, run) { if (type === 'click') handlers.set(this, run); } };
      };
      const dialog = element(), picked = { scenes: [{}], route: null };
      const { open: show } = load([['open', file]], {
        editor: { openDialog: () => dialog, closeDialog: () => closed++ }, editorCanvas: { finishTyping() {} }, ui: key => key, showToast() {}, Option: class {}, MutationObserver: class { observe() {} },
        exportScope: { html: () => '', bind: () => ({ picked: () => ({ ...picked }) }) }, exportStem: () => 'talk', downloadFile() {}, editorShare: {}, CAROUSEL_MAX_PAGES: 10, outputScope: {} });
      show.call({ save: async () => true, build: async () => '', pickFitting() {}, openZipFile: async () => null, zipName: () => '', sizeEstimate: () => '', SIZES: [] });
      const go = dialog.querySelector('.editor-template-grid').querySelector('.reading-box').querySelector(button);
      handlers.get(go)();
      box.isConnected = open;   // (another window took its place)
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(closed, expected, file);
    }
  }
});
