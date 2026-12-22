// Round 322: cameras, microphones, the phone as remote and downloads that end while something is still being waited for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** A promise with its resolve and reject outside. */
function held() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }
/** A camera or microphone stream that says whether it was let go. */
function streamStub() { const track = { stopped: false, stop() { this.stopped = true; } }; return { track, getTracks: () => [track] }; }

test('Phone as remote: a camera allowed after the window was closed is let go at once', async () => {
  const camera = held(), stream = streamStub();
  const { remoteScanner } = load(['remoteScanner'], { BarcodeDetector: class { async detect() { return []; } }, navigator: { mediaDevices: { getUserMedia: () => camera.promise } }, CONFIG: { phoneRemote: { scanMs: 1 } }, clearTimeout() {}, setTimeout: () => 0 });
  const video = { play: async () => {} }, starting = remoteScanner.start(video, 'user', () => {});
  remoteScanner.stop();
  camera.resolve(stream);
  await starting;
  assert.equal(stream.track.stopped, true);
  assert.equal(remoteScanner.stream, null);
});

/** phoneRemoteHost with a connection that has made its offer. */
function remoteHost(over = {}) {
  const said = [], { phoneRemoteHost } = load(['phoneRemoteHost'], Object.assign({ remoteCodec: { parseChunk: () => null, bodyOfTyped: text => text, decode: async body => body }, remoteScanner: { stop() {} }, CONFIG: { phoneRemote: { connectMs: 1, cycleMs: 1 } }, setTimeout: () => 0, clearTimeout() {}, clearInterval() {}, showToast() {}, ui: key => key }, over));
  Object.assign(phoneRemoteHost, { say: (kind, key) => said.push(key), render() {} });
  return { phoneRemoteHost, said };
}

test('Phone as remote: the same answer read twice by the webcam connects, without "bad code"', async () => {
  const { phoneRemoteHost, said } = remoteHost(), set = held();
  let calls = 0;
  phoneRemoteHost.connection = { signalingState: 'have-local-offer', setRemoteDescription() { calls++; return calls === 1 ? set.promise : Promise.reject(new Error('state')); } };
  const both = [phoneRemoteHost.takeAnswer('code'), phoneRemoteHost.takeAnswer('code')];
  set.resolve();
  await Promise.all(both);
  assert.deepEqual([calls, said], [1, ['remote.connecting']]);
});

test('Phone as remote: a wrong code can be followed by the right one; a failed link goes, so opening the window makes a new code', async () => {
  const { phoneRemoteHost, said } = remoteHost();
  let wrong = true;
  const connection = phoneRemoteHost.connection = { signalingState: 'have-local-offer', connectionState: 'failed', close() {}, async setRemoteDescription() { if (wrong) throw new Error('code'); } };
  await phoneRemoteHost.takeAnswer('wrong');
  wrong = false;
  await phoneRemoteHost.takeAnswer('right');
  assert.deepEqual(said, ['remote.badCode', 'remote.connecting']);
  phoneRemoteHost.onConnectionState(connection);
  assert.equal(phoneRemoteHost.connection, null);
  assert.equal(said.at(-1), 'remote.noRoute');
});

test('Live captions that stop by themselves let the chosen microphone go', () => {
  let released = 0;
  const { liveCaptions } = load(['liveCaptions'], { clearTimeout() {}, captionMode: () => ({ mode: 'off', notice: 'no-microphone' }), releaseMicrophone: () => { released++; }, CONFIG: { captions: {} }, rehearsalCoach: { captionsChanged() {} }, transcriptKeeper: { listening() {} }, settingsPanel: { isOpen: () => false }, captionControls: { render() {} } });
  Object.assign(liveCaptions, { on: true, trackStream: {}, machine: { mode: 'server' }, quiet() {}, show() {}, notify() {} });
  liveCaptions.feed({ type: 'error', code: 'audio-capture' });
  assert.deepEqual([released, liveCaptions.trackStream, liveCaptions.on], [1, null, false]);
});

test('Live captions: Download asks for the language just chosen, and says nothing about it when another one is chosen meanwhile', async () => {
  const asked = [], toasts = [], download = held();
  const { liveCaptions } = load(['liveCaptions'], { downloadWatch: { begin: () => ({ current: () => true, done() {}, fail() { toasts.push('fail'); } }) }, stopWhenOffline: () => false, modelLanguageTag: language => language + '-X', showToast: text => toasts.push(text), ui: key => key, captionControls: { render() {} } });
  let language = 'nl';
  Object.assign(liveCaptions, { locale: 'en-US', checkedFor: 'en', language: () => language, speechApi: () => ({ install: tag => { asked.push(tag); return download.promise; } }), feed() {}, checkLocal: async () => {}, languageName: () => language, machine: { local: 'downloadable' } });
  const install = liveCaptions.install();
  language = 'fr';
  download.resolve(true);
  assert.equal(await install, false);
  assert.deepEqual([asked, toasts], [['nl-X'], []]);
});

