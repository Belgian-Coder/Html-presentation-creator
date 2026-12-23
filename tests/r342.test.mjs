// Unit tests of round 342: looks and words that say what can be pressed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');

test('Replace and Replace all are written in the full text colour while they can act', () => {
  assert.match(file('src/css/editor-find-share.css'), /\.is-replace button:not\(:disabled\) \{[^}]*color: var\(--color-text\);/);
  assert.match(file('src/css/editor-find-share.css'), /\.is-replace button:hover:not\(:disabled\) \{/);   // (the pointer still shows where it is)
});

test('Delete this version has an edge at rest', () => {
  assert.match(file('src/css/editor-talk-tools.css'), /\.editor-route-delete \{ flex: none; border-color: var\(--color-line\);/);
});

test('the brand window says "drop it here" only where something can be dropped', () => {
  assert.match(file('src/js/20h-brand-kit-window.js'), /touch \? 'brand\.chooseAny' : 'brand\.dropAny'/);
});
