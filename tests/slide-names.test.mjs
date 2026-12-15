// Unit tests of the slide-naming helpers (titleOf, slideHeadingOf, slideSpokenName) and isTouchScreen (03-helpers.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** A slide stub: data attributes and the text of its headings. */
const slide = (dataset, headings = []) => ({
  dataset,
  classList: { contains: () => false },   // (round 256: a slide not on screen reads its heading without styles when they cannot change it)
  querySelectorAll: () => headings.map(text => ({ textContent: text, firstChild: { nodeType: 3, data: text, nextSibling: null }, closest: () => null, getAttribute: () => null })),   // (round 247: the heading's words are read through shownText)
});
const names = load(['titleOf', 'INLINE_TEXT_TAGS', 'textJoinOf', 'shownTextBlocks', 'shownText', 'headingText', 'slideHeadingOf', 'slideSpokenName'], { document: {} });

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

test('round 256: headingText reads a heading without asking the browser for styles when no layout can change its words', async () => {
  const { parseDocument } = await import('./minidom.mjs');
  let asked = 0;
  const styled = load(['INLINE_TEXT_TAGS', 'textJoinOf', 'shownTextBlocks', 'shownText', 'headingText'], { getComputedStyle: () => { asked++; return { display: 'block' }; } });
  const heading = html => { const h = parseDocument('<h2>' + html + '</h2>').querySelector('h2'); [h, ...h.querySelectorAll('*')].forEach(element => { element.isConnected = true; }); return h; };
  assert.equal(styled.headingText(heading('Three things <span class="highlight">to try</span>'), true), 'Three things to try');
  assert.equal(styled.headingText(heading('line one<br>line two'), false), 'line one line two');
  assert.equal(asked, 0, 'a space at every part edge already: no style asked');
  assert.equal(styled.headingText(heading('How many <span class="highlight">need</span>?'), true), 'How many need?', 'a waiting slide: by its tags');
  assert.equal(asked, 0);
  assert.equal(styled.headingText(heading('How many <span class="highlight">need</span>?'), false), 'How many need ?', 'the slide on screen: by its style (here a block)');
  assert.ok(asked > 0);
});
