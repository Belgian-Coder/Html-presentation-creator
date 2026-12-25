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
