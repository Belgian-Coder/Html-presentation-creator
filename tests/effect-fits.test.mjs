// Strike is a line through words (js/18-canvas-outline.js effectFits): offered for text only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { effectFits } = load([['effectFits', '18-canvas-outline.js']]);
const fits = (element, effect) => effectFits.call({ canBeCircled: () => true }, element, effect);
const element = (selectors, text, current = '') => ({ matches: selector => selector.split(',').some(part => selectors.includes(part.trim())), textContent: text, getAttribute: () => current, style: { getPropertyValue: () => '' } });

test('strike fits words, not a picture or an empty box', () => {
  assert.equal(fits(element([], 'A myth'), 'strike'), true);
  assert.equal(fits(element(['img'], ''), 'strike'), false);
  assert.equal(fits(element(['.image-frame'], 'caption'), 'strike'), false);
  assert.equal(fits(element([], '   '), 'strike'), false);
  assert.equal(fits(element(['img'], '', 'strike'), 'strike'), true);   // (an element that has it already keeps it)
  assert.equal(fits(element(['img'], ''), 'underline'), true);
});
