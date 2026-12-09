// Unit test of the radar's words for the reading view and the phone: one line per axis (07-fx-charts-3.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { radarWords } = load(['radarWords'], { formatChartNumber: value => String(value) });

test('radarWords: per axis, every item with its value; an unreadable item is left out', () => {
  const rows = [{ label: 'Us', ok: true, values: [9, 8] }, { label: 'Rival A', ok: true, values: [6, 7] }, { label: 'Bad', ok: false, values: [NaN] }];
  assert.deepEqual(plain(radarWords(['Speed', 'Quality'], rows)), ['Speed: Us 9, Rival A 6', 'Quality: Us 8, Rival A 7']);
});