test('Narration: a recorder that cannot start after the count-in gives the microphone and the keys back', () => {
  const { startRecording } = load([['startRecording', '17-editor-narration-record.js']], { showToast() {}, ui: key => key, performance: { now: () => 0 } });
  let discarded = 0;
  const box = { target: () => ({}), steps: [], state: 'counting', discard() { discarded++; this.state = 'idle'; }, draw() {} };
  startRecording.call(box, { addEventListener() {}, start() { throw new Error('ended'); } });
  assert.deepEqual([discarded, box.state], [1, 'idle']);
});

test('On-device AI: a download whose files are forgotten while they are joined keeps and loads nothing', async () => {
  const joined = held(), chosen = [];
  const { modelDownload } = load(['modelDownload'], { localAI: { init: async () => {}, files: { runtime: {} }, choose: async files => { chosen.push(...files); return { unsaved: [] }; }, ensure: async () => { chosen.push('loaded'); } }, onDeviceAI: { setProvider: () => chosen.push('provider') },
    AI_DL: {}, aiDlModel: () => ({ id: 'm', name: 'M', size: 1 }), aiDlSpaceNeed: () => 0, aiDlReason: () => 'ai.x', isOffline: () => false, ui: key => key, document: { querySelector: () => null }, DOMException: class extends Error { constructor(text, name) { super(text); this.name = name; } }, AbortController });
  Object.assign(modelDownload, { sources: { runtime: { parts: [] }, models: [{ id: 'm' }] }, paused: {}, kept: () => false, init: async () => {}, redraw() {}, say() {}, checkSpace: async () => {}, fetchModel: async () => {}, joined: () => joined.promise, discard: async () => {} });
  const start = modelDownload.start('m');
  while (!modelDownload.job || modelDownload.job.phase !== 'joining') await new Promise(done => setImmediate(done));
  const forget = modelDownload.discardAll();
  joined.resolve('file');
  await Promise.all([start, forget]);
  assert.deepEqual(chosen, []);
});

test('Live screen and Record a take: a second press on Camera while the browser asks opens no second camera; one turned off meanwhile is let go', async () => {
  const asked = [], navigator = { mediaDevices: { getUserMedia: () => { const ask = held(); asked.push(ask); return ask.promise; } } };
  const name = 'toggleCamera';
  const camera = load([[name, '07-fx-live-screen.js']], { navigator, showToast() {}, ui: key => key, liveErrorKey: () => 'x' })[name];
  const run = { stream: {} }, live = { run: () => run, render() {}, tell() {} }, el = { querySelector: () => null };
  const first = camera.call(live, el, true), second = camera.call(live, el, true), stream = streamStub();
  assert.equal(asked.length, 1);
  await camera.call(live, el, false);
  asked[0].resolve(stream);
  await Promise.all([first, second]);
  assert.deepEqual([stream.track.stopped, run.camera], [true, null]);

  let opened = 0;
  const open = held(), stopped = [], { cameraOn, cameraOff } = load([['cameraOn', '20e-editor-take.js'], ['cameraOff', '20e-editor-take.js']], { cameraBubble: { open: () => { opened++; return open.promise; }, make: () => ({ dataset: {}, remove() {} }), show() {}, stop: media => { if (media) stopped.push(media); } }, CAMERA_CORNERS: ['br'], showToast() {}, ui: key => key });
  const take = { cameraOn, cameraOff, camera: null, bubble: null };
  const both = [take.cameraOn(), take.cameraOn()], picture = streamStub();
  open.resolve(picture);
  assert.deepEqual([await Promise.all(both), opened, take.camera], [[true, true], 1, picture]);
  take.cameraOff();
  const late = take.cameraOn();
  take.cameraOff();
  assert.deepEqual([await late, take.camera, stopped], [false, null, [picture, picture]]);
});

test("Find closes the What's new card before the keyboard goes to its field", () => {
  const done = [], field = { value: '', focus: () => done.push('field'), select() {} };
  const { open } = load([['open', '20-editor-find.js']], { editorCanvas: { finishTyping() {} }, window: { getSelection: () => '' }, editorHelp: { closeNew: () => done.push('card') }, playAgain() {} });
  open.call({ element: { hidden: true, querySelector: () => field }, isOpen: () => false, drawOptions() {}, search() {}, text: '' });
  assert.deepEqual(done, ['card', 'field']);
});
