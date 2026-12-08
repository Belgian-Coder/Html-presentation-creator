// Unit tests of booth mode and its kiosk (16-booth-captions.js): the keys a visitor may use, the wait before each step, a stuck clip.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const KEYS = { next: ['ArrowRight', 'PageDown', ' ', 'Enter'], back: ['ArrowLeft', 'PageUp', 'Backspace'], first: ['Home'], last: ['End', 'code:F13'] };
const b = load(['kioskKeyAllowed', 'boothDelaySeconds', 'boothKeepsWaiting']);
const key = (k, more = {}) => Object.assign({ key: k, code: '', ctrlKey: false, altKey: false, metaKey: false }, more);

test('kioskKeyAllowed: the slides\' own keys, Tab, Shift and Esc; never tools, windows or commands', () => {
  for (const k of ['ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp', ' ', 'Home', 'End', 'Tab', 'Escape', 'Shift']) assert.equal(b.kioskKeyAllowed(key(k), KEYS), true, k);
  for (const k of ['b', 'B', '.', 'w', 'k', 'd', 'h', 'z', 'l', 'n', 'r', 'v', 'e', 'p', 's', '?', 'f', 'F5', 'x', 'Control']) assert.equal(b.kioskKeyAllowed(key(k), KEYS), false, k);
  assert.equal(b.kioskKeyAllowed(key('s', { ctrlKey: true }), KEYS), false);
  assert.equal(b.kioskKeyAllowed(key('ArrowRight', { altKey: true }), KEYS), false);
  assert.equal(b.kioskKeyAllowed(key('Unidentified', { code: 'F13' }), KEYS), true);   // (a learned clicker key by its code)
});

test('boothDelaySeconds: data-advance of the slide wins, else the booth time; narration and clips', () => {
  const base = { advance: 0, narration: 0, clicksLeft: 1, slideSeconds: 20, stepSeconds: 4, waiting: false };
  assert.equal(b.boothDelaySeconds(base), 20);
  assert.equal(b.boothDelaySeconds({ ...base, clicksLeft: 3 }), 4);
  assert.equal(b.boothDelaySeconds({ ...base, advance: 8 }), 8);
  assert.equal(b.boothDelaySeconds({ ...base, advance: 8, clicksLeft: 3 }), 8);
  assert.equal(b.boothDelaySeconds({ ...base, narration: 31 }), 31);
  assert.equal(b.boothDelaySeconds({ ...base, advance: 8, narration: 12 }), 12);
  assert.equal(b.boothDelaySeconds({ ...base, waiting: true }), 1);
});

test('boothKeepsWaiting: a clip whose time stands still, or that takes too long, is not waited for', () => {
  const stuck = {};
  const answers = [];
  for (let tick = 0; tick < 12; tick++) answers.push(b.boothKeepsWaiting(stuck, 5, 10, 100));
  assert.equal(answers.indexOf(false), 10);   // (the first tick sets the time; ten still ticks later it gives up)
  const moving = {};
  for (let tick = 0; tick < 30; tick++) assert.equal(b.boothKeepsWaiting(moving, tick, 10, 100), true);
  const long = {};
  let last = true;
  for (let tick = 0; tick < 41; tick++) last = b.boothKeepsWaiting(long, tick, 10, 40);
  assert.equal(last, false);
});

test('holdBehind and releaseBehind: only the slides\' siblings that work are held, and the same ones are released', () => {
  const box = { inert: false }, a = { inert: false }, already = { inert: true };
  const h = load(['holdBehind', 'releaseBehind'], { deck: { children: [a, box, already] } });
  const held = h.holdBehind(box);
  assert.deepEqual([held.length, held[0] === a], [1, true]);
  assert.equal(a.inert, true);
  assert.equal(box.inert, false);
  h.releaseBehind(held);
  assert.equal(a.inert, false);
  assert.equal(already.inert, true);   // (it was not ours to release)
  h.releaseBehind(null);
});

test('languageNameInInterface: the name in the interface language, the deck\'s name for an unknown code', () => {
  const stubs = { interfaceLanguage: () => 'nl', deckLanguages: { nameOf: code => 'deck-' + code }, languageInText: name => name };
  const l = load(['languageNameInInterface'], { ...stubs, Intl });
  assert.equal(l.languageNameInInterface('en-GB'), 'Engels');
  assert.equal(l.languageNameInInterface('qqq'), 'deck-qqq');
  assert.equal(l.languageNameInInterface(''), 'deck-');
});
