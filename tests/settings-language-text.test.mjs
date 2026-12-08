// Unit tests of languageInText (13-settings-panel.js): a language's name inside a French sentence is the French name in lower case; other languages keep the name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { languageInText } = load(['languageInText']);

test('languageInText: French sentences take the French name, in lower case', () => {
  assert.equal(languageInText('Français', 'fr-BE', 'fr'), 'français');
  assert.equal(languageInText('Nederlands', 'nl-BE', 'fr-BE'), 'néerlandais');
  assert.equal(languageInText('English', 'en-US', 'fr'), 'anglais');
  assert.equal(languageInText('Nederlands', 'nl', 'FR'), 'néerlandais');
});

test('languageInText: other interface languages keep the name as given', () => {
  assert.equal(languageInText('Français', 'fr-BE', 'en'), 'Français');
  assert.equal(languageInText('Nederlands', 'nl-BE', 'nl'), 'Nederlands');
  assert.equal(languageInText('Français', 'fr', ''), 'Français');
});

test('languageInText: an unknown code keeps the name, its first letter in lower case', () => {
  assert.equal(languageInText('Klingon', 'zzz', 'fr'), 'klingon');
  assert.equal(languageInText('Français', '', 'fr'), 'français');
});
