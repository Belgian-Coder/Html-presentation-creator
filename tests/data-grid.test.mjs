// Unit test of the data grid's text side: TSV and CSV cells, numbers with local marks and units, header rows, text back out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['dataParse', 'dataBody', 'dataLoneMark', 'dataDecimalMark', 'dataNumber', 'dataHasHeader', 'dataTsv', 'dataCsv', 'dataFileName']);

test('tabs from Excel make cells', () => {
  assert.deepEqual(plain(ctx.dataParse('A\tB\r\n1\t2\r\n')), { rows: [['A', 'B'], ['1', '2']], mark: '\t' });
});
test('semicolon CSV with decimal commas stays whole', () => {
  const { rows, mark } = plain(ctx.dataParse('Name;Q1;Q2\nUs;1,5;2,5\nThem;3;4,25'));
  assert.equal(mark, ';');
  assert.deepEqual(rows[1], ['Us', '1,5', '2,5']);
});
test('comma CSV with quoted fields', () => {
  const { rows, mark } = plain(ctx.dataParse('Name,Note\n"Smith, J.","say ""hi"""\n'));
  assert.equal(mark, ',');
  assert.deepEqual(rows, [['Name', 'Note'], ['Smith, J.', 'say "hi"']]);
});
test('a byte order mark and empty text', () => {
  assert.deepEqual(plain(ctx.dataParse('\uFEFFa,b')).rows, [['a', 'b']]);
  assert.deepEqual(plain(ctx.dataParse('  \n')).rows, []);
});
test('numbers in both local forms', () => {
  const text = (cell, comma) => (ctx.dataNumber(cell, comma) || {}).text;
  assert.equal(text('1.234,5'), '1234.5');
  assert.equal(text('1,234.5'), '1,234.5');
  assert.equal(text('12,5%'), '12.5%');
  assert.equal(text('1,200'), '1,200');
  assert.equal(text('1,200', true), '1.200');
  assert.equal(text('1.234', true), '1234');
  assert.equal(text('1 234,56'), '1234.56');
  assert.equal(text('€ 1.250,00'), '€1250.00');
  assert.equal(text('-7,5'), '-7.5');
});
test('units stay as typed; only decimal commas, thousands dots and brackets are rewritten', () => {
  const text = (cell, comma) => (ctx.dataNumber(cell, comma) || {}).text;
  assert.equal(text('2M'), '2M');
  assert.equal(text('3.5k'), '3.5k');
  assert.equal(text('€1,200'), '€1,200');
  assert.equal(text('$3,5k'), '$3.5k');
  assert.equal(text('(4)'), '-4');
  assert.equal(text('(1.200,5)', true), '-1200.5');
  assert.equal(ctx.dataNumber('2M').value, 2000000);
  assert.equal(ctx.dataNumber('3.5k').value, 3500);
});
test('the decimal mark is decided once from all the cells', () => {
  assert.equal(ctx.dataDecimalMark(['1.200', '1.350,5', '€ 2.000'], '.'), ',');   // (one cell with both marks says so for the thousands dots)
  assert.equal(ctx.dataDecimalMark(['1.200', '2.000'], '.'), '.');   // (nothing says: the fallback)
  assert.equal(ctx.dataDecimalMark(['1.200', '2.000'], ','), ',');
  assert.equal(ctx.dataDecimalMark(['12,5', '13,4'], '.'), ',');
  assert.equal(ctx.dataDecimalMark(['12.5', '1,200'], ','), '.');
  assert.equal(ctx.dataDecimalMark(['1,234,567', '2'], ','), '.');
  assert.equal(ctx.dataDecimalMark(['1.234.567'], '.'), ',');
  const comma = ctx.dataDecimalMark(['1.200', '1.350,5'], '.') === ',';
  assert.equal(ctx.dataNumber('1.200', comma).text, '1200');
});
test('a spreadsheet table is split on tabs only', () => {
  assert.deepEqual(plain(ctx.dataParse('12,5\n13,4', true)).rows, [['12,5'], ['13,4']]);
  assert.deepEqual(plain(ctx.dataParse('12,5\n13,4')).rows, [['12', '5'], ['13', '4']]);
  assert.deepEqual(plain(ctx.dataParse('Q1\t12,5\nQ2\t7,25', true)).rows, [['Q1', '12,5'], ['Q2', '7,25']]);
});
test('a plain number is left as typed and words are no numbers', () => {
  assert.equal(ctx.dataNumber('0.30').text, '0.30');
  assert.equal(ctx.dataNumber('Speed'), null);
  assert.equal(ctx.dataNumber('12 apples'), null);
});
test('a header row is found over number columns only', () => {
  assert.equal(ctx.dataHasHeader([['', 'Ours', 'Rival'], ['Speed', '92', '82'], ['Cost', '84', '70']]), true);
  assert.equal(ctx.dataHasHeader([['Speed', '92', '82'], ['Cost', '84', '70']]), false);
  assert.equal(ctx.dataHasHeader([['Name', 'Note'], ['A', 'x'], ['B', 'y']]), false);
  assert.equal(ctx.dataHasHeader([['Quarter', 'Sales'], ['Q1', '1,5'], ['Q2', '2,5']]), true);
});
test('text out and back in gives the same cells', () => {
  const rows = [['', 'Ours', 'Rival'], ['Speed, fast', '92', '8.5'], ['He said "hi"', '1', '2']];
  assert.deepEqual(plain(ctx.dataParse(ctx.dataTsv(rows))).rows, rows);
  assert.deepEqual(plain(ctx.dataParse(ctx.dataCsv(rows))).rows, rows);
});
test('a file name from words', () => {
  assert.equal(ctx.dataFileName(['Q3 benchmark', 'Rows'], 'csv'), 'q3-benchmark-rows.csv');
  assert.equal(ctx.dataFileName(['', ''], 'csv'), 'data.csv');
});
test('a chart line is cut at its last colon, so a time label keeps its colon', () => {
  const split = load(['chartLineSplit']).chartLineSplit;
  assert.deepEqual(plain(split('Q1: 34')), ['Q1', ' 34']);
  assert.deepEqual(plain(split('09:00: 34')), ['09:00', ' 34']);
  assert.deepEqual(plain(split('09:00 34')), ['09:00', '34']);
  assert.deepEqual(plain(split('09:00\t34')), ['09:00', '34']);
  assert.deepEqual(plain(split('Q1: 34 [v2: launch @2]')), ['Q1', ' 34 [v2: launch @2]']);
  assert.deepEqual(plain(split('Q1:34')), ['Q1', '34']);
});

test('a unit moved out of a cell becomes the chart unit', () => {
  const { dataUnitText, dataNumber } = load(['dataUnitText', 'dataNumber']);
  assert.equal(dataUnitText('ms'), ' ms');
  assert.equal(dataUnitText('x'), 'x');
  const number = dataNumber('72 ms', false);
  assert.equal(number.text, '72');
  assert.equal(number.moved, 'ms');
});
