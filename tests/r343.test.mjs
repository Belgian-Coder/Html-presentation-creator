// Unit tests of round 343: Read aloud takes the voice of each part's language.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

test('each sentence of the reading page carries the language of its part, so a part without a translation gets its own voice', () => {
  const node = { data: 'Hello there.' };
  const { rangesOf } = load([['rangesOf', '16c-read-aloud.js']], {
    NodeFilter: { SHOW_TEXT: 4 }, speechSentences: text => [{ text, start: 0, end: text.length }],
    document: { createTreeWalker: () => { let done = false; return { nextNode: () => (done ? null : (done = true, node)) }; }, createRange: () => ({ setStart() {}, setEnd() {} }) }
  });
  const block = lang => ({ closest: () => (lang ? { getAttribute: () => lang } : null) });
  assert.deepEqual(plain(rangesOf(block('en')).map(sentence => sentence.lang)), ['en']);
  assert.deepEqual(plain(rangesOf(block('')).map(sentence => sentence.lang)), ['']);
});

test('reading the slide aloud says each part in its language: translated parts theirs, the rest the written one', () => {
  let said;
  const { readSlide } = load([['readSlide', '16c-read-aloud.js']], {
    currentScene: () => ({}), stage: { getAttribute: () => 'en' }, deckLanguages: { titleLang: () => 'fr' }, speechSentences: text => [{ text }],
    readingText: { read: () => ({ title: 'Titre', heading: { getAttribute: () => 'fr' }, html: 'x' }) },
    document: { createElement: () => ({}) }
  });
  readSlide.call({ canSpeak: () => true, blocksOf: () => [{ textContent: 'Bonjour', lang: 'fr' }, { textContent: 'Hello', lang: '' }], langOf: block => block.lang, start: (where, sentences) => { said = sentences; } });
  assert.deepEqual(plain(said.map(sentence => [sentence.text, sentence.lang])), [['Titre', 'fr'], ['Bonjour', 'fr'], ['Hello', 'en']]);
});
