// Round 332: Earlier versions on a full or failing store, pins and labels; recordings that stop by an error; narration window,
// captions and Delete; late database answers; the video export's ways out; the carousel's chosen version.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until, uiStub, UI_TEXTS } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

/** A small database in memory: a transaction is atomic, and data past `room` bytes aborts it with a quota error. */
function memoryDatabase(room = Infinity) {
  const held = { meta: new Map(), data: new Map() };
  const db = { held, room, broken: null, closed: false, close() { this.closed = true; } };
  db.transaction = () => {
    let copy;
    const queue = [], transaction = {};
    const request = run => { const made = {}; queue.push(() => { made.result = run(); if (made.onsuccess) made.onsuccess(); }); return made; };
    transaction.objectStore = name => ({
      getAll: () => request(() => [...copy[name].values()].map(value => ({ ...value }))),
      get: key => request(() => (name === 'data' ? copy.data.get(key) : copy[name].get(key) && { ...copy[name].get(key) })),
      getKey: key => request(() => (copy[name].has(key) ? key : undefined)),
      put: (value, key) => request(() => copy[name].set(key ?? value.id, value)),
      delete: key => request(() => copy[name].delete(key)),
    });
    setImmediate(() => {
      // A queued transaction sees the previous one's commit when it starts.
      copy = { meta: new Map(held.meta), data: new Map(held.data) };
      for (let at = 0; at < queue.length; at++) queue[at]();
      const size = [...copy.data.values()].reduce((sum, bytes) => sum + bytes.byteLength, 0);
      const grew = [...copy.data].some(([key, bytes]) => held.data.get(key) !== bytes);
      const error = grew && (db.broken || (db.refused && [...copy.data.keys()].some(db.refused) && 'QuotaExceededError') || (size > db.room && 'QuotaExceededError'));
      if (error) { transaction.error = { name: error }; transaction.onabort(); return; }
      held.meta = copy.meta; held.data = copy.data;
      transaction.oncomplete();
    });
    return transaction;
  };
  return db;
}

const page = names => '<div id="stage">' + names.map(name => '<section class="scene" data-name="' + name + '" data-title="T ' + name + '"></section>').join('') + '</div>';

function versions(db, more = {}) {
  const toasts = [], session = new Map();
  const context = load(['idbRun', 'editorVersions'], {
    navigator: { storage: { estimate: async () => ({ usage: [...db.held.data.values()].reduce((sum, bytes) => sum + bytes.byteLength, 0), quota: db.room }) } }, setTimeout, clearTimeout,
    DECK_ID: 'd', fileLineage: () => 'line', currentFileName: () => 'a.html', editor: { model: {}, modelScenes: () => [] }, ui: uiStub(), showToast: text => toasts.push(text),
    DOMParser: class { parseFromString(text) { const parsed = parseDocument(text); return { querySelectorAll: () => parsed.querySelectorAll('section.scene') }; } },   // (minidom has no child selector)
    sessionStorage: { getItem: key => session.get(key) ?? null, setItem: (key, value) => session.set(key, value) }, ...more,
  });
  const { editorVersions } = context;
  Object.assign(editorVersions, { openDatabase: async () => db, pack: async () => ({ gzip: false, bytes: new ArrayBuffer(10) }), open: async () => {} });
  return { editorVersions, toasts };
}

function filled(db, kinds) {
  kinds.forEach(([id, kind, pin], at) => {
    db.held.meta.set(id, { id, kind, at: at + 1, self: 's' + at, parent: null, ...(pin ? { pin: { name: pin } } : {}) });
    db.held.data.set(id, new ArrayBuffer(10));
  });
}
const liveIds = db => [...db.held.data.keys()];

test('a full store with few saves: the oldest unpinned ones go until the new save fits', async () => {
  const db = memoryDatabase(30);
  filled(db, [['p', 'save', 'Approved'], ['a', 'save'], ['b', 'save']]);
  const { editorVersions, toasts } = versions(db);
  assert.equal(await editorVersions.keep(page(['x']), 'save', 'stamp'), true);
  assert.ok(db.held.data.has('p'), 'the kept version stays');
  assert.ok(!db.held.data.has('a'));
  assert.ok(db.held.data.has('b'), 'no more goes than needed');
  assert.equal(liveIds(db).length, 3);
  assert.deepEqual(toasts, []);
});

