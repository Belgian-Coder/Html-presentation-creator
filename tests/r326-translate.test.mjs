// Round 326: unit tests of translation and on-device AI fixes: typed words stay, formatting lands only in words, a download ends, Try again keeps its language,
// the warm-up leaves a busy model alone, rows are not drawn from old slides, title twins get no tags, a failed keep leaves the earlier file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const TRANSLATE = ['TRANSLATE_KEEP_WHOLE', 'translateEncode', 'translateEscapeRegExp', 'formattingOnPlain'];

test('Translations: a text that comes back while its field is being typed in does not overwrite the typing', () => {
  const field = { value: 'typed by me', dataset: { shown: '' }, rows: 1 };
  const nodes = { textarea: field, '.trans-original': { querySelectorAll: () => [] }, '.trans-chips': null, '.trans-chip': {}, '.trans-warn': {} };
  const line = { querySelector: key => nodes[key], classList: { toggle() {}, contains: () => false }, dataset: {} };
  const context = load(['editorLanguages'], {
    document: { activeElement: field }, ui: key => key,
    deckLanguages: { readUnit: () => 'Next', translationOf: () => 'Volgende' },
    translationReview: { decorateRow() {} },
  });
  const languages = context.editorLanguages;
  Object.assign(languages, { target: 'nl', missing: () => false, same: () => false, rowStamp: () => '' });
  languages.fillRow(line, { kind: 'title', element: {} });
  assert.equal(field.value, 'typed by me');
  assert.equal(field.dataset.shown, '');
  field.value = ''; field.dataset.shown = '';   // (nothing typed: the translation shows, also in the field with the keyboard)
  languages.fillRow(line, { kind: 'title', element: {} });
  assert.equal(field.value, 'Volgende');
});

test('machine translation: formatting is put on words only, never into an address, code or a key', () => {
  const t = load(TRANSLATE);
  const slots = [{ kind: 'g', html: '<b>', close: '</b>' }];
  assert.equal(t.formattingOnPlain('Lisez <a href="https://example.com/guide">la doc</a> et le guide.', '<g1>guide</g1>', slots),
    'Lisez <a href="https://example.com/guide">la doc</a> et le <b>guide</b>.');
  assert.equal(t.formattingOnPlain('Tapez <kbd>guide</kbd> puis <!-- guide --> le guide.', '<g1>guide</g1>', slots),
    'Tapez <kbd>guide</kbd> puis <!-- guide --> le <b>guide</b>.');
  assert.equal(t.formattingOnPlain('Lisez <a href="/guide">la doc</a> et le manuel.', '<g1>guide</g1>', slots), null);
});

