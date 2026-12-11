// Unit test of the helpers of charts with several series: reading the table, spreading end labels, the delta text, colours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['CHART_SCALE', 'chartCompactDiv', 'chartCompactLocal', 'chartCompactWords', 'numberLanguage', 'numberGroupFrom', 'chartExactStep', 'chartTargetText', 'percentText', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'chartTypedGroup', 'chartUnits', 'moneyText', 'chartAmountText', 'chartAmount', 'chartNumberText', 'chartLocal', 'chartUnitScale', 'chartCompact', 'formatChartNumber', 'chartSpread', 'chartDeltaOf', 'chartPointsText', 'chartSeriesColours', 'chartHeaderRow', 'chartRowsOf', 'chartTextDecimals', 'chartGroupFor', 'chartGroupAdd', 'chartSeriesOf', 'chartRowsText', 'parseChartNumber', 'chartSeriesLastStep', 'revealStepOf', 'chartCellText', 'chartCleanColour', 'numberGroupMark', 'chartFocusOf', 'chartFocusUntil', 'chartCountText'], { ui: (key, values) => key + ' ' + (values && values.n), slideText: (key, values) => key + ' ' + (values && values.n), Math, chartGroupFrom: 5, documentDecimalMark: () => '.' });

/** A table row stub: cells are [tag, text, class, attributes]. */
const row = (cells, cls = '') => {
  const nodes = cells.map(([tag, text, klass, attrs = {}]) => ({ tag, textContent: text, getAttribute: name => (name in attrs ? attrs[name] : null), classList: { contains: name => klass === name } }));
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
  assert.deepEqual(plain(ctx.chartSeriesOf(multi, rows)), [{ name: 'Ours', highlight: true, colour: '', focus: null, takeaway: '' }, { name: 'Rival A', highlight: false, colour: '', focus: null, takeaway: '' }]);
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

test('story highlight: a header cell with data-focus-step and data-takeaway; the Rows text writes it in brackets; a later focus ends it', () => {
  const told = figure([
    row([['th', ''], ['th', 'Ours', 'is-highlight', { 'data-focus-step': '1', 'data-takeaway': 'Ahead on all tests' }], ['th', 'Rival A', '', { 'data-focus-step': '3' }], ['th', 'Rival B', '', { 'data-takeaway': 'no click: none' }]]),
    row([['th', 'Speed'], ['td', '92'], ['td', '82'], ['td', '71']]),
  ]);
  const series = ctx.chartSeriesOf(told, ctx.chartRowsOf(told));
  assert.deepEqual(plain(series.map(item => [item.focus, item.takeaway])), [[1, 'Ahead on all tests'], [3, ''], [null, '']]);
  assert.equal(ctx.chartRowsText(told).split('\n')[0], '| *Ours [Ahead on all tests @1] | Rival A [ @3] | Rival B');
  assert.deepEqual([0, 1, 2].map(s => ctx.chartFocusUntil(series, s)), [3, null, null]);
  const heads = told.querySelectorAll('table tr')[0].cells.filter(cell => cell.getAttribute('data-focus-step') !== null);
  assert.equal(ctx.chartSeriesLastStep(Object.assign({}, told, { querySelectorAll: selector => (selector === 'table tr' ? told.querySelectorAll(selector) : heads) })), 3);
});

test('a counting number keeps its sign, unit, decimals and marks', () => {
  assert.equal(ctx.chartCountText('92%', 0.5, '.'), '46%');
  assert.equal(ctx.chartCountText('\u20ac1,245.5', 0.5, '.'), '\u20ac622.8');
  assert.equal(ctx.chartCountText('1.245,50 k\u20ac', 1, ','), '1.245,50 k\u20ac');
  assert.equal(ctx.chartCountText('\u221218', 0.5, ''), '\u22129');
  assert.equal(ctx.chartCountText('+35', 0, ''), '+0');
  assert.equal(ctx.chartCountText('12\u202f500', 0.5, ','), '6\u202f250');
});