test('rotation cannot delete a version after confirming its pin', async () => {
  const db = memoryDatabase();
  filled(db, [['a', 'save'], ['b', 'save']]);
  const { editorVersions } = versions(db), other = versions(db);
  editorVersions.keepSaves = 1;
  await Promise.all([editorVersions.dropOldest(db), other.editorVersions.setPin(db.held.meta.get('a'), { name: 'Keep A' })]);
  assert.ok(db.held.data.has('b'));
  assert.deepEqual(other.toasts, [db.held.data.has('a') ? 'versions.pinDone' : 'versions.pinGone']);
  if (db.held.data.has('a')) assert.equal(db.held.meta.get('a').pin.name, 'Keep A');
});

for (const separate of [false, true]) test('quota recovery respects a pin made before ' + (separate ? 'separate deletion' : 'the replacement write'), async () => {
  const db = memoryDatabase(30);
  filled(db, [['p', 'save', 'Approved'], ['a', 'save'], ['b', 'save']]);
  const { editorVersions } = versions(db), other = versions(db), bytes = db.held.data.get('a');
  const pin = () => other.editorVersions.setPin(db.held.meta.get('a'), { name: 'Keep A' });
  if (separate) {
    db.refused = key => typeof key === 'number';
    editorVersions.roomAfter = async () => { await pin(); return true; };
  } else editorVersions.needFor = async size => { await pin(); return size; };
  const kept = await editorVersions.keep(page(['x']), 'save', 'stamp');
  assert.deepEqual(other.toasts, ['versions.pinDone']);
  assert.equal(db.held.meta.get('a').pin?.name, 'Keep A');
  assert.equal(db.held.data.get('a'), bytes);
  assert.equal(kept, !separate);
});

test('a write that fails for another reason removes nothing and is said once', async () => {
  const db = memoryDatabase();
  filled(db, [['a', 'save'], ['b', 'save']]);
  db.broken = 'UnknownError';
  const { editorVersions, toasts } = versions(db);
  assert.equal(await editorVersions.keep(page(['x']), 'save', 'stamp'), false);
  assert.equal(await editorVersions.keep(page(['x']), 'save', 'stamp2'), false);
  assert.deepEqual(liveIds(db), ['a', 'b']);
  assert.deepEqual(toasts, ['versions.notKept']);
  assert.ok(UI_TEXTS.includes('"versions.notKept"'));
});

test('a new save that never fits costs no older version', async () => {
  const db = memoryDatabase(30);
  filled(db, [['p', 'save', 'Approved'], ['a', 'save'], ['b', 'save']]);
  const { editorVersions, toasts } = versions(db);
  editorVersions.pack = async () => ({ gzip: false, bytes: new ArrayBuffer(100) });
  assert.equal(await editorVersions.keep(page(['x']), 'save', 'stamp'), false);
  assert.deepEqual(liveIds(db), ['p', 'a', 'b'], 'the older ones together are too small: none goes');
  editorVersions.pack = async () => ({ gzip: false, bytes: new ArrayBuffer(10) });
  db.refused = key => typeof key === 'number';   // (a store that stays full for the new one, whatever goes)
  assert.equal(await editorVersions.keep(page(['x']), 'save', 'stamp2'), false);
  assert.deepEqual(liveIds(db).sort(), ['a', 'b', 'p'], 'the one that went is put back');
  assert.equal(db.held.meta.get('a').kind, 'save');
  assert.equal(toasts.length, 1);
});

test('a full store that reports it at the request (Firefox, Safari), or counts room in the same transaction', async () => {
  const { idbRun } = load(['idbRun']);
  const transaction = { error: null, objectStore: () => ({}) };
  const failed = idbRun({ transaction: () => transaction }, ['a'], 'readwrite', () => null);
  transaction.onerror({ target: { error: { name: 'QuotaExceededError' } } });
  await assert.rejects(failed, error => error.name === 'QuotaExceededError');
  const db = memoryDatabase(21);
  filled(db, [['a', 'save'], ['b', 'save']]);
  const { editorVersions } = versions(db);
  editorVersions.pack = async () => ({ gzip: false, bytes: new ArrayBuffer(21) });
  assert.equal(await editorVersions.keep(page(['x']), 'save', 'stamp'), true, 'a grown file takes the place of both');
  assert.equal(liveIds(db).length, 1);
});

