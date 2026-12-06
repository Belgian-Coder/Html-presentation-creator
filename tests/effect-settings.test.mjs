// Unit tests of the text helpers of the effects' editor fields (07-effect-settings*.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';

const ctx = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'fxParts', 'fxPair', 'multiplesPair', 'waterfallParse', 'whatIfStatements'], pageStub('en'));

test('fxPair: cut at the last colon, or the first, or no colon at all', () => {
  assert.deepEqual(plain(ctx.fxPair('Time: 10:30 ')), ['Time: 10', '30']);
  assert.deepEqual(plain(ctx.fxPair('Time: 10:30 ', true)), ['Time', '10:30']);
  assert.deepEqual(plain(ctx.fxPair('  Just a label ')), ['Just a label', '']);
});

test('fxParts: cut at each | and trimmed', () => {
  assert.deepEqual(plain(ctx.fxParts(' a | b |c ')), ['a', 'b', 'c']);
  assert.deepEqual(plain(ctx.fxParts('one')), ['one']);
});

test('multiplesPair: a | first, else the first colon', () => {
  assert.deepEqual(plain(ctx.multiplesPair('North: 2024 | 10, 12, 14')), ['North: 2024', '10, 12, 14']);
  assert.deepEqual(plain(ctx.multiplesPair('South: Jan: 10; Mar: 14')), ['South', 'Jan: 10; Mar: 14']);
});

test('waterfallParse: start, signed changes, total and a note', () => {
  const parse = (line, index, count) => plain(ctx.waterfallParse(line, index, count));
  assert.deepEqual(parse('Start: 100', 0, 4), { kind: 'start', label: 'Start', text: '100', number: 100, note: '' });
  assert.deepEqual(parse('+ Sales: 35 | new region', 1, 4), { kind: 'change', label: 'Sales', text: '+35', number: 35, note: 'new region' });
  assert.deepEqual(parse('− 2024 churn: 18', 2, 4), { kind: 'change', label: '2024 churn', text: '−18', number: -18, note: '' });
  assert.deepEqual(parse('End: 117', 3, 4), { kind: 'total', label: 'End', text: '117', number: 117, note: '' });
  assert.equal(parse('+ Last: 5', 3, 4).kind, 'change');
  assert.equal(parse('Cost: -7', 1, 3).number, -7);
});

test('whatIfStatements: one statement per line or ;, empty ones dropped', () => {
  assert.deepEqual(plain(ctx.whatIfStatements('a = 1; b = a * 2\n\n  c = b ;')), ['a = 1', 'b = a * 2', 'c = b']);
  assert.deepEqual(plain(ctx.whatIfStatements(null)), []);
});
