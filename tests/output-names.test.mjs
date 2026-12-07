// Unit tests of outputTitle, fileStem and dataUrlBytes (03-helpers.js): the one title and the one file-name stem every export uses, and the size the show pack counts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { outputTitle, fileStem, dataUrlBytes } = load(['outputTitle', 'fileStem', 'dataUrlBytes'], { TextEncoder });

test('outputTitle: a page title of its own wins', () => {
  assert.equal(outputTitle('  Quarterly   review ', 'Other', 'Presentation'), 'Quarterly review');
});

test('outputTitle: the untouched default or no title: the first heading, else the fallback', () => {
  assert.equal(outputTitle('Presentation', 'Title of\n your  talk', 'X'), 'Title of your talk');
  assert.equal(outputTitle('', '', 'Presentatie'), 'Presentatie');
  assert.equal(outputTitle(null, undefined, ''), '');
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
