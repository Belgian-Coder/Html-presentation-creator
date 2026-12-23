// Unit tests of round 345: touch faults the round's search found (reading view, phone slide view, presenter tap, pinch).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

test('P in a reading view with no talk behind it does not freeze its Previous and Next', () => {
  const { backToLive } = load([['backToLive', '16c-reading-view.js']], { announce() {}, ui: key => key });
  const view = { following: false, linked: () => false, update() {}, focusPage() {} };
  backToLive.call(view);
  assert.equal(view.following, false);
  const linked = Object.assign(view, { linked: () => true });
  backToLive.call(linked);
  assert.equal(linked.following, true);
});

/** The end of a touch on the full-screen slide view; the step taken (0 none). */
function tapEnd(target) {
  let stepped = 0;
  const { phoneSlideView } = load(['phoneSlideView'], { performance: { now: () => 0 }, slideViewSwipeDown: () => false, slideViewSwipeSide: () => 0, SLIDE_VIEW_GUARD: 24 });
  phoneSlideView.end.call({ gesture: { kind: 'tap', x: 1, y: 1 }, turned: false, step: side => { stepped = side; }, sideAt: () => 0, lastTap: 0, paint() {} },
    { touches: [], changedTouches: [{ clientX: 1, clientY: 1 }], target, cancelable: false, timeStamp: 1000 });
  return stepped;
}

test('a tap on a chevron that reaches the screen edge still steps', () => {
  const chevron = back => ({ closest: () => ({ classList: { contains: () => back } }) });
  assert.equal(tapEnd(chevron(true)), -1);
  assert.equal(tapEnd(chevron(false)), 1);
  assert.equal(tapEnd({ closest: () => null }), 0);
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
