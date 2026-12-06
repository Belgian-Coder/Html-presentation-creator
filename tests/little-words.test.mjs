// Unit test of Check my slides' Remove in a heading: the whole heading goes only when the rest of it is little words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const ctx = load(['LITTLE_WORDS', 'onlyLittleWords']);

test('a lead-in of little words is all example', () => {
  assert.equal(ctx.onlyLittleWords('Voici ', 'fr'), true);
  assert.equal(ctx.onlyLittleWords('Scannez pour les', 'fr'), true);
  assert.equal(ctx.onlyLittleWords("Voici l'", 'fr'), true);
  assert.equal(ctx.onlyLittleWords('Dit is', 'nl'), true);
  assert.equal(ctx.onlyLittleWords('Hier is ons', 'nl-BE'), true);
  assert.equal(ctx.onlyLittleWords('Here is', 'en'), true);
  assert.equal(ctx.onlyLittleWords('Meet the', 'en'), true);
  assert.equal(ctx.onlyLittleWords(' : ', 'en'), true);
});
test('real words keep the heading', () => {
  assert.equal(ctx.onlyLittleWords('Notre équipe', 'fr'), false);
  assert.equal(ctx.onlyLittleWords('Resultaten van', 'nl'), false);
  assert.equal(ctx.onlyLittleWords('Revenue grew in', 'en'), false);
  assert.equal(ctx.onlyLittleWords('Top 5', 'en'), false);
});
test('another language uses the little words of all of them', () => {
  assert.equal(ctx.onlyLittleWords('Voici', 'de'), true);
  assert.equal(ctx.onlyLittleWords('Unser Team', 'de'), false);
});
