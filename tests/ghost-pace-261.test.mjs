// Unit tests of Ghost pace (10b-presenter-glance.js, round 261): the best kept rehearsal is the one nearest the plan, and its words on the recovery card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, englishUi } from './helpers.mjs';

const { bestRunOf, bestRunWords, ghostSlideAt } = load(['formatMinutesSeconds', 'bestRunOf', 'bestRunWords', 'ghostSlideAt'], { ui: englishUi });
const plan = { a: 60000, b: 60000, c: 60000 };
const run = (at, a, b, c) => ({ at, slides: Object.fromEntries(Object.entries({ a, b, c }).filter(([, ms]) => ms).map(([name, ms]) => [name, { ms }])) });

test('bestRunOf: the run whose times came nearest the plan wins; the newest of equals', () => {
  const slow = run(1, 90000, 90000, 90000), near = run(2, 62000, 58000, 61000), same = run(3, 62000, 58000, 61000);
  assert.equal(bestRunOf([slow, near], name => plan[name]), near);
  assert.equal(bestRunOf([near, slow], name => plan[name]), near);
  assert.equal(bestRunOf([near, same], name => plan[name]), same, 'the newest of two equal runs');
});

test('bestRunOf: null without a run that timed two slides', () => {
  assert.equal(bestRunOf([], name => plan[name]), null);
  assert.equal(bestRunOf([run(1, 60000)], name => plan[name]), null);
  assert.equal(bestRunOf([run(1, 60000, 60000)], () => 0), null, 'slides without a plan are not counted');
});

test('bestRunOf: a partial run never wins, even when its two slides were exact', () => {
  const partial = run(5, 60000, 60000), full = run(4, 80000, 70000, 70000);
  assert.equal(bestRunOf([full, partial], name => plan[name]), full);
});

test('bestRunOf: errors are scored per slide, so a long and a short slide do not cancel out', () => {
  const cancel = run(1, 30000, 90000, 60000), steady = run(2, 70000, 70000, 70000);
  assert.equal(bestRunOf([cancel, steady], name => plan[name]), steady);
});

test('bestRunWords: behind, ahead, or level within five seconds', () => {
  assert.equal(bestRunWords(40000), '0:40 behind your best run.');
  assert.equal(bestRunWords(-20000), '0:20 ahead of your best run.');
  assert.equal(bestRunWords(3000), 'Level with your best run.');
  assert.equal(bestRunWords(-4999), 'Level with your best run.');
});

test('bestRunOf (round 264): a 6-slide run against a 27-slide plan never wins, whatever its times', () => {
  const names = Array.from({ length: 27 }, (_, k) => 's' + k), planned = name => (names.includes(name) ? 60000 : 0);
  const partial = { at: 9, slides: Object.fromEntries(names.slice(0, 6).map(name => [name, { ms: 60000 }])) };
  const full = { at: 1, slides: Object.fromEntries(names.map(name => [name, { ms: 90000 }])) };
  assert.equal(bestRunOf([partial], planned, 27 * 60000), null, 'alone it is no best run');
  assert.equal(bestRunOf([full, partial], planned, 27 * 60000), full);
  assert.equal(bestRunOf([partial], planned), partial, 'without the talk total it was judged against the runs only (old rule)');
});

test('ghostSlideAt (round 264): the slide a run was on at a moment, null once it was over', () => {
  const slides = { a: { ms: 10000 }, b: { ms: 20000 }, c: { ms: 5000 } };
  assert.equal(ghostSlideAt(['a', 'b', 'c'], slides, 0), 'a');
  assert.equal(ghostSlideAt(['a', 'b', 'c'], slides, 10000), 'b');
  assert.equal(ghostSlideAt(['a', 'b', 'c'], slides, 34999), 'c');
  assert.equal(ghostSlideAt(['a', 'b', 'c'], slides, 35000), null);
  assert.equal(ghostSlideAt(['b', 'c'], slides, 5000), 'b', 'counted from the slide the timer began at');
  assert.equal(ghostSlideAt(['x', 'a'], slides, 5000), 'a', 'a slide the run never timed takes no time');
});

test('the ghost follows one run and the talk version (round 264)', () => {
  const source = readFileSync(new URL('../src/js/10b-presenter-glance.js', import.meta.url), 'utf8');
  assert.match(source, /candidates\(\) \{ return rehearsals\.saved\(\)\.filter\(run => run\.kind === 'rehearsal' && \(run\.route \|\| ''\) === talkRoutes\.activeId\(\)/, 'S4: only runs of this talk version');
  assert.match(source, /current\(panel\) \{ return this\.best\(panel\) \|\| this\.pick\(\); \}/, 'S3: one run for the bar, the line and the Run of show');
  assert.match(source, /const kept = rehearsalGhost\.current\(panel\)/, 'S3: the time bar asks it too');
  assert.match(source, /panel\.ghostKey = key;\s*panel\.ghostBest = undefined;\s*panel\.ghostRun = undefined;/, 'S1: chosen again when a run is kept');
});
