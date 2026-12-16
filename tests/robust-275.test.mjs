// Round 275 (fixer B): A1 numbered place-holders in a real list are not removed by Ready to present, A4 the broken-block toast names, A6 the icon search answer shapes.
// The browser flows are ui_flows part r275b (tests/ui_flows_r275b.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, readRepo } from './helpers.mjs';

const r = load(['numberedPlaceholdersOnly']);
const patterns = [/^Row \d+$/, /^Column \d+$/, /^Point \d+$/, /^…$/, /^New heading$/];
const rows = (from, to) => Array.from({ length: to - from + 1 }, (unused, at) => 'Row ' + (from + at));

test('A1: Row 0 to Row 199 in a real table are names, not place-holders', () => {
  const real = [];
  for (let n = 0; n < 200; n++) real.push('Row ' + n, String(n * 3), String(n % 7));
  assert.equal(r.numberedPlaceholdersOnly(real, patterns), false);
  assert.equal(r.numberedPlaceholdersOnly(rows(0, 199), patterns), false);   // (counting from 0: names)
  assert.equal(r.numberedPlaceholdersOnly(rows(1, 200).concat(['A', 'B']), patterns), false);   // (real words beside them)
  assert.equal(r.numberedPlaceholdersOnly(['Point 1', 'Point 3'], patterns), false);   // (a gap: one was deleted on purpose)
});
test('A1: a fresh layout holds nothing but 1..n place-holders and stays removable', () => {
  assert.equal(r.numberedPlaceholdersOnly(['Row 1', '…', '…', 'Row 2', '…', '…'], patterns), true);
  assert.equal(r.numberedPlaceholdersOnly(['Point 1', 'Point 2', 'Point 3'], patterns), true);
  assert.equal(r.numberedPlaceholdersOnly(['Column 1', 'Column 2', 'Row 1', 'Row 2', '…'], patterns), true);
  assert.equal(r.numberedPlaceholdersOnly([], patterns), false);
});
test('A4: the broken-block toast says Data tables and Reusable blocks', () => {
  const text = readRepo('src/js/01b-data-blocks.js');
  assert.match(text, /deckTables: 'Data tables'/);
  assert.match(text, /deckBlocks: 'Reusable blocks'/);
});
test('A6: the icon search ignores an icons field that is no list', () => {
  const text = readRepo('src/js/19b-icon-library.js');
  assert.match(text, /Array\.isArray\(data\.icons\)/);
});
