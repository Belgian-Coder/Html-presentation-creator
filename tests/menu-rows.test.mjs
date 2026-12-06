// Unit test of menuRowsHtml (20c-commands-menus.js): a heading with no rows under it and a stray line are left out of a menu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { menuRowsHtml } = load(['menuRowsHtml']);
const gone = new Set(['b1', 'b2']);
const draw = row => (row === '-' ? '|' : row.heading ? '#' + row.heading : gone.has(row) ? '' : row);

test('a heading whose rows are all left out is left out too', () => {
  assert.equal(menuRowsHtml(['a', { heading: 'B' }, 'b1', 'b2', { heading: 'C' }, 'c'], draw), 'a#Cc');
});

test('a line stays only between rows', () => {
  assert.equal(menuRowsHtml(['-', 'a', '-', '-', 'c', '-'], draw), 'a|c');
  assert.equal(menuRowsHtml(['a', '-', { heading: 'B' }, 'b1', '-', 'c'], draw), 'a|c');
  assert.equal(menuRowsHtml(['a', '-', { heading: 'C' }, 'c'], draw), 'a|#Cc');
});

test('a menu with nothing to show is empty', () => {
  assert.equal(menuRowsHtml([{ heading: 'B' }, 'b1', '-', 'b2'], draw), '');
});
