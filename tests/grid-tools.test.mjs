// Unit test of the grid's spreadsheet tools: fill a series, sort order, sparkline points, column total.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['dataNameLists', 'dataSeries', 'dataPlainText', 'dataPlainNumber', 'dataSortOrder', 'dataSparkPoints', 'dataTotal']);
const series = (seeds, count, lang) => plain(ctx.dataSeries(seeds, count, ctx.dataNameLists(lang)));

test('one seed is copied, no pattern repeats', () => {
  assert.deepEqual(series(['Q1'], 2), ['Q1', 'Q1']);
  assert.deepEqual(series(['12'], 3), ['12', '12', '12']);
  assert.deepEqual(series(['North', 'South'], 3), ['North', 'South', 'North']);
  assert.deepEqual(series(['5', '5'], 2), ['5', '5']);
  assert.deepEqual(series(['1', '2', '4'], 2), ['1', '2']);
});
test('quarters, years, steps and numbered words go on', () => {
  assert.deepEqual(series(['Q1', 'Q2'], 3), ['Q3', 'Q4', 'Q1']);
  assert.deepEqual(series(['2023', '2024'], 2), ['2025', '2026']);
  assert.deepEqual(series(['10', '20', '30'], 2), ['40', '50']);
  assert.deepEqual(series(['0.5', '1'], 2), ['1.5', '2.0']);
  assert.deepEqual(series(['Week 1', 'Week 2'], 1), ['Week 3']);
  assert.deepEqual(series(['FY23', 'FY24'], 1), ['FY25']);
  assert.deepEqual(series(['01', '02'], 1), ['03']);
  assert.deepEqual(series(['5%', '10%'], 1), ['15%']);
  assert.deepEqual(series(['3', '1'], 2), ['-1', '-3']);
});
test('months and days wrap and keep their case', () => {
  assert.deepEqual(series(['Nov', 'Dec'], 2), ['Jan', 'Feb']);
  assert.deepEqual(series(['JAN', 'MAR'], 1), ['MAY']);
  assert.deepEqual(series(['january', 'february'], 1), ['march']);
  assert.deepEqual(series(['Mon', 'Tue'], 1), ['Wed']);
  assert.deepEqual(series(['januari', 'februari'], 1, 'nl'), ['maart']);
});
test('sort orders: words, numbers, empty cells last, ties stable', () => {
  assert.deepEqual(plain(ctx.dataSortOrder(['b', 'A', '', 'c'], 'az')), [1, 0, 3, 2]);
  assert.deepEqual(plain(ctx.dataSortOrder(['b', 'A', '', 'c'], 'za')), [3, 0, 1, 2]);
  assert.deepEqual(plain(ctx.dataSortOrder(['Item 10', 'Item 9'], 'az')), [1, 0]);
  assert.deepEqual(plain(ctx.dataSortOrder(['12', '7.5', 'n/a', '-3', '12'], 'desc')), [0, 4, 1, 3, 2]);
  assert.deepEqual(plain(ctx.dataSortOrder(['12%', '€1,200', '−5'], 'asc')), [2, 0, 1]);
});
test('numbers as written', () => {
  assert.equal(ctx.dataPlainNumber('€1,200.5'), 1200.5);
  assert.equal(ctx.dataPlainNumber('−4'), -4);
  assert.ok(Number.isNaN(ctx.dataPlainNumber('none')));
});
test('sparkline points and gaps', () => {
  assert.equal(ctx.dataSparkPoints([1, 3, 2], 20, 10), '0,10 10,0 20,5');
  assert.equal(ctx.dataSparkPoints([1, NaN, 1], 20, 10), '0,5 20,5');
  assert.equal(ctx.dataSparkPoints([4], 20, 10), '');
});
test('column total keeps the decimals', () => {
  assert.equal(ctx.dataTotal(['1.5', '2', '', 'x', '3.25']), '6.75');
  assert.equal(ctx.dataTotal(['10%', '20%']), '30');
  assert.equal(ctx.dataTotal(['', 'a']), '');
});
