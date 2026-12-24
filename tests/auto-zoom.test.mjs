// Unit test of F7: the zoom that brings a click's boxes to the middle of the slide.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

test('the zoom of a click: level from the area, the shift kept inside the slide', () => {
  const { zoomPlan } = load([['zoomPlan', '06-behaviours.js']], { CONFIG: { autoZoomMin: 1.15, autoZoomMax: 1.8 }, clamp: (value, low, high) => Math.min(high, Math.max(low, value)) });
  assert.equal(zoomPlan([], 1600, 900), null);
  assert.equal(zoomPlan([{ x: 0, y: 0, width: 1500, height: 100 }], 1600, 900), null);   // (too little to gain)
  assert.deepEqual(plain(zoomPlan([{ x: 700, y: 400, width: 200, height: 100 }], 1600, 900)), { level: 1.8, x: 0, y: 0 });
  assert.deepEqual(plain(zoomPlan([{ x: 0, y: 0, width: 100, height: 100 }, { x: 200, y: 100, width: 100, height: 100 }], 1600, 900)), { level: 1.8, x: 640, y: 360 });
  assert.equal(zoomPlan([{ x: 0, y: 0, width: 1000, height: 100 }], 1600, 900).level, 1.36);
  assert.equal(zoomPlan([{ x: 0, y: 0, width: 1500, height: 800 }], 1600, 900, 2).level, 2);   // (set by hand)
});
