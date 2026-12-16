// Unit test of round 270: the race chart's old and new year names never both show above 0.3 opacity (chartStoryNames, 07-components-charts-3.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const r = load(['chartStoryNames'], { clamp: (v, a, b) => Math.min(b, Math.max(a, v)) });

test('chartStoryNames: the old year is gone before the new one shows', () => {
  for (let k = 0; k <= 100; k++) {
    const old = { style: {}, textContent: '' }, now = { style: {}, textContent: '' };
    r.chartStoryNames({ querySelectorAll: () => [old, now] }, { from: 0, to: 1, mix: k / 100 }, ['2019', '2020']);
    assert.ok(Math.min(Number(old.style.opacity), Number(now.style.opacity)) <= 0.3, 'mix ' + k / 100 + ': ' + old.style.opacity + ' ' + now.style.opacity);
  }
  const end = { style: {}, textContent: '' }, last = { style: {}, textContent: '' };
  r.chartStoryNames({ querySelectorAll: () => [end, last] }, { from: 0, to: 1, mix: 1 }, ['2019', '2020']);
  assert.equal(Number(last.style.opacity), 1);
});

test('talkSummary.bestHtml: no best chapter while the whole run is too short to measure', () => {
  const s = load(['talkSummary'], { talkEnd: { talkMs: 5000 }, paceTracker: { spentOn: () => 1 }, presenterTimer: {}, timePlan: {}, ui: k => k, escapeHtml: String, plannedChapters: () => [], chapterShown: () => 0, shownPlanOf: () => 0 });
  s.talkSummary.chapters = () => [{ title: 'A', plannedMs: 100000, usedMs: 10000, indexes: [0] }];
  assert.equal(s.talkSummary.bestHtml(), '');
  const longer = load(['talkSummary'], { talkEnd: { talkMs: 60000 }, paceTracker: { spentOn: () => 1 }, presenterTimer: {}, timePlan: {}, ui: k => k, escapeHtml: String, plannedChapters: () => [], chapterShown: () => 0, shownPlanOf: () => 0 });
  longer.talkSummary.chapters = () => [{ title: 'A', plannedMs: 100000, usedMs: 10000, indexes: [0] }];
  assert.match(longer.talkSummary.bestHtml(), /presenter-summary-best/);
});
