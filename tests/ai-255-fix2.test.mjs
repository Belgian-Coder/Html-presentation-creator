// Round 255, fixer 2: the model download (no ETag is not the pinned one, empty answers end the download, the chunks read in one transaction, a file the
// browser did not keep is not "In this browser"), the local model's one slot (what it holds is known only after an answer; a warm-up ends before a request),
// Notes for every slide (a slide that fails alone is skipped, a model that cannot go on stops the run), the download question (the card has the keyboard),
// the AI panel's one scroller, the large review window, the On-device AI window's plain line and the AI menu's pictures and reasons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, readRepo, uiText, plain } from './helpers.mjs';

test('aiDlVerdict: an answer without an ETag is not the pinned file (round 255)', () => {
  const r = load(['aiDlEtag', 'aiDlVerdict']), range = 'bytes 0-99/100';
  assert.equal(r.aiDlVerdict({ status: 206, range, etag: '' }, 0, 100, '', 'abc'), 'changed');
  assert.equal(r.aiDlVerdict({ status: 200, length: '100', etag: null }, 0, 100, '', 'abc'), 'changed');
  assert.equal(r.aiDlVerdict({ status: 206, range, etag: '"abc"' }, 0, 100, '', 'abc'), 'ok');
  assert.equal(r.aiDlVerdict({ status: 206, range, etag: '' }, 0, 100, ''), 'ok', 'a model without a pinned ETag (a stand-in file) is checked by size');
});

/** A chunk store in memory and an idbRun that runs on it as the real one does: the work's last request's result, and the reads in one call. */
function memoryStores() {
  const chunks = new Map(), jobs = new Map(), calls = [];
  const inRange = (map, range) => [...map.keys()].filter(key => !range || (key > range.low && key < range.high)).sort();
  const request = value => ({ result: value });
  const stores = {
    chunks: { getAllKeys: range => request(inRange(chunks, range)), getAll: range => request(inRange(chunks, range).map(key => chunks.get(key))), put: (value, key) => { chunks.set(key, value); return request(key); }, delete: range => request(inRange(chunks, range).forEach(key => chunks.delete(key))) },
    jobs: { get: key => request(jobs.get(key)), put: (value, key) => { jobs.set(key, value); return request(key); }, delete: key => request(jobs.delete(key)) },
  };
  const idbRun = (db, names, mode, work) => { calls.push([].concat(names).join('+') + ' ' + mode); const made = work(...[].concat(names).map(name => stores[name])); return Promise.resolve(made && made.result); };
  return { chunks, jobs, calls, idbRun };
}

test('aiDlChunks: the keys and the blobs of a model in ONE read transaction (Carbon)', async () => {
  const m = memoryStores();
  m.chunks.set('g 000000', new Blob(['ab'])); m.chunks.set('g 000001', new Blob(['cd'])); m.chunks.set('x 000000', new Blob(['zz']));
  const r = load(['aiDlChunks'], { idbRun: m.idbRun, IDBKeyRange: { bound: (low, high) => ({ low, high }) } });
  const { keys, blobs } = await r.aiDlChunks({}, 'g');
  assert.deepEqual([...keys], ['g 000000', 'g 000001']);
  assert.equal(blobs.length, 2);
  assert.deepEqual(m.calls, ['chunks readonly'], 'one transaction');
  assert.match(readRepo('src/js/17-editor-ai-download.js'), /this\.reading = this\.db\(\)\.then\(db => aiDlChunks\(db, ''\)\)/);
});

test('fetchModel: answers that bring no byte end the download after a few tries, with Resume (Astra: an empty 206 asked forever)', async () => {
  const m = memoryStores();
  let asked = 0;
  const fetchOnline = () => { asked++; return Promise.resolve(new Response(new Uint8Array(0), { status: 206, headers: { 'Content-Range': 'bytes 0-15/16', ETag: '"p"' } })); };
  const f = load(['AI_DL', 'AI_DL_EMPTY_TRIES', 'aiDlChunks', 'aiDlKey', 'aiDlKept', 'aiDlEtag', 'aiDlVerdict', 'aiDlError', 'fetchModel'], { IDBKeyRange: { bound: (low, high) => ({ low, high }) }, idbRun: m.idbRun, fetchOnline, Blob, Response });
  const host = { sources: f.AI_DL, db: async () => ({}), tick() {}, async discard() {} };
  await assert.rejects(f.fetchModel.call(host, { id: 'g', url: 'https://example.test/g.gguf', size: 16, etag: 'p' }, { stop: { signal: null }, done: 0, from: 0 }, 0), error => error.kind === 'empty');
  assert.equal(asked, f.AI_DL_EMPTY_TRIES);
  assert.ok(uiText('ai.dlEmpty') && /\{verb\}/.test(uiText('ai.dlEmpty')), 'the reason names the button to press');
});

