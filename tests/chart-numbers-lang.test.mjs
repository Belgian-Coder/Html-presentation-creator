// Chart numbers in English, Dutch and French decks (round 157): space thousands marks, percent spacing, compact words with units, axis words on labels, a bare 0, reading-view shares.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './helpers.mjs';

const NAMES = ['CHART_SCALE', 'documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'percentText', 'parseChartNumber', 'chartTypedGroup', 'numberGroupMark', 'chartNiceText', 'parseWrittenNumber', 'numberText', 'moneyText', 'percentText', 'chartNumberText', 'formatChartNumber',
  'chartLocal', 'chartCompact', 'chartCompactWords', 'chartCompactLocal', 'chartCompactDiv', 'chartUnits', 'chartUnitScale', 'moneyText', 'chartAmountText', 'chartAmount', 'chartExactStep', 'chartTargetText', 'chartShown',
  'chartAxisWord', 'chartZeroTicks', 'chartGroupFor', 'chartGroupAdd', 'chartStackDecimals', 'chartStackTotals'];
/** The chart helpers of a deck in `lang`. */
const deck = lang => load(NAMES, {
  Math, chartGroupFrom: 5, ui: key => key,
  document: { documentElement: { lang }, getElementById: () => null },
});
const en = deck('en'), nl = deck('nl'), fr = deck('fr');
const row = (valueText, value) => ({ valueText, value });

test('a space is a thousands mark: French totals and axes get marks too', () => {
  assert.equal(fr.chartTypedGroup('1 150,5'), true);
  assert.equal(fr.chartTypedGroup('1 500'), true);
  assert.equal(fr.chartTypedGroup('420'), false);
  assert.equal(nl.chartTypedGroup('1.200'), true);
  fr.chartGroupFor([{ value: 1150.5, text: '1 150,5' }]);
  assert.equal(fr.chartAmount(1780.75, '1 150,5', 'k€', { decimals: 2, group: fr.chartGroupFrom }), '1 780,75\u00a0k€');
  assert.equal(fr.chartAmount(1000, '1 500', '%', { compact: true, post: 2, step: 1000 }), '1 000 %');
});

test('data-unit "%" as the language writes it', () => {
  assert.equal(fr.chartShown(row('-3,5', -3.5), '%'), '−3,5 %');
  assert.equal(fr.chartShown(row('25', 25), '%'), '25 %');
  assert.equal(nl.chartShown(row('25', 25), '%'), '25%');
  assert.equal(en.chartShown(row('25', 25), '%'), '25%');
  assert.equal(fr.chartAmount(-15, '-3,5', '%', { compact: true, post: 2, step: 5 }), '−15 %');
  assert.equal(en.chartAmount(-15, '-3.5', '%', { compact: true, post: 2, step: 5 }), '−15%');
});

test('a word ending in a point keeps a space before the currency; a unit with a space keeps it when it steps up', () => {
  assert.equal(nl.chartCompactLocal(5e6, 0, '€'), '5 mln. €');
  assert.equal(nl.chartAmount(5e6, '1.850.000€', '', { compact: true, post: 2, step: 5e6 }), '€\u00a05\u00a0mln.');
  assert.equal(en.chartAmount(5e6, '1,850,000€', '', { compact: true, post: 2, step: 5e6 }), '€5M');
  assert.equal(fr.chartAmount(1000, '812,5', ' k€', { compact: true, post: 2, step: 500 }), '1 M€');
  assert.equal(fr.chartTargetText('Objectif', 1400, '812,5', ' k€'), 'Objectif 1,4 M€');
  assert.equal(en.chartAmount(1000, '800', 'k€', { compact: true, post: 2, step: 1000 }), '€1M');
});

