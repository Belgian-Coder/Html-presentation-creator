// Round 325: a stopped or replaced question of the AI assistant writes nothing into the newer one; double clicks, late detections and slide order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ui = key => key;
const slide = name => ({ getAttribute: key => (key === 'data-name' ? name : null), querySelector: () => null });
const later = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
const tick = () => new Promise(done => setImmediate(done));
/** A run of the assistant that keeps what it said. */
const runOf = (mine = 1, extra = {}) => {
  const controller = new AbortController(), said = [], notes = [];
  return Object.assign({ mine, controller, signal: controller.signal, say: text => said.push(text), note: text => notes.push(text), said, notes }, extra);
};
/** The assistant as the deck-wide writers see it: a newer question (askId 2) with rows of its own. */
const newerAssistant = run => {
  const assistant = {
    askId: run.mine, result: 'newer', drawn: 0,
    drawActions() { this.drawn++; },
    async readModel() { return { state: 'ready' }; },
    async languageOf() { return { code: 'en', name: 'English' }; },
    async readySession() { return { session: {}, layouts: [] }; },
    shownCode: () => '',
    context: () => ({ elements: ['e'], texts: ['teh'], steps: [0], text: '', known: {} }),
  };
  assistant.replace = () => { run.controller.abort(); assistant.askId++; };
  return assistant;
};
const editorOf = scenes => ({ modelScenes: () => scenes, presentedScenes: () => scenes });

test('notes for every slide: a replaced run lists no rows over the newer question', async () => {
  const run = runOf(), assistant = newerAssistant(run), scenes = [slide('a'), slide('b')];
  const { write } = load([['write', '17-editor-ai-notes-deck.js']], { aiAssistant: assistant, ui, speakerNotesOf: () => null, editor: editorOf(scenes), editorLanguages: { headingOf: () => 'H', titleOf: () => 'T' },
    aiOutlineContext: () => '', aiNotesPrompt: () => '', aiAskedOf: () => ({}), AI_LANGUAGE_ENGLISH: {}, aiFailedText: String });
  let asked = 0;
  const deck = { schema: () => ({}), linesOf: () => [], async askOne() { if (++asked > 1) { assistant.replace(); return null; } return { action: { type: 'setNotes', text: 'x' }, lost: [] }; } };
  await write.call(deck, 'write notes', run);
  assert.equal(assistant.result, 'newer');
  assert.equal(assistant.drawn, 0);
});

test('proofread every slide: a replaced run lists no rows over the newer question', async () => {
  const run = runOf(), assistant = newerAssistant(run), scenes = [slide('a'), slide('b')];
  const { write } = load([['write', '17-editor-ai-proof-deck.js']], { aiAssistant: assistant, ui, editor: editorOf(scenes), aiRequestLanguage: () => 'en', aiAskedOf: () => ({}), AI_PROOF_LINE: '', aiFailedText: String });
  let asked = 0;
  const deck = { async askOne() { if (++asked > 1) { assistant.replace(); return null; } return { ok: [{ type: 'rewrite', target: 't0', text: 'the' }], failing: new Map() }; } };
  await write.call(deck, 'proofread', run);
  assert.equal(assistant.result, 'newer');
  assert.equal(assistant.drawn, 0);
});

test('one question: an answer that ends after a newer question shows no answer card and no proposal', async () => {
  const run = runOf(1, { scope: 'slide' }), shown = [];
  const { askModelFor } = load(['askModelFor'], { ui, aiHowToAsked: () => false, aiUnderstood: { kindsFor: () => [] }, aiWantsShorter: () => false, aiKeepsLength: () => false, aiRequestLanguage: () => 'en',
    aiIsQuestion: () => false, aiWantsIdeas: () => true, aiAnswerLanguage: () => '', localAI: {}, aiAskedOf: () => ({}), countText: ui, editor: { modelScenes: () => [], selected: null } });
  const assistant = {
    askId: 1, result: 'newer',
    async readModel() { return { state: 'ready' }; }, shownCode: () => '', async languageOf() { return {}; }, async readySession() { return { layouts: [] }; },
    context: () => ({ text: '', known: {} }), schemaFor: () => ({}), firstPrompt: () => '', fitLayouts: actions => actions, finishAnswer: answer => answer,
    modelAsker: () => ({ ask: async () => ({ ok: [], rejected: [], message: '', answer: 'ideas' }), timedOut: () => false }),
    async checkAndFix(answer) { this.askId = 2; return { answer, fixed: [] }; },
    showAnswer: text => shown.push(text), drawActions() {}, doneLine: () => '',
  };
  await askModelFor.call(assistant, 'ideas', run);
  assert.deepEqual(shown, []);
  assert.equal(assistant.result, 'newer');
});

