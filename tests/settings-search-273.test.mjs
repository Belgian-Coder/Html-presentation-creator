// Unit tests of the settings search's loose fallback (round 273, 13-settings-panel.js): typos and extra words find cards, exact finds stay first, gibberish finds nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { settingsLooseCount, settingsScore, settingsScoreLoose, settingsMatch, withinOneEdit } = load(['foldSearchText', 'settingsSearchWords', 'settingsMatch', 'withinOneEdit', 'settingsLooseCount', 'settingsScore', 'settingsScoreLoose']);

test('withinOneEdit: one letter added, left out, changed or swapped', () => {
  assert.equal(withinOneEdit('captons', 'captions'), true);
  assert.equal(withinOneEdit('colur', 'color'), true);
  assert.equal(withinOneEdit('timr', 'time'), true);
  assert.equal(withinOneEdit('tiem', 'time'), true);
  assert.equal(withinOneEdit('zzzz', 'time'), false);
  assert.equal(withinOneEdit('abc', 'xyz'), false);
});

test('settingsLooseCount: typos and phrasings find words, gibberish finds none', () => {
  assert.equal(settingsLooseCount('captons', 'Live captions and subtitles'), 1);
  assert.equal(settingsLooseCount('colur', 'Theme and colours'), 1);
  assert.equal(settingsLooseCount('timr', 'Timer and time plan'), 1);
  assert.equal(settingsLooseCount('remote control', 'Phone as remote, QR code'), 1);
  assert.equal(settingsLooseCount('remote control', 'Phone as remote control'), 2);
  assert.equal(settingsLooseCount('zzzz', 'Live captions, theme and colours, timer, phone as remote, print, shortcuts, volume'), 0);
});

test('settingsScore: an exact find stays above any loose find, and gibberish scores 0', () => {
  const exact = settingsScoreLoose('captions', { label: 'Live captions', text: '' });
  const loose = settingsScoreLoose('captons', { label: 'Live captions', text: '' });
  assert.ok(exact >= 4 && loose > 0 && loose < 1 && loose < exact);
  assert.equal(settingsScoreLoose('zzzz', { label: 'Live captions', title: 'Voice', text: 'Show captions on the slide' }), 0);
  assert.equal(settingsMatch('captons', 'Live captions'), false);   // (the strict match is unchanged: only a search with no exact card falls back)
});

test('settingsLooseCount: a two-letter word and a short typo do not make a find (G3)', () => {
  assert.equal(settingsLooseCount('turn on captons', 'One-key shortcuts for the slides'), 0);
  assert.ok(settingsLooseCount('turn on captons', 'Live captions and subtitles') >= 1);
  assert.equal(settingsLooseCount('fonts dark', 'Mark the slide'), 0);
});
