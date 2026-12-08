// The presenter view at a glance (js/10b-presenter-glance.js): the chapters of the talk and the fill and colour of their piece of the time bar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { chapterRuns, chapterSegment } = load(['chapterRuns', 'chapterSegment']);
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
