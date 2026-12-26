// Demo mode (F15 part 1a): its state, what waits while it is on, and who may ask for a shared picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

function demo(stubs = {}) {
  const told = [], toasts = [];
  const { demoMode } = load([['demoMode', '12c-demo.js'], ['demoLook', '12c-demo.js'], ['demoZoomAt', '12c-demo.js']], {
    window: { addEventListener() {} }, sync: {}, ui: key => key, showToast: text => toasts.push(text), talkEnd: { close() {}, pace() {} }, selfRunning: { schedule() {} }, updatePresenterView() {},
    sendToPeer: (type, payload) => told.push([type, payload]), currentScene: () => null, screenLink: { windows: () => [{}], has: () => false, close() {}, pace() {} }, LIVE_RELAY: { everyMs: 100 },
    setInterval: () => 1, clearInterval() {}, presenter: { panel: null }, operatorDesk: {}, liveCamera: { remote: {} }, ...stubs,
  });
  demoMode.updateRow = () => {};
  return { demoMode, told, toasts };
}

test('Demo with nothing chosen says so and stays off', () => {
  const { demoMode, toasts, told } = demo();
  demoMode.toggle();
  assert.deepEqual(toasts, ['demo.none']);
  assert.equal(demoMode.on, false);
  assert.equal(demoMode.holds(), false);
  assert.equal(told.length, 0);
});

test('Demo stays off when no window shows the slides, so Next never waits for nothing', () => {
  const { demoMode, toasts } = demo({ screenLink: { windows: () => [], has: () => false, close() {}, pace() {} } });
  demoMode.stream = { getTracks: () => [] };
  demoMode.toggle();
  assert.equal(demoMode.holds(), false);
  assert.deepEqual(toasts, ['demo.noWindow']);
});

test('Demo on and off tells the other windows; the end of the sharing switches it off', () => {
  const { demoMode, told } = demo();
  let stopped = 0;
  demoMode.stream = { getTracks: () => [{ stop: () => stopped++ }] };
  demoMode.toggle();
  assert.equal(demoMode.holds(), true);
  assert.equal(told.at(-1)[1].on, true);
  demoMode.toggle();
  assert.equal(told.at(-1)[1].on, false);
  demoMode.toggle();
  demoMode.forget();
  assert.equal(stopped, 1);
  assert.equal(demoMode.holds(), false);
  assert.deepEqual({ ...told.at(-1)[1] }, { on: false, ready: false, direct: false });
});

test('Next, Back and slide numbers wait while a demo runs, but what the other window says is done', () => {
  const sync = { applyingRemoteMessage: false, isAudience: false };
  let on = true;
  const said = [];
  const { demoHoldsSlide } = load([['demoHoldsSlide', '08-navigation-2.js']], { sync, hasPresenterView: () => true, demoMode: { holds: () => on }, showToast: text => said.push(text), ui: key => key });
  assert.equal(demoHoldsSlide(), true);
  assert.deepEqual(said, ['demo.blocked']);
  sync.applyingRemoteMessage = true;
  assert.equal(demoHoldsSlide(), false);
  sync.applyingRemoteMessage = false;
  on = false;
  assert.equal(demoHoldsSlide(), false);
});

test('a shared picture is offered only to a window that shows the slides', () => {
  const offered = [], mine = {}, other = {};
  const { screenLink } = load([['screenLink', '07-screen-link.js']], { sync: { isAudience: false }, RTCPeerConnection: function () {} });
  screenLink.windows = () => [mine];
  screenLink.offer = (id, win) => offered.push([id, win]);
  screenLink.serve('demo', () => ({ screen: null, camera: null }), () => {});
  screenLink.signal(other, { id: 'demo', need: true });
  screenLink.signal(mine, { id: 'other', need: true });
  assert.equal(offered.length, 0);
  screenLink.signal(mine, { id: 'demo', need: true });
  assert.equal(offered.length, 1);
});

