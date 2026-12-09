// upcomingSteps (the phone view's list of steps to come): shown items and items that left are no step to come; click order; real numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { upcomingSteps } = load(['upcomingSteps']);

test('an item already shown, even one that has left, is not listed', () => {
  const list = upcomingSteps([{ step: 1, revealed: true, name: 'Gone' }, { step: 2, revealed: false, name: 'Next' }]);
  assert.deepEqual(plain(list), [{ step: 2, name: 'Next' }]);
});

test('the steps come in click order, with their own numbers', () => {
  const list = upcomingSteps([{ step: 4, revealed: false, name: 'D' }, { step: 2, revealed: false, name: 'B' }, { step: 3, revealed: false, name: 'C' }]);
  assert.deepEqual(plain(list.map(item => item.step)), [2, 3, 4]);
});

test('an item without words is left out; one without a step keeps its place last', () => {
  const list = upcomingSteps([{ step: 0, revealed: false, name: 'Loose' }, { step: 2, revealed: false, name: '' }, { step: 3, revealed: false, name: 'C' }]);
  assert.deepEqual(plain(list.map(item => item.name)), ['C', 'Loose']);
});
