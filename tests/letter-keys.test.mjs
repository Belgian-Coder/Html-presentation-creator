// Unit tests of isLetterKey: which keys Settings › Letter keys off ignores (WCAG 2.1.4, round 169).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { isLetterKey } = load(['isLetterKey']);
const key = (key, extra = {}) => Object.assign({ key, code: '', ctrlKey: false, altKey: false, metaKey: false }, extra);

test('one letter, number or sign is a letter key', () => {
  ['b', 'B', 's', '9', '.', '?', '/'].forEach(k => assert.equal(isLetterKey(key(k), []), true, k));
});

test('named keys and Space are not', () => {
  ['ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp', ' ', 'Enter', 'Escape', 'Home', 'End', 'F5'].forEach(k => assert.equal(isLetterKey(key(k), []), false, k));
});

test('a key with Ctrl, Alt or Meta is not', () => {
  assert.equal(isLetterKey(key('k', { ctrlKey: true }), []), false);
  assert.equal(isLetterKey(key('k', { altKey: true }), []), false);
  assert.equal(isLetterKey(key('k', { metaKey: true }), []), false);
});

test('a key a clicker learned still works', () => {
  assert.equal(isLetterKey(key('b'), ['b']), false);
  assert.equal(isLetterKey(key('x', { code: 'KeyX' }), ['code:KeyX']), false);
  assert.equal(isLetterKey(key('b'), ['n']), true);
});
