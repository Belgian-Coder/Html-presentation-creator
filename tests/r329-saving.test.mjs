// Round 329: saving with an unreadable ASSETS block, Record a take (full storage, a start that fails), the microphone,
// phone votes after a language change, a web picture that arrives late, booth mode without slides.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const base = load(['parseJsonOr', 'hasOwn']);
const blocksOf = () => load([...DATA_BLOCK_PIECES], { parseJsonOr: base.parseJsonOr, document: parseDocument('') }).dataBlocks;

const BROKEN = '\n{ "broken": ,\n  "img/old.png": "data:old",\n  "img/logo.png": "data:logo"\n}\n';
const FILE = '<div id="deck" data-deck-id="deck-1"><div id="stage"><section class="scene" data-name="a"><img data-asset="img/old.png"></section></div>' +
  '<template id="slideTemplates"></template><script id="deckThemes">{}</script><script id="deckUiTexts">{}</script><script id="deckAssets">' + BROKEN + '</script></div>';
const assetsOf = html => /<script id="deckAssets">([\s\S]*?)<\/script>/.exec(html)[1];

/** A stand-in for imageSwaps with one swapped picture, as putInto writes it. */
const swaps = written => ({ swapped: new Map([['a#0', { dataUrl: 'data:new', fileName: 'new.png' }]]), writeInto(copy) {
  written.push(copy);
  const image = copy.getElementById('stage').querySelector('img');
  image.setAttribute('data-asset', 'img/new.png');
  return ['a#0'];
} });

test('Save a copy without the editor leaves a picture swap out when the ASSETS block cannot be read', () => {
  const written = [];
  const context = load(['applySlideSettingsTo', 'buildPresentationCopy'], {
    dataBlocks: blocksOf(), parseJsonOr: base.parseJsonOr, originalHtml: () => FILE, DOMParser: class { parseFromString(text) { return parseDocument(text); } },
    storage: { read: () => null }, CONFIG: { storageKeys: {} }, slideTexts: { writeInto() {} }, imageSwaps: swaps(written),
    applyGlobalSettingsTo() {}, applyCopyPolicy() {}, giveNewDeckId() {}, cloneWithEmptied: source => source.cloneNode(true), serializeDocument: copy => copy.outerHTML,
  });
  const html = context.buildPresentationCopy();
  assert.match(html, /data-asset="img\/old\.png"/);
  assert.equal(assetsOf(html), BROKEN);
});

test('the editor takes no picture swap into a model whose ASSETS block cannot be read', () => {
  const written = [], model = parseDocument(FILE), dataBlocks = blocksOf();
  dataBlocks.remember(model);
  const context = load(['takeBrowserSettings', 'swapMark', 'fingerprintOf', 'djb2'], {
    dataBlocks, storage: { read: () => null }, CONFIG: { storageKeys: {} }, editorRoutes: { routes: () => [], write() {} }, talkRoutes: {}, timePlan: {},
    slideTexts: { savedFor() { return this.saved(); }, saved: () => ({}), writeInto() {} }, imageSwaps: swaps(written), runSafely: (what, run) => run(),
  });
  context.takeBrowserSettings.call({ model, modelScenes: () => [] });
  assert.equal(written.length, 0);
});

test('a new presentation does not get the unreadable ASSETS block of the old one, the same file keeps it', () => {
  const dataBlocks = blocksOf();
  const context = load(['COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'isEmptyData', 'applyCopyPolicy', 'giveNewDeckId', 'NARRATION_LANGUAGE', 'narrationLanguagesOf', 'ASSET_ATTRIBUTES', 'ASSET_SELECTOR', 'escapeHtml', 'assetRefsOf', 'pruneAssetsOf',
    'fontNamesIn', 'usedFontFaces', 'effectNamesIn', 'dropUnusedEffectCss', 'readAssetsOf', 'assetLines', 'assetsBlockText', 'writeAssetsOf', 'salvageJsonLines', 'keepNewFilesOf', 'buildCopy', 'bakedLanguageOf', 'openLanguageOf', 'finishCopy', 'serialize'], {
    parseJsonOr: base.parseJsonOr, hasOwn: base.hasOwn, dataBlocks, document: parseDocument(''), Node: { TEXT_NODE: 3 }, DECK_ID: 'deck-1', Date, Math,
    root: {}, getComputedStyle: () => ({ getPropertyValue: () => '' }), copyThemeOnly: { on: () => false }, rehearsalAudio: { keptNamesOf: () => [] },
    applyGlobalSettingsTo() {}, renumberSlideBanners() {}, editorRoutes: { writeIds() {} }, editorLanguages: { code: () => '', bake() {} },
    runSafely: (what, run) => run(), cloneWithEmptied: source => source.cloneNode(true), serializeDocument: copy => copy.outerHTML, markedPart: () => /(?!)/,
  });
  const model = parseDocument(FILE);
  dataBlocks.remember(model);
  const editor = { model, browserSettingsInto: () => null, buildCopy: context.buildCopy, finishCopy: context.finishCopy, bakedLanguageOf: context.bakedLanguageOf, openLanguageOf: context.openLanguageOf };
  assert.equal(assetsOf(context.serialize.call(editor, {})), BROKEN);
  const fresh = context.serialize.call(editor, { newDeck: true, reshape: copy => { copy.getElementById('stage').querySelector('img').setAttribute('data-asset', 'img/logo.png'); } });
  assert.ok(!fresh.includes('img/old.png'));
  assert.ok(!fresh.includes('broken'));
  assert.ok(fresh.includes('data:logo'), 'a file the new slides use comes along');
});

