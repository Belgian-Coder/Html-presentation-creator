// Unit tests of the on-device AI helpers (17-editor-ai.js): availability words, browser names, create() options, streamed chunks, text in pieces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ai = load(['aiAvailabilityState', 'aiUsableState', 'aiBrowserOf', 'aiBaseLanguage', 'aiOptionsFor', 'aiJoinChunk', 'aiChunks']);

test('aiAvailabilityState: the four words of the spec, the older names, anything else unavailable', () => {
  for (const word of ['available', 'downloadable', 'downloading', 'unavailable']) assert.equal(ai.aiAvailabilityState(word), word);
  assert.equal(ai.aiAvailabilityState('readily'), 'available');
  assert.equal(ai.aiAvailabilityState('after-download'), 'downloadable');
  assert.equal(ai.aiAvailabilityState('no'), 'unavailable');
  assert.equal(ai.aiAvailabilityState(undefined), 'unavailable');
  assert.equal(ai.aiAvailabilityState(' Available '), 'available');
  assert.equal(ai.aiUsableState('downloading'), true);
  assert.equal(ai.aiUsableState('unavailable'), false);
  assert.equal(ai.aiUsableState('missing'), false);
});

test('aiBrowserOf: Edge before Chrome, the major version, phones', () => {
  const edge = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.3000.1';
  const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36';
  const android = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36';
  assert.deepEqual(plain(ai.aiBrowserOf(edge)), { name: 'Edge', version: '158', mobile: false });
  assert.deepEqual(plain(ai.aiBrowserOf(chrome)), { name: 'Chrome', version: '148', mobile: false });
  assert.equal(ai.aiBrowserOf(android).mobile, true);
  assert.equal(ai.aiBrowserOf('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0').name, 'Firefox');
  assert.equal(ai.aiBrowserOf('').name, '');
});

test('aiBaseLanguage: region and case dropped, empty is English', () => {
  assert.equal(ai.aiBaseLanguage('nl-BE'), 'nl');
  assert.equal(ai.aiBaseLanguage('FR_ca'), 'fr');
  assert.equal(ai.aiBaseLanguage(''), 'en');
});

test('aiOptionsFor: each API gets its own option names', () => {
  assert.deepEqual(plain(ai.aiOptionsFor('prompt', 'nl', { image: true })), {
    expectedInputs: [{ type: 'text', languages: ['nl', 'en'] }, { type: 'image' }], expectedOutputs: [{ type: 'text', languages: ['nl'] }] });
  assert.deepEqual(plain(ai.aiOptionsFor('prompt', 'en')), { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] });
  assert.deepEqual(plain(ai.aiOptionsFor('rewriter', 'fr-BE', { tone: 'more-formal', context: 'A slide' })), {
    expectedInputLanguages: ['fr'], expectedContextLanguages: ['fr', 'en'], outputLanguage: 'fr', tone: 'more-formal', length: 'as-is', format: 'plain-text', sharedContext: 'A slide' });
  assert.equal(ai.aiOptionsFor('summarizer', 'en', { type: 'headline' }).type, 'headline');
  assert.equal(ai.aiOptionsFor('writer', 'en').tone, 'neutral');
  assert.deepEqual(plain(ai.aiOptionsFor('translator', 'nl', { source: 'nl', target: 'fr-FR' })), { sourceLanguage: 'nl', targetLanguage: 'fr' });
  assert.deepEqual(plain(ai.aiOptionsFor('proofreader', 'nl')), { expectedInputLanguages: ['nl'], includeCorrectionTypes: true, includeCorrectionExplanations: true, correctionExplanationLanguage: 'nl' });
  assert.deepEqual(plain(ai.aiOptionsFor('detector', 'en')), {});
});

test('aiJoinChunk: new parts are added, a chunk that repeats the text so far replaces it', () => {
  let text = '';
  for (const chunk of ['Hello', ' wor', 'ld']) text = ai.aiJoinChunk(text, chunk);
  assert.equal(text, 'Hello world');
  text = '';
  for (const chunk of ['Hello', 'Hello wor', 'Hello world']) text = ai.aiJoinChunk(text, chunk);
  assert.equal(text, 'Hello world');
  assert.equal(ai.aiJoinChunk('a', null), 'a');
});

test('aiChunks: pieces cut between lines, never longer than the maximum', () => {
  const pieces = ai.aiChunks('one two\n\nthree four five\nsix', 12);
  assert.deepEqual(plain(pieces), ['one two', 'three four', 'five\nsix']);
  const long = ai.aiChunks('word '.repeat(50), 40);
  assert.ok(long.every(piece => piece.length <= 40));
  assert.equal(long.join(' ').split(' ').length, 50);
  assert.deepEqual(plain(ai.aiChunks('', 10)), []);
});