test('translate: Stop during the last text lists no proposal', async () => {
  const run = runOf(1, { scope: 'slide', point: '' });
  const row = { kind: 'text', element: {}, scene: { getAttribute: () => 's' } };
  const { translate } = load([['translate', '17-editor-ai-assistant-answer.js']], { ui, AI_LANGUAGE_ENGLISH: {}, LANGUAGE_NAMES: {}, countText: ui, DOMException, editorLanguages: { originalCode: () => 'en', rows: () => [row], headingOf: () => 'H', nearCode: code => code },
    onDeviceAI: { usingLocal: () => false, has: () => true }, aiPickRows: rows => rows, translationMarks: { status: () => 'missing' }, deckLanguages: { readUnit: () => 'words', translationOf: () => null },
    aiPathIn: () => [], machineTranslation: { part: async () => { run.controller.abort(); return 'mots'; } } });
  const assistant = { result: 'newer', async readModel() { return {}; }, context: () => ({}), namedRows: rows => rows, absentNamed: () => [], textsOf: () => [], drawActions() {} };
  await assert.rejects(translate.call(assistant, 'fr', 'slide', run), { name: 'AbortError' });
  assert.equal(assistant.result, 'newer');
});

/** A stand-in page element: any selector gives a child of its own. */
const fake = () => {
  const children = new Map(), listeners = {};
  const element = { listeners, lines: [], classList: { add() {}, remove() {} }, style: {}, value: '', hidden: false, disabled: false, isConnected: true,
    contains: () => false, matches: () => false, focus() {}, replaceWith() {}, setAttribute() {}, addEventListener: (type, handler) => { listeners[type] = handler; },
    appendChild(child) { this.lines.push(child); }, after() {}, append() {},
    querySelector: selector => { if (!children.has(selector)) children.set(selector, fake()); return children.get(selector); } };
  return element;
};

test('a note of a replaced question does not go into the newer one\'s log', () => {
  const panel = fake();
  const { beginAsk } = load(['beginAsk'], { AbortController, onDeviceAI: { usingLocal: () => false }, aiChooseScope: () => 'slide', document: { activeElement: null, body: {}, createElement: fake }, setInterval: () => 0, clearInterval() {} });
  const assistant = { askId: 0, panel, stop() {}, readPick: () => null, drawApply() {}, drawModel() {}, drawPoint() {} };
  const first = beginAsk.call(assistant, 'one', null);
  beginAsk.call(assistant, 'two', null);
  first.note('late');
  assert.equal(panel.querySelector('.ai-log').lines.length, 0);
});

test('checkAndFix: a check cut short by Stop does not let the new answer replace the checked one', async () => {
  const run = runOf(1, { ctx: {}, language: {}, provider: 'builtin' });
  const { checkAndFix } = load(['checkAndFix'], { ui, countText: ui, aiProblemsPrompt: () => '', aiRedoTargets: () => [] });
  let checks = 0;
  const assistant = { fitLayouts: actions => actions, async selfCheck() { if (++checks === 1) return [{ text: 'wrong language' }]; run.controller.abort(); return []; } };
  const first = { ok: [{ text: 'a' }], rejected: [] };
  const result = await checkAndFix.call(assistant, first, async () => ({ ok: [{ text: 'b' }], rejected: [] }), run);
  assert.equal(result.answer, first);
  assert.deepEqual(plain(result.fixed), []);
});

test('Make an outline clicked twice asks the model once', async () => {
  const gate = later();
  let ready = 0;
  const { makeOutline } = load(['makeOutline'], { editorLanguages: { originalCode: () => 'en' }, aiDeckEngine: { available: async () => 'available' }, ui });
  const view = { alive: () => false, say() {}, busy() {} };
  const deck = { promptOptions: () => ({}), ready: () => { ready++; return gate.promise; } };
  const one = makeOutline.call(deck, 'notes', 'en', view), two = makeOutline.call(deck, 'notes', 'en', view);
  await tick();
  gate.resolve(true);
  await Promise.all([one, two]);
  assert.equal(ready, 1);
});

