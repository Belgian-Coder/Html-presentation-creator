// Unit tests of the sankey's reading and layout (07-fx-sankey-decision.js): lines, flows, paths, sources, columns and traced shares.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';

const ctx = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'sankeyLines', 'sankeyFlows', 'sankeyPaths', 'sankeySources', 'sankeyLayout', 'sankeyShares'], pageStub('en'));

test('sankeyLines: a bad line is skipped, keepAll keeps an amount of 0', () => {
  const text = 'A > B: 40; no colon here; A > : 5; C: 3; A > C: 0\nB -> D: 12';
  assert.deepEqual(plain(ctx.sankeyLines(text)).map(line => [line.names, line.value]), [[['A', 'B'], 40], [['B', 'D'], 12]]);
  const kept = plain(ctx.sankeyLines(text, true));
  assert.deepEqual(kept.map(line => line.names.join('>')), ['A>B', 'A>C', 'B>D']);
  assert.equal(kept[1].value, 0);
  assert.equal(kept[1].written, '0');
});

test('sankeyFlows: a chain counts for each step, the same step twice adds up', () => {
  assert.deepEqual(plain(ctx.sankeyFlows('A > B > C: 40; A > B: 10')), [{ from: 'A', to: 'B', value: 50 }, { from: 'B', to: 'C', value: 40 }]);
});

test('sankeyPaths and sankeySources: paths have three names or more, sources keep their written order', () => {
  const text = 'Web > Trial > Paid: 12; Ads > Trial: 30; Web > Trial: 8; Trial > Lost: 26';
  assert.deepEqual(plain(ctx.sankeyPaths(text)).map(path => path.names), [['Web', 'Trial', 'Paid']]);
  assert.deepEqual(plain(ctx.sankeySources(ctx.sankeyFlows(text))), ['Web', 'Ads']);
  assert.deepEqual(plain(ctx.sankeySources(ctx.sankeyFlows('Z > Y: 1; M > Y: 1; A > Y: 1'))), ['Z', 'M', 'A']);
});

test('sankeyLayout: null when there is only one column', () => {
  assert.equal(ctx.sankeyLayout([], 1000, 500), null);
  const layout = ctx.sankeyLayout(ctx.sankeyFlows('A > B: 10; B > C: 10'), 1000, 500);
  assert.equal(layout.columns.length, 3);
});

test('sankeyLayout: above keeps room over each middle node for its label, the column still fits', () => {
  const layout = ctx.sankeyLayout(ctx.sankeyFlows('A > B: 10; A > C: 10; B > X: 10; C > X: 10'), 1000, 500, { above: 40 });
  const node = name => layout.nodes.find(item => item.name === name);
  assert.ok(node('B').y >= 40);
  assert.ok(node('C').y - (node('B').y + node('B').h) >= 40);
  assert.ok(node('C').y + node('C').h <= 500.01);
});

test('sankeyShares: an explicit path is exact, a stage fed by two sources is estimated', () => {
  const text = 'A > B > C: 10; D > B: 20; B > X: 20';
  const layout = ctx.sankeyLayout(ctx.sankeyFlows(text), 1000, 500);
  const sources = ctx.sankeySources(ctx.sankeyFlows(text)).map(name => layout.nodes.find(node => node.name === name));
  const link = (a, b) => layout.links.find(item => item.a.name === a && item.b.name === b);
  const { share, estimated } = ctx.sankeyShares(sources, layout.links, ctx.sankeyPaths(text));
  assert.equal(share[0].get(link('A', 'B')), 10);
  assert.equal(share[0].get(link('B', 'C')), 10);
  assert.equal(estimated[0].has(link('B', 'C')), false);
  assert.equal(share[1].get(link('B', 'C')), 0);
  assert.ok(share[1].get(link('B', 'X')) > 0);
  assert.equal(estimated[1].has(link('B', 'X')), true);
});

test('sankeyWords: one line per link, with the amount', () => {
  const words = load(['sankeyLines', 'sankeyFlows', 'sankeyWords', 'parseWrittenNumber', 'formatChartNumber', 'chartLocal', 'documentDecimalMark'], { ...ctx, ui: (key, v) => `${v.from} to ${v.to}: ${v.value}`, document: ctx.document }).sankeyWords;
  assert.deepEqual(plain(words('Search > Trial: 40; Trial > Paying: 12.5')), ['Search to Trial: 40', 'Trial to Paying: 12.5']);
});
