// Unit tests of the slide-naming helpers (titleOf, slideHeadingOf, slideSpokenName) and isTouchScreen (03-helpers.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** A slide stub: data attributes and the text of its headings. */
const slide = (dataset, headings = []) => ({
  dataset,
  querySelectorAll: () => headings.map(text => ({ textContent: text, firstChild: { nodeType: 3, data: text, nextSibling: null }, closest: () => null, getAttribute: () => null })),   // (round 247: the heading's words are read through shownText)
});
const names = load(['titleOf', 'INLINE_TEXT_TAGS', 'textJoinOf', 'shownTextBlocks', 'shownText', 'slideHeadingOf', 'slideSpokenName'], { document: {} });

test('titleOf: the chapter title, else the slide name', () => {
  assert.equal(names.titleOf(slide({ title: 'See it', name: 'see' })), 'See it');
  assert.equal(names.titleOf(slide({ name: 'see' })), 'see');
});

test('slideHeadingOf: the first heading with spaces cleaned, else the chapter title', () => {
  assert.equal(names.slideHeadingOf(slide({ title: 'Chapter' }, ['  The   numbers\n'])), 'The numbers');
  assert.equal(names.slideHeadingOf(slide({ title: 'Chapter' })), 'Chapter');
});

test('slideSpokenName: heading, then the chapter only when it says something else', () => {
  assert.equal(names.slideSpokenName(slide({ title: 'See it' }, ['The numbers'])), 'The numbers, See it');
  assert.equal(names.slideSpokenName(slide({ title: 'Same' }, ['Same'])), 'Same');
});

test('isTouchScreen: follows the coarse pointer query', () => {
  for (const coarse of [true, false]) {
    const { isTouchScreen } = load(['isTouchScreen'], { matchMedia: query => ({ matches: query === '(pointer: coarse)' && coarse }) });
    assert.equal(isTouchScreen(), coarse);
  }
});
