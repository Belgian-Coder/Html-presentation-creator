// Live captions (src/js/16-caption-helpers.js): on-device or server speech recognition (captionMode), translation languages, caption lines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const h = load(['captionBase', 'captionDefaultLanguage', 'captionLocales', 'bestCaptionLocale', 'captionTargetChoices', 'captionTargets', 'mergeCaptionWords', 'captionPaused', 'captionLines', 'captionMode', 'captionStatusKey', 'captionNetKind']);
/** Runs events through captionMode from `state`; returns every step's { mode, restart, notice } and the last state. */
function run(state, events) {
  const steps = [];
  for (const event of events) { state = h.captionMode(state, event, 3); steps.push({ mode: state.mode, restart: state.restart, notice: state.notice }); }
  return { steps, state };
}
const OFF = { mode: 'off', online: true, local: 'unsupported', serverFailed: false, quickEnds: 0 };

test('start: on this computer first when the language is downloaded, also online', () => {
  const { steps } = run({ ...OFF, local: 'available' }, [{ type: 'start', online: true }]);
  assert.deepEqual(plain(steps[0]), { mode: 'on-device', restart: true, notice: '' });
});
test('start online without the download: server, and the download is suggested', () => {
  const { steps } = run({ ...OFF, local: 'downloadable' }, [{ type: 'start', online: true }]);
  assert.deepEqual(plain(steps[0]), { mode: 'server', restart: true, notice: 'can-download' });
});
test('start offline: on-device when downloaded, else waiting with the right message', () => {
  assert.equal(run({ ...OFF, local: 'available' }, [{ type: 'start', online: false }]).state.mode, 'on-device');
  const notInstalled = run({ ...OFF, local: 'downloadable' }, [{ type: 'start', online: false }]).steps[0];
  assert.deepEqual(plain(notInstalled), { mode: 'none', restart: false, notice: 'not-installed' });
  assert.equal(run({ ...OFF, local: 'unsupported' }, [{ type: 'start', online: false }]).steps[0].notice, 'no-offline');
});
test('connection drops mid-talk: server moves to on-device at once; back online it stays (no flapping)', () => {
  const { steps } = run({ ...OFF, local: 'available', mode: 'server' }, [{ type: 'offline' }, { type: 'online' }, { type: 'end', quick: false }]);
  assert.deepEqual(plain(steps[0]), { mode: 'on-device', restart: true, notice: 'switched' });
  assert.deepEqual(plain(steps[1]), { mode: 'on-device', restart: false, notice: '' });
  assert.equal(steps[2].mode, 'on-device');
});
test('network error of the server: on-device when downloaded, else waiting', () => {
  assert.equal(run({ ...OFF, local: 'available', mode: 'server' }, [{ type: 'error', code: 'network' }]).state.mode, 'on-device');
  const waiting = run({ ...OFF, local: 'downloadable', mode: 'server' }, [{ type: 'error', code: 'network' }]);
  assert.deepEqual(plain(waiting.steps[0]), { mode: 'none', restart: false, notice: 'no-internet' });
  assert.equal(run(waiting.state, [{ type: 'online' }]).steps[0].mode, 'server');   // (tried again later)
});
test('server refused (service-not-allowed) is not used again when the connection returns', () => {
  const { state } = run({ ...OFF, local: 'unavailable', mode: 'server' }, [{ type: 'error', code: 'service-not-allowed' }, { type: 'offline' }, { type: 'online' }]);
  assert.equal(state.mode, 'none');
});
test('repeated stops without words: the server counts as failing', () => {
  const { steps } = run({ ...OFF, local: 'available', mode: 'server' }, [{ type: 'end', quick: true }, { type: 'end', quick: true }, { type: 'end', quick: true }]);
  assert.deepEqual(steps.map(step => step.mode), ['server', 'server', 'on-device']);
  const words = run({ ...OFF, mode: 'server' }, [{ type: 'end', quick: true }, { type: 'end', quick: true }, { type: 'result' }, { type: 'end', quick: true }]);
  assert.equal(words.state.mode, 'server');
});
test('language not installed: a download while waiting starts on this computer', () => {
  const { steps } = run({ ...OFF, local: 'downloadable' }, [{ type: 'start', online: false }, { type: 'local', local: 'downloading' }, { type: 'local', local: 'available' }]);
  assert.deepEqual(steps.map(step => step.mode), ['none', 'none', 'on-device']);
  assert.equal(steps[2].restart, true);
});
test('on-device fails: the server takes over when online; the microphone refused stops', () => {
  assert.deepEqual(plain(run({ ...OFF, local: 'available', mode: 'on-device' }, [{ type: 'error', code: 'language-not-supported' }]).steps[0]), { mode: 'server', restart: true, notice: 'local-failed' });
  assert.deepEqual(plain(run({ ...OFF, local: 'available', mode: 'on-device' }, [{ type: 'error', code: 'not-allowed' }]).steps[0]), { mode: 'off', restart: false, notice: 'no-microphone' });
});
test('browser without support: today\'s behaviour (server online), status says it needs internet', () => {
  const { state } = run(OFF, [{ type: 'start', online: true }]);
  assert.equal(state.mode, 'server');
  assert.equal(h.captionStatusKey({ ...OFF }), 'captions.state.needsInternet');
  assert.equal(h.captionStatusKey({ ...OFF, mode: 'on-device', online: false }), 'captions.state.offline');
  assert.equal(h.captionStatusKey({ ...OFF, local: 'available' }), 'captions.state.ready');
});
test('the Needs internet mark: none on this computer, first download, else always', () => {
  assert.equal(h.captionNetKind({ ...OFF, local: 'available' }), '');
  assert.equal(h.captionNetKind({ ...OFF, mode: 'on-device', local: 'downloadable' }), '');
  assert.equal(h.captionNetKind({ ...OFF, local: 'downloadable' }), 'first');
  assert.equal(h.captionNetKind({ ...OFF, mode: 'server', local: 'downloading' }), 'first');
  assert.equal(h.captionNetKind({ ...OFF }), 'always');
  assert.equal(h.captionNetKind({ ...OFF, mode: 'server', local: 'blocked' }), 'always');
});

