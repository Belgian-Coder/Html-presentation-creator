// Unit tests of the phone view's small text rules (src/js/16c-phone-view.js): the quiz card words, the quiz result line, a slide's address and the shared text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const ui = (key, values) => key + (values ? ':' + JSON.stringify(values) : '');
const { phoneChoiceText, phoneQuizResultText, phoneSlideAddress, phoneShareText } = load(['phoneChoiceText', 'phoneQuizResultText', 'phoneSlideAddress', 'phoneShareText'], { ui });

test('phoneChoiceText: letter and words in one line, no stray space', () => {
  assert.equal(phoneChoiceText('B', 'Paris'), 'B Paris');
  assert.equal(phoneChoiceText('C', ''), 'C');
  assert.equal(phoneChoiceText('', 'Only words'), 'Only words');
});

test('phoneQuizResultText: right pick says Correct, an unknown right answer says Not right', () => {
  assert.equal(phoneQuizResultText(true, true, 'A Rome'), 'phone.quizCorrect');
  assert.equal(phoneQuizResultText(false, false, ''), 'phone.quizNot');
});

test('phoneQuizResultText: a wrong pick names the right card', () => {
  assert.equal(phoneQuizResultText(false, true, 'A Rome'), 'phone.takeRightIs:{"answer":"A Rome"}');
});

test('phoneSlideAddress: a web page keeps its path and language, then #name', () => {
  assert.equal(phoneSlideAddress('https://x.test/talk/', 'nl', '', 'numbers'), 'https://x.test/talk/?lang=nl#numbers');
  assert.equal(phoneSlideAddress('https://x.test/talk/', null, '', 'numbers'), 'https://x.test/talk/#numbers');
});

test('phoneSlideAddress: a file gives its file name, no language, and an encoded name', () => {
  assert.equal(phoneSlideAddress('', 'nl', 'Deck.html', 'a b'), 'Deck.html#a%20b');
  assert.equal(phoneSlideAddress('', 'fr', '', 'intro'), '#intro');
});

test('phoneShareText: title, link, and the note only when there is one', () => {
  assert.equal(phoneShareText('Key numbers', 'L#n', '', 'My note:'), 'Key numbers\nL#n');
  assert.equal(phoneShareText('Key numbers', 'L#n', 'Ask Anna', 'My note:'), 'Key numbers\nL#n\n\nMy note: Ask Anna');
});
