// B123, B124: the presenting window counts a camera that only the audience window turned on, and tells that window of a change at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

function windows() {
  const told = [];
  const liveCamera = { on: false, inObs: false, remote: { on: false, live: false, asking: false, error: '' } };
  const demo = { on: true, toldCamera: false, tell() { this.toldCamera = this.cameraOn(); told.push(this.toldCamera); } };
  const { cameraOn, cameraNews } = load([['cameraOn', '12c-demo.js'], ['cameraNews', '12c-demo.js']], { liveCamera, currentScene: () => null });
  Object.assign(demo, { cameraOn, cameraNews });
  const { fromAudience } = load([['fromAudience', '07-fx-live-camera.js']], { sync: { isAudience: false }, demoMode: demo, showToast() {}, ui: key => key });
  return { demo, told, heard: state => fromAudience.call(liveCamera, state) };
}

test('a slide camera turned on in the audience window counts in the presenting window', () => {
  const { demo, heard } = windows();
  heard({ on: false, live: true });
  assert.equal(demo.cameraOn(), true);
});

test('the audience window hears at once that the camera went on or off, and only then', () => {
  const { told, heard } = windows();
  heard({ on: true, live: true });
  heard({ on: true, live: true });
  heard({ on: false, live: false });
  assert.deepEqual(told, [true, false]);
});
