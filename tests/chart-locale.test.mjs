// Chart numbers by language (round 156): one rule for a lone mark before three digits, compact words, percent spacing, targets and totals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const NAMES = ['CHART_SCALE', 'chartCompactDiv', 'documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'percentText', 'parseChartNumber', 'chartTypedGroup', 'numberGroupMark', 'chartNiceText', 'parseWrittenNumber', 'numberText', 'moneyText', 'percentText', 'chartNumberText', 'formatChartNumber',
  'chartLocal', 'chartCompact', 'chartCompactWords', 'chartCompactLocal', 'chartUnits', 'chartUnitScale', 'moneyText', 'chartAmountText', 'chartAmount', 'chartExactStep', 'chartTargetText', 'chartDeltaOf', 'chartPointsText', 'chartGroupFor', 'chartGroupAdd'];
/** The chart helpers of a deck in `lang`, with `decimal` set on #deck (data-decimal) or not. */
const deck = (lang, decimal) => load(NAMES, {
  Math, chartGroupFrom: 5, ui: (key, values) => key + ' ' + (values && values.n),
  document: { documentElement: { lang }, getElementById: id => (id === 'deck' ? { getAttribute: name => (name === 'data-decimal' ? decimal || null : null) } : null) },
});
const en = deck('en'), nl = deck('nl'), fr = deck('fr'), enComma = deck('en', ',');

test('a lone mark before three digits: the deck decimal mark decides', () => {
  assert.equal(nl.writtenDecimalSign('1.200'), '');
  assert.equal(en.writtenDecimalSign('1.200'), '.');
  assert.equal(en.writtenDecimalSign('2,100'), '');
  assert.equal(enComma.writtenDecimalSign('2,100'), ',');
  assert.equal(nl.parseChartNumber('1.200'), 1200);
  assert.equal(nl.parseChartNumber('€ 1.245.300,00'), 1245300);
  assert.equal(en.parseChartNumber('1.200'), 1.2);
  assert.equal(en.parseChartNumber('2,100'), 2100);
  assert.deepEqual(['(100)', '(€ 1,200)', '(1.5k)', '100 (est)'].map(text => en.parseChartNumber(text)), [-100, -1200, -1500, 100]);   // (a number in brackets is negative)
  assert.equal(enComma.parseChartNumber('2,100'), 2.1);
  assert.equal(fr.parseChartNumber('1 200,5'), 1200.5);
});

test('shown cells: thousands marks of the deck, decimals with its decimal mark', () => {
  assert.equal(nl.chartNiceText('1.200'), '1.200');
  assert.equal(nl.chartNiceText('2,5'), '2,5');
  assert.equal(en.chartNiceText('1,200'), '1,200');
  assert.equal(en.chartNiceText('1,5'), '1.5');
  assert.equal(enComma.chartNiceText('2,100'), '2,100');
  assert.equal(nl.chartTypedGroup('1.200'), true);
  assert.equal(en.chartTypedGroup('1.200'), false);
  assert.equal(en.chartTypedGroup('12,500'), true);
});

test('compact words follow the language: k M B, mln. mld., k M Md', () => {
  assert.equal(en.chartCompactLocal(1500), '1.5k');
  assert.equal(en.chartCompactLocal(1.5e6), '1.5M');
  assert.equal(en.chartCompactLocal(1.5e9), '1.5B');
  assert.equal(nl.chartCompactLocal(1500), '1,5k');
  assert.equal(nl.chartCompactLocal(1.5e6), '1,5 mln.');
  assert.equal(nl.chartCompactLocal(1.5e9), '1,5 mld.');
  assert.equal(fr.chartCompactLocal(1.5e6), '1,5 M');
  assert.equal(fr.chartCompactLocal(1.5e9), '1,5 Md');
  assert.equal(nl.chartAmount(1500, '', 'k', { compact: true, post: 2 }), '1,5 mln.');
});

test('scaled money units step up as a unit (k€ to M€), also written with a space', () => {
  assert.equal(nl.chartAmount(1500, '1500', 'k€', { compact: true, post: 2 }), '€\u00a01,5M');   // (money as Dutch writes it: the sign first)
  assert.equal(nl.chartAmount(1500, '1500', ' k€', { compact: true, post: 2 }), '€\u00a01,5M');
  assert.equal(en.chartAmount(500, '500', ' k€', { compact: true, post: 2 }), '€500k');
  assert.equal(en.chartAmount(1500, '1500', ' k', { compact: true, post: 2 }), '1.5M');
});

test('a single-series axis keeps the cells’ currency', () => {
  assert.equal(en.chartAmount(1000, '€ 1,200', '', { compact: true, post: 2, step: 500 }), '€1k');
  assert.equal(nl.chartAmount(2000000, '€ 1.245.300,00', '', { compact: true, post: 2, step: 500000 }), '€\u00a02\u00a0mln.');
});

test('a target is shortened like the ticks and never rounded', () => {
  assert.equal(en.chartTargetText('Goal', 2000, '1800', 'k'), 'Goal 2M');
  assert.equal(en.chartTargetText('Goal', 2450, '1800', 'k'), 'Goal 2.45M');
  assert.equal(nl.chartTargetText('Doel', 2000000, '€ 1.200.000', ''), 'Doel €\u00a02\u00a0mln.');
  assert.equal(en.chartTargetText('', 80, '72%', ''), '80%');
});

test('percent signs as the language writes them', () => {
  assert.equal(en.percentText(25), '25%');
  assert.equal(nl.percentText(25), '25%');
  assert.equal(fr.percentText(25), '25 %');
  assert.equal(fr.chartDeltaOf(92, 82).text, '+12 %');
  assert.equal(nl.chartDeltaOf(92, 82).text, '+12%');
});

test('totals use the thousands marks of their own chart', () => {
  assert.equal(nl.chartAmount(3400, '1.200', '', { decimals: 0, group: 4 }), '3.400');
  assert.equal(nl.chartAmount(3400, '1200', '', { decimals: 0, group: 5 }), '3400');
  nl.chartGroupFor([{ value: 1200, text: '1.200' }]);
  assert.equal(nl.chartNumberText(3400), '3.400');
});

test('a cell typed with "%" is written as the language writes percentages (French: a narrow space)', () => {
  assert.equal(fr.chartNiceText('52,5%'), '52,5 %');
  assert.equal(fr.chartNiceText('52,5 %'), '52,5 %');
  assert.equal(en.chartNiceText('52.5 %'), '52.5%');
  assert.equal(nl.chartNiceText('12%'), '12%');
  assert.equal(fr.chartNiceText('12 k'), '12 k');
});
