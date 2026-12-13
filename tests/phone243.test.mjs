// Unit tests of round 243's phone fixes: the full-screen slide's chevrons sit in the margin beyond the slide when it has room (slideViewArrowAlong),
// the focus goes back to a part that is seen (slideViewFocusBack), one click counter for the phone and the notebook (phoneClickText, also in final242).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { slideViewArrowAlong, slideViewFocusBack } = load(['slideViewArrowAlong', 'slideViewFocusBack'], { document: { body: {} } });
/** The ends of a fitted slide `size` px long on a `length` px line (as phoneSlideView.ends() gives them). */
const endsOf = (length, size) => { const from = (length - size) / 2; return { length, from, to: from + size, zone: Math.max(64, size / 4), guard: 24 }; };

test('slideViewArrowAlong: a 390x844 phone turned (75 px margins): each chevron in the middle of its margin, never on the slide', () => {
  const ends = endsOf(844, 693.3);
  assert.ok(Math.abs(slideViewArrowAlong(true, ends, Infinity) - ends.from / 2) < 0.01);
  assert.ok(Math.abs(slideViewArrowAlong(false, ends, Infinity) - (ends.to + 844) / 2) < 0.01);
  assert.ok(slideViewArrowAlong(false, ends, Infinity) - 20 > ends.to, 'the on chevron (40 px) clears the slide');
});

test('slideViewArrowAlong: while the hint sits at the foot the on chevron stays in the margin above it; with less than 40 px left it goes back to the end zone', () => {
  const ends = endsOf(844, 693.3);
  assert.ok(Math.abs(slideViewArrowAlong(false, ends, 813) - (ends.to + 813) / 2) < 0.01);
  const zone = slideViewArrowAlong(false, ends, 790);
  assert.ok(zone < ends.to && zone > ends.to - ends.zone);
});

test('slideViewArrowAlong: small margins (320x640 turned, 35 px) keep the chevrons in the end zones, inside the system\'s edge strips', () => {
  const ends = endsOf(640, 568.9);
  const back = slideViewArrowAlong(true, ends, Infinity), on = slideViewArrowAlong(false, ends, Infinity);
  assert.ok(back > ends.from && back < ends.from + ends.zone);
  assert.ok(on < ends.to && on > ends.to - ends.zone);
});

test('slideViewFocusBack: the first part that is on the page and seen; a hidden one (the words after the phone turned) or an inert one is passed over', () => {
  const part = (name, seen = true, inert = false) => ({ name, isConnected: true, getClientRects: () => (seen ? [1] : []), closest: () => (inert ? {} : null) });
  const words = part('words', false), stage = part('stage'), next = part('next');
  assert.equal(slideViewFocusBack([null, words, stage, next]).name, 'stage');
  assert.equal(slideViewFocusBack([part('inert', true, true), next]).name, 'next');
  assert.equal(slideViewFocusBack([part('menu'), stage]).name, 'menu');
  assert.equal(slideViewFocusBack([words]), null);
});