test('On-device AI: Try again on a language already downloaded ends the download line', async () => {
  let click;
  const fold = { addEventListener() {} }, tbody = {}, provider = {};
  const box = { querySelector: key => ({ tbody, '.ai-provider-box': provider, '.models-fold': fold })[key] || null, addEventListener(type, run) { if (type === 'click') click = run; }, isConnected: true };
  const grid = { querySelector: () => box };
  let signal, done = 0;
  const context = load(['openStatus'], {
    editorCanvas: { finishTyping() {} }, editor: { openDialog: () => ({ querySelector: () => grid }) }, ui: key => key, escapeHtml: text => String(text),
    editorLanguages: { originalCode: () => 'en', list: () => [], code: () => '' }, aiBaseLanguage: code => code, AI_LANGUAGES: [], LANGUAGE_NAMES: {}, AI_APIS: [{ id: 'translator', name: 'n' }],
    localAI: { panelHtml: () => '', bindPanel() {}, unbindPanel() {} },
    downloadWatch: { begin: () => ({ signal: 'watch-signal', progress() {}, done: () => done++, fail() {}, current: () => true }) },
    showToast() {}, aiFailedText: () => '',
  });
  const self = {
    downloads: {}, language: () => 'en', browser: () => ({}), drawPlain() {}, known: () => 'available', wantFor: () => ({}), globalOf: () => null, stateHtml: () => '', refresh() {},
    session: (api, language, want, hooks) => { signal = hooks.signal; return Promise.resolve({}); },
  };
  context.openStatus.call(self);
  const button = { dataset: { aiDownload: 'translator' } };
  click({ target: { closest: key => (key === '[data-ai-download]' ? button : null) } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(done, 1);
  assert.deepEqual(Object.keys(self.downloads), []);
  assert.equal(signal, 'watch-signal');
});

test('Translations: Try again of a failed run never translates into another language', () => {
  const calls = [], retry = {};
  const context = load(['downloadChanged', 'retryDownload'], {
    downloadWatch: { needsRetry: () => true, note: () => 'stuck' }, ui: key => key, machineTranslation: { stop: () => calls.push('stop') },
  });
  const run = { rows: [{ element: { isConnected: true } }], all: true, code: 'nl' };
  const self = { run, box: { querySelector: () => retry }, target: () => 'fr', statusOf: () => 'missing', tell: words => calls.push(words), translate: () => calls.push('translate') };
  context.downloadChanged.call(self, 'tr-edit-nl', run);
  context.retryDownload.call(self);
  assert.equal(retry.hidden, true);
  assert.deepEqual(calls, []);
  self.target = () => 'nl';
  context.downloadChanged.call(self, 'tr-edit-nl', run);
  context.retryDownload.call(self);
  assert.equal(retry.hidden, false);
  assert.deepEqual(calls, ['stuck', 'stop', 'translate']);
});

test('localAI.warm: the one slot is left alone while a request runs, and warmed after it', async () => {
  let free, loads = 0;
  const context = load([['warm', '17-editor-ai-local-answer.js']], { AbortController, aiStopped: () => new Error('stopped') });
  const self = {
    active: 1, generation: 0, warmKey: '', slotSystem: '', settle() {}, idle: () => new Promise(done => { free = done; }),
    ensure: () => { loads++; return Promise.resolve({}); }, restoreGuide: async () => true,
  };
  self.warm = context.warm;
  self.warm('GUIDE');
  assert.equal(loads, 0);
  assert.equal(self.warmJob, undefined, 'a request waiting for a warm-up never waits for this one');
  self.active = 0; free();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(loads, 1);
});

test('Translations: after an undo while rows are still drawn, the table is drawn again', () => {
  const context = load([['refresh', '17-editor-languages-3.js']], { machineTranslation: { job: null } });
  let rendered = 0;
  const old = [{ element: {} }], self = {
    building: {}, drawing: old, signature: 's', isOpen: () => true, rows: () => [{ element: {} }], signatureOf: () => 's', twinsSplit: () => false, render: () => rendered++,
    box: { querySelectorAll: () => [] }, renderProgress() {}, filterRows() {},
  };
  context.refresh.call(self);
  assert.equal(rendered, 1);
});

test('Translations: formatting typed in a heading row puts plain words on its title twin', () => {
  const stored = new Map();
  const context = load(['escapeHtml', 'translateDecode', 'editorLanguages'], {
    editor: { changedNodes: new Set(), edit: work => work() }, ui: key => key, frenchTypography: text => text, frenchTypographyHtml: text => text,
    deckLanguages: { readUnit: () => 'Next steps', translationOf: () => null },
  });
  const languages = context.editorLanguages;
  const heading = { kind: 'text', element: { isConnected: true } }, title = { kind: 'title', element: { isConnected: true } };
  Object.assign(languages, {
    target: 'nl', shownTranslation: () => null, withTwins: row => [row, row === heading ? title : heading],
    cleanHtml: html => html, sameHtml: () => false, store: (element, code, value) => { stored.set(element, value); return true; },
  });
  languages.commit(heading, '<b>Volgende</b> stappen &amp; meer', false);
  assert.equal(stored.get(title.element), 'Volgende stappen & meer');
  assert.equal(stored.get(heading.element), '<b>Volgende</b> stappen &amp; meer');
  languages.commit(title, '<b>Volgende</b> stap', false);
  assert.equal(stored.get(title.element), 'Volgende stap');
  assert.equal(stored.get(heading.element), '<b>Volgende</b> stap');
});

test('local model: a new file the browser cannot keep leaves the earlier one in place', async () => {
  const earlier = { name: 'granite.gguf' };
  const context = load([['choose', '17-editor-ai-local.js'], 'dropUnsaved', 'aiLocalModelName'], {
    AI_LOCAL: { store: 's' }, idbRun: () => Promise.reject(new Error('quota')), aiLocalFileKind: () => 'model', onDeviceAI: { changed() {} }, navigator: {},
  });
  const self = { files: { runtime: null, model: earlier }, init: async () => {}, db: async () => ({}), unload() {}, settle() {}, readName: async () => {}, forgetRuntime() {} };
  const result = await context.choose.call(self, [{ name: 'gemma.gguf', size: 1 }]);
  assert.equal(result.unsaved.length, 1);
  context.dropUnsaved.call(self, 'model');
  assert.equal(self.files.model, earlier);
  assert.equal(self.modelName, 'granite');
  for (const name of ['b.gguf', 'c.gguf']) await context.choose.call(self, [{ name, size: 1 }]);   // (two in a row that do not fit)
  context.dropUnsaved.call(self, 'model');
  assert.equal(self.files.model, earlier, 'the stored one is back, not the first that did not fit');
});
