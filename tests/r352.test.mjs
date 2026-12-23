// Unit tests of round 352: the chosen language stays through Set up… and through Check my slides.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = name => readFileSync(new URL('../src/js/' + name, import.meta.url), 'utf8');

test('Translate the whole deck comes back from Set up with the language and the keep box as chosen', () => {
  assert.match(source('17-editor-ai-deck.js'), /const chosen = \{ back: true, target: to\.value, keep: box\.querySelector\('\.ai-deck-keep'\)\.checked \};/);
  assert.match(source('17-editor-ai-deck.js'), /options\.keep === false\) box\.querySelector\('\.ai-deck-keep'\)\.checked = false;/);
});

test('Check my slides opens the Translations window on an unfinished language', () => {
  assert.match(source('17-editor-languages-2.js'), /first = first \|\| entry\.code;/);
  assert.match(source('19-tools-check-go.js'), /openWindow\(false, group\.items\[0\]\[6\]\)/);
});
