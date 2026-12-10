// Unit test of editorShare's columnsFor: the columns of the Share cards never leave a lone card in the last row.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { columnsFor } = load([['columnsFor', '20e-editor-share.js']]);

test('columnsFor: 9 cards are 3 by 3, 8 are 4 by 2, 6 are 3 by 2', () => {
  assert.equal(columnsFor(9), 3);
  assert.equal(columnsFor(8), 4);
  assert.equal(columnsFor(6), 3);
});

test('columnsFor: no count up to 12 leaves a lone card on the last row', () => {
  for (let count = 2; count <= 12; count++) {
    const columns = columnsFor(count);
    assert.ok(columns === 3 || columns === 4, 'columns for ' + count);
    assert.notEqual(count % columns, 1, count + ' cards in ' + columns + ' columns leave one alone');
  }
});
