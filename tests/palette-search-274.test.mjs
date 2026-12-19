// Round 274 E1: "add a picture", "change theme" and the like find a command by their content words; exact searches keep their first result.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const ctx = load(['commandScore', 'paletteSort', 'rankScore', 'matchRows', 'matchedRows', 'bestFirst']);
const search = { rankScore: ctx.rankScore, matchRows: ctx.matchRows, matchedRows: ctx.matchedRows, bestFirst: ctx.bestFirst };
const row = (id, label, words = '') => ({ id, label, words, group: 'edit', reason: '' });
const rows = [row('p', 'Insert a picture', 'image photo'), row('c', 'Insert a chart', 'graph'), row('t', 'Insert a table', 'grid'), row('f', 'Colours and fonts…', 'theme colours fonts typeface'), row('s', 'Add a slide', 'new slide'), row('g', 'Show the grid', 'grid')];
const top = query => (search.matchRows(rows, query)[0] || {}).id;

test('filler phrases land on the right command', () => {
  assert.equal(top('add chart'), 'c');
  assert.equal(top('add a picture'), 'p');
  assert.equal(top('add table'), 't');
  assert.equal(top('change theme'), 'f');
  assert.equal(top('change font'), 'f');
  assert.equal(top('new chart'), 'c');
});
test('exact searches keep their first result', () => {
  assert.equal(top('new slide'), 's');
  assert.equal(top('chart'), 'c');
  assert.equal(top('insert a table'), 't');
  assert.equal(top('xyzzy'), undefined);
});
test('a greyed row of the second pass never ranks above a row that can run (G5)', () => {
  const grey = { ...row('x', 'Add a picture frame', ''), reason: 'not now' };
  const found = search.matchRows([grey, row('p', 'Insert a picture', 'image'), row('c', 'Add a picture', '')], 'add a picture');
  assert.equal(found.findIndex(item => item.reason), found.length - 1);
});
