// Unit tests of the ranking in "find an action" (Ctrl+K): the name of a command counts before its everyday words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { commandScore } = load(['commandScore']);
const best = (query, rows) => rows.map(([name, extra]) => [commandScore(name, extra, query), name]).filter(([score]) => score).sort((a, b) => b[0] - a[0]).map(([, name]) => name);

test('commandScore: the name before the everyday words', () => {
  const rows = [['Overview of all slides', 'slide sorter grid thumbnails'], ['Grid on / off', 'show grid'], ['Arrange in a grid', '']];
  assert.deepEqual(best('grid', rows), ['Grid on / off', 'Arrange in a grid', 'Overview of all slides']);
});

test('commandScore: a bring to front search finds the layer commands, not a setting that only has the letters', () => {
  const rows = [['Progress line…', 'progress line top of the slide'], ['To the front', 'bring to front on top above'], ['To the back', 'send to back below behind']];
  assert.deepEqual(best('bring to front', rows), ['To the front']);
});

test('commandScore: whole name, start of the name, word starts, then letters in order', () => {
  assert.ok(commandScore('Zoom in', '', 'zoom in') > commandScore('Zoom in on the selection', '', 'zoom in'));
  assert.ok(commandScore('Zoom in on the selection', '', 'zoom in') > commandScore('Slide zoom in', '', 'zoom in'));
  assert.ok(commandScore('Insert a star (shape)', '', 'insert star') > commandScore('Insert a table', 'star', 'insert star'));
  assert.ok(commandScore('Insert a star (shape)', '', 'isr') > 0);
  assert.equal(commandScore('Undo', '', 'xyz'), 0);
});

test('commandScore: letters in order only when they are close together (a typo, not a long name that has them)', () => {
  assert.ok(commandScore('Grid on / off', '', 'grd') > 0);
  assert.equal(commandScore('Large on the first and last slide', '', 'grid'), 0);
});
