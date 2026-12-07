// Unit test of chartTicks: round marks of a chart's value axis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { chartTicks } = load(['chartTicks', 'chartNiceMax']);

test('bars from 0 get four round steps', () => {
  assert.deepEqual(plain(chartTicks(0, 92)), { low: 0, high: 100, list: [0, 25, 50, 75, 100] });
  assert.deepEqual(plain(chartTicks(0, 34)), { low: 0, high: 40, list: [0, 10, 20, 30, 40] });
  assert.deepEqual(plain(chartTicks(0, 5200)), { low: 0, high: 6000, list: [0, 2000, 4000, 6000] });
});

test('a negative value lowers the axis to a round mark', () => {
  const ticks = plain(chartTicks(-800, 5200));
  assert.equal(ticks.low, -2000);
  assert.ok(ticks.list.includes(0));
});

test('nothing above zero still gives an axis', () => {
  const ticks = plain(chartTicks(0, 0));
  assert.equal(ticks.low, 0);
  assert.ok(ticks.high > 0);
  assert.deepEqual(plain(chartTicks(0, -Infinity)).list[0], 0);
});

test('small numbers keep their decimals', () => {
  assert.deepEqual(plain(chartTicks(0, 0.9)).list, [0, 0.25, 0.5, 0.75, 1]);
});

test('only negative values still keep 0 on the axis', () => {
  const ticks = plain(chartTicks(-30, -12));
  assert.equal(ticks.high, 0);
  assert.ok(ticks.low <= -30 && ticks.list.includes(0));
});

test('compact tick labels get the decimals their step needs', () => {
  const { chartCompact, formatChartNumber } = load(['chartCompactDiv', 'chartCompact', 'formatChartNumber']);
  const labels = [1300000, 1320000, 1340000].map(value => chartCompact(value, 20000));
  assert.deepEqual(labels, ['1.3M', '1.32M', '1.34M']);
  assert.equal(new Set(labels).size, 3);
  assert.equal(chartCompact(2500000), '2.5M');
  assert.equal(chartCompact(40000, 20000), '40k');
});

test('a value below one keeps its decimals in the deck mark', () => {
  const { chartNiceText } = load(['chartNiceText', 'parseWrittenNumber', 'numberText', 'moneyText', 'percentText', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'numberGroupMark', 'numberLanguage'], { chartGroupFrom: 5, documentDecimalMark: () => ',' });
  assert.equal(chartNiceText('0.125'), '0,125');
  assert.equal(chartNiceText('1.200'), '1.200');
});
