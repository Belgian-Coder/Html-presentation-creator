// Unit tests of round 353: pasted numbers keep their size and unit as a chart; English thousands stay thousands in a comma deck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

const t = load([['dataNumber', '19c-grid-data.js'], ['dataSameScale', '19c-grid-data.js'], ['dataUnitText', '19c-grid-data.js'], ['dataDeckText', '19c-table-text.js'], ['tableChartNumbers', '19c-table-text.js']],
  { hasOwn: (object, key) => Object.prototype.hasOwnProperty.call(object, key) });
const table = (rows, comma = false) => ({ rows, comma, columns: ['', 'Sales'], numeric: [false, true] });

test('mixed k and M share one scale and one unit', () => {
  const made = t.tableChartNumbers(table([['Q1', '2M'], ['Q2', '500k']]), [1]);
  assert.deepEqual(plain(made.table.rows.map(row => t.dataNumber(row[1], false).value)), [2000, 500]);
  assert.equal(made.unit, 'k');
});

test('one unit after the numbers becomes the chart unit; two different ones do not', () => {
  assert.equal(t.tableChartNumbers(table([['API', '72 ms'], ['DB', '18 ms']]), [1]).unit, ' ms');
  assert.equal(t.tableChartNumbers(table([['A', '3x'], ['B', '4 ms']]), [1]).unit, '');
  assert.equal(t.tableChartNumbers(table([['A', '3'], ['B', '4']]), [1]).unit, '');
});

test('English thousands commas go only for a comma deck and an English paste', () => {
  assert.equal(t.dataDeckText('1,200', false, ','), '1200');
  assert.equal(t.dataDeckText('€1,200,500.75', false, ','), '€1200500.75');
  assert.equal(t.dataDeckText('1,200', false, '.'), '1,200');
  assert.equal(t.dataDeckText('1,2', true, ','), '1,2');
});

test('renaming a data table does not draw the window again', () => {
  const text = readFileSync(new URL('../src/js/19c-tables-window.js', import.meta.url), 'utf8');
  assert.match(text, /current\.name = wanted; \}, \{ quiet: true \}\)/);
});