test('a store over its limit (a full disk) loses nothing', async () => {
  const db = memoryDatabase(15);
  filled(db, [['a', 'save'], ['b', 'save'], ['c', 'save']]);
  assert.equal(await versions(db).editorVersions.keep(page(['x']), 'save', 'stamp'), false);
  assert.deepEqual(liveIds(db), ['a', 'b', 'c']);
});

test('a store a little over its limit: a second old save goes when one is not enough', async () => {
  const db = memoryDatabase(48);
  filled(db, [['a', 'save'], ['b', 'save'], ['c', 'save'], ['d', 'save'], ['e', 'save']]);
  assert.equal(await versions(db).editorVersions.keep(page(['x']), 'save', 'stamp'), true);
  assert.deepEqual(liveIds(db).slice(0, 3), ['c', 'd', 'e']);
  assert.equal(liveIds(db).length, 4);
});

test('a save waits for the copy that is still being written', async () => {
  const { editorVersions } = versions(memoryDatabase());
  await editorVersions.idle();
  let ready;
  editorVersions.pack = () => new Promise(resolve => { ready = () => resolve({ gzip: false, bytes: new ArrayBuffer(10) }); });
  const kept = editorVersions.keep(page(['x']), 'save', 'stamp'), order = [];
  const waited = editorVersions.idle().then(() => order.push('reload'));
  kept.then(() => order.push('kept'));
  await until(() => ready, 1000);
  ready();
  await waited;
  assert.deepEqual(order, ['kept', 'reload']);
});

test('two saves in the same millisecond keep separate copies', async () => {
  const db = memoryDatabase();
  const { editorVersions } = versions(db, { Date: { now: () => 100 } });
  assert.equal(await editorVersions.keep(page(['one']), 'save', 'first'), true);
  assert.equal(await editorVersions.keep(page(['two']), 'save', 'second'), true);
  assert.deepEqual([...db.held.meta.values()].map(meta => meta.self), ['first', 'second']);
  assert.equal(db.held.data.size, 2);
});

test('opening another copy cannot overwrite the bytes just pinned by another tab', async () => {
  const db = memoryDatabase();
  filled(db, [['opened:line', 'opened']]);
  const { editorVersions } = versions(db), other = versions(db), bytes = db.held.data.get('opened:line');
  const writeWithRoom = editorVersions.writeWithRoom.bind(editorVersions);
  editorVersions.writeWithRoom = async (...args) => {
    await other.editorVersions.setPin(db.held.meta.get('opened:line'), { name: 'Keep it' });
    return writeWithRoom(...args);
  };
  assert.equal(await editorVersions.keep(page(['different']), 'opened'), true);
  assert.deepEqual(other.toasts, ['versions.pinDone']);
  assert.equal(db.held.data.get('opened:line'), bytes);
  assert.equal(db.held.data.size, 2);
});

for (const action of ['pin', 'load']) test('a stale row cannot ' + action + ' a replacement opened in the same millisecond', async () => {
  const db = memoryDatabase(), clock = { Date: { now: () => 100 } };
  const { editorVersions: first, toasts } = versions(db, clock), other = versions(db, clock).editorVersions;
  await first.keep(page(['one']), 'opened');
  const row = { ...db.held.meta.get('opened:line') };
  await other.keep(page(['two']), 'opened');
  const current = db.held.meta.get(row.id);
  assert.notEqual(current.print, row.print);
  if (action === 'pin') {
    await first.setPin(row, { name: 'One' });
    assert.deepEqual(toasts, ['versions.replaced']);
    assert.equal(db.held.meta.get(row.id).pin, undefined);
    await first.setPin(current, { name: 'Two' });
    assert.equal(db.held.meta.get(row.id).pin.name, 'Two');
  } else {
    first.unpack = async () => 'two';
    assert.equal(await first.load(row), null);
    assert.equal(await first.load(current), 'two');
  }
});

