// Unit tests of the settings search's matcher (13-settings-panel.js): words in any order, each the start of a word; case, accents, quotes and dashes left out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { settingsMatch, settingsScore } = load(['foldSearchText', 'settingsSearchWords', 'settingsMatch', 'settingsScore']);

test('settingsMatch: every typed word must be in the text, in any order', () => {
  assert.equal(settingsMatch('second screen', 'connect projector second screen teleprompter'), true);
  assert.equal(settingsMatch('screen second', 'connect projector second screen'), true);
  assert.equal(settingsMatch('second phone', 'connect projector second screen'), false);
  assert.equal(settingsMatch('', 'anything'), true);
  assert.equal(settingsMatch('   ', 'anything'), true);
});

test('settingsMatch: a typed word must start a word of the text', () => {
  assert.equal(settingsMatch('phone', 'Microphone and captions'), false);
  assert.equal(settingsMatch('phone', 'Phone as remote'), true);
  assert.equal(settingsMatch('telepromp', 'teleprompter'), true);
  assert.equal(settingsMatch('ecran', 'partage d\u2019écran'), true);
});

test('settingsMatch: case and accents are left out both ways (French and Dutch words)', () => {
  assert.equal(settingsMatch('telecommande', 'Téléphone comme télécommande'), true);
  assert.equal(settingsMatch('TÉLÉPROMPTEUR', 'teleprompteur'), true);
  assert.equal(settingsMatch('ondertitels', 'Live ONDERTITELS'), true);
  assert.equal(settingsMatch('qr', 'telefoon afstandsbediening QR-code'), true);
});

test('settingsMatch: curly and straight quotes, dashes and commas count the same', () => {
  assert.equal(settingsMatch("partage d'écran", 'partage d\u2019écran teams zoom'), true);
  assert.equal(settingsMatch('qr code', 'QR-code'), true);
  assert.equal(settingsMatch('stream, obs', 'broadcast overlay stream obs'), true);
});

test('settingsScore: a whole word of the row\'s own name beats a hint that holds the word', () => {
  const tile = settingsScore('light', { label: 'Light', title: 'Theme' });
  const captions = settingsScore('light', { label: 'Listen to me (live captions)', title: 'Live captions', text: 'Listen to me (live captions) The presenter view lights up the note line you are saying' });
  const look = settingsScore('light', { label: 'Presenter view in the colours of the slides', title: 'Theme', text: 'Off: the presenter view keeps its own calm dark look, also with a light theme' });
  assert.equal(tile, 7);
  assert.equal(look, 2);
  assert.equal(captions, 1);
  assert.ok(tile > look && look > captions);
});

test('settingsScore: the card\'s name ranks between the row\'s own name and its hint', () => {
  assert.equal(settingsScore('calm', { label: 'Calm motion', text: 'calm motion reduce animation' }), 6);
  assert.equal(settingsScore('spotlight', { label: 'Spotlight' }), 7);   // (the card named just so beats one that also holds the word)
  assert.equal(settingsScore('spotlight', { label: 'Stream Deck and Logitech Spotlight' }), 6);
  assert.equal(settingsScore('calm', { label: 'Presenter view in the colours of the slides', title: 'Theme', text: 'keeps its own calm dark look' }), 2);
  assert.equal(settingsScore('clicker', { label: 'Clicker' }), 7);
  assert.equal(settingsScore('click', { label: 'Clicker' }), 5);
  assert.equal(settingsScore('clicker', { label: 'Start the check', title: 'Tech check', text: 'press your clicker' }), 2);
  assert.equal(settingsScore('captions', { label: 'Size', title: 'Live captions' }), 4);
  assert.equal(settingsScore('capt', { label: 'Size', title: 'Live captions' }), 3);
});

test('settingsScore: words spread over name and hint still count, no match is 0, accents and case left out', () => {
  assert.equal(settingsScore('presenter dark', { label: 'Presenter view in the colours of the slides', text: 'its own calm dark look' }), 1);
  assert.equal(settingsScore('phone', { label: 'Microphone' }), 0);
  assert.equal(settingsScore('', { label: 'Light' }), 0);
  assert.equal(settingsScore('SOMBRE', { label: 'Sombre' }), 7);
  assert.equal(settingsScore('theme clair', { label: 'Clair', title: 'Thème' }), 1);
});

test('settingsRank: a card named for the word comes before a fold of cards, which keeps the page order among equals (round 222, again: "caption")', () => {
  const { settingsRank } = load(['foldSearchText', 'settingsSearchWords', 'settingsMatch', 'settingsScore', 'settingsRank']);
  const live = { name: 'live', score: settingsScore('caption', { label: 'Live captions' }), index: 3 };
  const fold = { name: 'fold', score: settingsScore('caption', { label: 'Caption timing and place' }), index: 1, fold: true };
  assert.equal(settingsRank([fold, live]).map(unit => unit.name).join(), 'live,fold');
  assert.equal(settingsRank([{ name: 'a', score: 0, index: 2 }, { name: 'b', score: 0, index: 1 }]).map(unit => unit.name).join(), 'b,a');
  assert.equal(settingsRank([{ name: 'f', score: 6, index: 1, fold: true }, { name: 'c', score: 4, index: 2 }]).map(unit => unit.name).join(), 'f,c');   // (a much better fold still wins)
});
