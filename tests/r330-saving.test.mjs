// Round 330: an unreadable ASSETS block (swaps, new pictures), New presentation from damaged blocks, a first take in a full
// browser, a web picture that fails after a newer search.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const base = load(['parseJsonOr', 'hasOwn']);
const blocksOf = (document = parseDocument('')) => load([...DATA_BLOCK_PIECES], { parseJsonOr: base.parseJsonOr, document }).dataBlocks;

const BROKEN = '\n{ "broken": ,\n  "img/old.png": "data:old",\n  "img/logo.png": "data:logo"\n}\n';
const fileWith = (themes, assets) => '<div id="deck" data-deck-id="deck-1"><div id="stage"><section class="scene" data-name="a"><img data-asset="img/old.png"></section></div>' +
  '<template id="slideTemplates"></template><script id="deckThemes">' + themes + '</script><script id="deckUiTexts">{}</script><script id="deckAssets">' + assets + '</script></div>';
const blockOf = (html, id) => new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>').exec(html)[1];

/** The editor's serialize on `file`; `change` edits the model after it was opened. */
function saver(file, change, globals = () => {}, rehearsalAudio = { keptNamesOf: () => [] }) {
  const dataBlocks = blocksOf();
  const names = ['COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'isEmptyData', 'applyCopyPolicy', 'giveNewDeckId', 'NARRATION_LANGUAGE', 'narrationLanguagesOf', 'ASSET_ATTRIBUTES', 'ASSET_SELECTOR', 'escapeHtml', 'assetRefsOf', 'pruneAssetsOf',
    'fontNamesIn', 'usedFontFaces', 'effectNamesIn', 'dropUnusedEffectCss', 'readAssetsOf', 'assetLines', 'assetsBlockText', 'writeAssetsOf', 'buildCopy', 'bakedLanguageOf', 'openLanguageOf', 'finishCopy', 'serialize'];
  if (readFileSync(new URL('../src/js/15-images.js', import.meta.url), 'utf8').includes('function keepNewFilesOf(')) names.push('salvageJsonLines', 'keepNewFilesOf');   // (so the old code fails on the check, not on the load)
  const context = load(names, {
    parseJsonOr: base.parseJsonOr, hasOwn: base.hasOwn, dataBlocks, document: parseDocument(''), Node: { TEXT_NODE: 3 }, DECK_ID: 'deck-1', Date, Math,
    root: {}, getComputedStyle: () => ({ getPropertyValue: () => '' }), copyThemeOnly: { on: () => false }, rehearsalAudio,
    applyGlobalSettingsTo: globals, renumberSlideBanners() {}, editorRoutes: { writeIds() {} }, editorLanguages: { code: () => '', bake() {} },
    runSafely: (what, run) => run(), cloneWithEmptied: source => source.cloneNode(true), serializeDocument: copy => copy.outerHTML, markedPart: () => /(?!)/,
  });
  const model = parseDocument(file);
  dataBlocks.remember(model);
  change(model, context);
  const editor = { model, browserSettingsInto: () => null, buildCopy: context.buildCopy, finishCopy: context.finishCopy, bakedLanguageOf: context.bakedLanguageOf, openLanguageOf: context.openLanguageOf };
  return options => context.serialize.call(editor, options);
}

test('a picture added to a file with an unreadable ASSETS block is in the saved file, and the block stays as it was', () => {
  const save = saver(fileWith('{}', BROKEN), (model, context) => {
    const assets = context.readAssetsOf(model);
    assets['img/a-new.png'] = 'data:image/png;base64,NEW';
    assets['img/back.png'] = 'data:image/png;base64,BACK';
    context.writeAssetsOf(model, assets);
    model.getElementById('stage').querySelector('img').setAttribute('data-asset', 'img/a-new.png');
    model.getElementById('stage').querySelector('section').setAttribute('data-asset-background', 'img/back.png');
  });
  const html = save({});
  assert.equal(blockOf(html, 'deckAssets'), BROKEN);
  assert.match(html, /<img src="data:image\/png;base64,NEW">/);
  assert.match(html, /data-asset-background="data:image\/png;base64,BACK"/);
});