test('a finished translation run leaves the newer run its Stop', async () => {
  const newer = new AbortController();
  const stubs = { ui, DOMException, AbortController, onDeviceAI: { usingLocal: () => true }, editorLanguages: { rows: () => [], originalCode: () => 'en', list: () => [], nearCode: code => code }, deckLanguages: {}, translationMarks: {}, editor: { model: null } };
  const { translateDeck } = load(['translateDeck'], stubs);
  const deck = { controller: null, plan: () => ({ batches: [] }), errorText: String };
  stubs.onDeviceAI.translatorFor = async () => { deck.controller = newer; return null; };
  await translateDeck.call(deck, 'en', 'fr', true, { alive: () => true, say() {}, busy() {} }, fake());
  assert.equal(deck.controller, newer);
});

test('the theme command: the question stays busy until the fade ends', async () => {
  const gate = later();
  let ended = 0;
  const { ask } = load([['ask', '17-editor-ai-assistant-check.js']], { ui, aiCapabilityAsked: () => true });
  const assistant = { panel: {}, beginAsk: () => runOf(), endAsk: () => { ended++; }, routeTo(request, run) { run.work = gate.promise; return true; } };
  const asked = ask.call(assistant, 'switch the theme to Dark');
  await tick();
  assert.equal(ended, 0);
  gate.resolve();
  await asked;
  assert.equal(ended, 1);
});

test('a plain command hands its promise back, and a late one leaves the newer question\'s log and ask field alone', async () => {
  const log = fake();
  let cleared = 0, said = 0;
  const { run } = load([['run', '17-editor-ai-commands-run.js']], { toastGate: {} });
  const work = Promise.resolve();
  assert.equal(run.call({ runCommand: () => work }, {}, {}), work);
  const { done } = load([['done', '17-editor-ai-commands-run.js']], { ui, editor: { history: ['step'] }, toastGate: {}, escapeHtml: String, document: { createElement: fake },
    aiAssistant: { askId: 2, panel: { querySelector: selector => (selector === '.ai-log' ? log : fake()) } } });
  done.call({ keepStep() {}, clearAsk: () => { cleared++; } }, { mine: 1, say: () => { said++; } }, 'Switched', null);
  assert.deepEqual([log.lines.length, cleared, said], [0, 0, 0]);
});

test('a new slide before slide 1 moves with its own banner', () => {
  const calls = [], made = slide('new'), first = { before: () => calls.push('before') };
  const editor = { modelScenes: () => [first], insertSlide: () => made, putFirst: scene => calls.push(scene) };
  const { AI_CHANGE_KINDS } = load(['AI_CHANGE_KINDS'], { editor, editorTalkView: { joinActive() {} } });
  AI_CHANGE_KINDS.addSlide.apply.call({ buildSlide: () => ({ scene: {} }) }, { first: true }, { record() {} });
  assert.deepEqual(calls, [made]);
});

test('Slides from my notes: a slower language answer about older notes is dropped, and closing drops the timer', async () => {
  const dialog = fake(), box = dialog.querySelector('.editor-template-grid').querySelector('.ai-deck'), shown = [], answers = [], cleared = [], timers = [];
  const { openNotes } = load(['openNotes'], { ui, editorCanvas: { finishTyping() {} }, editor: { openDialog: () => dialog }, editorLanguages: { originalCode: () => 'en' }, runSafely: () => {},
    setTimeout: run => timers.push(run), clearTimeout: id => cleared.push(id) });
  const deck = { notes: 'oud', view: () => ({ alive: () => false }), ready: async () => true, promptOptions: () => ({}),
    detect: () => { const answer = later(); answers.push(answer); return answer.promise; }, showLanguage: (holder, code) => shown.push(code) };
  openNotes.call(deck);
  const textarea = box.querySelector('textarea');
  textarea.value = 'new'; textarea.listeners.input(); timers.at(-1)();
  answers[1].resolve('en'); await tick();
  answers[0].resolve('nl'); await tick();
  assert.deepEqual(shown, ['en']);
  cleared.length = 0;
  dialog.querySelector('.editor-template-grid').whenClosed();
  assert.equal(cleared.length, 1);
});

