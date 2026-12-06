// Read aloud and spoken narration (src/js/16c-read-aloud.js): sentences, voice choice, the spoken script; the eyedropper's colour (13-colour-picker.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const h = load(['captionBase', 'speechSentences', 'pickSpeechVoice', 'speechScript', 'narrationFromNotes', 'eyeDropperHex']);

test('sentences: split after . ! ? and at line ends, with their place in the text', () => {
  const text = 'Hello there. Is 3.5 a lot?\nYes!  Next one…';
  const parts = plain(h.speechSentences(text));
  assert.deepEqual(parts.map(part => part.text), ['Hello there.', 'Is 3.5 a lot?', 'Yes!', 'Next one…']);
  parts.forEach(part => assert.equal(text.slice(part.start, part.end), part.text));
});
test('sentences: quotes stay with their sentence, empty text gives none', () => {
  assert.deepEqual(plain(h.speechSentences('He said "go." Then left.')).map(part => part.text), ['He said "go."', 'Then left.']);
  assert.deepEqual(plain(h.speechSentences('   ')), []);
  assert.deepEqual(plain(h.speechSentences(null)), []);
});
test('sentences: a long one is split after a comma, else at a space', () => {
  const long = 'word '.repeat(15) + 'end, ' + 'more '.repeat(30) + 'stop.';
  const parts = plain(h.speechSentences(long, 120));
  assert.ok(parts.length >= 2);
  parts.forEach(part => { assert.ok(part.text.length <= 120); assert.equal(long.slice(part.start, part.end), part.text); });
  assert.ok(parts.some(part => part.text.endsWith('end,')));
});

const VOICES = [
  { name: 'Online Nl', lang: 'nl-NL', localService: false, default: false },
  { name: 'Frank', lang: 'nl-BE', localService: true, default: false },
  { name: 'Xander', lang: 'nl_NL', localService: true, default: false },
  { name: 'Zira', lang: 'en-US', localService: true, default: true },
  { name: 'Amelie', lang: 'fr-FR', localService: false, default: false },
];
test('voice: on this device first, then the same region', () => {
  assert.equal(h.pickSpeechVoice(VOICES, 'nl').name, 'Frank');
  assert.equal(h.pickSpeechVoice(VOICES, 'nl-NL').name, 'Xander');
  assert.equal(h.pickSpeechVoice(VOICES, 'nl-BE').name, 'Frank');
  assert.equal(h.pickSpeechVoice(VOICES, 'EN').name, 'Zira');
});
test('voice: an online one when it is the only one; none for an unknown language', () => {
  assert.equal(h.pickSpeechVoice(VOICES, 'fr-BE').name, 'Amelie');
  assert.equal(h.pickSpeechVoice(VOICES, 'de'), null);
  assert.equal(h.pickSpeechVoice([], 'en'), null);
});
test('voice: the chosen one when it speaks the language', () => {
  assert.equal(h.pickSpeechVoice(VOICES, 'nl', 'Online Nl').name, 'Online Nl');
  assert.equal(h.pickSpeechVoice(VOICES, 'nl', 'Zira').name, 'Frank');   // (an English voice is not chosen for Dutch)
  assert.equal(h.pickSpeechVoice(VOICES, 'nl', 'Gone').name, 'Frank');
});
test('voice: offline, an online voice is never chosen (also not the chosen one)', () => {
  assert.equal(h.pickSpeechVoice(VOICES, 'nl', 'Online Nl', true).name, 'Frank');
  assert.equal(h.pickSpeechVoice(VOICES, 'fr-BE', '', true), null);
});

test('spoken script: @N lines show their click step, later lines keep it', () => {
  const script = plain(h.speechScript('Intro words. Second.\n@1 First point.\nStill one.\n@3 Third point.', 2));
  assert.deepEqual(script, [
    { text: 'Intro words.', step: 0 }, { text: 'Second.', step: 0 },
    { text: 'First point.', step: 1 }, { text: 'Still one.', step: 1 },
    { text: 'Third point.', step: 2 },   // (no more steps than the slide has)
  ]);
});
test('spoken script: without marks the click steps are spread over the sentences', () => {
  const script = plain(h.speechScript('One. Two. Three. Four.', 1));
  assert.deepEqual(script.map(item => item.step), [0, 0, 1, 1]);
  assert.deepEqual(plain(h.speechScript('Only.', 0)), [{ text: 'Only.', step: 0 }]);
});
test('narration from notes: one line each, @N for a click step, empty notes dropped', () => {
  assert.equal(h.narrationFromNotes([{ text: ' Hello\n world ', step: 0 }, { text: '', step: 1 }, { text: 'Point two', step: 2 }]), 'Hello world\n@2 Point two');
  assert.equal(h.narrationFromNotes([]), '');
});

test('eyedropper colour: hex, short hex and rgb() become #rrggbb', () => {
  assert.equal(h.eyeDropperHex('#AABBCC'), '#aabbcc');
  assert.equal(h.eyeDropperHex('#abc'), '#aabbcc');
  assert.equal(h.eyeDropperHex('rgb(255, 0, 16)'), '#ff0010');
  assert.equal(h.eyeDropperHex('rgba(1 2 3 / 1)'), '#010203');
  assert.equal(h.eyeDropperHex('red'), '');
  assert.equal(h.eyeDropperHex(undefined), '');
});
