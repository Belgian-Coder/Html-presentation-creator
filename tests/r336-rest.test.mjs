// Round 336: the last open findings of the editor (themes, AI requests and commands, motion, timeline, Focus, touch, undo, pictures).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf, readRepo, uiStub } from './helpers.mjs';

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

test('Brand Kit: a long brand name keeps the look and the number in the theme name', () => {
  const taken = ['A very long brand name that goes on light'];
  const { themeName, cleanThemeName } = load(['cleanThemeName', 'themeName'], { RESERVED_NAMES: [], themeLibrary: { names: () => taken }, ui: uiStub({ 'brand.kindSuffix_light': 'light' }) });
  const self = { found: { name: 'A very long brand name that goes on and on' } };
  const first = themeName.call(self, 'light');
  assert.ok(first.endsWith(' light') && first.length <= 40, first);
  taken.push(first);
  const second = themeName.call(self, 'light');
  assert.ok(second.endsWith(' light 2') && second.length <= 40, second);
  assert.equal(cleanThemeName(second), second);
});

test('Brand Kit: the logo is stored as Insert picture shrinks it', async () => {
  let shrunk = null;
  class Reader { readAsDataURL() { this.result = 'data:image/png;base64,BIG'; this.onload(); } }
  class Picture { set src(value) { this.onload(); } }
  const canvas = { getContext: () => ({ drawImage() {}, getImageData: () => ({ data: [] }) }) };
  const { fromPicture } = load(['fromPicture'], {
    FileReader: Reader, Image: Picture, document: { createElement: () => canvas }, brandColours: () => [{ hex: '#000000' }], brandOfColours: () => ({}), brandThemes: () => ({}), brandNameOf: () => 'X', brandLookOf: () => 'light',
    editorCanvas: { logoNameOf: () => 'x' }, ui: key => key, countText: () => '',
    pictureOptimiser: { shrink: (dataUrl, options) => { shrunk = options; return Promise.resolve({ dataUrl: 'data:image/webp;base64,SMALL' }); } },
  });
  const found = await fromPicture.call({}, { name: 'x.png' }, () => {});
  assert.equal(found.logo.dataUrl, 'data:image/webp;base64,SMALL');
  assert.equal(shrunk.displayLong, 400);
});

test('AI: a request about the selection stops when another slide is open after the model loaded', async () => {
  const said = [];
  const { askModelFor } = load(['askModelFor'], {
    ui: key => key, AI_ORIGINAL_ONLY: [], aiUnderstood: { kindsFor: () => ['rewrite'] }, editor: { selected: { getAttribute: () => 'b' } }, editorLanguages: {},
    aiHowToAsked: () => false, aiBareNewSlide: () => false, aiWritesText: () => true,
  });
  const self = { askId: 1, readModel: async () => ({ state: 'ready' }), shownCode: () => '', languageOf: async () => ({}), readySession: async () => ({}), context: () => { throw new Error('asked about another slide'); } };
  await askModelFor.call(self, 'shorten this', { mine: 1, scope: 'selection', point: '', pick: { scene: 'slide A' }, signal: {}, say: text => said.push(text), note() {} });
  assert.deepEqual(said, ['ai.pointGone']);
});

test('AI: a number that grew or lost its decimal mark is a lost fact', () => {
  const { aiLostFacts } = load(['AI_KEY_NAMES', 'aiLostFacts']);
  assert.deepEqual(plain(aiLostFacts('Up 12%', 'Up 120%', [])), ['12']);
  assert.deepEqual(plain(aiLostFacts('About 1.5 hours', 'About 15 hours', [])), ['1.5']);
  assert.deepEqual(plain(aiLostFacts('1,5 million in 1,000 days', '1.5 million in 1000 days', [])), []);
  assert.deepEqual(plain(aiLostFacts('1.000 bezoekers', 'Many visitors', [])), ['1.000']);
  assert.deepEqual(plain(aiLostFacts('We made 1,234.50 in 2024.', 'In 2024 we made 1234.5.', [])), []);
});

test('Motion: a ready path after scrubbing goes to the element of the still slide', () => {
  const stale = { name: 'stale' }, still = { name: 'still' };
  let made = null;
  const editorTools = { playStep: 0, stopPlaying() { this.playStep = -1; } };
  const { pathShape, stillElements } = load([['pathShape', '20b-motion-path-2.js'], 'stillElements'], {
    editorTools, editorCanvas: { selected: stale, pathOf: () => [0], elementAtPath: () => still }, CONFIG: { editor: { pathShapePx: 10, pathShapeSteps: 2 } },
  });
  pathShape.call({ playhead: 100, stillElements, canMove: () => true, makePath: element => { made = element; } }, 'circle');
  assert.equal(made, still);
});

test('Timeline: the start of a repeated animation moves and its end stays', () => {
  let result = null;
  const bar = { style: { left: '0px' }, classList: { add() {}, remove() {} } };
  const row = { path: '0', timing: { start: 0, length: 2000 }, definition: { repeat: 2, duration: 1000 }, element: { style: { getPropertyValue: () => '' } } };
  const { startBarDrag } = load(['startBarDrag'], { editorTools: { staggerMs: () => 100 }, clamp: (v, a, b) => Math.min(b, Math.max(a, v)), ui: key => key, showToast() {} });
  const rowBox = { dataset: { path: '0' }, querySelector: () => bar };
  const self = { scale: { px: 1 }, rowOf: () => row, whatDragDoes: () => ({ start: 'start' }), pull: ms => ({ ms }), readout() {}, follow: (event, move) => move({}, 200) };
  startBarDrag.call(self, {}, { dataset: { tl: 'start' }, closest: () => rowBox });
  result = bar.style;
  assert.equal(result.left, '200px');
  assert.equal(result.width, '1800px');   // (200 + 1800 = the old end, 2000)
});

