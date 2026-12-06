// Unit tests of round 172's live keys: the digit a key types for "type a slide number, then Enter" (typedDigit, AZERTY too),
// the localized modifier names on keycaps (keyLabel), and a break slide's planned time (plannedSeconds).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { typedDigit } = load(['typedDigit', 'KEYS']);
const press = (key, code = '', extra = {}) => Object.assign({ key, code, shiftKey: false }, extra);

test('typedDigit: a digit by its key, with or without Shift', () => {
  assert.equal(typedDigit(press('7', 'Digit7')), '7');
  assert.equal(typedDigit(press('7', 'Digit7', { shiftKey: true })), '7');   // (AZERTY: Shift+& is 1)
  assert.equal(typedDigit(press('3', 'Numpad3')), '3');
});

test('typedDigit: the AZERTY digit row without Shift by its code', () => {
  const row = { Digit1: '&', Digit2: 'é', Digit3: '"', Digit4: "'", Digit5: '(', Digit7: 'è', Digit9: 'ç', Digit0: 'à' };
  Object.entries(row).forEach(([code, key]) => assert.equal(typedDigit(press(key, code)), code.slice(5), code));
  assert.equal(typedDigit(press('!', 'Digit1', { shiftKey: true })), '1');   // (QWERTY Shift+1)
});

test('typedDigit: a sign that is a key of the talk, a keypad without Num Lock and letters are no digit', () => {
  assert.equal(typedDigit(press('-', 'Digit6')), '');   // (French AZERTY: - makes the spotlight smaller)
  assert.equal(typedDigit(press('_', 'Digit8')), '');
  assert.equal(typedDigit(press('End', 'Numpad1')), '');
  assert.equal(typedDigit(press('a', 'KeyQ')), '');
  assert.equal(typedDigit(press('Enter', 'Enter')), '');
});

test('keyLabel: Shift and Esc in the interface language, part by part', () => {
  const words = { 'key.shift': 'Maj', 'key.esc': 'Échap', 'key.ctrl': 'Ctrl', 'key.space': 'Espace' };
  const { keyLabel } = load(['KEY_NAMES', 'KEY_WORDS', 'keyLabel'], { ui: key => words[key] || key });
  assert.equal(keyLabel('Shift+H'), 'Maj+H');
  assert.equal(keyLabel('Shift+C'), 'Maj+C');
  assert.equal(keyLabel('Escape'), 'Échap');
  assert.equal(keyLabel('+'), '+');
  assert.equal(keyLabel('h'), 'H');
});

test('plannedSeconds: a break slide plans its minutes, another slide its data-estimate', () => {
  const { plannedSeconds } = load(['timerSecondsOf', 'plannedSeconds']);
  const slide = (attributes, minutes) => ({ getAttribute: key => attributes[key] ?? null, querySelector: () => (minutes == null ? null : { getAttribute: () => String(minutes) }) });
  assert.equal(plannedSeconds(slide({ 'data-estimate': '0' }, 10)), 600);
  assert.equal(plannedSeconds(slide({ 'data-estimate': '0' }, 2.5)), 150);
  assert.equal(plannedSeconds(slide({ 'data-estimate': '45' })), 45);
  assert.equal(plannedSeconds(slide({})), 0);
});
