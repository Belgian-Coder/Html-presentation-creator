// Unit tests of small pure helpers of the effects: split order, longest word, spoken sentences, effect titles, wrapped chart labels.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { splitOrder, longestWordLength, spokenSentences, effectTitle, chartWrapLabel, chartEllipsis } = load(
  ['splitOrder', 'longestWordLength', 'spokenSentences', 'effectTitle', 'chartWrapLabel', 'chartEllipsis'],
  { chartTextWidth: text => text.length * 10 });   // (one character is 10 units wide)

const split = (how, text = 'one two three') => ({ getAttribute: () => how, textContent: text });
const numbers = [0, 1, 2, 3, 4];

test('split order: no order or one part leaves the numbers alone', () => {
  assert.deepEqual(plain(splitOrder(split(null), numbers)), numbers);
  assert.deepEqual(plain(splitOrder(split('reverse'), [0])), [0]);
  assert.deepEqual(plain(splitOrder(split('nonsense'), numbers)), numbers);
});

test('split order: reverse, middle and edges', () => {
  assert.deepEqual(plain(splitOrder(split('reverse'), numbers)), [4, 3, 2, 1, 0]);
  assert.deepEqual(plain(splitOrder(split('middle'), numbers)), [2, 1, 0, 1, 2]);
  assert.deepEqual(plain(splitOrder(split('edges'), numbers)), [0, 1, 2, 1, 0]);
});

test('split order: random is a shuffle that is the same every time for the same text', () => {
  const first = plain(splitOrder(split('random', 'hello world'), numbers));
  assert.deepEqual(first, plain(splitOrder(split('random', 'hello world'), numbers)));
  assert.deepEqual([...first].sort(), numbers);
});

const text = value => ({ textContent: value });

test('longest word: at least 1, over all the elements', () => {
  assert.equal(longestWordLength([text('a bb  cccc'), text('dd eeeeee')]), 6);
  assert.equal(longestWordLength([text('   ')]), 1);
  assert.equal(longestWordLength([]), 1);
});

test('spoken sentences: each part ends in a stop, empty parts are skipped', () => {
  const parts = ['Notes', ' And a  timer: press P. ', '', 'Done!'].map(text);
  assert.equal(spokenSentences({ children: parts }), 'Notes. And a timer: press P. Done!');
});

test('effect title: dashes become spaces, first letter is a capital', () => {
  assert.equal(effectTitle({ name: 'split-flap' }), 'Split flap');
});

test('chart label: short text stays on one line, longer text breaks between words', () => {
  assert.deepEqual(plain(chartWrapLabel(null, 'Net sales', 12, 200, 2)), ['Net sales']);
  assert.deepEqual(plain(chartWrapLabel(null, 'Net sales growth', 12, 100, 3)), ['Net sales', 'growth']);
});

test('chart label: the last allowed line ends in an ellipsis when words are left', () => {
  const lines = plain(chartWrapLabel(null, 'one two three four five six', 12, 80, 2));
  assert.equal(lines.length, 2);
  assert.ok(lines[1].endsWith('…'));
});

test('chart ellipsis: cuts to the room and adds the mark', () => {
  assert.equal(chartEllipsis('abcdefghij', 12, 55, null), 'abcd…');
});
