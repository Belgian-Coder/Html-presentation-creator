// Unit test of the split-flap board's line reader (round 296): capitals, empty tiles for "·", parts in one column.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { flapLines } = load(['flapLines']);

test('a line in capitals, spaces made single', () => {
  assert.deepEqual(plain(flapLines(['  Gate   a4 '])), ['GATE A4']);
});

test('when every line has a "·" the second parts start in one column, two empty tiles after the longest first part', () => {
  assert.deepEqual(plain(flapLines(['Paris · 09:40', 'Rome · 10:05'])), ['PARIS  09:40', 'ROME   10:05']);
});

test('a "·" in only some lines becomes two empty tiles in that line, with no common column', () => {
  assert.deepEqual(plain(flapLines(['Paris · 09:40', 'Delayed'])), ['PARIS  09:40', 'DELAYED']);
});

test('a line with more than two parts keeps all of them, two empty tiles between', () => {
  assert.deepEqual(plain(flapLines(['a · b · c'])), ['A  B  C']);
});
