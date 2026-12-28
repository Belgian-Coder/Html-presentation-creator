// The All slides list draws a still copy of each slide inside itself: the list's own list styles must not reach the copy (B204).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the slide list styles only its own ol, never a list inside a slide picture', () => {
  const css = readFileSync(new URL('../src/css/controls-touch.css', import.meta.url), 'utf8');
  const selectors = css.match(/^\.slide-jump[^{,]*\sol(?![\w-])[^{,]*(?=\s\{)/gm) || [];
  assert.ok(selectors.length >= 3, 'found the list rules');
  selectors.forEach(selector => assert.match(selector, / ol:not\(:where\(\.slide-jump-picture \*\)\)/, selector));
});
