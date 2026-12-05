// Pure parts of the presenter's tools: a production cue's state (js 12c operatorDesk.stateOf) and a rehearsal's status (js 10 rehearsals).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { load, sourceOf } from './helpers.mjs';

const { stateOf } = load(['stateOf']);

test('operatorDesk.stateOf: wait, standby, go, done', () => {
  const item = { solo: false, index: 3, step: 1, standAt: 5, goAt: 7 };
  assert.deepEqual([4, 5, 6, 7, 8].map(pos => stateOf(item, pos, 0, 0)), ['wait', 'standby', 'standby', 'go', 'done']);
});

test('operatorDesk.stateOf: a cue without stand by goes at once', () => {
  const item = { solo: false, index: 3, step: 0, standAt: 7, goAt: 7 };
  assert.deepEqual([6, 7, 8].map(pos => stateOf(item, pos, 0, 0)), ['wait', 'go', 'done']);
});

test('operatorDesk.stateOf: a cue on a slide the talk does not play goes only while that slide shows its click', () => {
  const item = { solo: true, index: 9, step: 2, standAt: -1, goAt: -1 };
  assert.equal(stateOf(item, 0, 9, 2), 'go');
  assert.equal(stateOf(item, 0, 9, 1), 'wait');
  assert.equal(stateOf(item, 0, 8, 2), 'wait');
});

/** rehearsals with only runStatus and statusOf, and the CONFIG and hasOwn they read. */
const rehearsals = (() => {
  const code = sourceOf('hasOwn') + '\nglobalThis.rehearsals = {\n' + sourceOf('runStatus') + '\n' + sourceOf('statusOf') + '\n};';
  const context = vm.createContext({ CONFIG: { pace: { slideMarginMs: 10000 } } });
  vm.runInContext(code, context);
  return context.rehearsals;
})();

test('rehearsals.statusOf: ahead, on time, behind around the margin', () => {
  assert.equal(rehearsals.statusOf(0, 1000), 'ontime');
  assert.equal(rehearsals.statusOf(1000, 1000), 'ontime');
  assert.equal(rehearsals.statusOf(1001, 1000), 'behind');
  assert.equal(rehearsals.statusOf(-1001, 1000), 'ahead');
});

test('rehearsals.runStatus: counts only the slides the run reached, against their plan', () => {
  const slides = [{ name: 'a', planSeconds: 60 }, { name: 'b', planSeconds: 60 }, { name: 'c', planSeconds: 60 }];
  const late = rehearsals.runStatus({ slides: { a: { ms: 70000 }, b: { ms: 65000 } } }, slides);
  assert.deepEqual([late.reached.length, late.ms, late.planMs, late.diff, late.status], [2, 135000, 120000, 15000, 'behind']);
  assert.equal(rehearsals.runStatus({ slides: { a: { ms: 55000 } } }, slides).status, 'ontime');   // (within the 10 s margin)
  assert.equal(rehearsals.runStatus({ slides: { a: { ms: 600000 } } }, [{ name: 'a', planSeconds: 600 }]).status, 'ontime');   // (5 % of a long plan)
  assert.equal(rehearsals.runStatus({ slides: { a: { ms: 30000 } } }, slides).status, 'ahead');
  assert.equal(rehearsals.runStatus({ slides: { a: { ms: 5000 } } }, [{ name: 'a', planSeconds: 0 }]).status, '');   // no plan
});
