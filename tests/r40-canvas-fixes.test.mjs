// Round 40 review: fixes on the editor canvas (data loss and privacy).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

test('a chart row whose value was cleared keeps its year as the label', () => {
  const { join } = load([['join', '19c-grid.js']], { dataRealMinus: text => text, chartCellText: cell => cell.valueText });
  assert.equal(join.call(null, { cells: ['2025', ''] }, { chart: true }), '2025:');
});

test('a blank line does not turn a ; file into a , file', () => {
  const { dataParse } = load(['dataParse'], {});
  assert.deepEqual(plain(dataParse('Name;Value\n\nNorth;12,5').rows).at(-1), ['North', '12,5']);
});

test('copied cells that a spreadsheet would run as a formula are made text', () => {
  const { dataTsv, dataFormula } = load(['dataTsv', 'dataFormula'], {});
  assert.equal(dataFormula('=1+1'), true);
  assert.equal(dataTsv([['=HYPERLINK("x")', '-5']]), '"\'=HYPERLINK(""x"")"\t-5');
});

test('a cue at a clock time is not split into a kind', () => {
  const { cueFormRow } = load(['cueFormRow'], {});
  assert.equal(cueFormRow('Break at 14:30').text, 'Break at 14:30');
  assert.equal(cueFormRow('Sound: intro').kind, 'Sound');
});