test('a full response on Resume keeps the same ETag with the replacement chunks', async () => {
  const m = memoryStores();
  m.jobs.set('g', { etag: 'p', size: 4 });
  m.chunks.set('g 000000', new Blob(['ab']));
  const { modelDownload: dl } = load(['AI_DL', 'AI_DL_EMPTY_TRIES', 'aiDlChunks', 'aiDlKey', 'aiDlKept', 'aiDlEtag', 'aiDlVerdict', 'aiDlError', 'modelDownload'], {
    IDBKeyRange: { bound: (low, high) => ({ low, high }) }, idbRun: m.idbRun, Blob,
    fetchOnline: async () => new Response('abcd', { headers: { ETag: 'p' } }),
  });
  dl.db = async () => ({});
  dl.tick = () => {};
  await dl.fetchModel({ id: 'g', size: 4, etag: 'p' }, { stop: new AbortController() }, 0);
  assert.equal(await m.chunks.get('g 000000').text(), 'abcd');
  assert.deepEqual(plain(m.jobs.get('g')), { etag: 'p', size: 4 });
});

test('Forget during runtime assembly prevents the late file from being saved', async () => {
  let saved = false;
  const localAI = { init() {}, files: {}, choose() { saved = true; return { unsaved: [] }; } };
  const { modelDownload: dl } = load(['AI_DL', 'aiDlModel', 'modelDownload'], {
    localAI, AbortController, DOMException, document: { querySelector: () => null }, ui: String, isOffline: () => false,
  });
  const ready = Promise.withResolvers(), pack = Promise.withResolvers();
  Object.assign(dl, { init() {}, redraw() {}, checkSpace() {}, say() {}, discard: async () => true,
    runtimePack() { ready.resolve(); return pack.promise; } });
  const download = dl.start('runtime');
  await ready.promise;
  const forget = dl.discardAll();
  pack.resolve({});
  await Promise.all([download, forget]);
  assert.equal(saved, false);
});

test('the download: a file the browser could not keep is let go from memory (Neon: "In this browser" for a file not kept)', () => {
  const source = readRepo('src/js/17-editor-ai-download.js');
  assert.match(source, /if \(result\.unsaved\.length\) \{ localAI\.dropUnsaved\('model'\); throw aiDlError\('unsaved'\); \}/);
  assert.match(source, /if \(result\.unsaved\.length\) \{ localAI\.dropUnsaved\('runtime'\); throw aiDlError\('unsaved'\); \}/);
  const files = { model: { name: 'm.gguf' }, runtime: { name: 'r.js' } }, said = [];
  const self = { files, unload() { said.push('unload'); }, forgetRuntime() { said.push('runtime'); }, settle() { said.push('settle'); }, modelName: 'M', ownName: 'M' };
  const r = load(['dropUnsaved'], { onDeviceAI: { changed() { said.push('changed'); } } });
  r.dropUnsaved.call(self, 'model');
  assert.equal(files.model, null);
  assert.ok(files.runtime, 'the other file stays');
  assert.ok(said.includes('changed'));
});

test('localAI.answer: what the one slot holds is known only after a whole answer (Neon)', async () => {
  const r = load(['AI_LOCAL', 'aiStopped', ['answer', '17-editor-ai-local-answer.js']], { ui: key => key, DOMException, AbortController, setTimeout, clearTimeout });
  const messages = [{ role: 'system', content: 'GUIDE' }, { role: 'user', content: 'hi' }];
  const self = { slotSystem: 'OLD' };
  const failing = { createChatCompletion: async () => { throw new Error('worker'); } };
  await assert.rejects(r.answer.call(self, failing, { messages }));
  assert.equal(self.slotSystem, '', 'after a failure the slot is not known to hold the guide');
  const working = { createChatCompletion: async () => (async function* () { yield { choices: [{ delta: { content: '{}' } }] }; })() };
  assert.equal(await r.answer.call(self, working, { messages }), '{}');
  assert.equal(self.slotSystem, 'GUIDE');
});

