// Unit tests of the line chart's story steps (07-fx-charts-2.js): the focus text, the view of a focus, the step on show, the bubble's words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'];
const names = ['lineFocusRange', 'lineFocusView', 'lineFocusAt', 'lineFocusNote', 'numberLanguage', 'percentText', 'cubicBezier'];
const ctx = load(names, pageStub('en'));

test('lineFocusRange: a range, one point, all, and names that hold a dash', () => {
  const range = text => plain(ctx.lineFocusRange(text, MONTHS));
  assert.deepEqual(range('Mar-Jun'), { from: 2, to: 5 });
  assert.deepEqual(range(' mar – jun '), { from: 2, to: 5 });
  assert.deepEqual(range('Jun-Mar'), { from: 2, to: 5 });
  assert.deepEqual(range('Mar to May'), { from: 2, to: 4 });
  assert.deepEqual(range('Mar..May'), { from: 2, to: 4 });
  assert.deepEqual(range('Apr'), { from: 3, to: 3 });
  assert.deepEqual(range('all'), { all: true });
  assert.deepEqual(range(''), { all: true });
  assert.equal(range('Dec'), null);
  assert.equal(range('Mar-Dec'), null);
  assert.deepEqual(plain(ctx.lineFocusRange('2023-24 - 2025-26', ['2022-23', '2023-24', '2024-25', '2025-26'])), { from: 1, to: 3 });
  assert.deepEqual(plain(ctx.lineFocusRange('2024-25', ['2022-23', '2023-24', '2024-25'])), { from: 2, to: 2 });
  assert.deepEqual(plain(ctx.lineFocusRange('2-4', ['Q1', 'Q2', 'Q3', 'Q4'])), { from: 1, to: 3 }, 'numbers from 1 when no name matches');
  assert.deepEqual(plain(ctx.lineFocusRange('mrt tot mei', ['jan', 'feb', 'mrt', 'apr', 'mei'])), { from: 2, to: 4 });
  assert.deepEqual(plain(ctx.lineFocusRange('mars à mai', ['janv.', 'févr.', 'mars', 'avr.', 'mai'])), { from: 2, to: 4 });
});

test('lineFocusView: a point of context on each side, at least three points, the whole chart for all', () => {
  const view = (count, range) => plain(ctx.lineFocusView(count, range));
  assert.deepEqual(view(8, { from: 2, to: 5 }), { focused: true, zoomed: true, from: 2, to: 5, lo: 1, hi: 6, a: 0.5, b: 6.5 });
  assert.deepEqual(view(8, { from: 0, to: 0 }), { focused: true, zoomed: true, from: 0, to: 0, lo: 0, hi: 2, a: -0.5, b: 2.5 });
  assert.deepEqual(view(8, { from: 7, to: 7 }), { focused: true, zoomed: true, from: 7, to: 7, lo: 5, hi: 7, a: 4.5, b: 7.5 });
  assert.equal(view(8, { from: 1, to: 6 }).zoomed, false, 'the context reaches both ends: dimmed, not zoomed');
  assert.deepEqual(view(8, { all: true }), { focused: false, zoomed: false, from: 0, to: 7, lo: 0, hi: 7, a: -0.5, b: 7.5 });
  assert.equal(view(8, null).focused, false);
  assert.deepEqual(view(3, { from: 5, to: 9 }), { focused: true, zoomed: false, from: 2, to: 2, lo: 0, hi: 2, a: -0.5, b: 2.5 }, 'a range past the end is cut to the chart');
});

test('lineFocusAt: the story step with the highest click so far', () => {
  const steps = [{ step: 3, focus: 'all' }, { step: 1, focus: 'Mar-May' }, { step: 2, focus: 'Jun' }];
  assert.equal(ctx.lineFocusAt(steps, 0), null);
  assert.equal(ctx.lineFocusAt(steps, 1).focus, 'Mar-May');
  assert.equal(ctx.lineFocusAt(steps, 2).focus, 'Jun');
  assert.equal(ctx.lineFocusAt(steps, 9).focus, 'all');
  assert.equal(ctx.lineFocusAt([{ step: 0, focus: 'Mar' }], 4), null, 'a step without a click never counts');
});

test('lineFocusNote: the value as written, over a range with its change in the language of the slides', () => {
  const points = [{ value: 31, text: '31' }, { value: 29, text: '29' }, { value: 1250.5, text: '1.250,5' }, { value: 0, text: '0' }];
  assert.equal(ctx.lineFocusNote(points, { from: 2, to: 2 }), '1.250,5');
  assert.equal(ctx.lineFocusNote(points, { from: 0, to: 1 }), '29 (−6%)');
  assert.equal(ctx.lineFocusNote(points, { from: 0, to: 2 }), '1.250,5 (+3934%)');
  assert.equal(ctx.lineFocusNote(points, { from: 3, to: 3 }), '0');
  assert.equal(ctx.lineFocusNote([{ value: 0, text: '0' }, { value: 5, text: '5' }], { from: 0, to: 1 }), '5', 'no change from nothing');
  const french = load(names, pageStub('fr'));
  assert.equal(french.lineFocusNote([{ value: 10, text: '10' }, { value: 12, text: '12,0' }], { from: 0, to: 1 }), '12,0 (+20 %)');
});

test('cubicBezier: the time the eased line reaches a share of its length (start, end, slow ends, the middle early), and the value at a time', () => {
  const at = share => ctx.cubicBezier(.5, 0, .2, 1, share, true);
  assert.ok(Math.abs(at(0)) < 1e-6 && Math.abs(at(1) - 1) < 1e-6);
  assert.ok(at(0.05) > 0.05, 'a slow start: the first part takes longer');
  assert.ok(at(0.5) < 0.5, 'the curve (.5, 0, .2, 1) is past half way before half the time');
  const times = [0.1, 0.3, 0.6, 0.9].map(at);
  assert.ok(times.every((time, k) => !k || time > times[k - 1]));
  assert.ok(Math.abs(ctx.cubicBezier(.5, 0, .2, 1, at(0.3)) - 0.3) < 1e-4, 'there and back');
  assert.ok(Math.max(...[0.5, 0.6, 0.7, 0.8].map(t => ctx.cubicBezier(.3, 1.16, .5, 1, t))) > 1, 'the chart curve overshoots a hair');
});
