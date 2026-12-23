// Unit tests of round 350: the translation windows open the language that was asked for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = name => readFileSync(new URL('../src/js/' + name, import.meta.url), 'utf8');

test('Show after translating, and Translate first, open the language that was asked for', () => {
  assert.match(source('17-editor-ai-deck.js'), /editorLanguages\.use\(listed\)/);
  assert.match(source('17-editor-languages-2.js'), /this\.target = wanted \|\| this\.code\(\)/);
  assert.match(source('17-editor-languages-3.js'), /this\.openWindow\(false, select\.value\)/);
});

test('a one-language copy marks an untranslated description by its own words, also when enlarged', () => {
  assert.match(source('17-editor-languages-canvas.js'), /kind === 'alt' \? element\.getAttribute\('alt'\)/);
  assert.match(source('08-picture-popout.js'), /layer\.lang = big\.lang = spoken;/);
  assert.match(source('08-picture-popout.js'), /\n\s*close\.lang = 'en';/);
  assert.match(source('17-editor-languages-canvas.js'), /!== null\) element\.removeAttribute\('lang'\)/);
  assert.match(source('17-editor-translate-review.js'), /openWindow\(false, code\)/);
});
