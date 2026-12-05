// Unit test of the pure helpers of stacked bars: section colours, spans of a bar (absolute and shares), rounded ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['chartCleanColour', 'chartStackSpans', 'chartRoundedBox', 'chartSeriesColours']);

test('a section colour is a theme token or a hex colour, nothing else', () => {
  assert.equal(ctx.chartCleanColour(' var(--color-teal) '), 'var(--color-teal)');
  assert.equal(ctx.chartCleanColour('#1a2B3c'), '#1a2B3c');
  assert.equal(ctx.chartCleanColour('red; background: url(x)'), '');
  assert.equal(ctx.chartCleanColour('var(--x); color: red'), '');
  assert.equal(ctx.chartCleanColour(null), '');
});

test('a section with its own colour keeps it; the others take the theme colours in order', () => {
  const colours = ctx.chartSeriesColours([{ colour: '#ff0000' }, {}, {}]);
  assert.deepEqual(plain(colours), ['#ff0000', 'var(--chart-2)', 'var(--chart-3)']);
});

test('sections stack up from zero, negative ones down', () => {
  const stack = plain(ctx.chartStackSpans([10, 5, -3, 2], false));
  assert.deepEqual(stack.spans, [{ from: 0, to: 10 }, { from: 10, to: 15 }, { from: 0, to: -3 }, { from: 15, to: 17 }]);
  assert.equal(stack.high, 17);
  assert.equal(stack.low, -3);
});

test('shares: every bar adds up to 100', () => {
  const stack = plain(ctx.chartStackSpans([30, 10, 60], true));
  assert.deepEqual(stack.spans.map(span => Math.round(span.to - span.from)), [30, 10, 60]);
  assert.equal(stack.high, 100);
  assert.equal(plain(ctx.chartStackSpans([0, 0], true)).high, 0);
});

test('a rounded box rounds only the named corners', () => {
  assert.equal(ctx.chartRoundedBox(0, 0, 40, 20, 10, ''), 'M0,0H40V20H0V0Z');
  const top = ctx.chartRoundedBox(0, 0, 40, 20, 10, 'tl tr');
  assert.ok(top.includes('A10,10 0 0 1 40,10') && top.includes('A10,10 0 0 1 10,0'));
  assert.ok(!top.includes('A10,10 0 0 1 30,20'));
  assert.ok(ctx.chartRoundedBox(0, 0, 40, 6, 10, 'tr').includes('A3,3'));   // (never rounder than half the box)
});