/** A first recording of three pieces, the third not stored (the browser's storage is full). */
async function fullStorageTake() {
  const notes = [], toasts = [], forgotten = [];
  const context = load([['finish', '20e-editor-take.js'], ['saveChunk', '20e-editor-take-store.js'], ['journal', '20e-editor-take-store.js']], {
    Blob, performance, deck: { classList: { remove() {} } }, document: {}, clearInterval() {}, ui: key => key, showToast: text => toasts.push(text),
  });
  let now = 0;
  const recorder = {
    stores: true, storeIsOld: false, segments: [], blobs: new Map(), leftInStore: [], saveChunk: context.saveChunk, journal: context.journal,
    async ask(mode, make, storeName) {
      let row;
      make({ put: value => { row = value; } });
      if (storeName === 'chunks') return row.seq < 2 ? { value: 1 } : null;
      notes.push(row);
      return { value: 1 };
    },
    async forget(ids) { forgotten.push(...ids); },
    showList() {},
    stopCaptions() {},
    beforeFlush: () => false,
    dropMark() {},
    passed: () => now,
    removeBar() {},
  };
  const current = { segment: { id: 's', ms: 3000, cues: [], mime: 'video/webm', partial: true }, cut: null, chunks: [], seq: 0, writes: Promise.resolve(), started: performance.now() };
  for (let n = 0; n < 3; n++) { now = (n + 1) * 1000; recorder.saveChunk(current, new Blob(['x'])); }
  await context.finish.call(recorder, current);
  return { recorder, notes, toasts, forgotten };
}

test('a first take that the storage cannot hold says so, keeps every stored piece and notes only what is stored', async () => {
  const { recorder, notes, toasts, forgotten } = await fullStorageTake();
  assert.deepEqual(toasts, ['take.notKept']);
  assert.equal(forgotten.length, 0);
  assert.equal(recorder.storeIsOld, true, 'the list says the take is in this tab only, and a retake leaves the store as it is');
  assert.equal(notes.at(-1).partial, true);
  assert.equal(notes.at(-1).ms, 2000);
  assert.equal(recorder.segments[0].ms, 3000, 'this tab has the whole take');
  assert.equal(recorder.blobs.get('s').size, 3);
});

test('the take list says "this tab only" once the store does not hold the take', () => {
  const words = [];
  const context = load([['showList', '20e-editor-take.js']], {
    takeJoinPlan: () => ({ slides: [], total: 0 }), scenes: [], formatMinutesSeconds: () => '0:00', ui: key => key, document: { createElement: () => ({}) },
  });
  context.showList.call({ segments: [], stores: true, storeIsOld: true, showCard: (title, note) => words.push(note) });
  assert.deepEqual(words, ['take.listNoteMemory']);
});

test('a first recording that does not start lets go of the share, the microphone and the camera', () => {
  const context = load([['notStarted', '20e-editor-take.js']], {}), calls = [];
  const self = { release: () => calls.push('release'), showStart: () => calls.push('start'), showList: () => calls.push('list') };
  context.notStarted.call(self, 'take.failed', '', null);
  assert.deepEqual(calls, ['release', 'start']);
});

test('a new share stops the tracks of the share it replaces', async () => {
  const stopped = [];
  const context = load([['record', '20e-editor-take.js']], { videoIsTab: () => true, videoRecorder: { narrow: async () => 'tab' }, canRecordSound: () => false, videoMimeChoice: () => null, MediaRecorder: {} });
  const self = { display: { getTracks: () => [{ stop: () => stopped.push('old') }] }, mixer: null, mic: null, corner: '', options: {}, mixed: () => null, notStarted() {} };
  await context.record.call(self, { getVideoTracks: () => [{ addEventListener() {} }] }, 0, 1080, null);
  assert.deepEqual(stopped, ['old']);
});

