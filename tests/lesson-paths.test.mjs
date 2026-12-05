// Branching lessons (js 16 lessonPaths): which answers send to extra help, how long a piece of extra help runs, where the lesson goes on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const { lessonPaths } = load(['lessonPaths']);
/** runOf as plain data (its array is made inside the context). */
const runOf = (list, start, targets) => plain(lessonPaths.runOf(list, start, targets));

/** The slides of a small deck: each item is [name, attributes]. */
const deckOf = slides => parseDocument(slides.map(([name, attrs = '']) => '<section class="scene" data-name="' + name + '" ' + attrs + '></section>').join('')).all().filter(element => element.tag === 'section');
/** An answer card that sends to `name`. */
const card = name => parseDocument('<li data-branch="' + name + '"></li>').all().find(element => element.tag === 'li');

test('targetOf: only a backup or skipped slide counts as extra help', () => {
  const list = deckOf([['quiz'], ['next'], ['help', 'data-backup'], ['more', 'data-skip']]);
  assert.equal(lessonPaths.targetOf(card('help'), list), 2);
  assert.equal(lessonPaths.targetOf(card('more'), list), 3);
  assert.equal(lessonPaths.targetOf(card('next'), list), -1);   // a slide of the normal run
  assert.equal(lessonPaths.targetOf(card('gone'), list), -1);
  assert.equal(lessonPaths.targetOf(card(''), list), -1);
});

test('runOf: extra help runs to the first data-rejoin slide', () => {
  const list = deckOf([['quiz'], ['a', 'data-backup'], ['b', 'data-skip'], ['c', 'data-backup data-rejoin="next"'], ['next']]);
  assert.deepEqual(runOf(list, 1, new Set([1])), [1, 2, 3]);
  assert.deepEqual(runOf(list, 3, new Set([3])), [3]);   // a target with data-rejoin is one slide
});

test('runOf: without a data-rejoin, or with a normal slide before it, the help is one slide', () => {
  assert.deepEqual(runOf(deckOf([['quiz'], ['a', 'data-backup'], ['b', 'data-backup']]), 1, new Set([1])), [1]);
  assert.deepEqual(runOf(deckOf([['quiz'], ['a', 'data-backup'], ['main'], ['b', 'data-backup data-rejoin="x"']]), 1, new Set([1])), [1]);
});

test('runOf: the help stops before a slide another answer sends to', () => {
  const list = deckOf([['quiz'], ['a', 'data-backup'], ['b', 'data-backup'], ['c', 'data-backup data-rejoin="quiz"']]);
  assert.deepEqual(runOf(list, 1, new Set([1, 2])), [1]);
});

test('runOf: at most MAX_RUN slides', () => {
  assert.equal(lessonPaths.MAX_RUN, 12);
  const help = n => Array.from({ length: n }, (item, k) => ['h' + k, 'data-backup' + (k === n - 1 ? ' data-rejoin="end"' : '')]);
  assert.equal(runOf(deckOf([['quiz'], ...help(12)]), 1, new Set([1])).length, 12);
  assert.deepEqual(runOf(deckOf([['quiz'], ...help(13)]), 1, new Set([1])), [1]);
});

test('rejoinOf: the named slide after the quiz, else the fallback', () => {
  const list = deckOf([['intro'], ['quiz'], ['a', 'data-backup data-rejoin="later"'], ['next'], ['later'], ['b', 'data-backup data-rejoin="intro"'], ['c', 'data-backup data-rejoin="c"'], ['d', 'data-backup data-rejoin="nowhere"']]);
  assert.equal(lessonPaths.rejoinOf(list, [2], 3, 1), 4);
  assert.equal(lessonPaths.rejoinOf(list, [5], 3, 1), 3);   // before the quiz: it would loop
  assert.equal(lessonPaths.rejoinOf(list, [6], 3, 1), 3);   // inside the help itself
  assert.equal(lessonPaths.rejoinOf(list, [7], 3, 1), 3);   // a name that is not there
});
