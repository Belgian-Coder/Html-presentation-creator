// B123, B124: the presenting window counts a camera that only the audience window turned on, and tells that window of a change at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

function windows() {
  const told = [], sync = { isAudience: false, applyingRemoteMessage: false };
  const liveCamera = { on: false, inObs: false, remote: { on: false, live: false, asking: false, error: '' } };
  const demo = { on: true, toldCamera: false, tell() { this.toldCamera = this.cameraOn(); if (!sync.applyingRemoteMessage) told.push(this.toldCamera); } };   // (as sendToPeer: silent while a message is handled)
  const { cameraOn, cameraNews } = load([['cameraOn', '12c-demo.js'], ['cameraNews', '12c-demo.js']], { liveCamera, sync, currentScene: () => null });
  Object.assign(demo, { cameraOn, cameraNews });
  const { fromAudience } = load([['fromAudience', '07-fx-live-camera.js']], { sync, demoMode: demo, showToast() {}, ui: key => key, setTimeout, hasPresenterView: () => true });
  const heard = async state => {
    sync.applyingRemoteMessage = true;
    fromAudience.call(liveCamera, state);
    demo.cameraNews();   // (the presenter view is drawn anew before the message is done)
    sync.applyingRemoteMessage = false;
    await new Promise(done => setTimeout(done, 5));
  };
  return { demo, told, heard };
}

test('a slide camera turned on in the audience window counts in the presenting window', async () => {
  const { demo, heard } = windows();
  await heard({ on: false, live: true });
  assert.equal(demo.cameraOn(), true);
});

test('the audience window hears at once that the camera went on or off, and only then', async () => {
  const { told, heard } = windows();
  await heard({ on: true, live: true });
  await heard({ on: true, live: true });
  await heard({ on: false, live: false });
  assert.deepEqual(told, [true, false]);
});

// B128: through the real sendToPeer, updateRow and tell: the 3 s repeat that falls inside a message sends nothing, so it must not count as told.
test('the 3 s repeat during a camera-state message does not swallow the camera change', async () => {
  const sent = [], sync = { isAudience: false, applyingRemoteMessage: false, kind: {} };
  const liveCamera = { on: false, inObs: false, remote: { on: false, live: false, asking: false, error: '' } };
  const element = () => ({ classList: { toggle() {} }, setAttribute() {}, getBoundingClientRect: () => ({}), querySelector: () => element() });
  const preview = element(), source = element(), area = element();
  source.parentElement = preview;
  preview.querySelector = () => area;
  const row = Object.assign(element(), { querySelector: selector => selector === '.presenter-demo-preview' ? preview : element(), querySelectorAll: () => [] });
  const screenLink = { windows: () => ['audience'], has: () => true };
  const { sendToPeer } = load([['sendToPeer', '05-sync.js']], { sync, MESSAGE_SOURCE: 'presentation-deck', SYNC_ORIGIN: '*', audienceIsHeld: () => false, isGreeting: () => false, isReply: () => false,
    peerWindow: () => ({ postMessage: message => sent.push(message.payload.camera) }), sendToExtraWindows() {} });
  const methods = load([['cameraOn', '12c-demo.js'], ['cameraNews', '12c-demo.js'], ['tell', '12c-demo.js'], ['updateRow', '12c-demo.js']],
    { sync, liveCamera, screenLink, sendToPeer, currentScene: () => null, presenter: { panel: { querySelector: () => row } }, ui: key => key, clearInterval, LIVE_RELAY: { everyMs: 1000 } });
  const demo = { on: true, relay: 0, toldCamera: false, toldAt: 0, shownWindows: 1, look: { cam: '', paused: false, zoom: false }, title: '', source,
    stream: { getVideoTracks: () => [{ getSettings: () => ({}) }] } };
  for (const name of ['cameraOn', 'cameraNews', 'tell', 'updateRow']) demo[name] = methods[name];
  const { fromAudience } = load([['fromAudience', '07-fx-live-camera.js']], { sync, demoMode: demo, showToast() {}, ui: key => key, setTimeout, hasPresenterView: () => true });

  sync.applyingRemoteMessage = true;
  fromAudience.call(liveCamera, { on: true, live: true });
  demo.updateRow();   // (toldAt is older than 3 s: the repeat runs now, while the message is handled)
  sync.applyingRemoteMessage = false;
  await new Promise(done => setTimeout(done, 5));
  assert.deepEqual(sent, [true]);
});
