// B199: two windows share camera files, but only the OBS window owns the stream.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** The two windows see the same saved copies and locks, even after a presenter reload. */
function cameraTabs(withLocks) {
  const saved = new Map(), downloads = [], held = new Set(), asked = [];
  const locks = { async request(name, options, run) {
    if (withLocks === 'denied') throw new DOMException('Unavailable', 'SecurityError');
    if (!run) run = options;
    if (held.has(name)) return run(null);
    held.add(name);
    try { return await run({ name }); } finally { held.delete(name); }
  } };
  const stopped = [], mode = { way: 'later' };
  const tracks = [{ getSettings: () => ({}), addEventListener() {}, stop: () => stopped.push(true) }];
  const stream = { getTracks: () => tracks, getVideoTracks: () => tracks };
  const takes = { getAll: () => structuredClone([...saved.values()]), get: id => structuredClone(saved.get(id)),
    put(take) {
      if (mode.full) throw new DOMException('Full', 'QuotaExceededError');
      saved.set(take.id, structuredClone(take));
    }, delete: id => saved.delete(id) };
  const first = new Map();
  const chunks = { getAll: ([id]) => (saved.has(id) ? [{ blob: 'data' }] : []), get: ([id]) => first.get(id),
    put(piece) { if (!piece.seq) first.set(piece.id, piece); }, delete() {} };
  const tab = () => load(['obsRecorder', 'cameraMarksCsv'], {
    openIdb: async (name, version, stores, prefix) => {
      const key = prefix + '-' + name;
      held.add(key);
      return { close: () => held.delete(key) };
    },
    indexedDB: { deleteDatabase(key) {
      const request = {};
      queueMicrotask(() => held.has(key) ? request.onblocked() : request.onsuccess());
      return request;
    } },
    setTimeout, clearTimeout, CONFIG: { cameraOwnerWaitMs: 1500 },
    navigator: { locks: withLocks ? locks : undefined, mediaDevices: { getUserMedia: async () => stream } },
    microphone: { saved() {} }, microphoneConstraints: () => ({ audio: {} }), obsWindow: { wayNow: () => mode.way },
    MediaRecorder: class { addEventListener() {} start() { if (mode.fail) throw new Error('busy'); } }, videoMimeChoice: () => ({ type: 'video/webm', extension: 'webm' }),
    performance, Blob, sendToPeer() {}, clearInterval() {}, presenter: {}, connectHub: { render() {} },
    idbRun: async (db, name, access, run) => {
      if (name === 'chunks' && access === 'readonly' && mode.afterChunks) {
        const pieces = run(chunks);
        await mode.afterChunks();
        return pieces;
      }
      if (name !== 'takes' || access !== 'readwrite') return run(name === 'chunks' ? chunks : takes, chunks);
      const requests = [];
      const value = run({ ...takes, get(id) {
        const request = { result: takes.get(id) };
        requests.push(request);
        return request;
      } });
      requests.forEach(request => request.onsuccess?.());
      return value;
    }, IDBKeyRange: { bound: from => from },
    askToConfirm: () => asked.push(true), showToast() {}, ui: key => key, pageFileStem: () => 'x', outputStem: () => 'camera',
    downloadFile: name => downloads.push(name),
  }).obsRecorder;
  const open = () => Object.assign(tab(), { database: async () => ({}) });
  return { open, saved, downloads, asked, held, mode, stopped };
}

for (const withLocks of [true, false]) test('11: after reload Save and Delete leave the live camera alone, Web Locks ' + withLocks, async () => {
  const { open, saved, downloads, asked, held } = cameraTabs(withLocks), obs = open();
  await obs.start();
  const current = obs.current;
  obs.keep({}, current, new Blob(['frame']));
  await current.writes;
  const presenter = open();
  await presenter.save();
  assert.deepEqual(downloads, []);
  assert.equal(saved.get(current.take.id).downloaded, false);
  await presenter.deleteSaved();
  assert.deepEqual(asked, []);
  await obs.finish({}, current);
  await presenter.save(true);
  assert.deepEqual(downloads, ['camera.webm']);
  assert.equal(held.size, 0);
  await presenter.deleteSaved();
  assert.equal(saved.size, 0);
});