test('the same file opened again keeps the pin of its copy', async () => {
  const db = memoryDatabase();
  filled(db, [['opened:line', 'opened', 'Approved']]);
  const { editorVersions } = versions(db);
  assert.equal(await editorVersions.keep(page(['x']), 'opened'), true);
  assert.equal(db.held.meta.get('opened:line').pin.name, 'Approved');
});

test('a version is labelled by the text that is kept, not by the slides as they are now', async () => {
  const db = memoryDatabase();
  const now = [{ getAttribute: () => 'later', outerHTML: '' }];
  const { editorVersions } = versions(db, { editor: { model: {}, modelScenes: () => now } });
  assert.equal(await editorVersions.keep(page(['one', 'two']), 'save', 'stamp'), true);
  const meta = [...db.held.meta.values()][0];
  assert.equal(meta.slides, 2);
  assert.equal(meta.title, 'T one');
  assert.deepEqual(plain(meta.marks.map(mark => mark[0])), ['one', 'two']);
});

test('Keep this version on a row that newer saves pushed out writes nothing back', async () => {
  const db = memoryDatabase();
  db.held.meta.set('a', { id: 'a', kind: 'gone', at: 1, self: 's' });
  const { editorVersions, toasts } = versions(db);
  await editorVersions.setPin({ id: 'a', kind: 'save', at: 1 }, { name: 'Late' });
  await editorVersions.setPin({ id: 'b', kind: 'opened', at: 1 }, { name: 'Late' });
  assert.deepEqual(plain([...db.held.meta.values()]), [{ id: 'a', kind: 'gone', at: 1, self: 's' }]);
  assert.deepEqual(toasts, ['versions.pinGone', 'versions.pinGone']);
});

test('a database that answers after the wait is closed again', async () => {
  let answer;
  const stubs = { openIdb: () => new Promise(resolve => { answer = resolve; }), CONFIG: { editor: { storageWaitMs: 1, storageRetryMs: 1 } }, setTimeout, clearTimeout };
  const late = () => { const database = { closed: false, close() { this.closed = true; } }; answer(database); return database; };
  const { editorVersions } = load(['editorVersions'], stubs);
  await assert.rejects(editorVersions.openDatabase());
  const first = late();
  await until(() => first.closed, 500);
  assert.ok(first.closed, 'Earlier versions');
  const { editorStore } = load(['editorStore'], { ...stubs, editorStorage: { stalledAt: 0 } });
  assert.equal(await editorStore('drafts').get('k'), undefined);
  const second = late();
  await until(() => second.closed, 500);
  assert.ok(second.closed, 'drafts');
});

function videoSetUp() {
  const listeners = {}, timers = [], cards = [], removed = [];
  class Recorder {
    static isTypeSupported() { return true; }
    constructor() { this.state = 'inactive'; }
    addEventListener(type, run) { listeners[type] = run; }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; listeners.stop(); }
  }
  const { videoRecorder } = load(['videoRecorder'], { MediaRecorder: Recorder, videoIsTab: () => true, videoMimeChoice: () => ({ type: 'video/webm', extension: 'webm', asked: true }), videoBitrate: () => 1, VIDEO_AUDIO_BITS: 1,
    deck: { classList: { add() {}, remove: (...names) => removed.push(...names) } }, document: { title: '' }, goToSlide() {}, scenes: [], nextPlayedIndex: () => -1, videoSlideInfo: () => ({}), videoTimeline: () => ({ total: 1 }), videoPace: () => 0,
    setTimeout: run => { timers.push(run); run.settle && run(); return timers.length; }, clearTimeout() {}, setInterval: () => 1, clearInterval() {}, performance: { now: () => 0 }, runSafely: (what, run) => run(),
    narratedPlay: { on: false }, Blob, exportFileName: () => 'v.webm', exportStem: () => 'v', downloadFile() {}, formatMinutesSeconds: () => '0:01', ui: uiStub() });
  Object.assign(videoRecorder, { phase: 'asking', cancelled: false, options: {}, narrow: async () => 'region', showBar() {}, showCard: (kind, detail) => cards.push([kind, detail]) });
  const track = { readyState: 'live', applyConstraints: async () => {}, addEventListener() {}, stop() {} };
  const stream = { getVideoTracks: () => [track], getAudioTracks: () => [], getTracks: () => [track] };
  return { videoRecorder, listeners, timers, cards, removed, stream };
}