test('localAI.clearWarm: a warm-up of the same guide is waited for; one of another prompt is called off first (Neon: two requests on slot 0)', async () => {
  const r = load(['clearWarm']);
  let finish, aborted = false;
  const self = { warmKey: 'GUIDE', warmStop: { abort() { aborted = true; finish(); } } };
  self.warmJob = new Promise(done => { finish = done; });
  await r.clearWarm.call(self, { messages: [{ role: 'system', content: 'OTHER' }] });
  assert.ok(aborted, 'another prompt: the warm-up is called off and its end awaited');
  aborted = false;
  let ended = false;
  self.warmJob = new Promise(done => setTimeout(() => { ended = true; done(); }, 5));
  await r.clearWarm.call(self, { messages: [{ role: 'system', content: 'GUIDE' }] });
  assert.ok(ended && !aborted, 'the same guide: waited for, not called off');
  const source = readRepo('src/js/17-editor-ai-local-answer.js');
  assert.match(source, /await this\.clearWarm\(request\);\n\s+let wllama = await this\.ensure\(\);/);
});

test('aiNotesDeck.askOne: a slide that fails alone gives null; a model that cannot go on throws; the browser\'s model gets 90 s a slide (Neon)', async () => {
  const r = load(['askOne', 'aiSlideLimit'], { AbortSignal, runSafely: (name, work) => work() });
  const host = { notesIn: answer => (answer ? { type: 'setNotes', text: answer } : null) };
  const signal = new AbortController().signal;
  const base = error => ({ session: { prompt: async () => { throw error; }, destroy() {} } });
  assert.equal(await r.askOne.call(host, base(Object.assign(new Error('t'), { name: 'TimeoutError' })), 'p', {}, signal, '', [], 'builtin'), null);
  assert.equal(await r.askOne.call(host, base(Object.assign(new Error('q'), { name: 'QuotaExceededError' })), 'p', {}, signal, '', [], 'local'), null);
  await assert.rejects(r.askOne.call(host, base(new Error('The model could not load')), 'p', {}, signal, '', [], 'local'), /could not load/);
  const source = readRepo('src/js/17-editor-ai-notes-deck.js');
  assert.match(source, /provider === 'builtin' && typeof AbortSignal\.any === 'function' && typeof AbortSignal\.timeout === 'function' \? AbortSignal\.any\(\[signal, AbortSignal\.timeout\(90000\)\]\)/);
  assert.match(source, /if \(failed && !actions\.length\) throw failed;/);
});