test('locales to try and the best one', () => {
  assert.deepEqual(plain(h.captionLocales('nl-BE')), ['nl-BE', 'nl-NL']);
  assert.deepEqual(plain(h.bestCaptionLocale([{ locale: 'nl-BE', state: 'unavailable' }, { locale: 'nl-NL', state: 'downloadable' }])), { locale: 'nl-NL', state: 'downloadable' });
  assert.equal(h.bestCaptionLocale([{ locale: 'x', state: 'unavailable' }]), null);
});
test('language pairing: nl, fr, en and the deck languages, never the one spoken, at most two', () => {
  assert.deepEqual(plain(h.captionTargetChoices('nl-BE', ['nl', 'de'])), ['fr', 'en', 'de']);
  assert.deepEqual(plain(h.captionTargets('fr-BE', ['fr', 'nl', 'nl', 'en', 'de'], ['nl', 'en', 'de'])), ['nl', 'en']);
  assert.deepEqual(plain(h.captionTargets('en-US', 'nl', ['nl'])), []);
});
test('line merging: words kept, tail shown, lines labelled and filtered', () => {
  assert.equal(h.mergeCaptionWords('a b c', ' d  e ', 3), 'c d e');
  assert.equal(h.mergeCaptionWords('', '', 3), '');
  const lines = [{ lang: 'fr', text: 'bonjour' }, { lang: 'en', text: '' }, { lang: 'en', text: 'hello' }];
  assert.deepEqual(plain(h.captionLines('hallo', 'nl', lines, '')).map(line => line.lang), ['nl', 'fr', 'en']);
  assert.deepEqual(plain(h.captionLines('hallo', 'nl', lines, 'fr')), [{ lang: 'fr', text: 'bonjour', original: false }]);
  assert.deepEqual(plain(h.captionLines('hallo', 'nl', lines, 'de')).map(line => line.lang), ['nl']);
  assert.deepEqual(plain(h.captionLines('', 'nl', lines, '')), []);
});

test('captionLines: translated keeps every translation without the original, else the original', () => {
  const lines = [{ lang: 'fr', text: 'bonjour' }, { lang: 'en', text: 'hello' }];
  assert.deepEqual(plain(h.captionLines('hallo', 'nl', lines, 'translated')).map(line => line.lang), ['fr', 'en']);
  assert.deepEqual(plain(h.captionLines('hallo', 'nl', [], 'translated')).map(line => line.lang), ['nl']);
});

test('captionPaused: a new line after a pause longer than the gap, and for the first words', () => {
  assert.equal(h.captionPaused(0, 5000, 1800), true);
  assert.equal(h.captionPaused(1000, 2500, 1800), false);
  assert.equal(h.captionPaused(1000, 3000, 1800), true);
});

test('captionDefaultLanguage: the language of the slides, else the first', () => {
  const languages = [{ code: 'en-US' }, { code: 'nl-BE' }, { code: 'fr-BE' }];
  assert.equal(h.captionDefaultLanguage(languages, 'fr'), 'fr-BE');
  assert.equal(h.captionDefaultLanguage(languages, 'nl-NL'), 'nl-BE');
  assert.equal(h.captionDefaultLanguage(languages, 'de'), 'en-US');
  assert.equal(h.captionDefaultLanguage(languages, ''), 'en-US');
});