test('a picture the unreadable block still holds keeps its name', () => {
  const html = saver(fileWith('{}', BROKEN), () => {})({});
  assert.match(html, /data-asset="img\/old\.png"/);
});

test('a new presentation gets the themes written for it, not the damaged block of the old one', () => {
  const save = saver(fileWith('{ broken', '{}'), () => {}, copy => { copy.getElementById('deckThemes').textContent = '{"active":"Night"}'; });
  assert.equal(blockOf(save({ newDeck: true, reshape: () => {} }), 'deckThemes'), '{"active":"Night"}');
  assert.equal(blockOf(save({}), 'deckThemes'), '{ broken', 'the same file keeps its own text');
});

/** takeBrowserSettings with one swapped picture on a model whose ASSETS block is `assets`. */
function taken(assets) {
  const model = parseDocument(fileWith('{}', assets)), dataBlocks = blocksOf();
  dataBlocks.remember(model);
  const context = load(['takeBrowserSettings', 'swapMark', 'fingerprintOf', 'djb2'], {
    dataBlocks, storage: { read: () => null }, CONFIG: { storageKeys: {} }, editorRoutes: { routes: () => [], write() {} }, talkRoutes: {}, timePlan: {},
    slideTexts: { savedFor() { return this.saved(); }, saved: () => ({}), writeInto() {} }, imageSwaps: { swapped: new Map([['a#0', { dataUrl: 'data:new', fileName: 'new.png' }]]), writeInto: () => ['a#0'] },
  });
  const editor = { model, modelScenes: () => [] };
  context.takeBrowserSettings.call(editor);
  return Object.keys(editor.applied.swaps);
}

test('a swap that was not written is not marked as taken', () => {
  assert.deepEqual(taken(BROKEN), []);
  assert.deepEqual(taken('{}'), ['a#0']);
});

/** finishSaveAfterReload after a save that landed, the reloaded file's ASSETS block being `assets`: true when the swaps were cleared. */
async function clearedAfterSave(assets) {
  const model = parseDocument(fileWith('{}', assets)), dataBlocks = blocksOf(model);
  let cleared = false;
  const context = load([['finishSaveAfterReload', '17-editor-save-transaction.js']], {
    dataBlocks, hasEditor: () => true, deck: { getAttribute: () => 'stamp' }, sessionStorage: { setItem() {}, removeItem() {} }, SESSION_KEYS: {},
    CONFIG: { storageKeys: {} }, storage: { write() {} }, talkRoutes: { list: [] }, DECK_ID: 'deck-1', editorLanguages: {}, editorTalkView: {},
    editor: { model, open: async () => {} }, restoreEditorPlace() {}, imageSwaps: { clearStore: async () => { cleared = true; } },
    whenIdle() {}, editorVersions: { keepLater() {} }, savedPill() {}, editorHeldImports: { afterReload: () => '' }, colorSettings: { auto: () => false },
  });
  await context.finishSaveAfterReload({ savedAt: 'stamp' });
  return cleared;
}

test('after a save the swaps stay in this browser when the ASSETS block cannot be read', async () => {
  assert.equal(await clearedAfterSave(BROKEN), false);
  assert.equal(await clearedAfterSave('{}'), true);
});