for (const when of ['list', 'chunks']) test('Save skips a camera take deleted after reading its ' + when, async () => {
  const { open, saved, downloads, mode } = cameraTabs(true), presenter = open();
  saved.set('older', { id: 'older', bytes: 4, mime: 'video/webm', kind: 'webm', marks: [1], downloaded: true });
  if (when === 'chunks') mode.afterChunks = () => open().deleteSaved();
  else {
    const checked = presenter.checkedTakes.bind(presenter);
    presenter.checkedTakes = async () => {
      const list = await checked();
      await open().deleteSaved();
      return list;
    };
  }
  await presenter.save();
  assert.deepEqual(downloads, []);
  assert.equal(saved.size, 0);
});

for (const fail of [false, true]) test('starting a camera never removes unconfirmed downloads, failed start ' + fail, async () => {
  const { open, saved, downloads, mode } = cameraTabs(true);
  for (const id of ['one', 'two']) saved.set(id, { id, bytes: 4, mime: 'video/webm', kind: 'webm', marks: [] });
  await open().save(true);
  assert.equal(downloads.length, 2);
  mode.fail = fail;
  const obs = open();
  await obs.start();
  assert.ok(saved.has('one') && saved.has('two'));
  if (obs.current) await obs.finish({}, obs.current);
});

test('11: confirmed deletion skips a live camera even if it was marked downloaded', async () => {
  const { open, saved } = cameraTabs(true), obs = open();
  await obs.start();
  const take = saved.get(obs.current.take.id);
  take.downloaded = true;
  saved.set('other', { id: 'other', at: take.at + 1, downloaded: true });
  await open().deleteSaved();
  assert.equal(saved.size, 2);
  await obs.finish({}, obs.current);
});

test('11: Delete checks remote recording state before asking to remove any downloads', async () => {
  const { open, saved, asked } = cameraTabs(false), presenter = open();
  saved.set('older', { id: 'older', downloaded: true });
  presenter.heard = { state: 'recording', id: 'active', at: Date.now() - 60000 };
  await presenter.deleteSaved();
  assert.deepEqual(asked, []);
  assert.ok(saved.has('older'));
});

test('11: silence alone never ends recording, even after saving a different take', async () => {
  const { open, saved, downloads, asked } = cameraTabs(false), presenter = open();
  for (const id of ['old', 'live']) saved.set(id, { id, bytes: 1, mime: 'video/webm', kind: 'webm', marks: [] });
  presenter.heard = { state: 'recording', id: 'live', at: Date.now() - 60000 };
  await presenter.save();
  await presenter.deleteSaved();
  assert.deepEqual(downloads, ['camera.webm']);
  assert.equal(presenter.heard.id, 'live');
  assert.deepEqual(asked, []);
  assert.equal(saved.get('old').downloaded, true);
});

for (const locks of [true, false, 'denied']) test('recover interrupted video and marks only on request, Web Locks ' + locks, async () => {
  const { open, downloads, held, saved } = cameraTabs(locks), obs = open(), presenter = open();
  await obs.start();
  obs.mark();
  obs.keep({}, obs.current, new Blob(['frame']));
  await obs.current.writes;
  presenter.heard = { state: 'recording', id: obs.current.take.id, at: Date.now() - 60000 };
  held.clear();
  await presenter.save(true);
  assert.deepEqual(downloads, []);
  assert.equal(saved.get(obs.current.take.id).downloaded, false);
  await presenter.save();
  assert.deepEqual(downloads, ['camera-partial.webm', 'camera-partial.csv']);
  await open().save();
  assert.equal(downloads[2], 'camera-partial.webm');
});

for (const first of [true, false]) test('full storage still allows recovery and deletion, first metadata write fails ' + first, async () => {
  const { open, mode, downloads, saved, asked } = cameraTabs('denied'), obs = open();
  saved.set('older', { at: 1, id: 'older', bytes: 4, mime: 'video/webm', kind: 'webm', marks: [], downloaded: true });
  await obs.start();
  const current = obs.current;
  if (!first) {
    obs.keep({}, current, new Blob(['frame']));
    await current.writes;
  }
  mode.full = true;
  obs.keep({}, current, new Blob(['end']));
  await obs.finish({}, current);
  const presenter = open();
  await presenter.save(true);
  assert.deepEqual(downloads, []);
  await presenter.save();
  assert.deepEqual(downloads, ['camera-1.webm', 'camera-2-partial.webm']);
  await presenter.deleteSaved();
  assert.equal(asked.length, 1);
  assert.deepEqual([...saved.keys()], [current.take.id]);
});

