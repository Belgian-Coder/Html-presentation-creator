// Unit tests of Ghost pace (10b-presenter-glance.js, round 261): the best kept rehearsal is the one nearest the plan, and its words on the recovery card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, englishUi } from './helpers.mjs';

const { bestRunOf, bestRunWords } = load(['formatMinutesSeconds', 'bestRunOf', 'bestRunWords'], { ui: englishUi });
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