test('Try again: Stop during the check keeps the old words', async () => {
  const old = { type: 'setNotes', text: 'old' }, fresh = { type: 'setNotes', text: 'new' };
  const panel = fake();
  panel.querySelectorAll = () => [];
  const { retryRow } = load(['retryRow'], { AbortController, ui, editor: { modelScenes: () => [scene] }, setInterval: () => 0, clearInterval() {}, aiFailedText: String, document: { activeElement: null, body: {} } });
  const scene = {};
  const result = { actions: [old], failing: new Map([[old, 'too long']]), ctx: { scene, elements: [], texts: [] } };
  const assistant = {
    askId: 0, panel, result, rows: [{ retry: true, picks: [0], type: 'setNotes', name: 'Notes' }], drawPoint() {}, drawActions() {}, drawApplyState() {}, endAsk() {},
    async languageOf() { return {}; }, async readySession() { return { layouts: [] }; }, retryPrompt: () => '',
    schemaFor: () => ({ properties: { actions: {} } }), modelAsker: () => ({ ask: async () => ({ ok: [fresh] }) }),
    async selfCheck() { this.controller.abort(); return []; },
  };
  await retryRow.call(assistant, 0);
  assert.equal(result.actions[0], old);
  assert.equal(result.failing.get(old), 'too long');
});

test('Stop while the model warms up or loads: the session is not handed out', async () => {
  const { readySession } = load(['readySession'], { ui, onDeviceAI: {} });
  for (const during of ['warming', 'baseSession']) {
    const run = runOf();
    const assistant = { base: {}, warming: during === 'warming' ? Promise.resolve().then(() => run.controller.abort()) : null,
      async baseSession() { run.controller.abort(); return { session: {} }; } };
    assert.equal(await readySession.call(assistant, {}, run), null, during);
    assert.equal(run.session, undefined);
  }
});

test('closing the panel again during a question adds the same editor-closed listener', () => {
  const added = [];
  const { close } = load([['close', '17-editor-ai-assistant-open.js']], { document: { addEventListener: (type, handler) => added.push(handler) }, editor: { isOpen: () => true, element: null, focusRegion() {} }, editorCanvas: { refitIfResized() {} }, isTabStop: () => false });
  const assistant = { panel: fake(), controller: {}, listen() {}, outlineRow() {}, coverBehind() {}, stop() {} };
  for (let time = 0; time < 2; time++) { assistant.panel.hidden = false; close.call(assistant); }
  assert.equal(added.length, 2);
  assert.equal(added[0], added[1]);
});

test('language detection closes the detector also when it fails', async () => {
  let destroyed = 0;
  const { detect } = load([['detect', '17-editor-ai-deck.js']], { aiDeckEngine: { available: async () => 'available', create: async () => ({ detect: async () => { throw new Error('no'); }, destroy: () => { destroyed++; } }) } });
  assert.equal(await detect.call({ worthTranslating: () => true }, 'a text that is long enough to detect'), '');
  assert.equal(destroyed, 1);
});

test('Stop before the fade of a theme command began: the theme stays, and the command ends as stopped', async () => {
  let used = 0;
  const { pickTheme } = load([['pickTheme', '17-editor-panel-2.js']], { themeLibrary: { colorsOf: () => ({}) }, glide: async change => { await null; change(); }, CONFIG: { editor: { themeFadeSlides: 60 } }, DOMException,
    editorGallery: { stopHover() {} }, colorSettings: { hasOverrides: () => false, activeThemeName: () => 'Dark', useTheme: () => { used++; } }, showToast() {}, ui });
  const self = { modelScenes: () => [1], record() {}, changed() {}, renderPanel() {}, element: { querySelector: () => null } }, controller = new AbortController();
  const picking = pickTheme.call(self, 'Light', null, controller.signal);
  controller.abort();
  await assert.rejects(picking, error => error.name === 'AbortError');
  assert.equal(used, 0);
  await pickTheme.call(self, 'Light', null, new AbortController().signal);
  assert.equal(used, 1);
});
