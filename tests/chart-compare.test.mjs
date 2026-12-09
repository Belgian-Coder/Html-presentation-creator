// Unit test of the comparison charts' pure helpers: the line parser, units, label spreading and the delays of the rows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { chartRowParse, chartUnits, chartSpread, chartDelays, chartLiftAxis, chartLeastOverlap } = load(['chartRowParse', 'chartUnits', 'chartSpread', 'chartDelays', 'chartStagger', 'chartLiftAxis', 'chartTicks', 'chartNiceMax', 'chartLeastOverlap']);

test('a line gives its name, numbers and the highlight mark', () => {
  assert.deepEqual(plain(chartRowParse('* Us: 9, 8, 7')), { highlight: true, label: 'Us', values: '9, 8, 7' });
  assert.deepEqual(plain(chartRowParse('Rival A | 6, 7')), { highlight: false, label: 'Rival A', values: '6, 7' });
  assert.deepEqual(plain(chartRowParse('Q1: results | 4, 5')), { highlight: false, label: 'Q1: results', values: '4, 5' });
  assert.deepEqual(plain(chartRowParse('Only a name')), { highlight: false, label: 'Only a name', values: '' });
});

test('units around a written number', () => {
  assert.deepEqual(plain(chartUnits('72%')), { pre: '', post: '%' });
  assert.deepEqual(plain(chartUnits('€1.2k')), { pre: '€', post: 'k' });
  assert.deepEqual(plain(chartUnits('42')), { pre: '', post: '' });
});

test('labels are moved apart and keep their order', () => {
  const out = plain(chartSpread([100, 104, 108, 300], 30, 0, 400));
  assert.ok(out[1] - out[0] >= 30 && out[2] - out[1] >= 30);
  assert.equal(out[3], 300);
  const down = plain(chartSpread([390, 395, 400], 30, 0, 400));
  assert.ok(down[2] <= 400 && down[1] - down[0] >= 30);
});

test('rows with the same click follow each other', () => {
  const rows = [{ step: 0 }, { step: 1 }, { step: 0 }, { step: 0 }];
  const delays = plain(chartDelays(rows, [0, 1, 2, 3]));
  assert.deepEqual(delays.map(value => Math.round(value * 100)), [0, 0, 26, 52]);
});

test('many rows with one click are all in within 1.6 s', () => {
  const rows = Array.from({ length: 12 }, () => ({ step: 0 }));
  const delays = plain(chartDelays(rows, rows.map((row, index) => index)));
  assert.ok(Math.max(...delays) <= 1.6 + 1e-9);
});

test('an axis of values far above zero starts on a round mark below the smallest value', () => {
  const ticks = chartLiftAxis({ low: 0, high: 100, list: [0, 25, 50, 75, 100] }, [60, 90]);
  assert.equal(ticks.low, 40);
  assert.deepEqual(plain(ticks.list), [40, 60, 80, 100]);
});

test('a label takes the first free place', () => {
  const free = { x: 0, y: 0, w: 10, h: 10 }, hit = { x: 100, y: 0, w: 10, h: 10 };
  assert.equal(chartLeastOverlap([hit, free], [{ x: 100, y: 0, w: 10, h: 10 }]), free);
  assert.equal(chartLeastOverlap([free, hit], [{ x: 100, y: 0, w: 10, h: 10 }]), free);
});
