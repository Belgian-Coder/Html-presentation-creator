// Unit tests of outputTitle, fileStem, outputStem, dataUrlBytes and captionLanguageLabel (03-helpers.js, 03-helpers-data.js): the one title and the one file-name rule every output uses, the size the show pack counts, and a speech language's label.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { outputTitle, fileStem, outputStem, dataUrlBytes, captionLanguageLabel } = load(['outputTitle', 'fileStem', 'outputStem', 'dataUrlBytes', 'captionBase', 'captionLanguageLabel'], { TextEncoder });

test('outputTitle: a page title of its own wins', () => {
  assert.equal(outputTitle('  Quarterly   review ', 'Other', 'Presentation'), 'Quarterly review');
});

test('outputTitle: the untouched default or no title: the first heading, else the fallback', () => {
  assert.equal(outputTitle('Presentation', 'Title of\n your  talk', 'X'), 'Title of your talk');
  assert.equal(outputTitle('', '', 'Presentatie'), 'Presentatie');
  assert.equal(outputTitle(null, undefined, ''), '');
});

test('outputTitle: French narrow and no-break spaces are kept (round 226)', () => {
  assert.equal(outputTitle('', 'Quelle durée\u202f?  Oui\u00a0:  non', 'X'), 'Quelle durée\u202f? Oui\u00a0: non');
});

test('fileStem: accents, spaces and characters Windows forbids', () => {
  assert.equal(fileStem('Café: Q1 / Q2 "final"?'), 'Cafe-Q1-Q2-final');
  assert.equal(fileStem('Title of your talk'), 'Title-of-your-talk');
  assert.equal(fileStem('Q1, Q2 — très bien!'), 'Q1-Q2-tres-bien');
  assert.equal(fileStem('Ça va über façade'), 'Ca-va-uber-facade');
  assert.equal(fileStem('  ...a<b>c|d*e  '), 'a-b-c-d-e');
  assert.equal(fileStem('Ελληνικά слайды'), 'Ελληνικα-слаиды');
});

test('fileStem: short, cut at a dash, never a reserved name, never empty dashes', () => {
  const long = fileStem('A very long title for a talk that goes on and on about many things');
  assert.ok(long.length <= 40, long);
  assert.ok(!long.endsWith('-'), long);
  assert.equal(long, 'A-very-long-title-for-a-talk-that-goes');
  assert.equal(fileStem('CON'), 'CON-');
  assert.equal(fileStem('nul.txt'), 'nul.txt-');
  assert.equal(fileStem('???'), '');
  assert.equal(fileStem('abcdefghij', 4), 'abcd');
});

test('dataUrlBytes: decoded size, base64 padding and plain text', () => {
  assert.equal(dataUrlBytes('data:image/png;base64,AAAA'), 3);
  assert.equal(dataUrlBytes('data:image/png;base64,AAA='), 2);
  assert.equal(dataUrlBytes('data:image/png;base64,AA=='), 1);
  assert.equal(dataUrlBytes('data:text/vtt,WEBVTT%0A%0Aé'), 10);
  assert.equal(dataUrlBytes('not a data url'), 0);
});

test('outputStem: "presentation" for an empty stem, then the non-empty parts after dashes', () => {
  assert.equal(outputStem('Q1-talk', 'subtitles'), 'Q1-talk-subtitles');
  assert.equal(outputStem('', 'notes'), 'presentation-notes');
  assert.equal(outputStem('Q1-talk', 'comments', ''), 'Q1-talk-comments');
  assert.equal(outputStem('Q1-talk'), 'Q1-talk');
});

test('captionLanguageLabel: by the exact code, or by its base when asked; else the code itself', () => {
  const languages = [{ code: 'en-US', label: 'English' }, { code: 'nl-BE', label: 'Nederlands' }];
  assert.equal(captionLanguageLabel(languages, 'nl-BE', false), 'Nederlands');
  assert.equal(captionLanguageLabel(languages, 'nl', false), 'nl');
  assert.equal(captionLanguageLabel(languages, 'nl', true), 'Nederlands');
  assert.equal(captionLanguageLabel(languages, 'fr-BE', true), 'fr-BE');
});
