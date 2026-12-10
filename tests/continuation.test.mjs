// An object that goes on over several parts (helpers.mjs withContinuation): parts in manifest order, cut at the object's closing line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceOf } from './helpers.mjs';

test('liveCaptions: a method of its last part (16-caption-settings.js) is found, the code after the object is not part of it', () => {
  const text = sourceOf('liveCaptions');
  assert.match(text, /\n {4}place\(bar, place, langs = 1\) \{/);
  assert.doesNotMatch(text, /applyCaptionScale\(liveCaptions\.sizeChoice\(\)\)/);
});
