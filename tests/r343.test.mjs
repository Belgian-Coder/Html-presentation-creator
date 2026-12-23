// Unit tests of round 343: Read aloud takes the voice of each part's language.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

/** A document whose text walker gives the pieces of a block: [words, the language of the nearest mark]. */
const walkerDocument = () => ({
  createTreeWalker: block => { let at = 0; return { nextNode: () => { const piece = block.pieces[at++]; if (!piece) return null;
    return { data: piece[0], parentElement: { closest: () => (piece[1] ? { getAttribute: () => piece[1] } : null) } }; } }; },
  createRange: () => ({ setStart() {}, setEnd() {} })
});

test('a block is read in the language of most of its letters: a number before a translated label does not decide, nor does the page around it', () => {
  const { markedLang } = load([['markedLang', '16c-read-aloud.js']], { NodeFilter: { SHOW_TEXT: 4 }, document: walkerDocument() });
  assert.equal(markedLang({ pieces: [['42', 'en'], [' ', 'en'], ['clients satisfaits', 'fr']] }), 'fr');
  assert.equal(markedLang({ pieces: [['Happy customers', 'en'], ['oui', 'fr']] }), 'en');
  assert.equal(markedLang({ pieces: [['42', '']] }), '');
});

test('each sentence of the reading page carries the language of its part, so a part without a translation gets its own voice', () => {
  const { rangesOf, markedLang } = load([['rangesOf', '16c-read-aloud.js'], ['markedLang', '16c-read-aloud.js']], {
    NodeFilter: { SHOW_TEXT: 4 }, speechSentences: text => [{ text, start: 0, end: text.length }], document: walkerDocument()
  });
  assert.deepEqual(plain(rangesOf.call({ markedLang }, { pieces: [['Bonjour à tous', 'fr']] }).map(sentence => sentence.lang)), ['fr']);
});

test('reading the slide aloud says each part in its language: translated parts theirs, the rest the written one', () => {
  let said;
  const { readSlide } = load([['readSlide', '16c-read-aloud.js']], {
    currentScene: () => ({}), stage: { getAttribute: () => 'en' }, deckLanguages: { titleLang: () => 'fr' }, speechSentences: text => [{ text }],
    readingText: { read: () => ({ title: 'Titre', heading: { getAttribute: () => 'fr' }, html: 'x' }) },
    document: { createElement: () => ({}) }
  });
  readSlide.call({ canSpeak: () => true, blocksOf: () => [{ textContent: 'Bonjour', lang: 'fr' }, { textContent: 'Hello', lang: '' }], markedLang: block => block.lang, start: (where, sentences) => { said = sentences; } });
  assert.deepEqual(plain(said.map(sentence => [sentence.text, sentence.lang])), [['Titre', 'fr'], ['Bonjour', 'fr'], ['Hello', 'en']]);
});

test('the window\'s own words say lang="en" also when a deck written in another language is shown in English', () => {
  const { englishHtml } = load(['englishHtml'], { slidesNotEnglish: () => false, deckLanguages: { originalCode: 'fr' }, escapeHtml: text => text });
  assert.equal(englishHtml('Slide 1'), '<span lang="en">Slide 1</span>');
  const plainDeck = load(['englishHtml'], { slidesNotEnglish: () => false, deckLanguages: { originalCode: 'en-GB' }, escapeHtml: text => text });
  assert.equal(plainDeck.englishHtml('Slide 1'), 'Slide 1');
});

test('a heading shown by word or letter is read with its own language mark', () => {
  const { inlineHtml, inLanguage } = load([['inlineHtml', '16c-reading-text.js'], ['inLanguage', '16c-reading-text.js']], { countedMark: () => '', escapeHtml: text => text });
  const element = { textContent: 'ab', matches: selector => selector === '[data-split][aria-label]', querySelector: () => ({}), getAttribute: name => (name === 'lang' ? 'fr' : 'Bonjour') };
  assert.equal(inlineHtml.call({ inLanguage }, element), '<span lang="fr">Bonjour</span>');
});

test('words made into a chart or a list effect keep the language mark of the element they come from', () => {
  const { markBlock } = load([['markBlock', '16c-reading-text.js']], { escapeHtml: text => text });
  const marked = { getAttribute: () => 'nl' };
  const kanban = { matches: () => false, querySelector: () => marked };
  assert.equal(markBlock(kanban, '<ul><li>Klaar</li></ul>\n', true), '<div lang="nl">\n<ul><li>Klaar</li></ul>\n</div>\n');
  assert.equal(markBlock(kanban, '<p>One</p>\n'), '<p>One</p>\n', 'a container without its own mark is left to its parts');
  assert.equal(markBlock({ matches: () => false, querySelector: () => null }, '<p>One</p>\n', true), '<p>One</p>\n');
});
