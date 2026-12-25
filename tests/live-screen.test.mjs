// Unit tests of the live screen's pure helpers (07-fx-live-screen.js): crop text, crop fit, box-to-picture points, drag crops, frame sizes, error words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const live = load(['clamp', 'LIVE_WHOLE', 'parseLiveCrop', 'liveCropText', 'liveCropFit', 'liveBoxToSource', 'liveCropFromDrag', 'liveFrameSize', 'liveErrorKey']);
const near = (actual, expected) => Object.keys(expected).forEach(key => assert.ok(Math.abs(actual[key] - expected[key]) < 1e-9, key + ': ' + actual[key] + ' is not ' + expected[key]));

test('crop text: percent or 0 to 1, clamped inside the picture; the whole picture or a bad text is no crop', () => {
  assert.deepEqual(plain(live.parseLiveCrop('10% 20% 50% 40%')), { x: 0.1, y: 0.2, w: 0.5, h: 0.4 });
  assert.deepEqual(plain(live.parseLiveCrop('0.1, 0.2, 0.5, 0.4')), { x: 0.1, y: 0.2, w: 0.5, h: 0.4 });
  near(live.parseLiveCrop('80% 80% 50% 50%'), { x: 0.8, y: 0.8, w: 0.2, h: 0.2 });   // (cut at the edge)
  assert.equal(live.parseLiveCrop('0 0 100% 100%'), null);
  assert.equal(live.parseLiveCrop('10% 20% 50%'), null);
  assert.equal(live.parseLiveCrop('a b c d'), null);
  assert.equal(live.parseLiveCrop(''), null);
  assert.equal(live.parseLiveCrop('10% 10% 1% 50%'), null);   // (too thin)
  assert.equal(live.liveCropText({ x: 0.1, y: 0.025, w: 0.5, h: 0.4 }), '10% 2.5% 50% 40%');
  assert.equal(live.liveCropText(null), '');
  assert.deepEqual(plain(live.parseLiveCrop(live.liveCropText({ x: 0.25, y: 0.1, w: 0.5, h: 0.6 }))), { x: 0.25, y: 0.1, w: 0.5, h: 0.6 });
});

test('fit: the whole picture is letterboxed or pillarboxed, centred', () => {
  near(live.liveCropFit(null, 16 / 9, 16 / 9), { left: 0, top: 0, width: 1, height: 1 });
  near(live.liveCropFit(null, 4 / 3, 16 / 9), { left: 0.125, top: 0, width: 0.75, height: 1 });   // (a narrower picture: bars left and right)
  near(live.liveCropFit(null, 21 / 9, 16 / 9), { left: 0, top: (1 - (16 / 9) / (21 / 9)) / 2, width: 1, height: (16 / 9) / (21 / 9) });
  near(live.liveCropFit(null, 0, 16 / 9), { left: 0, top: 0, width: 1, height: 1 });   // (no size known yet: 16:9)
});

test('fit: a crop fills the box at its own shape; the picture is scaled up and moved so the crop lands in the middle', () => {
  const crop = { x: 0.5, y: 0.5, w: 0.5, h: 0.5 };   // (the bottom-right quarter of a 16:9 picture is 16:9 too)
  near(live.liveCropFit(crop, 16 / 9, 16 / 9), { left: -1, top: -1, width: 2, height: 2 });
  const tall = { x: 0.25, y: 0, w: 0.25, h: 1 };   // (a tall strip: as high as the box, centred)
  const fit = live.liveCropFit(tall, 16 / 9, 16 / 9);
  const stripWidth = (0.25 * 16 / 9) / (16 / 9);   // (its shape against the box's)
  near(fit, { width: stripWidth / 0.25, height: 1, top: 0 });
  near({ x: fit.left + 0.25 * fit.width }, { x: (1 - stripWidth) / 2 });   // (its left edge sits where the centred strip starts)
  assert.ok(Math.abs(fit.width / fit.height * (16 / 9) - 16 / 9) < 1e-9);   // (the picture keeps its own shape: no stretching)
});