// F17: the look of a demo (camera, pause, zoom) and its keys.
const names = ['demoMode', 'demoLook', 'demoZoomAt', 'demoZoomCrop', 'demoCamBox', 'demoKeyAction', 'DEMO_LOOK_KEYS', 'DEMO_PANS'].map(name => [name, '12c-demo.js']);
function looks(camera = true) {
  const told = [];
  let bubble = 0;
  const all = load(names, {
    window: { addEventListener() {} }, sync: {}, ui: key => key, showToast() {}, talkEnd: { close() {}, pace() {} }, selfRunning: { schedule() {} }, updatePresenterView() {}, presenter: { panel: null },
    sendToPeer: (type, payload) => told.push([type, payload]), currentScene: () => null, screenLink: { windows: () => [{}], has: () => true, close() {}, pace() {} }, LIVE_RELAY: { everyMs: 100 },
    setInterval: () => 1, clearInterval() {}, setTimeout: run => run(), deck: {}, operatorDesk: {}, liveCamera: { on: camera, remote: {}, inObs: false, look: () => ({ corner: 'bottom-right' }), toggle: () => bubble++ },
    CAMERA_CORNERS: ['bottom-right', 'bottom-left', 'top-left', 'top-right'], cameraNext: (list, value) => list[(list.indexOf(value) + 1) % list.length], clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
  });
  all.demoMode.updateRow = () => {};
  all.demoMode.stream = { getTracks: () => [] };
  return Object.assign(all, { told, bubbles: () => bubble });
}

test('The demo look changes only while the demo is on, and is fresh the next time', () => {
  const { demoMode, told } = looks();
  demoMode.control('cam');
  assert.equal(told.length, 0);
  demoMode.toggle();
  demoMode.control('cam');
  assert.equal(demoMode.look.cam, 'small');
  demoMode.control('cam');
  assert.equal(demoMode.look.cam, 'off');
  demoMode.control('cam');
  assert.equal(demoMode.look.cam, '');
  demoMode.control('corner');
  assert.equal(told.at(-1)[1].look.corner, 'bottom-left');   // (on from the corner it is in)
  demoMode.control('zoom');
  demoMode.toggle();
  assert.equal(told.at(-1)[1].look, undefined);
  demoMode.toggle();
  assert.deepEqual([demoMode.look.zoom, demoMode.look.corner], [false, '']);
});

test('V keeps its meaning when no camera is on', () => {
  const { demoMode, bubbles } = looks(false);
  demoMode.toggle();
  demoMode.key('cam');
  assert.equal(bubbles(), 1);
  assert.equal(demoMode.look.cam, '');
  demoMode.key();
  assert.equal(demoMode.on, false);   // (no action: O)
});

test('Zoom moves by a quarter of what shows and never leaves the picture', () => {
  const { demoMode, demoZoomCrop } = looks();
  demoMode.toggle();
  demoMode.control('pan', [1, 0]);
  assert.equal(demoMode.look.at.x, .5);   // (not zoomed: nothing moves)
  demoMode.control('zoom');
  demoMode.control('pan', [1, 0]);
  assert.equal(demoMode.look.at.x, .625);
  for (let i = 0; i < 5; i++) demoMode.control('pan', [1, 1]);
  assert.deepEqual({ ...demoMode.look.at }, { x: .75, y: .75 });
  assert.deepEqual({ ...demoZoomCrop(demoMode.look.at) }, { x: .5, y: .5, w: .5, h: .5 });
  demoMode.control('at', { x: -3, y: NaN });
  assert.deepEqual({ ...demoMode.look.at }, { x: .25, y: .5 });
});

test('A camera shrinks toward its corner, moves to another one, or hides', () => {
  const { demoCamBox } = looks();
  const room = { width: 1920, height: 1000 }, box = { x: 1580, y: 660, width: 300, height: 300 };
  assert.deepEqual({ ...demoCamBox(box, { cam: 'small', corner: '' }, room) }, { width: 195, height: 195, x: 1685, y: 765 });
  assert.deepEqual({ ...demoCamBox(box, { cam: '', corner: 'top-left' }, room) }, { width: 300, height: 300, x: 40, y: 40 });
  assert.equal(demoCamBox(box, { cam: 'off', corner: '' }, room), null);
});

test('The keys of the look: letters without Shift, Shift with an arrow', () => {
  const { demoKeyAction } = looks();
  assert.equal(demoKeyAction({ key: 'K' })[0], 'pause');
  assert.equal(demoKeyAction({ key: 'C', shiftKey: true }), null);   // (Shift+C stays the chapter list)
  assert.deepEqual([...demoKeyAction({ key: 'ArrowUp', shiftKey: true })[1]], [0, -1]);
  assert.equal(demoKeyAction({ key: 'ArrowUp' }), null);
  assert.equal(demoKeyAction({ key: 'v', ctrlKey: true }), null);
});