async function recording() {
  const set = videoSetUp();
  const running = set.videoRecorder.record(set.stream, 100, 100);
  await until(() => set.timers.length);
  set.timers[0]();   // (the wait for the stage to settle)
  await running;
  set.listeners.dataavailable({ data: new Blob(['abc']) });
  return set;
}

test('video export: an error keeps what was recorded and the card says it stopped early, with or without a stop event', async () => {
  for (const withStop of [true, false]) {
    const { videoRecorder, listeners, timers, cards } = await recording();
    assert.ok(listeners.error, 'an error is heard');
    listeners.error({});
    if (withStop) videoRecorder.recorder.stop();
    else { videoRecorder.recorder.state = 'inactive'; timers.at(-1)(); }
    if (withStop) listeners.stop();   // (a second stop changes nothing)
    assert.equal(cards.length, 1);
    assert.equal(cards[0][0], 'done');
    assert.match(cards[0][1], /video\.recordFailed/);
    assert.ok(UI_TEXTS.includes('"video.recordFailed"'));
  }
});

test('video export: an error while the recording ends, without a stop after it, still gives the file', async () => {
  const { videoRecorder, listeners, timers, cards } = await recording();
  videoRecorder.recorder.stop = () => { throw new Error('broken'); };
  videoRecorder.end(0);
  const before = timers.length;
  listeners.error();
  assert.equal(timers.length, before + 1);
  timers[before]();
  assert.equal(cards.length, 1);
  assert.match(cards[0][1], /video\.recordFailed/);
  const second = await recording();
  second.videoRecorder.recorder.stop = () => { throw new Error('broken'); };
  second.videoRecorder.end(0);
  second.timers.at(-1)();
  assert.equal(second.cards.length, 1, 'a recorder that cannot stop');
  const third = await recording();
  third.videoRecorder.recorder.stop = () => { throw new Error('broken'); };
  third.videoRecorder.cancel();
  assert.ok(['done', 'idle'].includes(third.videoRecorder.phase), 'Esc frees the share');
  const fourth = await recording(), from = fourth.timers.length;
  fourth.videoRecorder.recorder.stop = () => {};
  fourth.listeners.error();
  fourth.timers.slice(from).reverse().forEach(run => run());
  assert.equal(fourth.cards.length, 1, 'an error with no stop after it');
});

test('video export: every way out takes the element capture mark off the deck', () => {
  const { videoRecorder, removed } = videoSetUp();
  videoRecorder.release();
  assert.deepEqual(removed, ['is-video-element']);
});

function slide(attributes) {
  const map = new Map(Object.entries(attributes));
  return { map, hasAttribute: name => map.has(name), getAttribute: name => map.get(name) ?? null, setAttribute: (name, value) => map.set(name, value), removeAttribute: name => map.delete(name), querySelector: () => null };
}

function narration(scene, more = {}) {
  const said = [], assets = {};
  const context = load(['hasOwn', 'editorNarration'], { editor: { model: {}, modelScenes: () => [scene], modelAssets: () => assets, whenModelFree: async () => true, edit: work => work(), undoToast: text => said.push(text) },
    deckLanguages: { narrationName: (name, lang) => (lang ? name + '-' + lang : name) }, editorLanguages: { list: () => [{ code: 'nl' }] }, ui: uiStub(), assetRefsOf: () => [], writeAssetsOf() {}, dataBlocks: { readable: () => true },
    stepsOf: () => 0, titleOf: () => '', addAsset: () => 'file', showToast: text => said.push(text), ...more });
  const { editorNarration } = context;
  Object.assign(editorNarration, { name: 'one', draw() {}, stopPlayer() {}, sceneNow: () => scene, secondsText: seconds => seconds + ' s' });
  return { editorNarration, said, context };
}

