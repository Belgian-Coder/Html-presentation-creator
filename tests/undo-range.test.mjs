// Undo and Redo replace only the slides that changed (changedRange, src/js/17-editor-core.js; round 183).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { changedRange } = load(['changedRange']);
const range = (before, after) => plain(changedRange(before.split(''), after.split('')));

test('changedRange: one slide changed in the middle', () => {
  assert.deepEqual(range('abcde', 'abXde'), { start: 2, endBefore: 3, endAfter: 3 });
});

test('changedRange: a slide added, removed, or nothing changed', () => {
  assert.deepEqual(range('abcd', 'abXcd'), { start: 2, endBefore: 2, endAfter: 3 });
  assert.deepEqual(range('abXcd', 'abcd'), { start: 2, endBefore: 3, endAfter: 2 });
  assert.deepEqual(range('abc', 'abc'), { start: 3, endBefore: 3, endAfter: 3 });
});

test('changedRange: repeated items never give a range that runs backwards', () => {
  assert.deepEqual(range('aa', 'aaa'), { start: 2, endBefore: 2, endAfter: 3 });
  assert.deepEqual(range('aaa', 'a'), { start: 1, endBefore: 3, endAfter: 1 });
  assert.deepEqual(range('ab', 'ba'), { start: 0, endBefore: 2, endAfter: 2 });
});
