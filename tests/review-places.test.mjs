// The place of a review comment (reviewMode.describe and reviewMode.findElement, src/js/22b-review.js) on minidom slides:
// the data-rid id wins, a word inside a heading names the heading, nth counts among equal texts, and bad places find nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const { reviewMode } = load(['reviewMode'], { deck: null, DECK_ID: 'test' });

/** The first slide of `html`. */
const slideOf = html => parseDocument(html).querySelector('section');

test('describe prefers the data-rid id, and findElement finds the place by it alone', () => {
  const scene = slideOf('<section><h2 data-rid="a1">Title</h2><p data-rid="b2">Same</p><p data-rid="c3">Same</p></section>');
  const second = scene.querySelectorAll('p')[1];
  const place = reviewMode.describe(scene, second);
  assert.deepEqual(plain(place), { tag: 'p', text: 'Same', nth: 1, rid: 'c3' });
  assert.equal(reviewMode.findElement(scene, place), second);
  assert.equal(reviewMode.findElement(scene, { rid: 'c3', tag: 'p', text: 'Other words', nth: 0 }), second);
  assert.equal(reviewMode.findElement(scene, { rid: 'gone', tag: 'p', text: 'Same', nth: 0 }), null);   // (a deleted element is not guessed from its words)
});

test('a word inside a heading names the heading', () => {
  const scene = slideOf('<section><h1>Big <strong>bold</strong> idea</h1></section>');
  const place = reviewMode.describe(scene, scene.querySelector('strong'));
  assert.deepEqual(plain(place), { tag: 'h1', text: 'Big bold idea', nth: 0 });
  assert.equal(reviewMode.findElement(scene, place), scene.querySelector('h1'));
});

test('nth counts among equal texts, and findElement clamps it', () => {
  const scene = slideOf('<section><li>One</li><li>Two</li><li>One</li><li>One</li></section>');
  const items = scene.querySelectorAll('li');
  assert.equal(reviewMode.describe(scene, items[3]).nth, 2);
  assert.equal(reviewMode.findElement(scene, { tag: 'li', text: 'One', nth: 2 }), items[3]);
  assert.equal(reviewMode.findElement(scene, { tag: 'li', text: 'One', nth: 9 }), items[3]);
  assert.equal(reviewMode.findElement(scene, { tag: 'li', text: 'One', nth: -4 }), items[0]);
  assert.equal(reviewMode.findElement(scene, { tag: 'li', text: 'One', nth: 'x' }), items[0]);
  assert.equal(reviewMode.findElement(scene, { tag: 'li', text: 'Three', nth: 0 }), null);
});

test('findElement rejects a bad rid or a bad tag', () => {
  const scene = slideOf('<section><p data-rid="ok">Words</p></section>');
  assert.equal(reviewMode.findElement(scene, { rid: 'a"] , p[x' }), null);
  assert.equal(reviewMode.findElement(scene, { rid: 'x'.repeat(21) }), null);
  const plainScene = slideOf('<section><p>Words</p></section>');
  assert.equal(reviewMode.findElement(plainScene, { tag: 'p, h1', text: 'Words' }), null);
  assert.equal(reviewMode.findElement(plainScene, { tag: '1p', text: 'Words' }), null);
  assert.equal(reviewMode.findElement(plainScene, { tag: 'p', text: 5 }), null);
  assert.equal(reviewMode.findElement(plainScene, null), null);
  assert.equal(reviewMode.findElement(plainScene, { tag: 'p', text: 'Words' }), plainScene.querySelector('p'));
});

const { editorReview } = load([['editorReview', '17-editor-review.js']], { ui: key => (key === 'editor.reviewAnonymous' ? 'Reviewer' : key), reviewMode });

/** Slides of `html` as the editor's model scenes. */
const slidesOf = html => Array.from(parseDocument(html).querySelectorAll('section'));

test('sceneFor: the slide by name, else the one holding the review id, else the chapter title, else the first slide', () => {
  const scenes = slidesOf('<div><section data-name="intro" data-title="Start"><h1>Hi</h1></section><section data-name="facts-2" data-title="Facts"><p data-rid="e7">Numbers</p></section><section data-name="end" data-title="Close"><p>Bye</p></section></div>');
  const at = comment => { const found = editorReview.sceneFor(scenes, comment); return found && [found.scene.getAttribute('data-name'), found.moved]; };
  assert.deepEqual(at({ slide: 'end' }), ['end', false]);
  assert.deepEqual(at({ slide: 'facts', title: 'Close', target: { rid: 'e7', tag: 'p', text: 'Numbers' } }), ['facts-2', false]);   // (renamed: its element is still there)
  assert.deepEqual(at({ slide: 'gone', title: 'Close', target: { rid: 'e99' } }), ['end', true]);
  assert.deepEqual(at({ slide: 'gone', title: 'No such chapter' }), ['intro', true]);
  assert.deepEqual(at({ slide: 'gone', target: { rid: 'a"]' } }), ['intro', true]);
  assert.equal(editorReview.sceneFor([], { slide: 'x' }), null);
});

test('nameOf: each comment its own reviewer, else the file\'s, else Reviewer', () => {
  assert.equal(editorReview.nameOf({ reviewer: '  Ana\n Lopez ' }, { reviewer: 'Ben' }), 'Ana Lopez');
  assert.equal(editorReview.nameOf({}, { reviewer: 'Ben' }), 'Ben');
  assert.equal(editorReview.nameOf({ reviewer: 5 }, {}), 'Reviewer');
  assert.equal(editorReview.nameOf(null, { reviewer: 'x'.repeat(60) }).length, 40);
});

test('cleanText keeps line breaks (one empty line at most) and makes other spaces one', () => {
  assert.equal(reviewMode.cleanText('  One  two\r\n\r\n\r\nthree \t four \n'), 'One two\n\nthree four');
  assert.equal(reviewMode.cleanText(null), '');
  assert.equal(reviewMode.cleanText('a'.repeat(400)).length, 300);
});
