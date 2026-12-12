// Unit tests of round 234 (phone): where the full-screen slide sits and when a swipe closes it, and what a swipe over the remote's notes asks for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const slide = { w: 1600, h: 900 }, screen = { w: 390, h: 844 };

test('slideViewPlace: fitted at zoom 1 (centred, width-limited), clamped zoom, and the slide never leaves the screen', () => {
  const { slideViewPlace } = load(['slideViewPlace']);
  const fitted = slideViewPlace(1, 50, -30, screen, slide);
  assert.deepEqual([fitted.zoom, fitted.x, fitted.y], [1, 0, 0]);
  assert.ok(Math.abs(fitted.base - 390 / 1600) < 1e-9);
  assert.equal(slideViewPlace(9, 0, 0, screen, slide).zoom, 4);
  assert.equal(slideViewPlace(0.2, 0, 0, screen, slide).zoom, 1);
  const zoomed = slideViewPlace(4, 9999, -9999, screen, slide);   // (4 times: 1560 px wide on a 390 px screen: 585 px of room each side; 877.5 px high on 844: 16.75 px)
  assert.ok(Math.abs(zoomed.x - 585) < 1e-6);
  assert.ok(Math.abs(zoomed.y + 16.75) < 1e-6);
  const lying = slideViewPlace(2, 5, 5, { w: 844, h: 390 }, slide);   // (lying down: the slide is height-limited)
  assert.ok(Math.abs(lying.base - 390 / 900) < 1e-9);
});

test('slideViewSwipeDown: a long, mostly vertical pull on a fitted slide closes it; zoomed, short or sideways pulls do not', () => {
  const { slideViewSwipeDown } = load(['slideViewSwipeDown']);
  assert.equal(slideViewSwipeDown(5, 120, 1), true);
  assert.equal(slideViewSwipeDown(0, 60, 1), false);
  assert.equal(slideViewSwipeDown(100, 120, 1), false);
  assert.equal(slideViewSwipeDown(0, 200, 2), false);
  assert.equal(slideViewSwipeDown(0, -200, 1), false);
});

test('remoteSwipeOf: left is next, right is prev; short or mostly vertical swipes ask nothing', () => {
  const { remoteSwipeOf } = load(['remoteSwipeOf']);
  assert.equal(remoteSwipeOf(-80, 10), 'next');
  assert.equal(remoteSwipeOf(80, -10), 'prev');
  assert.equal(remoteSwipeOf(-30, 0), '');
  assert.equal(remoteSwipeOf(-80, 70), '');
});

test('livePillState: shows only when paused with a talk behind and the talk is ahead; pulses once per move of the talk', () => {
  const { livePillState: raw } = load(['livePillState']), livePillState = options => JSON.parse(JSON.stringify(raw(options)));   // (an object from the vm: copied to compare)
  assert.deepEqual(livePillState({ paused: true, alone: false, live: 3, shown: 3, last: 3 }), { show: false, pulse: false });
  assert.deepEqual(livePillState({ paused: true, alone: false, live: 4, shown: 3, last: 3 }), { show: true, pulse: true });
  assert.deepEqual(livePillState({ paused: true, alone: false, live: 4, shown: 3, last: 4 }), { show: true, pulse: false });
  assert.equal(livePillState({ paused: false, alone: false, live: 4, shown: 3, last: 3 }).show, false);
  assert.equal(livePillState({ paused: true, alone: true, live: 4, shown: 3, last: 3 }).show, false);
});