/** The browser normalizes cssText. A second write of the same pane is still a layout change. */
function windowStand(saved) {
  const events = {}, timers = new Map(), sent = [], fits = [], rect = { left: 1, top: 2, width: 40, height: 50 };
  let id = 0;
  const element = () => ({ classList: { add() {}, toggle() {} }, style: { set cssText(value) { this.text = value; }, get cssText() { return this.text + ';'; } }, querySelector: () => ({}) });
  const scene = { dataset: { name: 'one' }, querySelectorAll: () => [{ getBoundingClientRect: () => rect, getAttribute() {} }] };
  const { obsWindow } = load(['OBS_KEYS', 'obsWindow'], {
    DECK_ID: 'x', root: element(), deck: { ...element(), insertBefore() {}, appendChild() {}, querySelectorAll: () => [] }, stage: {}, moveStage() {},
    document: { createElement: element }, window: { addEventListener: (key, fn) => { events[key] = fn; }, innerWidth: 800, innerHeight: 600, devicePixelRatio: 1 },
    localStorage: { getItem: () => JSON.stringify(saved), setItem() {} }, sessionStorage: { getItem: () => null, setItem() {} },
    setInterval(fn, ms) { timers.set(++id, { fn, ms }); return id; }, clearInterval: key => timers.delete(key), setTimeout() {}, clearTimeout() {},
    cueAccess: { hidden: () => false }, currentScene: () => scene, demoMode: { camLayout: layout => layout }, cameraPlaceFor: () => ({ frame: '' }),
    fitStageToWindow: () => fits.push(1), sendToPeer: type => sent.push(type), obsRecorder: { mark() {}, stop() {} }, state: { currentIndex: 0 }, slideNumberText: () => '1',
  });
  Object.assign(obsWindow, { covered: () => false, clash: () => false, fitWindow() {}, release() {}, acquire() {} });
  obsWindow.setUp();
  return { obsWindow, events, timers, sent, fits, rect };
}

test('17: only valid OBS preferences survive storage, including a real key colour', () => {
  for (const color of ['constructor', 'toString', '1', 1.5, -1, 3]) {
    const { obsWindow: w } = windowStand({ way: 'later', ytWay: 'bad', youtube: 'false', color, KEY: 'other', command: 4 });
    assert.deepEqual([w.color, w.way, w.ytWay, w.youtube, w.KEY, typeof w.command], [0, 'later', 'opening', false, 'x-deck.obsWindow', 'function']);
  }
  const { obsWindow: w } = windowStand({ way: 'opening', youtube: true, ytWay: 'later', color: 2 });
  assert.deepEqual([w.wayNow(), w.color, w.way], ['later', 2, 'opening']);
});

for (const exit of ['mode', 'pagehide']) test('18: fast sync polling stops on ' + exit, () => {
  const { obsWindow: w, events, timers } = windowStand({ way: 'later' });
  w.mark();
  const fast = w.fast;
  assert.equal(timers.get(fast).ms, 33);
  if (exit === 'mode') w.onKey({ key: 'c' }); else events.pagehide();
  assert.equal(timers.has(fast), false);
});

test('18: steady webcam frames skip layout and full logs, movement and the regular heartbeat still reach the presenter', () => {
  const { obsWindow: w, timers, fits, sent, rect } = windowStand({ way: 'later' });
  w.mark();
  fits.length = sent.length = 0;
  const fast = timers.get(w.fast).fn, normal = [...timers.values()].find(timer => timer.ms === 200).fn;
  for (let i = 0; i < 30; i++) fast();
  assert.deepEqual([fits.length, sent.length], [0, 0]);
  for (let i = 0; i < 5; i++) normal();
  assert.deepEqual(sent, ['obs-camera', 'obs-rows']);
  rect.left++;
  fast();
  assert.equal(w.log.rows.at(-1).box.x, rect.left);
  assert.equal(sent.length, 4);
});

