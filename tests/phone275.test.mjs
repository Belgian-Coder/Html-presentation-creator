import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { phoneChoiceLine } = load(['phoneChoiceText', 'phoneChoiceLine'], {});

test('phoneChoiceLine: the letter, a full stop, then the words', () => {
  assert.equal(phoneChoiceLine('A', 'A folder of 40 files'), 'A. A folder of 40 files');
  assert.equal(phoneChoiceLine('C', ''), 'C');
  assert.equal(phoneChoiceLine('', 'Only words'), 'Only words');
});
