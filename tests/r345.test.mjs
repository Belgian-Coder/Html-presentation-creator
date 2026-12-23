// Unit tests of round 345: touch faults the round's search found (reading view, phone slide view, presenter tap, pinch).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

test('P in a reading view with no talk behind it does not freeze its Previous and Next', () => {
  const { backToLive } = load([['backToLive', '16c-reading-view.js']], { announce() {}, ui: key => key, peerWindow: () => null });
  const view = { following: false, update() {}, focusPage() {} };
  backToLive.call(view);
  assert.equal(view.following, false, 'no presenter window: nothing to follow');
});

/** The end of a touch on the full-screen slide view; the step taken (0 none). */
function tapEnd(chevrons) {
  let stepped = 0;
  const { phoneSlideView } = load(['phoneSlideView'], { performance: { now: () => 0 }, slideViewSwipeDown: () => false, slideViewSwipeSide: () => 0, SLIDE_VIEW_GUARD: 24 });
  const layer = { querySelectorAll: () => chevrons };
  phoneSlideView.end.call({ gesture: { kind: 'tap', x: 1, y: 1 }, turned: false, step: side => { stepped = side; }, sideAt: () => 0, lastTap: 0, paint() {}, layer, zoom: 1 },
    { touches: [], changedTouches: [{ clientX: 10, clientY: 10 }], target: {}, cancelable: false, timeStamp: 1000 });
  return stepped;
}

test('a tap on a chevron\'s place steps, also at the screen edge and on a live slide that lets the finger through', () => {
  const chevron = (back, box) => ({ classList: { contains: () => back }, getBoundingClientRect: () => box });
  const under = { left: 0, right: 44, top: 0, bottom: 44, width: 44 }, away = { left: 300, right: 344, top: 0, bottom: 44, width: 44 };
  assert.equal(tapEnd([chevron(true, under), chevron(false, away)]), -1);
  assert.equal(tapEnd([chevron(true, away), chevron(false, under)]), 1);
  assert.equal(tapEnd([chevron(true, { left: 0, right: 0, top: 0, bottom: 0, width: 0 })]), 0, 'a hidden chevron takes no tap');
});

test('a small pinch on the full-screen slide snaps back also when one finger lifts first', () => {
  const { phoneSlideView } = load(['phoneSlideView'], { performance: { now: () => 0 }, slideViewSwipeDown: () => false, slideViewSwipeSide: () => 0, SLIDE_VIEW_GUARD: 24 });
  const view = { gesture: { kind: 'pinch' }, turned: false, zoom: 1.05, x: 5, y: 5, paint() {}, layer: { querySelectorAll: () => [] }, lastTap: 0 };
  phoneSlideView.end.call(view, { touches: [{ clientX: 1, clientY: 1 }] });
  phoneSlideView.end.call(view, { touches: [], changedTouches: [{ clientX: 1, clientY: 1 }], timeStamp: 1 });
  assert.deepEqual([view.zoom, view.x, view.y], [1, 0, 0]);
});

test('with no presenter window left, a step on a following reading view goes on from the slide on screen', () => {
  let shown = -1;
  const { move } = load([['move', '16c-reading-view.js']], { peerWindow: () => null, state: { currentIndex: 3 }, readingStep: (from, direction) => from + direction, nextSlideIndex: 0, previousSlideIndex: 0, talkPosition: 0 });
  const view = { following: true, pinned: 0, limited: index => index, linked: () => true, show: index => { shown = index; } };
  move.call(view, -1);
  assert.deepEqual([view.following, shown], [false, 2]);
});

/** The end of a touch on the slide (js 09) with `gesture`; what happened. */
function touchEnd(gesture, more) {
  const happened = [];
  const { end } = load([['end', '09-controls-touch.js']], { pointerTools: { isOn: () => false }, reviewMode: { isOpen: () => false } });
  end.call(Object.assign({ gesture, zoom: 1.02, fit: () => happened.push('fit'), tappedOwn: () => (happened.push('slide'), true), playedByTouch: () => false }, more),
    { type: 'touchend', touches: [], changedTouches: [{ clientX: 5, clientY: 5 }], timeStamp: 100, preventDefault() {}, target: {} });
  return happened;
}

test('a small pinch snaps back also when one finger lifts first', () => {
  assert.deepEqual(touchEnd({ kind: 'pan', x: 5, y: 5 }), ['fit']);
});

test('a tap on a poll row of the presenter\'s own slide is the row\'s, not Back or Next', () => {
  assert.deepEqual(touchEnd({ kind: 'tap', own: true, x: 5, y: 5, at: 0 }), ['slide']);
  assert.deepEqual(touchEnd({ kind: 'tap', own: true, x: 5, y: 5, at: 0 }, { playedByTouch: () => true }), []);
});
