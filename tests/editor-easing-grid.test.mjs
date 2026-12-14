// Unit test of the motion panel's easing curves (easingFunction, 20b-editor-motion.js) and of the grid window's header,
// highlight column and decimal mark (editorGrid.isHeader, isFlagColumn, showText, 19c-grid-window.js and 19c-grid-window-cells.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, pageStub } from './helpers.mjs';

const { easingFunction } = load(['easingFunction']);
const near = (actual, expected, what) => assert.ok(Math.abs(actual - expected) < 1e-3, what + ': ' + actual + ' is not ' + expected);

test('easing keywords and cubic-bezier start at 0 and end at 1', () => {
  for (const css of ['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'cubic-bezier(.2, 1.6, .4, 1)']) {
    const f = easingFunction(css);
    near(f(0), 0, css + ' at 0');
    near(f(1), 1, css + ' at 1');
  }
  near(easingFunction('linear')(.3), .3, 'linear in between');
  near(easingFunction('ease-in-out')(.5), .5, 'ease-in-out is even in the middle');
  assert.ok(easingFunction('ease-in')(.25) < .25 && easingFunction('ease-out')(.25) > .25, 'ease-in starts slow, ease-out fast');
  assert.ok(easingFunction('cubic-bezier(.2, 1.6, .4, 1)')(.5) > 1, 'a curve may overshoot');
});
test('linear() goes through its stops, spreading the ones without a place evenly', () => {
  const f = easingFunction('linear(0, 0.8, 1)');
  near(f(.5), .8, 'the middle stop at 50%');
  near(f(.25), .4, 'between the stops');
  const g = easingFunction('linear(0, 0.5 20%, 1)');
  near(g(.2), .5, 'a stop with its place');
  near(g(.6), .75, 'after it');
  near(easingFunction('linear(1)')(.3), .3, 'fewer than two stops: linear');
});
test('steps() jumps at the end of each step, or at the start with start', () => {
  const end = easingFunction('steps(4)'), start = easingFunction('steps(4, start)');
  assert.deepEqual([0, .3, .5, .99, 1].map(end), [0, .25, .5, .75, 1]);
  assert.deepEqual([0, .3, .99].map(start), [.25, .5, 1]);
  near(easingFunction('nonsense')(.42), .42, 'an unknown easing is linear');
});

const texts = { 'grid.highlight': 'Highlight' };
const yesMarks = /const GRID_YES = \/(.+)\/(\w*);/.exec(readFileSync(new URL('../src/js/19c-grid-window.js', import.meta.url), 'utf8'));   // (the marks as the part has them)
const GRID_YES = new RegExp(yesMarks[1], yesMarks[2]);
const grid = load(['dataBody', 'dataLoneMark', 'dataDecimalMark', 'dataNumber', 'dataBlankCorner', 'dataHasHeader', 'documentDecimalMark',
  ['isHeader', '19c-grid-window.js'], ['isFlagColumn', '19c-grid-window.js'], ['showText', '19c-grid-window-cells.js']], { ...pageStub('en'), ui: key => texts[key] || key, GRID_YES });

test('isHeader: numbers under words, or a first row that names the columns of the window', () => {
  const state = { heads: ['Label', 'Value'] };
  assert.equal(grid.isHeader(state, [['Region', 'Sales'], ['North', '12'], ['South', '15']]), true);
  assert.equal(grid.isHeader(state, [['North', '12'], ['South', '15']]), false);
  assert.equal(grid.isHeader(state, [['label', 'value'], ['North', 'many'], ['South', 'few']]), true, 'the window\'s own column names');
});
test('isFlagColumn: a column of yes marks (or headed Highlight) is the highlight column', () => {
  assert.equal(grid.isFlagColumn([['North', '12', 'x'], ['South', '15', '']], 2, false), true);
  assert.equal(grid.isFlagColumn([['Region', 'Sales', 'Highlight'], ['North', '12', 'no']], 2, true), true);
  assert.equal(grid.isFlagColumn([['North', '12', 'big'], ['South', '15', 'x']], 2, false), false);
  assert.equal(grid.isFlagColumn([['North', '12']], -1, false), true, 'no column: nothing to check');
});
test('showText: a number with a point shows a comma where the document writes decimals with a comma', () => {
  assert.equal(grid.showText('12.5', true), '12.5', 'English: as written');
  const comma = load(['documentDecimalMark', ['showText', '19c-grid-window-cells.js']], pageStub('nl'));
  assert.equal(comma.showText('12.5', true), '12,5');
  assert.equal(comma.showText('€ -3.25 M', true), '€ -3,25 M');
  assert.equal(comma.showText('12.5', false), '12.5', 'not a number column');
  assert.equal(comma.showText('1,234.5', true), '1,234.5', 'a comma already in it: left as written');
  assert.equal(comma.showText('1.234.567', true), '1.234.567', 'thousands points: left as written');
});
