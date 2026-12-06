// Unit test of the helpers of charts with several series: reading the table, spreading end labels, the delta text, colours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['CHART_SCALE', 'chartCompactDiv', 'chartCompactLocal', 'chartCompactWords', 'numberLanguage', 'chartExactStep', 'chartTargetText', 'percentText', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'chartTypedGroup', 'chartUnits', 'moneyText', 'chartAmountText', 'chartAmount', 'chartNumberText', 'chartLocal', 'chartUnitScale', 'chartCompact', 'formatChartNumber', 'chartSpread', 'chartDeltaOf', 'chartPointsText', 'chartSeriesColours', 'chartHeaderRow', 'chartRowsOf', 'chartTextDecimals', 'chartGroupFor', 'chartSeriesOf', 'chartRowsText', 'parseChartNumber', 'chartSeriesLastStep', 'revealStepOf', 'chartCellText', 'chartCleanColour', 'numberGroupMark'], { ui: (key, values) => key + ' ' + (values && values.n), Math, chartGroupFrom: 5, documentDecimalMark: () => '.' });

/** A table row stub: cells are [tag, text, class]. */
const row = (cells, cls = '') => {
  const nodes = cells.map(([tag, text, klass]) => ({ tag, textContent: text, getAttribute: () => null, classList: { contains: name => klass === name } }));
  return { cells: nodes, classList: { contains: name => cls === name }, querySelector: sel => (sel === 'td' ? nodes.find(n => n.tag === 'td') || null : nodes.find(n => n.tag === 'th') || null), querySelectorAll: sel => (sel === 'th' ? nodes.filter(n => n.tag === 'th') : nodes) };
};
const figure = rows => ({ dataset: {}, hasAttribute: () => false, getAttribute: () => null, querySelectorAll: selector => (selector === 'table tr' ? rows : []) });
const multi = figure([
  row([['th', ''], ['th', 'Ours', 'is-highlight'], ['th', 'Rival A']]),
  row([['th', 'Speed'], ['td', '92'], ['td', '82']]),
  row([['th', 'Cost'], ['td', '84'], ['td', '70']]),
]);

test('end labels are pushed apart and stay in range', () => {
  const spread = plain(ctx.chartSpread([100, 104, 108], 30, 0, 400));
  assert.deepEqual(spread, [100, 130, 160]);
  assert.deepEqual(plain(ctx.chartSpread([390, 395], 30, 0, 400)), [370, 400]);
  assert.deepEqual(plain(ctx.chartSpread([50, 300], 30, 0, 400)), [50, 300]);
});

test('delta text: whole percent, points for percents, plain difference from a zero base, lower is better', () => {
  assert.deepEqual(plain(ctx.chartDeltaOf(92, 82)), { text: '+12%', up: true });
  assert.deepEqual(plain(ctx.chartDeltaOf(70, 84)), { text: '−17%', up: false });
  assert.deepEqual(plain(ctx.chartDeltaOf(92, 82, '92%', '')), { text: '+chart.points 10', up: true });
  assert.deepEqual(plain(ctx.chartDeltaOf(5, 0, '5', '')), { text: '+5', up: true });
  assert.deepEqual(plain(ctx.chartDeltaOf(3, -2, '€3', '')), { text: '+€5', up: true });
  assert.deepEqual(plain(ctx.chartDeltaOf(70, 84, '70', '', 'lower')), { text: '−17%', up: true });
});

test('amounts keep the unit the numbers were written with', () => {
  assert.equal(ctx.chartAmount(150, '€90', ''), '€150');
  assert.equal(ctx.chartAmount(150, '90%', ''), '150%');
  assert.equal(ctx.chartAmount(1500, '34k', ''), '1.5k');
  assert.equal(ctx.chartAmount(-4, '3', ' users'), '−4 users');
  assert.equal(ctx.chartAmount(20, '9%', '', { compact: true, post: 2 }), '20%');
});

test('a header row gives the series and takes no row', () => {
  const rows = ctx.chartRowsOf(multi);
  assert.equal(rows.length, 2);
  assert.deepEqual(plain(rows[0].values.map(v => v.value)), [92, 82]);
  assert.equal(rows[0].value, 92);
  assert.deepEqual(plain(ctx.chartSeriesOf(multi, rows)), [{ name: 'Ours', highlight: true, colour: '' }, { name: 'Rival A', highlight: false, colour: '' }]);
});

test('a table without a header is one series, as before', () => {
  const single = figure([row([['th', 'Q1'], ['td', '34']]), row([['th', 'Q2'], ['td', '51']], 'is-highlight')]);
  const rows = ctx.chartRowsOf(single);
  assert.equal(ctx.chartSeriesOf(single, rows).length, 1);
  assert.equal(ctx.chartRowsText(single), 'Q1: 34\n*Q2: 51');
});

test('the Rows text of several series is a header line and pipes', () => {
  assert.equal(ctx.chartRowsText(multi), '| *Ours | Rival A\nSpeed | 92 | 82\nCost | 84 | 70');
});

test('series colours: the highlighted one in the accent, the others muted', () => {
  const colours = ctx.chartSeriesColours([{ highlight: false }, { highlight: true }, { highlight: false }]);
  assert.equal(colours[1], 'var(--chart-hi)');
  assert.ok(colours[0].includes('color-mix') && colours[2].includes('color-mix') && colours[0] !== colours[2]);
  assert.equal(ctx.chartSeriesColours([{}, {}])[0], 'var(--chart-1)');
});

test('each click adds one series after the first', () => {
  assert.equal(ctx.chartSeriesLastStep(Object.assign(figure([row([['th', ''], ['th', 'A'], ['th', 'B'], ['th', 'C']])]), { dataset: {}, hasAttribute: name => name === 'data-reveal-series' })), 2);
});

test('chartRowsOf: the numbers of one series get the same decimals ("12,0" beside "12,5")', () => {
  const rows = ctx.chartRowsOf(figure([row([['th', 'A'], ['td', '12'], ['td', '3']]), row([['th', 'B'], ['td', '12.5'], ['td', '4']])]));
  assert.deepEqual(plain(rows.map(row => row.values.map(value => value.decimals))), [[1, 0], [1, 0]]);
  assert.equal(rows[0].decimals, 1);
  assert.equal(ctx.chartTextDecimals('4.00'), 0);
});
