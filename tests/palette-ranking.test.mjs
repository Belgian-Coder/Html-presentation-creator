// Unit tests of the ranking in "find an action" (Ctrl+K): the name of a command counts before its everyday words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { commandScore, paletteSort } = load(['commandScore', 'paletteSort']);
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

// Round 302: the first row is what Enter runs, so a fast search must never put a surprise there.
const order = (query, rows) => paletteSort(rows.map(row => ({ row, score: commandScore(row.label, row.words || '', query) })).filter(item => item.score), query).map(row => row.id);

test('commandScore: a whole word before the start of a longer word ("star" is not "Start")', () => {
  assert.ok(commandScore('Insert a star (shape)', '', 'star') > commandScore('Start a new chapter here', '', 'star'));
  assert.ok(commandScore('Lock / unlock', '', 'lock') > commandScore('Reusable blocks…', '', 'lock'));
  assert.ok(commandScore('Duplicate', '', 'dup') > commandScore('Duplicate this slide', '', 'dup'));
});

test('paletteSort: an Insert comes before a choice that retypes the selected element, unless the words say change', () => {
  const rows = [{ id: 'set:element:data-tool-field=shapeKind:0:circle', label: 'Shape: ◯ Circle', setting: true, choice: true }, { id: 'insert-circle', label: 'Insert a circle (shape)' }];
  assert.equal(order('circle', rows)[0], 'insert-circle');
  assert.equal(order('change to circle', rows.map(row => Object.assign({}, row, { words: 'change to' })))[0], 'set:element:data-tool-field=shapeKind:0:circle');
});

test('paletteSort: a greyed row that fits the name far better stays first (Enter says what it needs), never a slide-wide action', () => {
  const rows = [{ id: 'delete', label: 'Delete', reason: 'select an element first' }, { id: 'delete-slide', label: 'Delete this slide' }, { id: 'remove-kept-ink', label: 'Remove kept drawings', words: 'delete erase' }];
  assert.equal(order('delete', rows)[0], 'delete');
  assert.equal(order('undo', [{ id: 'undo', label: 'Undo', reason: 'nothing to undo yet' }, { id: 'history', label: 'Undo history (the last changes)' }])[0], 'undo');
  assert.equal(order('group', [{ id: 'group', label: 'Group the selected elements', reason: 'Shift+click' }, { id: 'chapter-start', label: 'Start a new chapter here', words: 'group section' }])[0], 'group');
});

test('paletteSort: a one-word search never puts a sweeping slide action first', () => {
  const rows = [{ id: 'delete-slide', label: 'Delete this slide' }, { id: 'remove-kept-ink', label: 'Remove kept drawings', words: 'delete' }, { id: 'strikethrough', label: 'Strikethrough', words: 'delete line' }];
  assert.equal(order('delete', rows)[0], 'strikethrough');
  assert.equal(order('delete slide', rows)[0], 'delete-slide');
  assert.deepEqual(order('chapter', [{ id: 'chapter-start', label: 'Start a new chapter here' }]), ['chapter-start']);
});

test('paletteSort: a slide found by its heading before a fuzzy setting', () => {
  const rows = [{ id: 'go-every-word', label: 'Go to 6. Words that hit', words: 'See it every word' }, { id: 'set:deck:x', label: 'Word wrap', setting: true, words: 'that' }];
  assert.equal(order('words that', rows)[0], 'go-every-word');
  assert.equal(order('12', [{ id: 'go-quiz', label: 'Go to 12. How many files' }, { id: 'set:x', label: 'Numbers: 1,234.5', setting: true, words: '12' }])[0], 'go-quiz');
});
