// F9: the words and the fitting of the YouTube thumbnail.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { thumbnailWords, thumbnailFit, thumbnailBoxes } = load(['thumbnailWords', 'thumbnailFit', 'thumbnailBoxes']);
const measure = (line, size) => line.length * size * 0.55;

test('at most six words of the title', () => {
  assert.equal(thumbnailWords('  One two three four five six seven eight '), 'One two three four five six');
});

test('few words are large, many are smaller, never more than 3 lines', () => {
  const box = thumbnailBoxes('right').words, short = thumbnailFit('Big idea', box, measure), long = thumbnailFit('Six rather longer words in one title', box, measure);
  assert.ok(short.size >= 160);
  assert.ok(long.size < short.size && long.lines.length <= 3);
  assert.ok(long.lines.every(line => measure(line, long.size) <= box.width));
});

test('words and photo do not overlap', () => {
  for (const layout of ['left', 'right', 'slide']) {
    const { photo: p, words: w } = thumbnailBoxes(layout);
    assert.ok(p.x >= w.x + w.width || w.x >= p.x + p.width || p.y >= w.y + w.height || w.y >= p.y + p.height, layout);
  }
});
