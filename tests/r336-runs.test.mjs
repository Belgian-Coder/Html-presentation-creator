// Round 336: what survives a reload or a window that joins later: the exercise timer, the wheel's rounds, the clock a rehearsal stopped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';

test('effectRuns lists what effects keep and gives it back to the same element of the same slide', () => {
  const got = [], runs = new Map([['b', { start: 5, total: 60000 }]]);
  const slide = (name, items) => ({ dataset: { name }, querySelectorAll: () => items });
  const effect = { name: 'timer', selector: '.fx-timer', kept: el => runs.get(el) || null, keep: (el, data) => got.push([el, data]) };
  const { effectRuns } = load(['effectRuns'], { effects: [effect, { name: 'plain', selector: 'p' }], scenes: [slide('one', ['a']), slide('two', ['x', 'b'])], runSafely: (name, work, other) => { try { return work(); } catch (error) { return other; } } });
  const list = plain(effectRuns.list());
  assert.deepEqual(list, [{ name: 'timer', slideName: 'two', index: 1, data: { start: 5, total: 60000 } }]);
  effectRuns.apply(JSON.parse(JSON.stringify(list)).concat([null, { name: 'gone' }, { name: 'timer', slideName: 'other', index: 0 }]));
  assert.deepEqual(plain(got), [['b', { start: 5, total: 60000 }]]);
  effectRuns.apply('damaged');
});

test('a clock that a rehearsal stopped still starts at the next Next after a reload', () => {
  const { presenterTimer } = load(['presenterTimer'], { paceTracker: { snapshot: () => null, reset() {} }, state: { currentIndex: 1 }, firstSlideOfTalk: () => 0, isBackupSlide: () => false, logPresenterEvent() {}, transcriptKeeper: { talkStarted() {} } });
  presenterTimer.render = () => {};
  Object.assign(presenterTimer, { paused: true, resumeOnAdvance: true });
  const kept = presenterTimer.snapshot();
  presenterTimer.resumeOnAdvance = false;
  presenterTimer.restoreClock(kept, 1000);
  presenterTimer.onSlideChange(2);
  assert.equal(presenterTimer.paused, false);
});

test('the snapshot and the kept place carry the effects, the wheel seed and the waiting clock; a quiet return plays no effect again', () => {
  for (const name of ['sendSnapshot', 'talkResume']) assert.match(sourceOf(name), /effects: effectRuns\.list\(\)/, name);
  assert.match(sourceOf('talkResume'), /seed: runSeed\.value/);
  assert.match(sourceOf('talkResume'), /resume: kept\.resume === true/);
  assert.match(sourceOf('revealStepsBehaviour'), /end: this\.showingEnd \|\| this\.restoring/);
});
