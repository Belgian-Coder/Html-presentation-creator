// Unit test of the names the editor makes: slide names (slugOf, freeSlideName, 17-editor-core.js) and data table and column names (editorTables, 19c-tables-changes.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const core = load(['slugOf', 'freeSlideName']);
const modelWith = (...names) => ({ querySelectorAll: () => names.map(name => ({ getAttribute: () => name })) });

test('slugOf: small letters of any alphabet, accents dropped, one dash between words', () => {
  assert.equal(core.slugOf('Überblick'), 'uberblick');
  assert.equal(core.slugOf('  Key numbers: 2026!  '), 'key-numbers-2026');
  assert.equal(core.slugOf('Ελληνικά λόγια'), 'ελληνικα-λογια');
  assert.equal(core.slugOf('?!'), '');
  assert.equal(core.slugOf(null), '');
});
test('freeSlideName: a name no slide has; a copy counts on instead of adding a second number', () => {
  assert.equal(core.freeSlideName('Key numbers', modelWith('title')), 'key-numbers');
  assert.equal(core.freeSlideName('title', modelWith('title')), 'title-2');
  assert.equal(core.freeSlideName('title-bullets-2', modelWith('title-bullets', 'title-bullets-2')), 'title-bullets-3');
  assert.equal(core.freeSlideName('template-quote', modelWith()), 'quote');
  assert.equal(core.freeSlideName('', modelWith()), 'slide');
  assert.equal(core.freeSlideName('', modelWith('slide', 'slide-2')), 'slide-3');
});

const PART = '19c-tables-changes.js';
const texts = { 'data.newName': 'Table', 'data.columnName': 'Column {number}' };
const ui = (key, values = {}) => (texts[key] || key).replace(/\{(\w+)\}/g, (whole, name) => values[name]);
const tables = load([['cleanName', PART], ['freshName', PART], ['uniqueColumns', PART], ['diffRenames', PART]], { ui });

test('cleanName: one line without |, spaces tidied, at most 40 letters', () => {
  assert.equal(tables.cleanName(' Sales | 2026\nby\tregion '), 'Sales 2026 by region');
  assert.equal(tables.cleanName('x'.repeat(50)).length, 40);
  assert.equal(tables.cleanName(undefined), '');
});
test('freshName: the wanted name, else with 2, 3 … (case ignored); empty gives the default name', () => {
  assert.equal(tables.freshName('Sales', ['Costs']), 'Sales');
  assert.equal(tables.freshName('Sales', ['sales', 'Sales 2']), 'Sales 3');
  assert.equal(tables.freshName('', ['Table']), 'Table 2');
});
test('uniqueColumns: a second Q1 becomes Q1 2, an empty column gets a name', () => {
  const table = { columns: ['Region', 'Q1', 'Q1', ''] };
  tables.uniqueColumns(table);
  assert.deepEqual(plain(table.columns), ['Region', 'Q1', 'Q1 2', 'Column 4']);
});
test('diffRenames: renamed columns (not the first) and row names, only when the counts match', () => {
  const old = { columns: ['Region', 'Q1', 'Q2'], rows: [['North', 1, 2], ['South', 3, 4]] };
  assert.deepEqual(plain(tables.diffRenames(old, { columns: ['Area', 'Jan', 'Q2'], rows: [['North', 1, 2], ['Zuid', 3, 4]] })),
    { columnRenames: { Q1: 'Jan' }, rowRenames: { South: 'Zuid' } });
  assert.deepEqual(plain(tables.diffRenames(old, { columns: ['Region', 'Jan'], rows: [['Noord', 1], ['South', 3], ['East', 5]] })), {});
  assert.deepEqual(plain(tables.diffRenames(old, old)), {});
});
