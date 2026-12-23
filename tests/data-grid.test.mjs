// Unit test of the data grid's text side: TSV and CSV cells, numbers with local marks and units, header rows, text back out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['dataParse', 'dataFormula', 'dataBody', 'dataLoneMark', 'dataDecimalMark', 'dataNumber', 'dataBlankCorner', 'dataHasHeader', 'dataDecode', 'dataUnitText', 'dataTsv', 'dataCsv', 'dataFileName'], { TextDecoder });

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
test('only decimal commas, thousands dots and brackets are rewritten; a unit after the number is moved out', () => {
  const text = (cell, comma) => (ctx.dataNumber(cell, comma) || {}).text;
  assert.equal(text('€1,200'), '€1,200');
  assert.equal(text('(4)'), '-4');
  assert.equal(text('(1.200,5)', true), '-1200.5');
  assert.equal(text('12,5%'), '12.5%');
});
test('k, M, mln and mld units go to the unit and the number stays plain', () => {
  const read = (cell, comma) => { const n = ctx.dataNumber(cell, comma); return n && [n.text, n.value, n.moved]; };
  assert.deepEqual(read('4.215 k€', true), ['4215', 4215, 'k€']);
  assert.deepEqual(read('2M'), ['2', 2, 'M']);
  assert.deepEqual(read('3.5k'), ['3.5', 3.5, 'k']);
  assert.deepEqual(read('$3,5k', true), ['$3.5', 3.5, 'k']);
  assert.deepEqual(read('12,5 mln', true), ['12.5', 12.5, 'mln']);
  assert.deepEqual(read('1,2 mld €', true), ['1.2', 1.2, 'mld €']);
  assert.deepEqual(read('-3,5 M€', true), ['-3.5', -3.5, 'M€']);
  assert.deepEqual(read('72,4 ms', true), ['72.4', 72.4, 'ms']);
  assert.equal(ctx.dataNumber('12%').moved, '');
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

test('a header with an empty first cell is a header (the shape Export CSV writes)', () => {
  assert.equal(ctx.dataHasHeader([['', '2025', '2024'], ['Omzet', '10', '9'], ['Kosten', '8', '7']]), true);
  assert.equal(ctx.dataHasHeader([['', 'Q1', 'Q2'], ['Omzet', '10', '9']]), true);
  assert.equal(ctx.dataBlankCorner([['', '2025', '2024'], ['Omzet', '10', '9']]), true);
  assert.equal(ctx.dataBlankCorner([['', '', ''], ['1', '10', '9']]), false);
  assert.equal(ctx.dataBlankCorner([['Naam', '2025'], ['Omzet', '10']]), false);
  assert.equal(ctx.dataHasHeader([['', '5', '6'], ['3', '10', '9']]), false);
});
test('Export CSV text read again gives the same rows', () => {
  const rows = [['', '2025', '2024'], ['Omzet', '10,5', '9'], ['Kosten', '8', '7']];
  const back = plain(ctx.dataParse(ctx.dataCsv(rows, ';'))).rows;
  assert.deepEqual(back, rows);
  assert.equal(ctx.dataHasHeader(back), true);
});
test('a file is decoded as UTF-8, else as windows-1252', () => {
  assert.equal(ctx.dataDecode(new Uint8Array([0x34, 0x20, 0xE2, 0x82, 0xAC]).buffer), '4 \u20ac');
  assert.equal(ctx.dataDecode(new Uint8Array([0x34, 0x20, 0x80]).buffer), '4 \u20ac');
  assert.equal(ctx.dataDecode(new Uint8Array([0xEF, 0xBB, 0xBF, 0x41]).buffer), 'A');
});

test('dataTargetRatio: a target ten times the largest number or more is said', () => {
  const far = load(['dataTargetRatio'], { Math, Number });
  assert.equal(far.dataTargetRatio([12.5, 14, 16.5], 200), 12);
  assert.equal(far.dataTargetRatio([12.5, 14, 16.5], 100), 0);
  assert.equal(far.dataTargetRatio([-40, 10], 400), 10);
  assert.equal(far.dataTargetRatio([], 50), 0);
  assert.equal(far.dataTargetRatio([5], NaN), 0);
});

test('dataRealMinus: a leading hyphen becomes the real minus sign', () => {
  const minus = load(['dataRealMinus']);
  assert.equal(minus.dataRealMinus('-12'), '\u221212');
  assert.equal(minus.dataRealMinus('\u20ac-3'), '\u20ac\u22123');
  assert.equal(minus.dataRealMinus('12-3'), '12-3');
  assert.equal(minus.dataRealMinus('Q1-Q2'), 'Q1-Q2');
});
