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
