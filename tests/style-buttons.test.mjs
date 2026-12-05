// The Copy style / Paste style buttons render with and without a copied style (a missing variable once broke the Element panel).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { styleButtonsHtml } = load(['styleButtonsHtml']);

test('Paste style is disabled until a style is copied', () => {
  assert.match(styleButtonsHtml.call({ copiedStyle: null }), /data-action="paste-style" disabled/);
  assert.doesNotMatch(styleButtonsHtml.call({ copiedStyle: { color: 'red' } }), /data-action="paste-style" disabled/);
});