test('a microphone test whose window closed while the browser asked lets the microphone go', async () => {
  const released = [], listened = [];
  let answer, asked = false;
  const context = load([['toggleTest', '16-microphone.js']], { releaseMicrophone: stream => stream && released.push(stream), listenToLevel: () => { listened.push(1); return () => {}; }, liveCaptions: { on: true }, ui: key => key, setTimeout: () => 0 });
  let hidden = false;
  const box = { isConnected: true, closest: () => (hidden ? {} : null), querySelector: () => null };
  const self = { test: null, renderPickers() {}, preview() {}, list: async () => {}, open: () => new Promise(done => { answer = done; asked = true; }), stopTest() { this.test = null; }, listenOnce() {} };
  const running = context.toggleTest.call(self, box);
  await until(() => asked);
  hidden = true;   // (Settings closed: its panel is hidden, not removed)
  answer('stream');
  await running;
  assert.deepEqual(released, ['stream']);
  assert.equal(listened.length, 0);
  assert.equal(self.test, null);
});

test('a slower, older microphone switch never replaces a newer one', async () => {
  const released = [], answers = [];
  const context = load([['switched', '16-microphone.js']], { releaseMicrophone: raw => released.push(raw), liveCaptions: { useMicrophone() {} } });
  const entry = { raw: 'a', source: { disconnect() {} }, destination: {}, context: { createMediaStreamSource: () => ({ connect() {} }) } };
  const self = { live: new Map([['mix', entry]]), test: null, switches: 0, open: () => new Promise(done => answers.push(done)) };
  const first = context.switched.call(self), second = context.switched.call(self);
  answers[1]('c');
  await second;
  answers[0]('b');
  await first;
  assert.equal(entry.raw, 'c');
  assert.deepEqual(released, ['a', 'b']);
});

/** A poll slide with these labels; `counts` are the votes the + and − buttons change. */
function poll(labels) {
  const counts = labels.map(() => 0);
  const rows = labels.map((label, i) => ({
    querySelector: selector => (selector === '.poll-label' ? label : { click: () => { counts[i] += selector.includes('"-1"') ? -1 : 1; } }),
  }));
  return { counts, scene: { dataset: { name: 'q' }, querySelectorAll: () => rows } };
}

/** The phone's vote methods with `kept` as this browser's storage. */
function phone(kept, code = 'en') {
  const context = load(['picks', 'keepPick', 'restoreVote', 'castVote'], {
    storage: { read: () => kept.value, write: (key, value) => { kept.value = value; } }, CONFIG: { storageKeys: {} }, readingText: { text: node => node }, deckLanguages: { code, originalCode: 'en' },
  });
  return { votes: new Map(), picks: context.picks, keepPick: context.keepPick, restoreVote: context.restoreVote, castVote: context.castVote };
}

test('a vote given in one language is still this phone\'s vote in another', () => {
  const kept = {}, english = poll(['Slides', 'Demo']);
  phone(kept).castVote(english.scene, 'Demo');
  assert.equal(plain(kept.value).poll.q, 'Demo', 'the released version still reads the answer');
  const dutch = poll(['Dia\'s', 'Proef']), after = phone(kept, 'nl');
  after.restoreVote(dutch.scene);
  assert.deepEqual(dutch.counts, [0, 1], 'the same row is this phone\'s vote again');
  after.castVote(dutch.scene, 'Dia\'s');
  assert.deepEqual(dutch.counts, [1, 0], 'one vote, moved');
  const slide = poll(['Slides', 'Demo']);
  phone({ value: { poll: { q: 'Demo' }, quiz: {} } }).restoreVote(slide.scene);
  assert.deepEqual(slide.counts, [0, 1], 'a vote the released version kept (the answer only) is still understood');
});

test('a web picture goes on the slide it was chosen for, once, also after a new search', async () => {
  const inserted = [], went = [];
  let finish, selected = 'first';
  const context = load([['pick', '19b-web-pictures.js']], {
    isOffline: () => false, ui: key => key, editor: { get selected() { return { getAttribute: () => selected }; }, whenModelFree: async () => true, closeDialog() {} },
    editorCanvas: { backForImport: name => { went.push(name); return true; }, importLost() {} },
  });
  const results = { busy: null, isConnected: false, getAttribute() { return this.busy; }, setAttribute() { this.busy = 'true'; }, removeAttribute() { this.busy = null; } };
  const self = { round: 0, downloading: false, download: () => new Promise(done => { finish = done; }), insert: item => inserted.push(item.title) };
  const first = context.pick.call(self, { title: 'one' }, results, {});
  const firstDone = finish;
  self.round++; results.busy = null;   // (a new search clears the busy mark)
  selected = 'second';
  const second = context.pick.call(self, { title: 'two' }, results, {});
  if (finish !== firstDone) finish({});
  firstDone({});
  await Promise.all([first, second]);
  assert.deepEqual(inserted, ['one']);
  assert.deepEqual(went, ['first']);
});

test('booth mode does not start on a file without slides', () => {
  const context = load([['start', '16-booth-captions.js']], { sync: {}, editorIsOpen: () => false, scenes: [], narratedPlay: {}, performance, deck: { classList: { add() {} } }, settingsPanel: { close() {} }, controlTips: { hide() {} }, showToast() {}, ui: key => key });
  const self = { on: false, kiosk: false, renderKiosk() {}, planNext() {} };
  context.start.call(self);
  assert.equal(self.on, false);
});
