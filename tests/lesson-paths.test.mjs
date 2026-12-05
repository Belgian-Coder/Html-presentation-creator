// The branches of a lesson (lessonPaths, src/js/16-lesson-paths.js): which answers send to extra help, how far a piece of help runs,
// which quiz owns it and where the lesson goes on after it. The slides are a small minidom document; narratedLesson.quizOf is a stub.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

/** A quiz is a slide with answers that carry data-branch (a stub of narratedLesson.quizOf). */
const narratedLesson = { quizOf: scene => (scene.hasAttribute('data-quiz') ? { cards: scene.querySelectorAll('[data-branch]') } : null) };
const { lessonPaths } = load(['lessonPaths'], { narratedLesson });

/** The slides of `html` as a list. */
const slides = html => parseDocument(html).querySelectorAll('section');
const placesOf = set => [...set].sort((a, b) => a - b);

test('targetOf ignores a slide of the normal run and accepts a backup or skipped slide', () => {
  const list = slides(`<section data-name="q" data-quiz><p data-branch="normal"></p><p data-branch="help"></p><p data-branch="skipped"></p><p data-branch="gone"></p></section>
    <section data-name="normal"></section><section data-name="help" data-backup></section><section data-name="skipped" data-skip></section>`);
  const cards = list[0].querySelectorAll('[data-branch]');
  assert.deepEqual(cards.map(card => lessonPaths.targetOf(card, list)), [-1, 2, 3, -1]);
  assert.equal(lessonPaths.rawTargetOf(cards[0], list), 1);
});

test('runOf stops at data-rejoin, or the slide alone when nothing rejoins', () => {
  const list = slides(`<section data-name="q" data-quiz></section><section data-name="h1" data-backup></section><section data-name="h2" data-skip></section>
    <section data-name="h3" data-backup data-rejoin="end"></section><section data-name="end"></section>`);
  assert.deepEqual(plain(lessonPaths.runOf(list, 1, new Set([1]))), [1, 2, 3]);
  const lone = slides(`<section data-name="q" data-quiz></section><section data-name="h1" data-backup></section><section data-name="h2" data-backup></section><section data-name="next"></section>`);
  assert.deepEqual(plain(lessonPaths.runOf(lone, 1, new Set([1]))), [1]);
  const self = slides(`<section data-name="h1" data-backup data-rejoin=""></section><section data-name="h2" data-backup data-rejoin=""></section>`);
  assert.deepEqual(plain(lessonPaths.runOf(self, 0, new Set([0]))), [0]);
});

test('runOf stops before a slide another answer sends to, and after MAX_RUN slides', () => {
  const list = slides(`<section data-name="h1" data-backup></section><section data-name="h2" data-backup data-rejoin=""></section>`);
  assert.deepEqual(plain(lessonPaths.runOf(list, 0, new Set([0, 1]))), [0]);
  const long = slides(Array.from({ length: lessonPaths.MAX_RUN + 2 }, (item, at) => `<section data-name="h${at}" data-backup${at === lessonPaths.MAX_RUN + 1 ? ' data-rejoin=""' : ''}></section>`).join(''));
  assert.deepEqual(plain(lessonPaths.runOf(long, 0, new Set([0]))), [0]);
});

test('infoOf: the first quiz owns a piece of help that two quizzes share', () => {
  const list = slides(`<section data-name="q1" data-quiz><p data-branch="help"></p></section><section data-name="q2" data-quiz><p data-branch="help"></p></section>
    <section data-name="help" data-backup></section><section data-name="help-2" data-backup data-rejoin=""></section><section data-name="end"></section>`);
  const info = lessonPaths.infoOf(list);
  assert.deepEqual(placesOf(info.targets), [2]);
  assert.deepEqual(placesOf(info.remedial), [2, 3]);
  assert.deepEqual(plain([...info.owner]), [[2, 0], [3, 0]]);
});

test('rejoinOf falls back for a target before the quiz, inside the run, or missing', () => {
  const list = slides(`<section data-name="start"></section><section data-name="q" data-quiz></section><section data-name="h1" data-backup></section>
    <section data-name="h2" data-backup data-rejoin="X"></section><section data-name="after"></section><section data-name="later"></section>`);
  const run = [2, 3], withRejoin = name => { list[3].setAttribute('data-rejoin', name); return lessonPaths.rejoinOf(list, run, 4, 1); };
  assert.equal(withRejoin('later'), 5);
  assert.equal(withRejoin('start'), 4);
  assert.equal(withRejoin('q'), 4);
  assert.equal(withRejoin('h1'), 4);
  assert.equal(withRejoin('gone'), 4);
  assert.equal(withRejoin(''), 4);
});
