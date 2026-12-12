// Round 237 (phone): one edge rule for the picture, the words and the full-screen slide; the paused reading view steps through the talk version.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { phoneEdgeSide, readingStep } = load(['phoneEdgeSide', 'readingStep']);

test('phoneEdgeSide: 24 px at each side, one rule', () => {
  assert.equal(phoneEdgeSide(8, 390), -1);
  assert.equal(phoneEdgeSide(23, 390), -1);
  assert.equal(phoneEdgeSide(24, 390), 0);
  assert.equal(phoneEdgeSide(195, 390), 0);
  assert.equal(phoneEdgeSide(366, 390), 0);
  assert.equal(phoneEdgeSide(367, 390), 1);
});

// a talk version that shows slides 3, 1, 4 (in that order) and leaves out 0 and 2
const sequence = [3, 1, 4];
const talk = {
  next: from => { const at = from < 0 ? -1 : sequence.indexOf(from); return at >= 0 && at + 1 < sequence.length ? sequence[at + 1] : -1; },
  previous: from => { const at = sequence.indexOf(from); return at > 0 ? sequence[at - 1] : -1; },
  position: index => sequence.indexOf(index),
};
test('readingStep: follows the talk version, not the file order', () => {
  assert.equal(readingStep(3, 1, 4, false, talk), 1);   // (a reordered version: 3 then 1, although 1 is lower)
  assert.equal(readingStep(1, -1, 4, false, talk), 3);
  assert.equal(readingStep(1, 1, 4, false, talk), 4);
  assert.equal(readingStep(3, -1, 4, false, talk), -1);   // (its start)
});
test('readingStep: a window tied to a talk never passes the live slide, by place in the version', () => {
  assert.equal(readingStep(3, 1, 1, true, talk), 1);
  assert.equal(readingStep(1, 1, 1, true, talk), -1);
  assert.equal(readingStep(3, 1, 3, true, talk), -1);
  assert.equal(readingStep(1, 1, 4, true, talk), 4);
});