test('AI command: deleting by a title two slides share asks which one', () => {
  const ROUTE = ['AI_SLIDE_WORD', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'AI_SLIDE_NUMBER', 'AI_ORDINAL_WORDS', 'AI_SLIDE_END', 'aiAsksNewSlide', 'aiSlideOfRequest', 'aiSlideRef'];
  const { aiSlideRef } = load(ROUTE);
  const slides = [{ name: 'a', title: 'Intro' }, { name: 'b', title: 'Pricing' }, { name: 'c', title: 'Pricing' }];
  assert.deepEqual(plain(aiSlideRef('the slide called Pricing', slides, 1).same), [2, 3]);
  const said = [];
  const { runCommand } = load([['runCommand', '17-editor-ai-commands-run.js']], {
    editor: { modelScenes: () => [{}, { hasAttribute: () => false }, {}], history: [], selected: {}, deleteSlide: () => assert.fail('a slide was deleted'), select() {} },
    aiSlideNumbers: numbers => numbers.join(' and '), ui: (key, values) => key + ':' + values.slides,
  });
  runCommand.call({}, { command: { kind: 'delete', slide: 2, same: [2, 3], sameName: 'pricing' } }, { say: text => said.push(text) });
  assert.deepEqual(said, ['ai.cmdSameTitle:2 and 3']);
});

test('AI menu: it follows the model chosen later, without a reload', () => {
  const source = readRepo('src/js/20c-commands-ai.js'), from = source.indexOf('  /** Puts the AI menu in the bar'), MENUS = [], MENU_OF = {};
  let any = false;
  new Function('MENUS', 'MENU_OF', 'onDeviceAI', 'AI_MENU', 'AI_COMMAND_IDS', source.slice(from, source.indexOf('  syncAiMenu();', from)) + 'globalThis.syncForTest = syncAiMenu;')(MENUS, MENU_OF, { any: () => any }, ['ai'], ['ai-status']);
  const sync = globalThis.syncForTest;
  sync(); assert.equal(MENUS.length, 0);
  any = true; sync(); sync();
  assert.equal(MENUS.length, 1); assert.equal(MENU_OF['ai-status'], 'ai');
  any = false; sync();
  assert.equal(MENUS.length, 0); assert.equal(MENU_OF['ai-status'], 'edit');
  assert.match(source, /addEventListener\('ai-model-state'/);
  delete globalThis.syncForTest;
});

test('Insert menu: one icon row and command', () => {
  assert.doesNotMatch(readRepo('src/js/20c-editor-commands.js'), /\['insert-icon',/);
  assert.doesNotMatch(readRepo('src/js/20c-commands-menu-table.js'), /'insert-icon'[,:]/);
});

test('Focus mode from Form or Outline view shows the slide', () => {
  assert.match(readRepo('src/css/editor-form.css'), /\.is-form-view:not\(\.is-focus\) \.editor-canvas \{/);
  assert.match(readRepo('src/css/editor-outline-view.css'), /\.is-outline-view:not\(\.is-focus\) \.editor-canvas \{/);
  assert.match(readRepo('src/css/editor-touch-2.css'), /\.editor\.is-focus :is\([^)]*\.editor-oview\)/);
});

test('Touch drag: a folded chapter moves whole, one slide alone', () => {
  const scenes = ['a', 'b', 'c', 'd'], moved = [];
  const { dropLifted, dropPlace } = load(['dropLifted', 'dropPlace'], {
    editor: { modelScenes: () => scenes, moveSlide: (what, target) => moved.push(['slide', what, target]) },
    slideChapters: { runScenes: () => ['a', 'b'], dropTarget: index => scenes[index] || null, moveRun: (run, target) => moved.push(['run', run, target]) },
  });
  const line = (index, folded) => ({ dataset: { index: String(index) }, classList: { contains: () => folded } });
  dropLifted.call({ dropPlace }, line(0, true), null);
  dropLifted.call({ dropPlace }, line(2, false), 0);
  assert.deepEqual(plain(moved), [['run', ['a', 'b'], null], ['slide', 'c', 'a']]);
  assert.match(sourceOf('markSlideDrop'), /filter\(other => !other\.classList\.contains\('is-folded-away'\)\), next/);
});

test('Undo keeps the saved layouts with the pictures: Save as layout is one step', () => {
  const template = { content: {}, innerHTML: 'layouts', textContent: '' };
  const { undoBlockText } = load(['undoBlockText']);
  assert.equal(undoBlockText(template), 'layouts');
  assert.equal(undoBlockText({ textContent: '{}' }), '{}');
  assert.match(readRepo('src/js/17-editor-core.js'), /\['slideTemplates', /);
  assert.match(sourceOf('saveAsTemplate'), /editor\.record\(\)/);
});

test('Settings Reset of a picture the editor already took over says the editor keeps the new one', async () => {
  const toasts = [], swapped = new Map([['k', {}], ['other', {}]]);
  const { reset } = load([['reset', '15-images.js']], {
    hasEditor: () => true, editor: { applied: { swaps: { k: '1|a.png' } } }, hasOwn: has, sendToPeer() {}, afterImagesChanged() {}, showToast: text => toasts.push(text), ui: key => key,
  });
  const self = { swapped, useStore: async () => true }, item = key => ({ key, element: { setAttribute() {} } });
  await reset.call(self, item('k'));
  await reset.call(self, item('other'));
  assert.deepEqual(toasts, ['toast.imageResetHeld']);
});
