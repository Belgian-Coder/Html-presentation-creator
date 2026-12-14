// Unit tests of the presenter view's chapter time words (10b-presenter-glance.js): "2:10 of 3:00 · 0:10 over", "planned 3:00", with the real English texts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, englishUi } from './helpers.mjs';

const { chapterOffWords, chapterTimeWords } = load(['formatMinutesSeconds', 'chapterOffWords', 'chapterTimeWords'], { ui: englishUi });
const chapter = (usedMs, plannedMs, where = 'past') => ({ usedMs, plannedMs, where });

test('chapterOffWords: over or under by whole seconds; nothing before it started or within a second of the plan', () => {
  assert.equal(chapterOffWords(chapter(190000, 180000)), '0:10 over');
  assert.equal(chapterOffWords(chapter(160000, 180000)), '0:20 under');
  assert.equal(chapterOffWords(chapter(0, 180000)), '', 'not timed yet: no words, though 3:00 is "under"');
  assert.equal(chapterOffWords(chapter(180999, 180000)), '', 'less than a second over is level');
  assert.equal(chapterOffWords(chapter(179001, 180000)), '', 'less than a second under is level');
  assert.equal(chapterOffWords(chapter(190499, 180000)), '0:10 over', 'rounded to the nearest second');
  assert.equal(chapterOffWords(chapter(190500, 180000)), '0:11 over');
  assert.equal(chapterOffWords(chapter(250000, 180000)), '1:10 over');
});

test('chapterOffWords: the chapter on screen is "over" as soon as it is, but never "under" while it still runs', () => {
  assert.equal(chapterOffWords(chapter(120000, 180000, 'now')), '', 'running within its plan');
  assert.equal(chapterOffWords(chapter(195000, 180000, 'now')), '0:15 over');
  assert.equal(chapterOffWords(chapter(120000, 180000, 'next')), '', 'any chapter that is not past counts as running');
});

test('chapterTimeWords: "planned" before it started; used of planned after, with the difference when there is one', () => {
  assert.equal(chapterTimeWords(chapter(0, 180000, 'next')), 'planned 3:00');
  assert.equal(chapterTimeWords(chapter(0, 90500)), 'planned 1:31', 'the plan is rounded');
  assert.equal(chapterTimeWords(chapter(130999, 180000, 'now')), '2:10 of 3:00', 'the time used counts whole seconds down (the clock never runs ahead)');
  assert.equal(chapterTimeWords(chapter(190000, 180000)), '3:10 of 3:00 · 0:10 over');
  assert.equal(chapterTimeWords(chapter(130000, 180000)), '2:10 of 3:00 · 0:50 under');
  assert.equal(chapterTimeWords(chapter(180400, 180000)), '3:00 of 3:00', 'level: no difference');
});
