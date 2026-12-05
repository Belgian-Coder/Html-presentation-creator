// Story charts and callouts: the pure helpers (ranks, states, mixing, note text, callout places).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const page = load(['chartNoteSplit', 'chartCellText', 'chartNotesOf', 'chartStoryRanks', 'chartMixed', 'chartStoryState', 'chartEase', 'chartNotePlace'], { clamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)) });

test('a cell note is split off and joined again', () => {
  assert.deepEqual(plain(page.chartNoteSplit('34 [v2 launch @2]')), { value: '34', note: 'v2 launch', step: 2 });
  assert.deepEqual(plain(page.chartNoteSplit('34 [Went viral]')), { value: '34', note: 'Went viral', step: 0 });
  assert.deepEqual(plain(page.chartNoteSplit('34')), { value: '34', note: '', step: 0 });
  assert.equal(page.chartCellText({ valueText: '34', note: 'v2 launch', noteStep: 2 }), '34 [v2 launch @2]');
  assert.equal(page.chartCellText({ valueText: '34', note: '', noteStep: 0 }), '34');
  assert.equal(page.chartCellText({ valueText: '34', note: 'a|b]', noteStep: 0 }), '34 [a b ]');
});

test('notes of the rows are listed with their row and column', () => {
  const rows = [{ values: [{ note: '', noteStep: 0 }, { note: 'x', noteStep: 3 }] }, { values: [{ note: 'y', noteStep: 0 }, { note: '', noteStep: 0 }] }];
  assert.deepEqual(plain(page.chartNotesOf(rows)), [{ i: 0, s: 1, text: 'x', step: 3 }, { i: 1, s: 0, text: 'y', step: 0 }]);
});

test('ranks put the largest value first, ties keep their order, no sort keeps the table order', () => {
  assert.deepEqual(plain(page.chartStoryRanks([5, 9, 5, 1], true)), [1, 0, 2, 3]);
  assert.deepEqual(plain(page.chartStoryRanks([5, 9, 5, 1], false)), [0, 1, 2, 3]);
});

test('the state follows the click from the chart\'s own click, within its columns', () => {
  assert.equal(page.chartStoryState(0, 0, 5), 0);
  assert.equal(page.chartStoryState(3, 0, 5), 3);
  assert.equal(page.chartStoryState(9, 0, 5), 4);
  assert.equal(page.chartStoryState(2, 2, 5), 0);
  assert.equal(page.chartStoryState(1, 2, 5), 0);
});

test('mixing and easing end where they should', () => {
  assert.deepEqual(plain(page.chartMixed([0, 10], [10, 20], .5)), [5, 15]);
  assert.equal(page.chartEase(0), 0);
  assert.equal(page.chartEase(1), 1);
  assert.ok(page.chartEase(.25) < .25 && page.chartEase(.75) > .75);
});

test('a callout takes the first free spot inside the plot and clear of the numbers', () => {
  const bounds = { x: 0, y: 0, w: 1000, h: 400 }, size = { w: 120, h: 40 };
  const first = page.chartNotePlace({ x: 500, y: 200 }, size, bounds, []);
  assert.ok(first.x >= 500 && first.y + first.h <= 200);   // above right
  const blocked = page.chartNotePlace({ x: 500, y: 200 }, size, bounds, [first]);
  assert.notDeepEqual(plain(blocked), plain(first));
  const edge = page.chartNotePlace({ x: 990, y: 10 }, size, bounds, []);
  assert.ok(edge.x >= 0 && edge.x + edge.w <= 1000 && edge.y >= 0 && edge.y + edge.h <= 400);
});