test('narration: an error while recording keeps the take and says it stopped early', async () => {
  const listeners = {}, scene = slide({ 'data-name': 'one' }), timers = [];
  const { editorNarration, said } = narration(scene, { performance: { now: () => 0 }, document: { addEventListener() {}, removeEventListener() {} }, setInterval: () => 1, clearInterval() {}, setTimeout: run => timers.push(run),
    Blob, blobToDataUrl: async () => 'data:audio/webm;base64,AA==', stopRecorder: recorder => { recorder.state = 'inactive'; }, microphone: { close() {} } });
  const recorder = { state: 'inactive', mimeType: 'audio/webm', stream: {}, addEventListener: (type, run) => { listeners[type] = run; }, start() { this.state = 'recording'; } };
  Object.assign(editorNarration, { recorder, measure: async () => 3, stopLevel() {}, box: { querySelector: () => ({ hidden: true, focus() {} }) } });
  editorNarration.startRecording(recorder);
  listeners.dataavailable({ data: new Blob(['abc']) });
  assert.ok(listeners.error, 'an error is heard');
  listeners.error({});
  assert.equal(editorNarration.state, 'idle');
  timers.forEach(run => run());   // (no stop event: the wait keeps the take, once)
  listeners.stop();
  await until(() => said.length);
  assert.equal(scene.getAttribute('data-narration'), 'file');
  assert.deepEqual(said, ['editor.narrationStoppedEarly']);
  assert.ok(UI_TEXTS.includes('"editor.narrationStoppedEarly"'));
});

test('the narration window holds its language while a take runs', () => {
  let able = true;
  const parts = new Map();
  const part = selector => { if (!parts.has(selector)) parts.set(selector, { dataset: {}, style: {}, classList: { toggle() {} }, parentElement: {}, setAttribute() {}, querySelector: () => ({}), disabled: false, value: '' }); return parts.get(selector); };
  const { editorNarration } = load(['editorNarration'], { canRecordSound: () => able, ui: uiStub(), editor: { modelScenes: () => [], modelAssets: () => ({}) }, stepsOf: () => 0, titleOf: () => '', uiIcon: () => '', MEDIA_PLAYED: 'video', deckLanguages: { narrationName: name => name } });
  Object.assign(editorNarration, { box: { isConnected: true, querySelector: part }, sceneNow: () => slide({}), drawSpoken() {}, paintWave() {}, state: 'recording', steps: [], lang: 'nl' });
  part('[data-narr-lang]').value = '';
  editorNarration.draw();
  assert.equal(part('[data-narr-lang]').disabled, true);
  assert.equal(part('[data-narr-lang]').value, 'nl');
  assert.equal(part('.narr-rec').disabled, false);
  able = false;   // (a browser without a microphone: no red button that does nothing, and the line says what to use)
  editorNarration.state = 'idle';
  editorNarration.draw();
  assert.equal(part('.narr-rec').disabled, true);
  assert.match(part('.narr-status').textContent, /narrationNoneHere/);
});

test('captions read after the recording was deleted are dropped, with no undo step', async () => {
  const scene = slide({ 'data-name': 'one', 'data-narration': 'take' });
  let pick, edits = 0, read;
  const { editorNarration } = narration(scene, { editorCanvas: { pickFile: (accept, done) => { pick = done; } },
    mediaCaptions: { MAX_BYTES: 10, parse: () => [1], toVtt: () => '', dataUrlOf: () => '' },
    editor: { model: {}, modelScenes: () => [scene], modelAssets: () => ({}), whenModelFree: async () => true, edit: work => { edits++; work(); } } });
  editorNarration.addCaptions();
  pick({ size: 1, text: () => new Promise(done => { read = done; }) });
  scene.removeAttribute('data-narration');
  read('WEBVTT');
  await new Promise(done => setImmediate(done));
  await new Promise(done => setImmediate(done));
  assert.equal(edits, 0);
  assert.equal(scene.getAttribute('data-narration-captions'), null);
});

test('Delete keeps how the clips share the sound while another language still has narration', async () => {
  for (const [other, kept] of [['data-narration-nl', 'pause'], ['data-narration-tts-nl', 'pause'], ['data-nothing', null]]) {
    const scene = slide({ 'data-name': 'one', 'data-narration': 'take', 'data-narration-media': 'pause', [other]: 'x' });
    const { editorNarration, said } = narration(scene);
    editorNarration.remove();
    await until(() => said.length);
    assert.equal(scene.getAttribute('data-narration'), null);
    assert.equal(scene.getAttribute('data-narration-media'), kept, other);
  }
});

