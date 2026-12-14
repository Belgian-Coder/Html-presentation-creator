// Unit tests of the closing grid after the last slide (08-talk-end.js): which slide ends the talk (backup and skipped slides, run skips) and the grid's layout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, slideStub as slide } from './helpers.mjs';

/** A context with the slides `names` (the first `main` in the talk, the rest backup slides), `skipped` marked Skip, `left` left out for this run. */
function talk(names, main, skipped = [], left = []) {
  const scenes = names.map(name => slide(name, skipped.includes(name) ? { 'data-skip': '' } : {}));
  const runSkips = new Set(scenes.filter(scene => left.includes(scene.dataset.name)));
  return load(['parseJsonOr', 'talkRoutes', 'isSkipped', 'talkPosition', 'nextSlideIndex', 'previousSlideIndex', 'laterInTalk', 'firstSlideOfTalk', 'lastSlideOfTalk', 'endsTheTalk', 'endGridLayout', 'endGridPlace'], { scenes, mainSlideCount: main, runSkips });
}

test('endsTheTalk: the last slide of the talk, never a backup slide', () => {
  const { endsTheTalk } = talk(['a', 'b', 'c', 'q1', 'q2'], 3);
  assert.deepEqual([0, 1, 2, 3, 4].map(endsTheTalk), [false, false, true, false, false]);
  assert.equal(endsTheTalk(-1), false);
});

test('endsTheTalk: skipped slides at the end pass over, also those left out for this run', () => {
  assert.equal(talk(['a', 'b', 'c'], 3, ['c']).endsTheTalk(1), true);
  assert.equal(talk(['a', 'b', 'c', 'd'], 4, [], ['c', 'd']).endsTheTalk(1), true);
  assert.equal(talk(['a', 'b', 'c', 'd'], 4, [], ['c']).endsTheTalk(1), false);
});

test('firstSlideOfTalk and lastSlideOfTalk: Home and End pass over skipped slides (also this run\'s) and never land on a backup slide', () => {
  const ends = context => [context.firstSlideOfTalk(), context.lastSlideOfTalk()];
  assert.deepEqual(ends(talk(['a', 'b', 'c', 'q1'], 3)), [0, 2]);
  assert.deepEqual(ends(talk(['a', 'b', 'c', 'd', 'q1'], 4, ['a'], ['d'])), [1, 2]);
  assert.deepEqual(ends(talk(['a', 'b', 'q1'], 2, ['a', 'b'])), [0, 1], 'every slide skipped: the first and the last all the same');
});

test('laterInTalk: the slide later in the talk being presented; in a talk version its order, not the file\'s', () => {
  const full = talk(['a', 'b', 'c', 'd', 'q1'], 4);
  assert.equal(full.laterInTalk(1, 2), 2);
  assert.equal(full.laterInTalk(2, 1), 2);
  assert.equal(full.laterInTalk(1, 1), 1, 'level: the first');
  assert.equal(full.laterInTalk(4, 3), 4, 'a backup slide comes after the talk');
  const route = talk(['a', 'b', 'c', 'd', 'q1'], 4);
  route.talkRoutes.sequence = [0, 2, 1];   // (the version shows c before b and leaves d out)
  route.talkRoutes.positions = new Map([[0, 0], [2, 1], [1, 2]]);
  assert.equal(route.laterInTalk(1, 2), 1, 'b comes after c in the version');
  assert.equal(route.laterInTalk(3, 1), 1, 'd (left out) sits just after c, before b');
  assert.equal(route.laterInTalk(1, 4), 4, 'backup slides come after the version\'s end');
});

test('endGridLayout: a square grid of 16:9 tiles that fits and is centred', () => {
  const { endGridLayout } = talk(['a'], 1);
  const layout = endGridLayout(10, 1600, 900, 24);
  assert.equal(layout.columns, 4);
  assert.equal(layout.rows, 3);
  assert.ok(Math.abs(layout.tileHeight - layout.tileWidth * 9 / 16) < 1e-9);
  assert.ok(layout.top >= 0 && layout.left >= 0);
  assert.ok(layout.rows * layout.tileHeight + (layout.rows - 1) * 24 <= 900);
  assert.ok(Math.abs(2 * layout.left + layout.columns * layout.tileWidth + (layout.columns - 1) * 24 - 1600) < 1e-9);
  assert.equal(endGridLayout(1, 1600, 900, 24).columns, 1);
});

