// Round 237 E4: a paste as table or list never drops text silently: pasteLosses counts what was cut.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { pasteLosses } = load([['pasteLosses', '19-tools-paste.js']], { CONFIG: { editor: { pasteTableColumns: 10 } } });
const tools = { pasteLosses };
const run = (rows, items) => plain(tools.pasteLosses.call({ pasteItemMax: 2000 }, rows, items));

test('an 11-column table reports the one column cut', () => {
  const row = Array.from({ length: 11 }, (_, n) => 'c' + n);
  assert.deepEqual(run([row, row], []), { columns: 1, items: 0 });
});
test('a 10-column table loses nothing', () => {
  const row = Array.from({ length: 10 }, (_, n) => 'c' + n);
  assert.deepEqual(run([row], []), { columns: 0, items: 0 });
});
test('a 900-character list point is kept whole, a 2500-character one is counted', () => {
  assert.deepEqual(run([], ['x'.repeat(900), 'y'.repeat(2500)]), { columns: 0, items: 1 });
});
