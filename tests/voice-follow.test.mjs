// The slides follow your voice (src/js/16-voice-follow.js): words compared with the notes in Dutch, French and English.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const CONFIG = { voice: { phrases: { en: 'next slide', nl: 'volgende dia', fr: 'diapositive suivante' }, cooldownMs: 2500, recentWords: 5, minScore: 0.4, doneShare: 0.7 } };
const h = load(['voiceWords', 'voiceKeyWords', 'voiceDistance', 'voiceSameWord', 'voiceHits', 'voiceLocate', 'voiceDone', 'voiceSaidPhrase', 'voiceProgress'], { CONFIG });
const units = texts => texts.map(text => h.voiceWords(text));

test('words: lower case, no accents, no punctuation, apostrophes split', () => {
  assert.deepEqual(plain(h.voiceWords('L’Équipe a gagné 42 % ! Ça va?')), ['l', 'equipe', 'a', 'gagne', '42', 'ca', 'va']);
  assert.deepEqual(plain(h.voiceWords('Één café, s.v.p.')), ['een', 'cafe', 's', 'v', 'p']);
});

test('same word: exact for short words, one letter off from five, two from eight', () => {
  assert.ok(h.voiceSameWord('presentatie', 'presentaties'));
  assert.ok(h.voiceSameWord('kosten', 'koste'));
  assert.ok(!h.voiceSameWord('dat', 'wat'));
  assert.ok(!h.voiceSameWord('kosten', 'kasten2x'));
});

const NOTES_NL = units(['Welkom allemaal bij deze presentatie over ons budget.', 'Eerst kijken we naar de kosten van vorig jaar.', 'Daarna bespreken we de plannen voor volgend jaar.']);

test('locate (Dutch): the sentence being said is found, also from a later one', () => {
  assert.equal(h.voiceLocate(NOTES_NL, h.voiceWords('eerst kijken we naar de kosten'), 0).unit, 1);
  assert.equal(h.voiceLocate(NOTES_NL, h.voiceWords('en daarna bespreken we de plannen'), 1).unit, 2);
  assert.equal(h.voiceLocate(NOTES_NL, h.voiceWords('goedemorgen iedereen'), 0), null);   // (nothing fits: no place)
});

test('locate (French, English): accents and recognition slips do not matter', () => {
  const fr = units(['Bonjour à tous et bienvenue.', 'Les coûts ont baissé de quarante-deux pour cent.', 'Voici notre équipe.']);
  assert.equal(h.voiceLocate(fr, h.voiceWords('les couts ont baisse de quarante deux'), 0).unit, 1);
  const en = units(['Thanks for joining today.', 'The cost dropped by forty two percent this quarter.', 'Questions are welcome.']);
  assert.equal(h.voiceLocate(en, h.voiceWords('so the costs dropped by forty two percent'), 0).unit, 1);
});

test('done: most of a sentence heard, or its last word with part of it', () => {
  assert.ok(h.voiceDone(NOTES_NL[2], h.voiceWords('daarna bespreken we de plannen voor volgend jaar')));
  assert.ok(!h.voiceDone(NOTES_NL[2], h.voiceWords('daarna bespreken we')));
  assert.ok(h.voiceDone(NOTES_NL[1], h.voiceWords('eerst kosten vorig jaar')));
});

test('spoken Next: only when the final words end with the phrase', () => {
  assert.ok(h.voiceSaidPhrase(h.voiceWords('oké, volgende dia'), 'volgende dia'));
  assert.ok(!h.voiceSaidPhrase(h.voiceWords('de volgende dia toont de kosten'), 'volgende dia'));
  assert.ok(h.voiceSaidPhrase(h.voiceWords('Diapositive suivante !'), 'diapositive suivante'));
  assert.ok(h.voiceSaidPhrase(h.voiceWords('and the next slide'), 'Next slide'));
  assert.ok(!h.voiceSaidPhrase(h.voiceWords('anything'), ''));
});

test('progress: the share of the words before a sentence', () => {
  assert.equal(h.voiceProgress([['a', 'b'], ['c', 'd']], 1), 0.5);
  assert.equal(h.voiceProgress([], 0), 0);
});

test('locate: a sentence far ahead (a skipped part) is found by one search of all sentences', () => {
  const many = units(['Welkom allemaal.', 'Eerst de kosten.', 'Dan de opbrengsten.', 'Een pauze.', 'Wat vragen.', 'Nog een punt.', 'Tot slot de plannen voor volgend jaar met het nieuwe team.']);
  assert.equal(h.voiceLocate(many, h.voiceWords('de plannen voor volgend jaar met het nieuwe team'), 0).unit, 6);
  assert.equal(h.voiceLocate(many, h.voiceWords('goedemorgen iedereen hier'), 0), null);
});