test('endGridPlace: row by row, a last row that is not full centred', () => {
  const { endGridLayout, endGridPlace } = talk(['a'], 1);
  const layout = endGridLayout(10, 1600, 900, 24), step = layout.tileWidth + 24;
  assert.deepEqual({ ...endGridPlace(layout, 0, 10, 24) }, { left: layout.left, top: layout.top });
  assert.equal(endGridPlace(layout, 5, 10, 24).left, layout.left + step);
  assert.equal(endGridPlace(layout, 8, 10, 24).left, layout.left + step);   // (2 tiles in the last row of 4: one place in)
  assert.equal(endGridPlace(layout, 9, 10, 24).top, layout.top + 2 * (layout.tileHeight + 24));
});

test('talkTimeText: the ended talk time against the plan, over or under (the words of the summary)', () => {
  const ui = (key, values = {}) => key + ' ' + Object.values(values).join(' ');
  const status = off => (off > 30000 ? 'behind' : off < -30000 ? 'ahead' : 'on-time');
  const text = plan => ms => Array.from(load(['formatMinutesSeconds', 'talkPlanKey', 'talkTimeText'], { ui, paceTracker: { plannedTotalMs: () => plan, status } }).talkTimeText(ms));   // (an array of the test's own realm)
  assert.deepEqual(text(1200000)(1122000), ['presenter.talkTimeOfPlan 18:42 20:00', 'summary.underPlan 1:18']);
  assert.deepEqual(text(1200000)(1300000), ['presenter.talkTimeOfPlan 21:40 20:00', 'summary.overPlan 1:40']);
  assert.deepEqual(text(1200000)(1210000), ['presenter.talkTimeOfPlan 20:10 20:00', 'summary.onTime ']);
  assert.deepEqual(text(1200000)(12000), ['presenter.talkTimeOfPlan 0:12 20:00', 'summary.tooFast ']);   // (round 214: a run under 30 s is too short to measure)
  assert.deepEqual(text(0)(1122000), ['presenter.talkTime 18:42']);
  assert.deepEqual(text(0)(1122900), ['presenter.talkTime 18:42']);   // (whole seconds, as the stopped clock: never a second ahead)
});

test('endGridMove: the arrows move one tile or one row and stop at the edges', () => {
  const { endGridMove } = load(['endGridMove']);
  assert.equal(endGridMove(0, 'ArrowRight', 10, 4), 1);
  assert.equal(endGridMove(0, 'ArrowLeft', 10, 4), 0);
  assert.equal(endGridMove(1, 'ArrowDown', 10, 4), 5);
  assert.equal(endGridMove(7, 'ArrowDown', 10, 4), 7);   // (no tile below in the last row)
  assert.equal(endGridMove(5, 'ArrowUp', 10, 4), 1);
  assert.equal(endGridMove(9, 'ArrowRight', 10, 4), 9);
});

test('talkTimeText and shownPlanOf: an ended talk is held against the chapters it showed, a skipped chapter is no time saved', () => {
  const ui = (key, values = {}) => key + ' ' + Object.values(values).join(' ');
  const status = off => (off > 30000 ? 'behind' : off < -30000 ? 'ahead' : 'on-time');
  const { talkTimeText, shownPlanOf } = load(['formatMinutesSeconds', 'talkPlanKey', 'talkTimeText', 'chapterShown', 'shownPlanOf'], { ui, paceTracker: { plannedTotalMs: () => 1800000, status } });
  const chapters = [{ plannedMs: 300000, usedMs: 290000 }, { plannedMs: 600000, usedMs: 640000 }, { plannedMs: 900000, usedMs: 0 }, { plannedMs: 60000, usedMs: 400 }];
  assert.equal(shownPlanOf(chapters, 1860000), 900000);   // (the third never shown, the fourth passed in under a second)
  assert.equal(shownPlanOf(chapters.map(chapter => ({ ...chapter, usedMs: 0 })), 1860000), 1860000);   // (nothing shown yet: the whole plan)
  assert.equal(shownPlanOf(chapters, 1860000, 1), 960000);   // (slides: one passed through in 0.4 s was shown, so its plan counts)
  assert.deepEqual(Array.from(talkTimeText(930000, shownPlanOf(chapters, 1860000))), ['presenter.talkTimeOfShownPlan 15:30 15:00', 'summary.onTime ']);   // (fewer slides shown than planned: the words say so)
  assert.deepEqual(Array.from(talkTimeText(930000)), ['presenter.talkTimeOfPlan 15:30 30:00', 'summary.underPlan 14:30']);   // (the whole plan: what the report said before)
});
