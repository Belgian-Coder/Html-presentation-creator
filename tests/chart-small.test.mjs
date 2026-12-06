// Unit tests of small chart helpers: poll figures and votes (07-chart-helpers.js), axis start, bar size (07-components-charts*.js), the interval axis (07-fx-what-if.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';

const ctx = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'pollVotes', 'pollFigures', 'clamp', 'chartAxisStart', 'chartHBarSize', 'intervalAxis'], pageStub('en'));

test('pollFigures: a total of 0 gives no bars and no winner', () => {
  assert.deepEqual(plain(ctx.pollFigures([0, 0, 0])), { total: 0, best: 0, lengths: [0, 0, 0], percents: [0, 0, 0], winners: [false, false, false] });
  assert.deepEqual(plain(ctx.pollFigures([])), { total: 0, best: 0, lengths: [], percents: [], winners: [] });
});

test('pollFigures: a tie gives two winners', () => {
  const figures = plain(ctx.pollFigures([3, 1, 3, 1]));
  assert.deepEqual(figures.winners, [true, false, true, false]);
  assert.deepEqual(figures.percents, [38, 13, 38, 13]);
  assert.deepEqual(figures.lengths, [1, 1 / 3, 1, 1 / 3]);   // (bars against the largest count: the winners are full)
});

test('pollVotes: a whole number, never below 0', () => {
  assert.equal(ctx.pollVotes('12.7'), 13);
  assert.equal(ctx.pollVotes('-3'), 0);
  assert.equal(ctx.pollVotes('no votes'), 0);
});

test('chartAxisStart: 0 for bars, the lowest value for a narrow line, the lowest for negative values', () => {
  assert.equal(ctx.chartAxisStart([80, 90, 100], true), 80);
  assert.equal(ctx.chartAxisStart([80, 90, 100], false), 0);
  assert.equal(ctx.chartAxisStart([20, 90, 100], true), 0);
  assert.equal(ctx.chartAxisStart([5, 5], true), 0);
  assert.equal(ctx.chartAxisStart([-20, 10, 40], true), -20);
  assert.equal(ctx.chartAxisStart([-20, 10, 40], false), -20);
});

test('chartHBarSize: stays between 6 and 34', () => {
  assert.equal(ctx.chartHBarSize(1, 1), 34);
  assert.equal(ctx.chartHBarSize(40, 4), 6);
  for (let n = 1; n <= 30; n++) for (let count = 1; count <= 6; count++) {
    const size = ctx.chartHBarSize(n, count);
    assert.ok(size >= 6 && size <= 34, n + ' ' + count + ' ' + size);
  }
});

test('intervalAxis: an empty list or NaN gives 0 to 1', () => {
  assert.deepEqual(plain(ctx.intervalAxis([], 5)), { lo: 0, hi: 1, ticks: [0, 1] });
  assert.deepEqual(plain(ctx.intervalAxis([NaN], 5)), { lo: 0, hi: 1, ticks: [0, 1] });
  assert.deepEqual(plain(ctx.intervalAxis([3, 17], 5)), { lo: 0, hi: 20, ticks: [0, 5, 10, 15, 20] });
});