test('box points go to picture points through the fit, clamped to the picture', () => {
  const fit = live.liveCropFit(null, 4 / 3, 16 / 9);
  near(live.liveBoxToSource({ x: 0.5, y: 0.5 }, fit), { x: 0.5, y: 0.5 });
  near(live.liveBoxToSource({ x: 0.125, y: 0 }, fit), { x: 0, y: 0 });
  near(live.liveBoxToSource({ x: 0, y: 1 }, fit), { x: 0, y: 1 });   // (in the black bar: the picture's edge)
  near(live.liveBoxToSource({ x: 0.875, y: 0.25 }, fit), { x: 1, y: 0.25 });
});

test('a drag picks the part of the picture under it, either way round; a click is no crop', () => {
  const fit = live.liveCropFit(null, 16 / 9, 16 / 9);
  near(live.liveCropFromDrag({ x: 0.6, y: 0.7 }, { x: 0.2, y: 0.1 }, fit), { x: 0.2, y: 0.1, w: 0.4, h: 0.6 });
  assert.equal(live.liveCropFromDrag({ x: 0.5, y: 0.5 }, { x: 0.51, y: 0.52 }, fit), null);
  const zoomed = live.liveCropFit({ x: 0.5, y: 0.5, w: 0.5, h: 0.5 }, 16 / 9, 16 / 9);   // (a drag over a cropped view: in the picture's own terms)
  near(live.liveCropFromDrag({ x: 0, y: 0 }, { x: 1, y: 1 }, zoomed), { x: 0.5, y: 0.5, w: 0.5, h: 0.5 });
});

test('frame size: made smaller to the width limit, same shape, whole pixels; nothing for an empty video', () => {
  assert.deepEqual(plain(live.liveFrameSize(2560, 1440, 1280)), { width: 1280, height: 720 });
  assert.deepEqual(plain(live.liveFrameSize(800, 600, 1280)), { width: 800, height: 600 });
  assert.deepEqual(plain(live.liveFrameSize(3000, 1, 1280)), { width: 1280, height: 2 });
  assert.deepEqual(plain(live.liveFrameSize(0, 0, 1280)), { width: 0, height: 0 });
});

test('error words: denied, not found, other; for the window and for the camera', () => {
  assert.equal(live.liveErrorKey({ name: 'NotAllowedError' }, false), 'fx.ls.denied');
  assert.equal(live.liveErrorKey({ name: 'NotAllowedError' }, true), 'fx.ls.cameraDenied');
  assert.equal(live.liveErrorKey({ name: 'NotFoundError' }, true), 'fx.ls.noCamera');
  assert.equal(live.liveErrorKey({ name: 'AbortError' }, false), 'fx.ls.failed');
  assert.equal(live.liveErrorKey(null, true), 'fx.ls.cameraFailed');
});

test('a connection lost during a pause: the picture stays, and Resume empties the video so the frames show', () => {
  let show, lost;
  const { liveScreen } = load([['liveScreen', '07-fx-live-screen.js']], { effects: { push() {} }, screenLink: { ask: (id, s, l) => { show = s; lost = l; }, taking: new Map() }, sync: { isAudience: true } });
  const video = { srcObject: null, play: () => Promise.resolve(), pause() {} };
  const el = { closest: () => null, querySelector: selector => (selector === '.fx-ls-video' ? video : null), querySelectorAll: () => [video] };
  const run = { on: true, paused: false };
  Object.assign(liveScreen, { run: () => run, fit() {}, render() {} });
  liveScreen.take(el);
  show('screen', {});
  liveScreen.message(el, { kind: 'state', on: true, direct: true, paused: true });
  lost();
  assert.ok(video.srcObject);
  liveScreen.message(el, { kind: 'state', on: true, direct: false, paused: false });
  assert.equal(video.srcObject, null);
});
