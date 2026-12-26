// Present with OBS (F1): where the camera is, and the boxes drawn for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const PIECES = ['CAMERA_CORNERS', 'CAMERA_SIZES', 'CAMERA_SHAPES', 'CAMERA_FRAMES', 'CAMERA_LOOK', 'CAMERA_PLACES', 'cameraPlaceOf', 'cameraPlaceFor', 'obsLayout'];
const app = () => load(PIECES);
const node = value => ({ getAttribute: () => value });

test('a data-cam value: words in any order, unknown ones fall back to bottom right, medium, round', () => {
  const { cameraPlaceOf } = app();
  assert.deepEqual(plain(cameraPlaceOf('')), { place: 'bottom-right', size: 'm', shape: 'circle', frame: 'noframe' });
  assert.equal(cameraPlaceOf('border-shadow top-left').frame, 'border-shadow');
  assert.deepEqual(plain(cameraPlaceOf('l rounded top-left')), { place: 'top-left', size: 'l', shape: 'rounded', frame: 'noframe' });
  assert.deepEqual(plain(cameraPlaceOf('off')).place, 'off');
  assert.deepEqual(plain(cameraPlaceOf('nonsense')).place, 'bottom-right');
});

test('a slide\'s own data-cam wins over the talk\'s', () => {
  const { cameraPlaceFor } = app();
  assert.equal(cameraPlaceFor(node('half'), node('off')).place, 'off');
  assert.equal(cameraPlaceFor(node('half'), node(null)).place, 'half');
});

test('the boxes: beside and half never cover the slide, full hides it, corners lie over it', () => {
  const { obsLayout, cameraPlaceOf } = app();
  const at = value => plain(obsLayout(cameraPlaceOf(value), 1600, 900));
  for (const value of ['beside-right', 'beside-left', 'half', 'beside-right l rounded', 'beside-left rounded']) {
    const { pane, box } = at(value);
    assert.ok(box.x + box.width <= pane.x + .01 || box.x >= pane.x + pane.width - .01, value + ' covers the slide');
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 1600.01 && box.y + box.height <= 900.01, value + ' leaves the window');
  }
  assert.equal(at('full').pane, null);
  assert.equal(at('off').box, null);
  assert.equal(at('off').pane.width, 1600);
  const corner = at('bottom-right');
  assert.ok(corner.box.x > 1200 && corner.box.y > 500 && corner.pane.width === 1600);
});

test('a corner camera covers words under it, not beside it; beside and off cover nothing', () => {
  const { cameraCovers, cameraPlaceOf } = load(PIECES.concat('cameraCovers'));
  const under = { x: 1400, y: 700, width: 100, height: 40 }, above = { x: 100, y: 100, width: 300, height: 60 };
  assert.equal(cameraCovers(cameraPlaceOf('bottom-right'), under, 1600, 900), true);
  assert.equal(cameraCovers(cameraPlaceOf('bottom-right'), above, 1600, 900), false);
  assert.equal(cameraCovers(cameraPlaceOf('beside-right'), under, 1600, 900), false);
  assert.equal(cameraCovers(cameraPlaceOf('off'), under, 1600, 900), false);
});

test('the OBS window: the camera goes out on a slide without one, is claimed only while in use, and Ctrl+C is not C', () => {
  const sent = [], stopped = [];
  let box = { x: 0, y: 0, width: 10, height: 10, radius: '0' };
  const { obsWindow } = load(['OBS_KEYS', 'obsWindow'], {
    sendToPeer: (type, payload) => sent.push(payload.own), cameraBubble: { stop: stream => stopped.push(stream), supported: () => false },
    isBlank: () => false, audienceHold: { on: false }, sync: {}, fitStageToWindow() {}, ui: key => key,
    deck: { classList: { toggle() {} } }, currentScene: () => null, DECK_ID: 'x', cameraPlaceFor: () => ({ frame: 'noframe' }), window: { innerWidth: 1600, innerHeight: 900 },
  });
  obsWindow.place = () => ({ pane: null, box });
  obsWindow.pane = { style: {} };
  obsWindow.sizeNote = {};
  obsWindow.box = { style: {}, classList: { toggle() {} }, querySelector: () => ({ style: {} }) };
  obsWindow.stream = 'camera';
  box = null;
  obsWindow.update();
  assert.deepEqual(stopped, ['camera']);
  assert.equal(sent.at(-1), false);
  for (let i = 0; i < 5; i++) obsWindow.update();
  assert.equal(sent.length, 2, 'the owner is told again once a second');
  assert.equal(obsWindow.onKey({ key: 'c', ctrlKey: true }), false);
  assert.equal(obsWindow.way, 'window');
});
