// Round 242 presenting: talk-safe Esc (js/09-controls-input.js escapeCloses) closes the presenter view at once only while nothing runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { escapeCloses } = load(['escapeCloses'], {});

test('Esc closes at once while no clock or rehearsal runs', () => {
  assert.equal(escapeCloses(false, 0, 5000, 2000), true);
  assert.equal(escapeCloses(false, 4000, 5000, 2000), true);
});

test('while the talk runs, the first Esc only arms; a second within the time closes', () => {
  assert.equal(escapeCloses(true, 0, 5000, 2000), false);
  assert.equal(escapeCloses(true, 4000, 5000, 2000), true);
  assert.equal(escapeCloses(true, 3000, 5000, 2000), true);
});

test('a second Esc after the time asks again', () => {
  assert.equal(escapeCloses(true, 2000, 5000, 2000), false);
  assert.equal(escapeCloses(true, 6000, 5000, 2000), false);   // (a clock that went back: never a close)
});