test('a preview that ends after it was let go does nothing', () => {
  let made;
  const scene = slide({ 'data-narration': 'take' });
  const { editorNarration } = narration(scene, { Audio: class { constructor() { made = this; this.listeners = {}; } addEventListener(type, run) { this.listeners[type] = run; } },
    editor: { modelScenes: () => [scene], modelAssets: () => ({ take: 'data:x' }) } });
  editorNarration.readyPlayer();
  editorNarration.player = null;
  assert.doesNotThrow(() => made.listeners.ended());
});

test('the carousel does not choose a talk version without slides', () => {
  const inputs = ['', 'empty', 'hidden', 'short'].map(value => ({ value, checked: false, dispatchEvent() {} }));
  const { carouselExport } = load(['carouselExport'], { CAROUSEL_MAX_PAGES: 20, outputScope: { forced: null }, Event: class {}, exportScope: { scenesFor: value => (value === 'empty' ? [] : value === 'hidden' ? [{ hasAttribute: () => true }] : [{ hasAttribute: () => false }]) } });
  carouselExport.pickFitting({ querySelectorAll: () => inputs }, { picked: () => ({ scenes: Array(30) }) });
  assert.deepEqual(inputs.map(input => input.checked), [false, false, false, true]);   // (a version of hidden slides only holds none)
});

test('Restore does nothing when the editor was closed, or the work discarded, while the version was read', async () => {
  for (const leave of [editor => { editor.open = false; }, editor => { editor.model = null; }, editor => { editor.openTicket++; }]) {
    const done = [], editor = { model: {}, open: true, openTicket: 1, isOpen() { return this.open; }, record: () => done.push('record'), restore: () => done.push('restore'), closeDialog() {} };
    const { restore } = load([['restore', '17-editor-versions.js']], { editor, showToast: () => done.push('toast'), ui: uiStub(), DOMParser: class { parseFromString() { done.push('parse'); return null; } } });
    await restore.call({ load: async () => { leave(editor); return '<html>'; } }, {}, {});
    assert.deepEqual(done, []);
  }
});

test('a save that comes before the copy of the save before it was written writes that copy first', async () => {
  const db = memoryDatabase(), idle = [], { editorVersions } = versions(db, { whenIdle: work => idle.push(work) });
  let writes = 0;
  editorVersions.keepLater(() => { writes++; editorVersions.running = Promise.resolve(); });
  await editorVersions.idle();   // (the next Save, before the browser had a free moment)
  assert.equal(writes, 1);
  idle.forEach(work => work());
  assert.equal(writes, 1);
});

// A full store that counts room only once the old copy is gone (Chrome): it goes first, the new one is written next.
function swapStore() {
  const db = memoryDatabase();
  filled(db, [['a', 'save'], ['b', 'save']]);
  let tries = 0;
  db.refused = key => typeof key === 'number' && ++tries <= 2;
  const timers = [], wait = () => timers.splice(0).forEach(run => run());
  const { editorVersions } = versions(db, { setTimeout: run => timers.push(run), clearTimeout() {} });
  return { db, editorVersions, wait };
}

test('a save does not reload between taking an old copy out and writing the new one', async () => {
  const { db, editorVersions, wait } = swapStore(), forget = editorVersions.forget;
  let forgot = 0;
  editorVersions.forget = function (...args) { if (++forgot === 2) wait(); forget.apply(this, args); };   // (the 4 s run out as the old copy goes)
  await editorVersions.keepSaved(page(['x']), 'stamp');
  assert.ok(liveIds(db).some(id => typeof id === 'number'), 'the new copy is in when the page may reload');
});

test('after the wait ran out no old copy is taken out any more', async () => {
  const { db, editorVersions, wait } = swapStore(), needFor = editorVersions.needFor;
  editorVersions.needFor = function (size) { wait(); return new Promise(resolve => setImmediate(resolve)).then(() => needFor.call(this, size)); };
  await editorVersions.keepSaved(page(['x']), 'stamp');
  await editorVersions.running;
  assert.deepEqual(liveIds(db), ['a', 'b']);
});

