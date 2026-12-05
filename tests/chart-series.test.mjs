// Unit test of the helpers of charts with several series: reading the table, spreading end labels, the delta text, colours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['chartSpread', 'chartDeltaOf', 'chartSeriesColours', 'chartHeaderRow', 'chartRowsOf', 'chartSeriesOf', 'chartRowsText', 'parseChartNumber', 'chartSeriesLastStep', 'revealStepOf'], { ui: (key, values) => key + ' ' + (values && values.n), Math });

/** A table row stub: cells are [tag, text, class]. */
const row = (cells, cls = '') => {
  const nodes = cells.map(([tag, text, klass]) => ({ tag, textContent: text, classList: { contains: name => klass === name } }));
  return { cells: nodes, classList: { contains: name => cls === name }, querySelector: sel => (sel === 'td' ? nodes.find(n => n.tag === 'td') || null : nodes.find(n => n.tag === 'th') || null), querySelectorAll: sel => (sel === 'th' ? nodes.filter(n => n.tag === 'th') : nodes) };
};
const figure = rows => ({ dataset: {}, querySelectorAll: () => rows });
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

test('delta text is a whole percent with a sign', () => {
  assert.deepEqual(plain(ctx.chartDeltaOf(92, 82)), { text: '+12%', up: true });
  assert.deepEqual(plain(ctx.chartDeltaOf(70, 84)), { text: '−17%', up: false });
  assert.equal(ctx.chartDeltaOf(5, 0), null);
});

test('a header row gives the series and takes no row', () => {
  const rows = ctx.chartRowsOf(multi);
  assert.equal(rows.length, 2);
  assert.deepEqual(plain(rows[0].values.map(v => v.value)), [92, 82]);
  assert.equal(rows[0].value, 92);
  assert.deepEqual(plain(ctx.chartSeriesOf(multi, rows)), [{ name: 'Ours', highlight: true }, { name: 'Rival A', highlight: false }]);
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
  assert.equal(colours[1], 'var(--color-accent)');
  assert.ok(colours[0].includes('color-mix') && colours[2].includes('color-mix') && colours[0] !== colours[2]);
  assert.equal(ctx.chartSeriesColours([{}, {}])[0], 'var(--color-teal)');
});

test('each click adds one series after the first', () => {
  assert.equal(ctx.chartSeriesLastStep(Object.assign(figure([row([['th', ''], ['th', 'A'], ['th', 'B'], ['th', 'C']])]), { dataset: {} })), 2);
});
