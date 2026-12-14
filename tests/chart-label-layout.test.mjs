// Unit tests of chartLabelLayout (07-components-charts.js): how a chart's row labels are set in the room each has (size, lines, tight).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const width = (text, size) => text.length * size / 2;   // (one character is half the font size wide)
const charts = load(['CHART_LABEL', 'chartWrapEqually', 'chartWrapLabel', 'chartEllipsis', 'chartLabelLayout'], { chartTextWidth: width });
const layout = (...args) => plain(charts.chartLabelLayout(null, ...args));
/** Every line of a layout fits in `room` at its size. */
const fits = (set, room) => set.lines.every(lines => lines.every(line => width(line, set.size) <= room));

test('chartLabelLayout: short labels stay on one line at the full size', () => {
  assert.deepEqual(layout(['Q1', 'Q2'], 100), { size: 24, lines: [['Q1'], ['Q2']], maxLines: 1, tight: false });
});

test('chartLabelLayout: one label wraps, so every label of two or more words wraps at the same word; a one-word label stays whole', () => {
  const set = layout(['North America', 'Far East', 'Europe'], 100);
  assert.deepEqual(set, { size: 24, lines: [['North', 'America'], ['Far', 'East'], ['Europe']], maxLines: 2, tight: false });
  assert.ok(width('Far East', 24) <= 100, '"Far East" would fit on one line: it wraps only to match');
});

test('chartLabelLayout: a word too wide gets a smaller size, 2 px at a time; tight from 2 px above the floor', () => {
  assert.deepEqual(layout(['Revenue'], 80), { size: 22, lines: [['Revenue']], maxLines: 1, tight: false });
  assert.deepEqual(layout(['Revenue'], 70), { size: 20, lines: [['Revenue']], maxLines: 1, tight: true });
});

test('chartLabelLayout: not even at the floor: hyphenated over a line more, or cut with an ellipsis when one line is all there is', () => {
  const long = layout(['Internationalisation'], 100);
  assert.deepEqual(long, { size: 18, lines: [['Internatio-', 'nalisation']], maxLines: 2, tight: true });
  assert.ok(fits(long, 100));
  assert.deepEqual(layout(['Internationalisation'], 100, 1), { size: 18, lines: [['Internatio…']], maxLines: 1, tight: true });
  const sentence = layout(['Sales in the northern region of the country'], 100);
  assert.equal(sentence.size, 18);
  assert.equal(sentence.lines[0].length, 3, 'two lines allowed: at the floor one more');
  assert.match(sentence.lines[0][2], /…$/, 'what is left after the last line is cut');
  assert.ok(fits(sentence, 100));
});

test('chartLabelLayout: a label that only fits smaller takes every label down with it (one size for the whole axis)', () => {
  const set = layout(['A', 'Revenue'], 70);
  assert.equal(set.size, 20);
  assert.deepEqual(set.lines, [['A'], ['Revenue']]);
});
