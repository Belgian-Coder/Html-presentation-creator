// Round 303 B: the narrated copy's transcript leaves out stage directions (isPresenterHint, 17-editor-narration-record.js) and the reading version's date in the slides' language (readingDate, 17-editor-reading-version.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const t = load(['isPresenterHint', 'readingDate']);

test('isPresenterHint: a stage direction that starts with a click, tap or swipe stays out of a transcript, in English, Dutch and French', () => {
  for (const line of ['Click three times: the cube turns to the next side at each click.', 'Click once: the bars grow.', 'Click a chapter to jump to it.', 'Swipe left to start.', 'Tap the screen to go on.',
    'Klik drie keer: de kubus draait bij elke klik naar de volgende kant.', 'Veeg naar links om te starten.', 'Klik op een hoofdstuk om erheen te springen.',
    'Cliquez trois fois : le cube tourne vers la face suivante à chaque clic.', 'Balayez vers la gauche pour commencer.', 'Cliquez sur un chapitre pour y aller.', 'Press → to start.']) assert.equal(t.isPresenterHint(line), true, line);
});

test('isPresenterHint: the speaker\'s own words that start with the same letters stay in', () => {
  for (const line of ['Click-through rates rose 4% last year.', 'Tap water costs less than bottled water.', 'Clicks are what the audience never sees.', 'Swiped cards are counted once.',
    'Press the point home: one file is all you need.', 'One file, three tools.', 'Klikken is niet nodig: de dia speelt vanzelf.', 'Cliquer partout ne sert à rien.']) assert.equal(t.isPresenterHint(line), false, line);
});

test('readingDate: the month in words in the slides\' language, never a number-only date', () => {
  const day = new Date(2026, 11, 18);
  assert.equal(t.readingDate(day, 'en'), 'December 18, 2026');
  assert.equal(t.readingDate(day, 'nl'), '18 december 2026');
  assert.equal(t.readingDate(day, 'fr'), '18 décembre 2026');
  assert.equal(t.readingDate(day, ''), 'December 18, 2026');
  assert.equal(t.readingDate(day, 'not a language!'), 'December 18, 2026');
});
