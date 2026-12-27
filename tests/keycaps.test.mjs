// Unit tests of the keycaps (keycapsHtml, keyWords): a written shortcut shown as <kbd> keys, named for this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, englishUi } from './helpers.mjs';

const names = ['IS_MAC', 'MAC_KEYS', 'KEY_NAME', 'KEYCAPS', 'keyWords', 'keycapsHtml', 'escapeHtml'];
const caps = (text, platform) => load(names, { navigator: { platform } }).keycapsHtml(text).replace(/<kbd>/g, '[').replace(/<\/kbd>/g, ']');
const keyNames = ['IS_MAC', 'KEYS', 'KEY_NAMES', 'KEY_WORDS', 'keyLabel', 'keyRowHtml', 'escapeHtml'];

test('a combination is one keycap per key', () => {
  assert.equal(caps('Ctrl+Shift+S', 'Win32'), '[Ctrl][Shift][S]');
  assert.equal(caps('Page Up / Page Down', 'Win32'), '[Page Up] / [Page Down]');
});

test('words between the keys stay words', () => {
  assert.equal(caps('Shift+click', 'Win32'), '[Shift]+click');
  assert.equal(caps('Double-click an empty spot', 'Win32'), 'Double-click an empty spot');
  assert.equal(caps('Ctrl+K (or /)', 'Win32'), '[Ctrl][K] (or /)');
});

test('a Mac names Ctrl, Alt and Shift with their symbols', () => {
  assert.equal(caps('Ctrl+Shift+S', 'MacIntel'), '[\u2318][\u21e7][S]');
  assert.equal(load(names, { navigator: { platform: 'MacIntel' } }).keyWords('Ctrl+drag for a copy'), '\u2318+drag for a copy');
});

test('B194: the laser pointer key list shows Ctrl and Ctrl+L on a Mac too', () => {
  for (const platform of ['MacIntel', 'Win32']) {
    const context = load(keyNames, { navigator: { platform }, ui: englishUi });
    assert.deepEqual(plain(context.KEYS.laser.map(context.keyLabel)), ['Ctrl', 'Ctrl+L'], platform);
    const row = context.keyRowHtml('laser');
    assert.match(row, /<kbd>Ctrl<\/kbd><kbd>Ctrl\+L<\/kbd>/, platform);
    assert.doesNotMatch(row, /\u2318|Cmd/, platform);
  }
});
