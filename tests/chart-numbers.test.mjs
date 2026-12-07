// Numbers on charts: scaled units (k€, M€, mln), the deck's decimal mark, small negatives, 100% stacks, equal label wrapping.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const make = mark => load(['CHART_SCALE', 'chartCompactDiv', 'chartCompactLocal', 'chartCompactWords', 'numberLanguage', 'numberGroupFrom', 'chartExactStep', 'chartTargetText', 'percentText', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'chartTypedGroup', 'chartUnits', 'moneyText', 'chartAmountText', 'chartAmount', 'chartNumberText', 'chartLocal', 'chartUnitScale', 'chartCompact', 'formatChartNumber', 'chartTicks', 'chartNiceMax', 'chartStackSpans', 'chartWrapEqually', 'numberGroupMark'], { Math, chartGroupFrom: 5, documentDecimalMark: () => mark });
const en = make('.'), nl = make(',');

test('scaled units are not shortened again', () => {
  assert.equal(en.chartAmount(5000000, '4.215 k€', ''), '€5000k');
  assert.equal(nl.chartAmount(19227000, '4215 k€', ''), '€19.227k');
  assert.equal(en.chartAmount(2000000, '3M€', '', { compact: true, post: 2 }), '€2M');
  assert.equal(en.chartAmount(5, '3 mln', '', { compact: true, post: 2 }), '5 mln');
  assert.equal(en.chartAmount(1500, '34k', ''), '1.5k');
});

test('numbers are written with the deck decimal mark and thousands', () => {
  assert.equal(nl.chartAmount(1245300, '€1.245.300', ''), '€1.245.300');
  assert.equal(en.chartAmount(1999760, '€1', ''), '€1,999,760');
  assert.equal(nl.chartAmount(38.4, '38,4%', ''), '38,4%');
  assert.equal(nl.chartAmount(0.125, '0,5', ''), '0,13');
  assert.equal(nl.chartAmount(1500, '1k', '', { compact: true }), '1,5k');
  assert.equal(nl.chartAmount(-2040170.5, '€1', ''), '\u2212€2.040.170,5');
});

test('a small negative does not stretch the axis by a whole step', () => {
  const ticks = plain(en.chartTicks(-12400, 1900000));
  assert.deepEqual(ticks.list.slice(0, 2), [0, 500000]);
  assert.ok(ticks.low < 0 && ticks.low > -200000);
  assert.equal(plain(en.chartTicks(-800, 5200)).list[0], -2000);
});

test('shares of 100% leave negatives out', () => {
  const spans = plain(en.chartStackSpans([60, -20, 40], true));
  assert.equal(spans.spans[0].to, 60);
  assert.equal(spans.spans[1].to - spans.spans[1].from, 0);
  assert.equal(Math.round(spans.high), 100);
  assert.equal(spans.low, 0);
});

test('when one label wraps all of them wrap at the same word', () => {
  assert.deepEqual(plain(en.chartWrapEqually([['Q1', '2025'], ['Q2 2025']], ['Q1 2025', 'Q2 2025'])), [['Q1', '2025'], ['Q2', '2025']]);
  assert.deepEqual(plain(en.chartWrapEqually([['Q1 2025'], ['Q2 2025']], ['Q1 2025', 'Q2 2025'])), [['Q1 2025'], ['Q2 2025']]);
});

test('a unit set on the chart (data-unit k€) is not shortened again in totals; an axis steps up instead (k€ to M€)', () => {
  assert.equal(en.chartAmount(9710, '9710', 'k€'), '€9710k');
  assert.equal(en.chartAmount(500, '500', 'k€', { compact: true, post: 2 }), '€500k');
  assert.equal(en.chartAmount(9710, '9710', 'k€', { compact: true, post: 2 }), '€9.7M');
  assert.equal(nl.chartAmount(12500, '12500', 'k€', { compact: true, post: 2 }), '€12,5M');
  assert.equal(nl.chartAmount(-2500, '-2500', 'k€', { compact: true, post: 2 }), '\u2212€2,5M');
  assert.equal(en.chartAmount(5, '5', 'mln', { compact: true, post: 2 }), '5');
  assert.equal(en.chartAmount(5, '5', 'mln'), '5mln');
});

test('axis ticks with the unit k, M or %: never "1kk", "1kM" or "1.5k%"', () => {
  assert.equal(en.chartAmount(1500, '', 'k', { compact: true, post: 2 }), '1.5M');
  assert.equal(en.chartAmount(2000, '', 'k', { compact: true, post: 2, step: 1000 }), '2M');
  assert.equal(en.chartAmount(1500, '', 'M', { compact: true, post: 2 }), '1.5B');
  assert.equal(en.chartAmount(800, '', 'k', { compact: true, post: 2 }), '800k');
  assert.equal(en.chartAmount(1500, '', '%', { compact: true, post: 2 }), '1500%');
  assert.equal(en.chartAmount(25000, '', '%', { compact: true, post: 2 }), '25,000%');
});

test('a total of whole data stays whole', () => {
  assert.equal(en.chartAmount(100.00000000000001, '10', '', { decimals: 0 }), '100');
  assert.equal(nl.chartAmount(12.5, '10,5', '', { decimals: 1 }), '12,5');
});

test('thousands marks start at four digits when a number of the chart has five', () => {
  const ctx = load(['CHART_SCALE', 'chartGroupFor', 'chartGroupAdd', 'chartTypedGroup', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'chartUnits', 'chartUnitScale', 'chartNiceText', 'parseWrittenNumber', 'numberText', 'moneyText', 'percentText', 'chartNumberText', 'formatChartNumber', 'numberGroupMark', 'numberLanguage'], { Math, chartGroupFrom: 5, documentDecimalMark: () => ',' });
  assert.equal(ctx.chartNiceText('9710k€'), '9710k€');
  ctx.chartGroupFor([{ value: 9710000, text: '9710k€' }, { value: 10205000, text: '10205k€' }]);
  assert.equal(ctx.chartNiceText('9710k€'), '9.710k€');
  assert.equal(ctx.chartNumberText(9710), '9.710');
  ctx.chartGroupFor([{ value: 9710, text: '9710' }]);
  assert.equal(ctx.chartNumberText(9710), '9710');
});

test('numbers of the comparison charts: the deck decimal mark and a real minus', () => {
  const ctx = load(['writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'chartTokenText', 'chartSigned', 'chartNiceText', 'parseWrittenNumber', 'numberText', 'moneyText', 'percentText', 'chartNumberText', 'formatChartNumber', 'numberGroupMark', 'numberLanguage'], { Math, chartGroupFrom: 5, documentDecimalMark: () => ',' });
  assert.equal(ctx.chartTokenText('98.2%'), '98,2%');
  assert.equal(ctx.chartTokenText('-5'), '\u22125');
  assert.equal(ctx.chartSigned(-3.5), '\u22123,5');
});