test('the download question: the card has the keyboard, never Download (Fable F1); the panel is one scroller before the first question (F12)', () => {
  const panel = readRepo('src/js/17-editor-ai-assistant-panel.js') + readRepo('src/js/17-editor-ai-assistant-open.js');
  assert.match(panel, /ask\.focus\(\{ preventScroll: true \}\);/);
  assert.ok(!/yes\.focus\(/.test(panel), 'Download never gets the keyboard by itself');
  assert.match(panel, /panel\.className = 'editor-assistant is-fresh';/);
  const css = readRepo('src/css/editor-ai.css');
  assert.match(css, /\.editor-assistant\.is-fresh \.ai-body \{ flex: none; overflow: visible; min-height: 0; \}/);
  assert.match(readRepo('src/js/17-editor-ai-assistant-check.js'), /box\.classList\.remove\('is-fresh'\)/);
});

test('the large review window: rows grouped by chapter in the order of the deck (Opus O6)', () => {
  const scene = (name, title) => ({ name, getAttribute: key => (key === 'data-title' ? title : key === 'data-name' ? name : null), closest: () => null });
  const scenes = [scene('a', 'Welcome'), scene('b', 'Welcome'), scene('c', 'Numbers')];
  const r = load(['groupsOf', 'sceneOf'], { editor: { modelScenes: () => scenes }, editorLanguages: { headingOf: () => '' }, ui: key => key, aiAssistant: { sceneNamed: name => scenes.find(each => each.name === name) } });
  const host = { sceneOf: r.sceneOf };
  const rows = ['c', 'a', 'b'].map(name => ({ action: { slide: name }, targets: [] }));
  const groups = r.groupsOf.call(host, rows, { scene: null });
  assert.deepEqual(plain(groups.map(group => [group.title, group.items.map(item => item.at)])), [['Welcome', [1, 2]], ['Numbers', [0]]]);
  for (const key of ['ai.sheetOpen', 'ai.sheetTitle', 'ai.sheetIntro', 'ai.sheetTickAll', 'ai.sheetUntickAll', 'ai.sheetCount', 'ai.sheetSlide', 'ai.sheetNoSlide', 'ai.whyFold', 'ai.logFold']) assert.ok(uiText(key), key);
  assert.match(readRepo('src/js/17-editor-ai-review-sheet.js'), /editor\.closeDialog\(\);\n\s+aiAssistant\.apply\(\);/, 'Apply is the panel\'s Apply: one undo step');
});

test('the On-device AI window: one plain line and one action, the API table in a closed fold, the × only (Opus O12); the AI menu has pictures and a reason per greyed row (O13)', () => {
  const win = readRepo('src/js/17-editor-ai-window.js');
  assert.match(win, /editor\.openDialog\(ui\('ai\.statusTitle'\), \{ icon: 'star', close: true, medium: true \}\)/);
  assert.match(win, /<details class="ai-api-fold ai-builtin-part"><summary>/);
  for (const key of ['ai.apiDetails', 'ai.plainReady', 'ai.plainDownload', 'ai.plainUnavailable', 'ai.plainNone', 'menu.noteSelectImage']) assert.ok(uiText(key), key);
  const menu = readRepo('src/js/20c-commands-menubar.js');
  assert.match(menu, /this\.aiRows && AI_ROW_ICONS\[row\] \? uiIcon\(AI_ROW_ICONS\[row\]\)/);
  assert.match(readRepo('src/js/20c-commands-ai.js'), /const AI_ROW_ICONS = \{ 'ai-assistant': 'star'/);
});

test('keepGuide: a guide read on the other device of the same model stays (Sol: a reopened session read the guide again after a GPU/CPU switch)', async () => {
  const store = new Map([['guide m.gguf 9 4 gpu 8192 1 aa', { at: 5 }], ['guide m.gguf 9 4 gpu 8192 1 bb', { at: 4 }], ['guide m.gguf 9 4 gpu 8192 1 cc', { at: 3 }], ['guide other.gguf 7 4 cpu 8192 1 dd', { at: 9 }], ['guide m.gguf 9 4 cpu 8192 1 ee', { at: 1 }]]);
  const objectStore = {
    getAll: () => { const request = {}; queueMicrotask(() => { request.result = [...store.values()]; }); return request; },
    getAllKeys: () => { const request = {}; queueMicrotask(() => { request.result = [...store.keys()]; request.onsuccess && request.onsuccess(); }); return request; },
    delete: key => store.delete(key), put: (value, key) => { store.set(key, value); return {}; },
  };
  const idbRun = (db, name, mode, work) => new Promise(done => { work(objectStore); setTimeout(done, 5); });
  const r = load(['AI_LOCAL', 'keepGuide'], { idbRun, IDBKeyRange: { bound: () => null }, Blob, Date });
  const self = { db: async () => ({}), guideKey: () => 'guide m.gguf 9 4 cpu 8192 1 ff' };
  await r.keepGuide.call(self, { saveSlotState: async () => new Uint8Array(4) }, 'GUIDE');
  assert.deepEqual([...store.keys()].sort(), ['guide m.gguf 9 4 cpu 8192 1 ee', 'guide m.gguf 9 4 cpu 8192 1 ff', 'guide m.gguf 9 4 gpu 8192 1 aa', 'guide m.gguf 9 4 gpu 8192 1 bb'],
    'the two last of each device stay; another model\'s guide and the third GPU one go');
});