/** A recording of three pieces in a store that refuses the pieces `full(seq)` names; `stop`: finish it, else the tab closes. */
async function recording(full, stop = true, retakes) {
  const notes = new Map(), pieces = [];
  const context = load([['finish', '20e-editor-take.js'], ['saveChunk', '20e-editor-take-store.js'], ['journal', '20e-editor-take-store.js'], ['forget', '20e-editor-take-store.js']], {
    Blob, performance, deck: { classList: { remove() {} } }, document: {}, clearInterval() {}, ui: key => key, showToast() {}, IDBKeyRange: { bound: low => ({ low }) },
  });
  let now = 0;
  const recorder = {
    stores: true, storeIsOld: false, segments: [], blobs: new Map(), leftInStore: [], saveChunk: context.saveChunk, journal: context.journal, forget: context.forget,
    async ask(mode, make, storeName) {
      let answer = { value: 1 };
      if (Array.isArray(storeName)) { make({ delete: key => notes.delete(key) }, { delete: () => { pieces.length = 0; } }); return answer; }   // (forget: notes and video in one transaction)
      make({
        put: row => { if (storeName !== 'chunks') notes.set(row.id, row); else if (full(row.seq)) answer = null; else pieces.push(row.seq); },
        delete: key => { if (storeName === 'chunks') pieces.length = 0; else notes.delete(key); },
      });
      return answer;
    },
    showList() {},
    stopCaptions() {},
    beforeFlush: () => false,
    dropMark() {},
    passed: () => now,
    removeBar() {},
  };
  const current = { segment: Object.assign({ id: 's', ms: 0, cues: [], mime: 'video/webm', partial: true }, retakes ? { retakes } : {}), cut: null, chunks: [], seq: 0, writes: Promise.resolve(), started: performance.now() - 3000 };
  for (let n = 0; n < 3; n++) { now = (n + 1) * 1000; recorder.saveChunk(current, new Blob(['x'])); }
  if (stop) await context.finish.call(recorder, current); else await current.writes;
  return { recorder, notes, pieces };
}

test('a first take whose first piece did not fit leaves nothing in the store and stays in this tab', async () => {
  const { recorder, notes, pieces } = await recording(seq => seq === 0);
  assert.equal(notes.size, 0);
  assert.equal(pieces.length, 0);
  assert.equal(recorder.blobs.get('s').size, 3);
  assert.equal(recorder.segments.length, 1);
  const left = await recording(seq => seq === 0, false);
  assert.equal(left.notes.size, 0, 'also when the tab closes while recording');
});

test('no piece is stored after a gap, and the note counts only the pieces before it', async () => {
  const { notes, pieces } = await recording(seq => seq === 1, false);
  assert.deepEqual(pieces, [0]);
  assert.equal(notes.get('s').ms, 1000);
});

test('a retake that stops fitting leaves the old take alone, also when the tab closes', async () => {
  const { notes, pieces } = await recording(seq => seq === 1, false, { keep: [], drop: ['old'] });
  assert.equal(notes.size, 0);
  assert.equal(pieces.length, 0);
});

test('an unreadable ASSETS block: a new file of a block master and of a kept recording is saved too, a cut-out picture keeps its attribute', () => {
  const recordings = names => ({ keptNamesOf: () => ['sound/a.webm'], putInto: (copy, fileOf) => names.push(fileOf('sound/a.webm')) }), names = [];
  const extra = '<script id="deckBlocks">{"blocks": [{"name": "Logo", "html": "<b><img data-asset=\\"img/new.png\\"></b>"}]}</script>';
  const save = saver(fileWith('{}', BROKEN).replace('<script id="deckAssets">', extra + '<script id="deckAssets">'), (model, context) => {
    const assets = context.readAssetsOf(model);
    assets['img/new.png'] = 'data:NEW';
    assets['sound/a.webm'] = 'data:audio/webm;base64,AA';
    context.writeAssetsOf(model, assets);
    const image = model.getElementById('stage').querySelector('img');
    image.setAttribute('data-asset', 'img/new.png');
    image.setAttribute('style', '--view-box: inset(10% 0% 0% 0%)');
  }, undefined, recordings(names));
  const html = save({});
  assert.match(html, /<img data-asset="data:NEW" style=/);
  assert.match(JSON.parse(blockOf(html, 'deckBlocks')).blocks[0].html, /src="data:NEW"/);
  assert.deepEqual(names, ['data:audio/webm;base64,AA']);
});

test('a web picture that fails after a newer search says nothing over it', async () => {
  let finish;
  const context = load([['pick', '19b-web-pictures.js']], { isOffline: () => false, ui: key => key, editor: { selected: null }, editorCanvas: {} });
  const results = { getAttribute: () => null, setAttribute() {}, removeAttribute() {} }, message = {};
  const self = { round: 0, downloading: false, download: () => new Promise(done => { finish = done; }) };
  const running = context.pick.call(self, { title: 'one' }, results, message);
  self.round++;
  message.textContent = 'web.count';
  finish(null);
  await running;
  assert.equal(message.textContent, 'web.count');
});
