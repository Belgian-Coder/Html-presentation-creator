// Unit tests of the settings search's matcher (13-settings-panel.js): words in any order, each the start of a word; case, accents, quotes and dashes left out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { settingsMatch } = load(['foldSearchText', 'settingsMatch']);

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
