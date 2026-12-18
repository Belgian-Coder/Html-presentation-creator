// Unit tests of round 298's click announcement cap (capParts in src/js/08-navigation.js): the chart and effect words keep their room, a cut says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['capParts']);
const texts = parts => plain(parts).map(part => part[0]);

test('capParts: short parts pass unchanged', () => {
  assert.deepEqual(texts(ctx.capParts([['One. ', false, 'en'], ['Two. ', false, 'en']], 200)), ['One. ', 'Two. ']);
});

test('capParts: the rest (chart and effect words) keeps its room first and the arriving parts are cut to what is left', () => {
  const rest = ['Chart now shows revenue up 12 percent.', false], long = 'word '.repeat(60);
  const out = texts(ctx.capParts([[long, false, 'en']], 200, rest));
  assert.equal(out[out.length - 1], rest[0]);
  assert.ok(out[0].length <= 200 - rest[0].length + 2 && out[0].endsWith('… '), out[0]);
  assert.ok(out[0].length >= 80 - 1);
});

test('capParts: the room for arriving parts never falls under about 80 letters', () => {
  const rest = ['x'.repeat(190) + ' end', false];
  const out = texts(ctx.capParts([['alpha beta gamma delta '.repeat(10), false, 'en']], 200, rest));
  assert.ok(out[0].length >= 70, out[0].length);
});

test('capParts: a cut between two words keeps the last word whole; a mid-word cut drops the broken word', () => {
  assert.equal(texts(ctx.capParts([['aaaa bbbb cccc dddd', false, 'en']], 9))[0], 'aaaa bbbb… ');
  assert.equal(texts(ctx.capParts([['aaaa bbbb cccc dddd', false, 'en']], 11))[0], 'aaaa bbbb… ');
});

test('capParts: dropped later items are marked with an ellipsis', () => {
  const out = texts(ctx.capParts([['First item. ', false, 'en'], ['Second item that is quite long. ', false, 'en']], 12));
  assert.equal(out.length, 1);
  assert.ok(out[0].endsWith('… '), out[0]);
  const exact = texts(ctx.capParts([['First item. ', false, 'en'], ['Second. ', false, 'en']], 12));
  assert.deepEqual(exact, ['First item\u2026 ']);
});