for (const exit of ['mode', 'pagehide', 'toggle']) test('19: pending camera permission releases the stream on ' + exit, async () => {
  const { open, mode, stopped, saved } = cameraTabs(true), obs = open();
  const start = obs.start();
  if (exit === 'mode') mode.way = 'opening';
  else if (exit === 'toggle') obs.toggle();
  else obs.stop();
  await start;
  assert.deepEqual([stopped.length, saved.size, !!obs.current], [1, 0, false]);
});

test('cancelling while acquiring ownership leaves no empty recording', async () => {
  const { open, saved, stopped, held } = cameraTabs(true), obs = open(), hold = obs.hold.bind(obs);
  obs.hold = async take => {
    const release = await hold(take);
    obs.stop();
    return release;
  };
  await obs.start();
  assert.deepEqual([saved.size, stopped.length, held.size, !!obs.current], [0, 1, 0, false]);
});

test('19: permission granted after OBS closes releases the mic without waiting for audio callbacks', async () => {
  const windows = [{}], stopped = [], contexts = [];
  const { obsMarkers } = load(['obsMarkers', 'releaseMicrophone'], {
    DECK_ID: 'x', extraWindows: { of: () => windows }, microphone: { saved() {} }, microphoneConstraints: () => ({ audio: {} }),
    navigator: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => stopped.push(true) }] }) } },
    audioContextClass: () => class { constructor() { contexts.push(true); } createMediaStreamSource() { return this; } createScriptProcessor() { return this; } connect() {} resume() { return new Promise(() => {}); } },
    silenceTracker() {}, showToast: assert.fail, ui: key => key,
  });
  const listening = obsMarkers.listen(1);
  windows.pop();
  await listening;
  assert.deepEqual([stopped.length, contexts.length, obsMarkers.listening, obsMarkers.opening], [1, 0, null, false]);
});

test('19: the window check stops a suspended listener even without an audio callback', () => {
  let tick;
  const stopped = [], obsMarkers = { listening: {}, stop: () => stopped.push(true) };
  const { startTimer } = load([['startTimer', '12c-extra-windows.js']], {
    obsMarkers, liveCamera: {}, setInterval: fn => { tick = fn; return 1; }, clearInterval() {},
  });
  const owner = { of: () => [], alive: () => [], renderRow() {} };
  startTimer.call(owner);
  tick();
  assert.deepEqual(stopped, [true]);
  assert.equal(owner.timer, 0);
});

/** OBS with an asynchronous challenge and a socket that can close or fail to send. */
function linkStand() {
  const sent = [];
  class Socket {
    static OPEN = 1;
    OPEN = 1;
    readyState = 1;
    close() { this.readyState = 3; }
    send(text) { sent.push(JSON.parse(text)); }
  }
  const { obsLink: link } = load(['obsLink'], { DECK_ID: 'x', obsSetup: {}, WebSocket: Socket, clearInterval() {}, ui: key => key, showToast() {}, obsAuth: async () => 'answer' });
  link.show = () => {};
  link.link(4455, '');
  return { link, socket: link.socket, sent };
}

test('20: a malformed frame does not break the next hello', async () => {
  const { socket, sent } = linkStand();
  await socket.onmessage({ data: '{' });
  await socket.onmessage({ data: '{"op":0}' });
  assert.equal(sent[0].op, 1);
});

for (const change of ['replace', 'closing']) test('20: no identification after socket ' + change, async () => {
  const { link, socket, sent } = linkStand();
  const pending = link.receive(socket, { op: 0, d: { authentication: {} } }, '');
  if (change === 'replace') link.link(4455, ''); else socket.readyState = 2;
  await pending;
  assert.equal(sent.length, 0);
});

test('20: a send exception leaves no requests and the next scene can switch', async () => {
  const { link, socket } = linkStand();
  link.linked = true;
  link.want = 'Slides';
  socket.send = () => { throw new Error('closed'); };
  await link.sendScene();
  assert.deepEqual([link.requests.size, link.sending], [0, false]);
  socket.send = text => link.receive(socket, { op: 7, d: { requestId: JSON.parse(text).d.requestId, requestStatus: { result: true } } });
  link.want = 'Next';
  await link.sendScene();
  assert.equal(link.warned.has('Next'), false);
  socket.readyState = 2;
  assert.equal(await link.request('GetRecordStatus'), null);
});
