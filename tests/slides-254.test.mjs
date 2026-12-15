// Unit tests of round 254 (slides): Magic Move by matching words (08-chapter-morph.js: chapterMorphPairs), the parts of a gliding card that
// cross-fade (07-components-agenda-morph.js: morphChildFades), the Run of show's band time beside the band (10b-presenter-runshow.js: runShowLabelLeft).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['chapterMorphPairs', 'morphChildFades', 'runShowLabelLeft']);
const card = (index, title, text = title, kind = 'row0') => ({ kind, index, text, title });

test('chapterMorphPairs: a card pairs with the card of the same title words, wherever it went (a reordered row glides each card to its new place)', () => {
  const from = [card(0, 'Notes'), card(1, 'Timer'), card(2, 'Next')];
  const to = [card(0, 'Next'), card(1, 'Notes'), card(2, 'Timer')];
  assert.deepEqual(plain(ctx.chapterMorphPairs(from, to)), [[0, 1, 'chapter'], [1, 2, 'chapter'], [2, 0, 'chapter']]);
});

test('chapterMorphPairs: a row card grows into a focus card of another row with the same title; the rest pair by place only when the rows are as long', () => {
  const from = [card(0, 'Notes'), card(1, 'Timer', 'Timer Ahead'), card(2, 'Next'), card(3, 'Hold')];
  const to = [card(0, 'Timer', 'Timer Ahead More', 'row1'), card(0, 'Other'), card(1, 'Words')];
  assert.deepEqual(plain(ctx.chapterMorphPairs(from, to)), [[1, 0, 'chapter']], 'four cards against two: no pairing by place');
  const same = [card(0, 'A'), card(1, 'Timer'), card(2, 'B'), card(3, 'C')];
  assert.deepEqual(plain(ctx.chapterMorphPairs(from, same)), [[1, 1, 'chapter'], [0, 0, 'chapter'], [2, 2, 'chapter'], [3, 3, 'chapter']], 'as many: the title first, then by place');
});

test('chapterMorphPairs: one title pairs once; an item without a title words never pairs by title; eyebrows never pair with cards', () => {
  const from = [card(0, 'Same'), card(1, 'Same'), card(2, '')];
  const to = [card(0, 'Same'), card(1, '', 'x', 'row2')];
  assert.deepEqual(plain(ctx.chapterMorphPairs(from, to)), [[0, 0, 'chapter']]);
  assert.deepEqual(plain(ctx.chapterMorphPairs([{ kind: 'eyebrow', index: 0, text: 'Q3', title: '' }], [card(0, 'Q3')])), []);
});

test('morphChildFades: only the parts with other words or another picture at their place cross-fade; a new part fades in', () => {
  assert.deepEqual(plain(ctx.morphChildFades(['DIV:<svg/>', 'B:Notes', 'SPAN:Old'], ['DIV:<svg/>', 'B:Notes', 'SPAN:New'])), [false, false, true]);
  assert.deepEqual(plain(ctx.morphChildFades(['DIV:<svg/>', 'B:Timer', 'SPAN:Ahead'], ['DIV:<svg/>', 'B:Timer', 'SPAN:Ahead', 'SPAN:More'])), [false, false, false, true]);
  assert.deepEqual(plain(ctx.morphChildFades(['DIV:<svg/>', 'B:Hold', 'SPAN:Pause'], ['DIV:<svg/>', 'B:Hold'])), [false, false]);
});

test('runShowLabelLeft: the band time sits right of the band, left of it in the strip\'s last 12%', () => {
  assert.equal(ctx.runShowLabelLeft(0.3), false);
  assert.equal(ctx.runShowLabelLeft(0.88), false);
  assert.equal(ctx.runShowLabelLeft(0.95), true);
});