test('a bare 0 under axis numbers in a bigger word', () => {
  assert.deepEqual(Array.from(en.chartZeroTicks(['0k€', '1M€', '2M€'], [0, 1000, 2000])), ['0', '1M€', '2M€']);
  assert.deepEqual(Array.from(fr.chartZeroTicks(['0 k€', '500 k€', '1 M€'], [0, 500, 1000])), ['0 k€', '500 k€', '1 M€']);
  assert.deepEqual(Array.from(nl.chartZeroTicks(['0%', '20%'], [0, 20])), ['0%', '20%']);
  assert.deepEqual(Array.from(nl.chartZeroTicks(['−10%', '0%', '10%'], [-10, 0, 10])), ['−10%', '0%', '10%']);
});

test('value labels take the word of an axis that steps up', () => {
  assert.equal(nl.chartAxisWord(row('1.200', 1200), 'k', 3000), '1,2 mln.');
  assert.equal(nl.chartAxisWord(row('800', 800), 'k', 3000), '0,8 mln.');
  assert.equal(fr.chartAxisWord(row('1 200', 1200), 'k', 3000), '1,2 M');
  assert.equal(en.chartAxisWord(row('1,500', 1500), 'k€', 4000), '€1.5M');
  assert.equal(en.chartAxisWord(row('2,050', 2050), 'M', 3000), '2.05B');
  assert.equal(en.chartAxisWord(row('420', 420), 'k', 600), '420k');
  assert.equal(en.chartAxisWord(row('1,245,300 €', 1245300), '', 2e6), '€1,245,300');
});

test('stacked totals for the reading view, with the chart’s marks', () => {
  const values = [[1150.5, 420, 210.25], [1320, 515.5, 240]], tokens = [['1 150,5', '420', '210,25'], ['1 320', '515,5', '240']];
  const setup = { rows: [{}, {}], series: [{}, {}, {}], unit: 'k€', value: (i, s) => values[i][s], token: (i, s) => tokens[i][s] };
  fr.chartGroupFor([{ value: 1150.5, text: '1 150,5' }]);
  assert.deepEqual(Array.from(fr.chartStackTotals(setup)), ['1 780,75\u00a0k€', '2 075,5\u00a0k€']);
});

test('reading-view shares use the deck decimal mark and the language’s percent', () => {
  const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'js', '16c-reading-tables.js'), 'utf8');
  const line = /^ *shareText\(value, total\) \{.*\},$/m.exec(source)[0].trim().replace(/,$/, '');
  const share = (lang, value, total) => { const ctx = deck(lang); return new Function('percentText', 'documentDecimalMark', 'return ({ ' + line + ' }).shareText(' + value + ', ' + total + ');')(ctx.percentText, ctx.documentDecimalMark); };
  assert.equal(share('en', 565, 1000), '56.5%');
  assert.equal(share('nl', 565, 1000), '56,5%');
  assert.equal(share('fr', 565, 1000), '56,5 %');
  assert.equal(share('fr', 5, 0), '');
});

test('chartShown: a value written with fewer decimals than its series gets zeros ("12,0" beside "12,5")', () => {
  assert.equal(nl.chartShown(Object.assign(row('12', 12), { decimals: 1 }), ''), '12,0');
  assert.equal(fr.chartShown(Object.assign(row('12,5', 12.5), { decimals: 2 }), '%'), '12,50\u202f%');
});

test('round 175: a value label is written in the shown language, read in the written one', () => {
  const shown = (lang, written) => load(NAMES, { Math, chartGroupFrom: 5, ui: key => key, document: { documentElement: { lang }, getElementById: id => (id === 'stage' ? { getAttribute: () => written } : null) } });
  assert.equal(shown('en', 'fr').chartShown(row('1 245 300', 1245300), '€'), '€1,245,300');
  assert.equal(shown('fr', 'nl').chartShown(row('1.245.300', 1245300), '€'), '1 245 300 €');
  assert.equal(shown('en', 'nl').chartNiceText('264.800'), '264,800');   // (a Dutch thousands point, not decimals in English)
  assert.equal(shown('nl', 'en').chartNiceText('12.5'), '12,5');
});
