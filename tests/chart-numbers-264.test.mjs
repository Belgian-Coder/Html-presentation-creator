// Round 264 (E6, E7): chart Rows lines made of only a number, and the count-up and chart cell readers with nl and fr scale words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';

const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const { chartLineSplit } = load([['chartLineSplit', '18-canvas-element-place.js']]);
const read = lang => load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'parseCountUpValue', 'splitCountUpTyped', 'CHART_SCALE', 'parseChartNumber'], { hasOwn, ...pageStub(lang) });

test('E6: a chart line of only a number is a value, its label its place', () => {
  assert.deepEqual(plain(chartLineSplit('1,5', 0)), ['1', '1,5']);
  assert.deepEqual(plain(chartLineSplit('2,25', 1)), ['2', '2,25']);
  assert.deepEqual(plain(chartLineSplit('€ 40', 2)), ['3', '€ 40']);
  assert.deepEqual(plain(chartLineSplit('12 %', 3)), ['4', '12 %']);
  assert.deepEqual(plain(chartLineSplit('1.200', 0)), ['1', '1.200']);
});

test('G1: a space or tab between two numbers is label and value; one space group of three digits is one value', () => {
  assert.deepEqual(plain(chartLineSplit('2023 45', 0)), ['2023', '45']);
  assert.deepEqual(plain(chartLineSplit('2023\t45', 0)), ['2023', '45']);
  assert.deepEqual(plain(chartLineSplit('100 200', 0)), ['100', '200']);
  assert.deepEqual(plain(chartLineSplit('1 250', 3)), ['4', '1 250']);
  assert.deepEqual(plain(chartLineSplit('1 250 000', 0)), ['1', '1 250 000']);
});

test('E6: lines with a label are split as before', () => {
  assert.deepEqual(plain(chartLineSplit('Q1 34', 5)), ['Q1', '34']);
  assert.deepEqual(plain(chartLineSplit('09:00: 34', 5)), ['09:00', ' 34']);
  assert.deepEqual(plain(chartLineSplit('Just words', 5)), ['Just words', '']);
});

test('E7: nl and fr scale words stay beside the typed number, in the count-up and in chart cells', () => {
  for (const [lang, words] of [['nl', ['mln', 'miljoen', 'mld', 'miljard']], ['fr', ['Md', 'M', 'milliard']]]) {
    const { splitCountUpTyped, parseChartNumber } = read(lang);
    for (const word of words) {
      const parts = splitCountUpTyped('1,2 ' + word);
      assert.equal(parts.value, '1.2', lang + ' ' + word);
      assert.equal(parts.after, ' ' + word, lang + ' ' + word + ' is kept as the word after the number');
    }
    assert.equal(parseChartNumber('1,5 mln'), 1.5, lang + ': "mln" is the unit the number is counted in');
  }
});

test('E7: 1e3 is no count-up number (the preview is cleared) and a chart cell reads it as 1000', () => {
  const { splitCountUpTyped, parseChartNumber } = read('en');
  assert.equal(splitCountUpTyped('1e3'), null);
  assert.equal(parseChartNumber('1e3'), 1000);
  assert.equal(parseChartNumber('2.5e-1'), 0.25);
});
