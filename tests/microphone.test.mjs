// The microphone choice (src/js/16-caption-helpers.js): pick by name, fall back to the default, notes, constraints, track support.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const h = load(['micLabelKey', 'micInputs', 'pickMicrophone', 'microphoneNote', 'microphoneConstraints', 'speechTakesTrack']);
const devices = [
  { kind: 'audioinput', deviceId: 'default', label: 'Default - Microphone (2- Insta360 Mic Pro)' },
  { kind: 'audioinput', deviceId: 'communications', label: 'Communications - Microphone Array (Realtek)' },
  { kind: 'audioinput', deviceId: 'a1', label: 'Microphone (2- Insta360 Mic Pro)' },
  { kind: 'audioinput', deviceId: 'b2', label: 'Microphone Array (Realtek(R) Audio)' },
  { kind: 'audiooutput', deviceId: 'c3', label: 'Speakers' },
];

test('inputs: only real audio inputs, without the default and communications stand-ins', () => {
  assert.deepEqual(plain(h.micInputs(devices)).map(input => input.deviceId), ['a1', 'b2']);
  assert.deepEqual(plain(h.micInputs(null)), []);
});
test('label key: no Default prefix, no port number, no USB id, any case', () => {
  assert.equal(h.micLabelKey('Default - Microphone (2- Insta360 Mic Pro)'), 'microphone (insta360 mic pro)');
  assert.equal(h.micLabelKey('Microphone (3- Insta360 Mic Pro)'), h.micLabelKey('microphone (Insta360 Mic Pro)'));
  assert.equal(h.micLabelKey('Insta360 Mic Pro (2e1a:0001)'), 'insta360 mic pro');
});
test('pick: by name first (a new id or port still matches), then by id', () => {
  const inputs = h.micInputs(devices);
  const byName = h.pickMicrophone(inputs, { label: 'Microphone (4- Insta360 Mic Pro)', id: 'old' });
  assert.equal(byName.state, 'chosen');
  assert.equal(byName.device.deviceId, 'a1');
  const byId = h.pickMicrophone([{ deviceId: 'b2', label: '' }], { label: 'Something', id: 'b2' });
  assert.equal(byId.state, 'chosen');
});
test('pick: nothing chosen is the default; a chosen one that is gone falls back (missing); hidden names are unknown', () => {
  const inputs = h.micInputs(devices);
  assert.deepEqual(plain(h.pickMicrophone(inputs, null)), { device: null, state: 'default' });
  assert.deepEqual(plain(h.pickMicrophone(inputs, { label: 'USB Headset', id: 'zz' })), { device: null, state: 'missing' });
  assert.deepEqual(plain(h.pickMicrophone([], { label: 'USB Headset', id: 'zz' })), { device: null, state: 'missing' });
  assert.deepEqual(plain(h.pickMicrophone([{ deviceId: 'x', label: '' }], { label: 'USB Headset', id: 'zz' })), { device: null, state: 'unknown' });
});
test('notes: lost mid-talk, back when it returns, missing at the start, quiet otherwise', () => {
  assert.equal(h.microphoneNote('chosen', 'missing'), 'lost');
  assert.equal(h.microphoneNote('missing', 'chosen'), 'back');
  assert.equal(h.microphoneNote('', 'missing'), 'missing');
  assert.equal(h.microphoneNote('missing', 'missing'), '');
  assert.equal(h.microphoneNote('', 'chosen'), '');
  assert.equal(h.microphoneNote('chosen', 'default'), '');
});
test('constraints: voice settings; the device exact or as a wish; none for the default', () => {
  assert.deepEqual(plain(h.microphoneConstraints('a1')), { audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true, deviceId: { exact: 'a1' } } });
  assert.deepEqual(plain(h.microphoneConstraints('a1', false)).audio.deviceId, { ideal: 'a1' });
  assert.equal('deviceId' in h.microphoneConstraints('').audio, false);
});
test('track support: processLocally, or Chrome and Edge 135+', () => {
  assert.equal(h.speechTakesTrack({ processLocally: true }), true);
  assert.equal(h.speechTakesTrack({ brands: [{ brand: 'Not.A/Brand', version: '99' }, { brand: 'Chromium', version: '136' }] }), true);
  assert.equal(h.speechTakesTrack({ brands: [{ brand: 'Microsoft Edge', version: '120' }] }), false);
  assert.equal(h.speechTakesTrack({}), false);
  assert.equal(h.speechTakesTrack(null), false);
});