test('A demo that is off sends one frame a second, a demo that is on has no cap', async () => {
  const { screenLink } = load([['screenLink', '07-screen-link.js']], {});
  const encoding = {}, sender = { getParameters: () => ({ encodings: [encoding] }), setParameters: () => Promise.resolve() };
  let on = false;
  screenLink.serve('demo', () => ({ screen: null, camera: null }), () => {}, () => on);
  screenLink.sending.set('demo', new Map([['window', { screen: sender }]]));
  screenLink.pace('demo');
  await new Promise(done => setImmediate(done));   // (one setParameters at a time)
  assert.equal(encoding.maxFramerate, 1);
  on = true;
  screenLink.pace('demo');
  await new Promise(done => setImmediate(done));   // (one setParameters at a time)
  assert.equal(encoding.maxFramerate, undefined);
  assert.equal(encoding.maxBitrate, 20e6);
});

test('a demo started or ended by hand drops a Demo cue that waits for the end of a Hold', () => {
  const operatorDesk = { demoCue: {} };
  const { demoMode } = demo({ operatorDesk, deck: {} });
  demoMode.stream = { getTracks: () => [] };
  demoMode.pauseMedia = demoMode.resumeMedia = demoMode.tell = () => {};
  demoMode.toggle();
  assert.equal(operatorDesk.demoCue, null);
});

test('Stop during a Hold drops the waiting Demo cue, so the next screen does not start by it', () => {
  const operatorDesk = { demoCue: {} };
  const { demoMode } = demo({ operatorDesk, deck: {}, hasPresenterView: () => false });
  demoMode.stream = { getTracks: () => [] };   // (chosen, and Hold keeps the demo off)
  demoMode.tell = demoMode.updateRow = () => {};
  demoMode.forget();
  assert.equal(operatorDesk.demoCue, null);
});

test('a paused demo sends its still once; again only with a snapshot for a window that joins', async () => {
  const later = [], picture = new ArrayBuffer(4);
  const { demoMode, told } = demo({ liveFrameSize: (width, height) => ({ width, height }), setTimeout: run => later.push(run),
    document: { createElement: () => ({ getContext: () => ({ drawImage() {} }), toBlob: done => done({ arrayBuffer: () => Promise.resolve(picture) }) }) } });
  const stills = () => told.filter(([type]) => type === 'demo-frame').length;
  Object.assign(demoMode, { stream: {}, on: true, source: { videoWidth: 4, videoHeight: 2 } });
  demoMode.pause(true);
  await new Promise(done => setImmediate(done));
  assert.equal(stills(), 1);
  demoMode.tell(); demoMode.tell();   // (the presenter view's 3-second round)
  assert.equal(stills(), 1);
  assert.equal(demoMode.snapshot().still.buffer, picture);   // (in the snapshot itself: never before it)
  assert.equal(stills(), 1);
});

test('C without a camera leaves the demo\'s corner alone', () => {
  const { demoMode } = looks(false);
  demoMode.toggle();
  demoMode.control('corner');
  assert.equal(demoMode.look.corner, '');
});

test('C from a window that sees a camera moves the corner; the others are told whether there is one', () => {
  const { demoMode, told } = looks(false);
  demoMode.toggle();
  demoMode.key('corner', true);
  assert.equal(demoMode.look.corner, 'bottom-left');
  assert.equal(told.at(-1)[1].camera, false);
});

test('a showing window puts the layer up and knows of the presenting window\'s camera, also from a snapshot', () => {
  const element = () => ({ hidden: true, dataset: {}, style: {}, textContent: '', classList: { toggle() {}, remove() {}, add() {} } });
  const layer = Object.assign(element(), { querySelector: () => element() });
  const { demoMode } = demo({ sync: { isAudience: true, kind: { audience: true }, view: 'audience' }, deck: element(), screenLink: { windows: () => [{}], has: () => false, close() {}, ask() {}, pace() {} }, audienceIsHeld: () => false, setTimeout() {}, currentScene: () => null });
  Object.assign(demoMode, { build: () => layer, pauseMedia() {}, resumeMedia() {}, place() {}, showCameras() {} });
  demoMode.apply({ on: true, ready: true, direct: true, camera: true });
  assert.equal(layer.hidden, false);
  assert.equal(demoMode.peerCamera, true);
  Object.assign(demoMode, { stream: {}, on: true });
  assert.equal(demoMode.snapshot().camera, false);
});