for (const pin of [null, { name: 'Old draft' }]) test('a stale window preserves the newer pin and note ' + JSON.stringify(pin), async () => {
  const db = memoryDatabase();
  filled(db, [['a', 'save', 'Draft']]);
  const stale = structuredClone(db.held.meta.get('a'));
  const first = versions(db), second = versions(db);
  await first.editorVersions.setPin(stale, { name: 'Approved', note: 'Keep for the board' });
  await second.editorVersions.setPin(stale, pin);
  assert.equal(db.held.meta.get('a').pin.name, 'Approved');
  assert.equal(db.held.meta.get('a').pin.note, 'Keep for the board');
  assert.deepEqual(second.toasts, ['versions.pinChanged']);
});

for (const [what, leave, said] of [
  ['replaced', db => db.held.meta.set('a', { id: 'a', kind: 'opened', at: 2, self: 's', print: 'new' }), 'versions.replaced'],
  ['dropped', db => { db.held.meta.delete('a'); db.held.data.delete('a'); }, 'versions.pinGone'],
  ['unreadable', () => {}, 'editor.versionsUnreadable'],
]) test('Restore, Download and Keep on a ' + what + ' row say so and show the list as it is now', async () => {
  const db = memoryDatabase(), downloads = [];
  const editor = { model: {}, openTicket: 1, isOpen: () => true };
  const { editorVersions, toasts } = versions(db, { editor, downloadFile: name => downloads.push(name) });
  const row = { isConnected: true, closest: () => ({ hidden: false }) }, stale = { id: 'a', kind: 'opened', at: 1, self: 's', print: 'old' };
  db.held.meta.set('a', { ...stale });
  db.held.data.set('a', new ArrayBuffer(10));
  editorVersions.unpack = async () => { throw new Error('broken'); };
  let drawn = 0;
  editorVersions.open = async () => { drawn++; };
  leave(db);
  await editorVersions.restore(stale, row);
  await editorVersions.download(stale, row);
  assert.deepEqual(toasts, [said, said]);
  assert.equal(drawn, what === 'unreadable' ? 0 : 2);
  assert.deepEqual(downloads, []);
  if (what !== 'unreadable') {
    toasts.length = 0;
    await editorVersions.setPin(stale, { name: 'Late' });
    assert.deepEqual(toasts, [said]);
    await editorVersions.download(stale, { isConnected: false });
    assert.equal(drawn, 3, 'a window closed meanwhile is not opened again');
  }
  assert.ok(UI_TEXTS.includes('"' + said + '"'));
});


test('a stale Download does not reopen Earlier versions after the list closes during refresh', async () => {
  const row = { isConnected: true, closest: () => ({ hidden: false }) };
  const { editorVersions } = load(['editorVersions'], {
    editor: { openDialog: () => assert.fail('Earlier versions reopened') },
    fileLineage: () => 'line', showToast() {}, ui: uiStub(),
    idbRun: async () => {
      await Promise.resolve();
      row.isConnected = false;
      return [];
    },
  });
  editorVersions.openDatabase = async () => ({ close() {} });
  editorVersions.load = async (meta, why) => { why.key = 'versions.replaced'; return null; };
  await editorVersions.download({}, row);
});

test('a late Keep refresh leaves a closed versions list closed', async () => {
  const db = memoryDatabase();
  const row = { isConnected: true, closest: () => ({ hidden: false }) };
  const { editorVersions } = load(['idbRun', 'editorVersions'], {
    editor: { openDialog: () => assert.fail('Earlier versions reopened') },
    fileLineage: () => 'line', showToast() {}, ui: uiStub(),
  });
  let opens = 0;
  editorVersions.openDatabase = async () => {
    if (++opens === 2) row.isConnected = false;
    return db;
  };
  const stale = { id: 'a', kind: 'save', at: 1 };
  await editorVersions.setPin(stale, { name: 'Keep' }, row);
  assert.equal(opens, 2);
  assert.equal(db.held.meta.size, 0);
});
