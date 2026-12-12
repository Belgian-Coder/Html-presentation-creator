// Unit tests of the slide list helpers (round 234): the grid's filter and the list's type-ahead.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

test('slideListMatches: every typed word is found, without accents or case', () => {
  const { slideListMatches } = load(['foldSlideText', 'slideListMatches']);
  assert.equal(slideListMatches('4 Layouts that move See it', 'move'), true);
  assert.equal(slideListMatches('4 Layouts that move See it', 'LAY see'), true);
  assert.equal(slideListMatches('7 Présentation Début', 'presentation debut'), true);
  assert.equal(slideListMatches('4 Layouts that move', 'numbers'), false);
  assert.equal(slideListMatches('4 Layouts', '   '), true);
});

test('typeAheadIndex: the next title that starts with the typed letters, round the end', () => {
  const { typeAheadIndex } = load(['foldSlideText', 'typeAheadIndex']);
  const titles = ['Welcome', 'Words that hit', 'Numbers', 'Wrap up', 'Étoile'];
  assert.equal(typeAheadIndex(titles, 0, 'w'), 1);   // (one letter: the next title with it, as the ARIA list pattern does)
  assert.equal(typeAheadIndex(titles, -1, 'w'), 0);   // (nothing focused yet: from the first)
  assert.equal(typeAheadIndex(['Alpha', 'Apple', 'Beta'], 0, 'a'), 1);
  assert.equal(typeAheadIndex(titles, 0, 'ww'), 1);   // (one letter again: the next title with it)
  assert.equal(typeAheadIndex(titles, 1, 'wr'), 3);
  assert.equal(typeAheadIndex(titles, 4, 'w'), 0);   // (round the end)
  assert.equal(typeAheadIndex(titles, 0, 'etoile'), 4);   // (accents ignored)
  assert.equal(typeAheadIndex(titles, 0, 'z'), -1);
  assert.equal(typeAheadIndex([], 0, 'a'), -1);
});
