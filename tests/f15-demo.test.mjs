// Demo mode (F15 part 1a): its state, what waits while it is on, and who may ask for a shared picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

function demo(stubs = {}) {
  const told = [], toasts = [];
  const { demoMode } = load([['demoMode', '12c-demo.js']], {
    window: { addEventListener() {} }, ui: key => key, showToast: text => toasts.push(text), talkEnd: { close() {} }, selfRunning: { schedule() {} }, updatePresenterView() {},
    sendToPeer: (type, payload) => told.push([type, payload]), currentScene: () => null, screenLink: { windows: () => [{}], has: () => false, close() {} }, LIVE_RELAY: { everyMs: 100 },
    setInterval: () => 1, clearInterval() {}, ...stubs,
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
  const { demoMode, toasts } = demo({ screenLink: { windows: () => [], has: () => false, close() {} } });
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
