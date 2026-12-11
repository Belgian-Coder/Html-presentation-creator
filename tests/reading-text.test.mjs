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

import { parseDocument } from './minidom.mjs';

test('isHint (round 222): a hint is left out of a reading without hints, but a bold step title made only of the two lines is read (the keys one)', () => {
  const doc = parseDocument('<section id="s"><div id="e">The editor<span id="eh" class="on-keys"> · press E</span></div><p id="h" class="on-touch">Swipe left</p>' +
    '<b id="b"><span id="bk" class="on-keys">Press E</span><span id="bt" class="on-touch">Tap and choose Edit</span></b><p id="p">Plain</p></section>');
  const at = id => doc.getElementById(id);
  const cx = { noHints: true };
  const reading = Object.assign(Object.create(readingText), { cx, SKIP: 'script' });
  assert.equal(reading.isHint(at('eh')), true);
  assert.equal(reading.isHint(at('h')), true);
  assert.equal(reading.isHint(at('bt')), true);
  assert.equal(reading.isHint(at('bk')), false);
  assert.equal(reading.isHint(at('p')), false);
  reading.cx = { noHints: true, thisDevice: true };
  assert.equal(reading.isHint(at('bt')), false);   // (this device's own line is chosen by otherDeviceLine)
});

test('SKIP (round 229): the stage\'s own aria-hidden (a window that shows no slides) never hides the slide from the reading', () => {
  assert.match(readingText.SKIP, /\[aria-hidden="true"\]:not\(\[data-phone-aria\], #stage\)/);
});
