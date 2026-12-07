// Unit tests of the pure drawing steps of three effects: the what-if chart's range and curve (07-fx-what-if.js), the line-draw chart's points and svg (07-fx-charts-2.js),
// and the interval chart's Rows field (07-effect-settings-2.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['whatIfRange', 'whatIfCurvePath', 'lineDrawPlace', 'lineDrawSvg', 'cubicBezier', 'escapeHtml', 'fxParts', 'intervalParse']);
const x = index => index * 10, y = value => 100 - value;

test('whatIfRange: 8% room on each side; a flat line gets 1 above and below first', () => {
  assert.deepEqual(plain(ctx.whatIfRange(0, 100)), { low: -8, high: 108 });
  const flat = ctx.whatIfRange(5, 5);
  assert.ok(Math.abs(flat.low - 3.84) < 1e-9 && Math.abs(flat.high - 6.16) < 1e-9);
});

test('whatIfCurvePath: one point per place, a missing number lifts the pen', () => {
  assert.equal(ctx.whatIfCurvePath([1, 2, 3], 2, x, y), 'M0.0 99.0 L10.0 98.0 L20.0 97.0');
  assert.equal(ctx.whatIfCurvePath([1, NaN, 3, 4], 3, x, y), 'M0.0 99.0 M20.0 97.0 L30.0 96.0');
  assert.equal(ctx.whatIfCurvePath([NaN, NaN], 1, x, y), '');
});

test('whatIfCurvePath: a long slider keeps about 60 points and always ends at the last place', () => {
  const values = Array.from({ length: 1001 }, (_, index) => index);
  const path = ctx.whatIfCurvePath(values, 1000, x, y), points = path.split(/ [LM]|^M/).filter(Boolean);
  assert.ok(points.length <= 61 && points.length >= 50, String(points.length));
  assert.ok(path.endsWith('L10000.0 -900.0'));
});

test('lineDrawPlace: points spread over the width, scale from 0 with 8% room, `at` runs from 0 to 1 along the line', () => {
  const points = [{ value: 0 }, { value: 50 }, { value: 100 }];
  ctx.lineDrawPlace(points, 300, 0, 108);
  assert.deepEqual(points.map(point => point.x), [50, 150, 250]);
  assert.deepEqual(points.map(point => Math.round(point.y)), [108, 58, 8]);
  assert.equal(points[0].at, 0);
  assert.equal(points[2].at, 1);
  assert.ok(Math.abs(points[1].at - 0.5) < 1e-9);
});

test('lineDrawPlace: a negative value lowers the scale; all zeros still give a scale', () => {
  const below = [{ value: -10 }, { value: 10 }];
  ctx.lineDrawPlace(below, 200, 0, 100);
  assert.ok(below[0].y === 100 && below[1].y < 100);
  const zeros = [{ value: 0 }, { value: 0 }];
  ctx.lineDrawPlace(zeros, 200, 0, 100);
  assert.deepEqual(zeros.map(point => point.y), [100, 100]);
});

test('lineDrawSvg: the gradient, three grid lines, the area under the line and one circle per point (a callout is marked)', () => {
  const points = [{ value: 1, tip: 'Jan: 1' }, { value: 3, tip: 'Feb: <3>', callout: 'Peak' }];
  ctx.lineDrawPlace(points, 200, 0, 100);
  const line = 'M50.0 66.0 L150.0 0.0';
  const svg = ctx.lineDrawSvg(points, line, 200, 120, 0, 100, 'grad-1');
  assert.equal((svg.match(/class="grid"/g) || []).length, 3);
  assert.ok(svg.includes('id="grad-1"') && svg.includes('fill="url(#grad-1)"'));
  assert.ok(svg.includes('<path class="area" d="' + line + ' L150.0 100 L50.0 100 Z"'));
  assert.equal((svg.match(/<circle/g) || []).length, 2);
  assert.ok(svg.includes('class="pt is-marked"') && svg.includes('r="9"'));
  assert.ok(svg.includes('data-tip="Feb: &lt;3&gt;"'));
});

test('intervalParse: without groups each row is one click', () => {
  const rows = ctx.intervalParse(['A | 5 | 3 | 7', 'B | 6']);
  assert.deepEqual(rows.map(row => [row.label, row.step, row.group]), [['A', 1, false], ['B', 2, false]]);
  assert.deepEqual(plain(rows[0].numbers), ['5', '3', '7']);
  assert.deepEqual(plain(rows[1].numbers), ['6']);
});

test('intervalParse: a group starts the next click and its rows share it; rows before the first group share the first', () => {
  const rows = ctx.intervalParse(['Lead | 1', '# North', 'A | 2', 'B | 3', '  #South  ', 'C | 4']);
  assert.deepEqual(rows.map(row => [row.label, row.group, row.step]), [['Lead', false, 1], ['North', true, 2], ['A', false, 2], ['B', false, 2], ['South', true, 3], ['C', false, 3]]);
  assert.deepEqual(ctx.intervalParse(['# One', 'A', '# Two', 'B']).map(row => row.step), [1, 1, 2, 2]);
});
