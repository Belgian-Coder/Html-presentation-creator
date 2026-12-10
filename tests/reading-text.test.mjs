// Unit tests of the reading text's pure helpers (readingText.minusText, isSign, shareText): signs, minus characters and shares.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { readingText } = load(['readingText'], { percentText: text => text + '%', documentDecimalMark: () => '.' });

test('minusText: a hyphen or dash before a number becomes a true minus; a hyphen inside a word stays', () => {
  assert.equal(readingText.minusText('-5'), '−5');
  assert.equal(readingText.minusText('profit (-3.5) and – 2'), 'profit (−3.5) and − 2');
  assert.equal(readingText.minusText('well-known 3-4'), 'well-known 3-4');
  assert.equal(readingText.minusText(null), '');
  assert.equal(readingText.minusText(12), '12');
});

test('isSign: only signs (no letter, digit or space) are a sign', () => {
  const sign = text => readingText.isSign({ textContent: text });
  assert.equal(sign('%'), true);
  assert.equal(sign(' ° '), true);
  assert.equal(sign('✓ Correct'), false);
  assert.equal(sign('+5 −4'), false);
  assert.equal(sign(''), false);
});

test('shareText: a share of the total with one decimal, nothing without a total', () => {
  assert.equal(readingText.shareText(565, 1000), '56.5%');
  assert.equal(readingText.shareText(1, 3), '33.3%');
  assert.equal(readingText.shareText(5, 0), '');
});
