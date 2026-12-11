// The presenter view at a glance (js/10b-presenter-glance.js): the chapters of the talk and the fill and colour of their piece of the time bar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { chapterRuns, chapterSegment, paceTickOf } = load(['chapterRuns', 'chapterSegment', 'paceTickOf']);
const statusOf = ms => (ms > 60000 ? 'well-behind' : ms > 15000 ? 'behind' : ms < -15000 ? 'ahead' : 'on-time');

test('chapters: slides in a row with the same title, in talk order', () => {
  const titles = { 0: 'Intro', 1: 'Intro', 2: 'Numbers', 5: 'Intro', 6: 'End' };
  assert.deepEqual(plain(chapterRuns([0, 1, 2, 5, 6], index => titles[index])), [
    { title: 'Intro', indexes: [0, 1] }, { title: 'Numbers', indexes: [2] }, { title: 'Intro', indexes: [5] }, { title: 'End', indexes: [6] }]);   // (the same title later is a new chapter)
  assert.deepEqual(plain(chapterRuns([], () => 'x')), []);
});

test('a chapter ahead is empty, a past one full in its own pace colour', () => {
  assert.deepEqual(plain(chapterSegment(60000, 0, 'ahead', statusOf)), { fill: 0, status: 'idle' });
  assert.deepEqual(plain(chapterSegment(60000, 0, 'past', statusOf)), { fill: 0, status: 'idle' });   // (jumped over: never timed)
  assert.deepEqual(plain(chapterSegment(60000, 30000, 'past', statusOf)), { fill: 1, status: 'ahead' });
  assert.deepEqual(plain(chapterSegment(60000, 70000, 'past', statusOf)), { fill: 1, status: 'on-time' });
  assert.deepEqual(plain(chapterSegment(60000, 150000, 'past', statusOf)), { fill: 1, status: 'well-behind' });
});

test('the chapter on show fills as its plan is spent and keeps the talk colour until it runs over', () => {
  assert.deepEqual(plain(chapterSegment(60000, 15000, 'current', statusOf)), { fill: 0.25, status: '' });
  assert.deepEqual(plain(chapterSegment(60000, 90000, 'current', statusOf)), { fill: 1, status: 'behind' });
  assert.deepEqual(plain(chapterSegment(0, 5000, 'current', statusOf)), { fill: 1, status: 'on-time' });   // (no plan: full)
});

test('the tick is the timer over the plan; the chapter on show fills to its plan position, so a late talk shows a gap', () => {
  // six slides rushed through, then 240 s on the first slide of chapter 2 (plan: 3 min per chapter, 6 min in all)
  assert.deepEqual(plain(chapterSegment(180000, 240000, 'current', statusOf, 0)), { fill: 0, status: 'behind' });
  assert.equal(paceTickOf(240000, 360000), 240000 / 360000);   // the tick is ahead of the fill: the talk is late
  assert.equal(paceTickOf(0, 360000), '');
  assert.equal(paceTickOf(500000, 360000), 1);
  assert.equal(paceTickOf(1000, 0), '');
});

test('Coming up fills the strip: rows and columns of the biggest pictures, no big band left, captions inside', () => {
  const strip = load([['layoutFor', '10b-presenter-glance.js']], { innerHeight: 1200, Math, Infinity });
  const upNext = { GAP: 10, COUNT: 3 };
  for (const [width, height, label, caption] of [[586, 400, 19, 17], [714, 252, 19, 17], [965, 344, 27, 25], [480, 120, 19, 17]]) {
    const best = strip.layoutFor.call(upNext, width, height, label, caption);
    if (!best) { assert.ok(height < 200, 'no room only for a short strip: ' + height); continue; }
    const usedWidth = best.columns * best.tile + 10 * (best.columns - 1), usedHeight = label + 6 + best.rows * (best.tile * 9 / 16 + caption + 5) + 10 * (best.rows - 1);
    assert.ok(usedWidth <= width, `${width}x${height}: the pictures run past the width`);
    assert.ok(usedHeight <= height + 1, `${width}x${height}: the captions run past the strip (${Math.round(usedHeight)})`);
    assert.ok(height - usedHeight < 45, `${width}x${height}: ${Math.round(height - usedHeight)} px of empty band`);
  }
  assert.equal(strip.layoutFor.call(upNext, 586, 400, 19, 17).rows, 3);   // (a tall column: three rows, not a dead band)
});
