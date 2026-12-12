// Live captions (src/js/16-caption-helpers.js): on-device or server speech recognition (captionMode), translation languages, caption lines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const h = load(['captionBase', 'captionDefaultLanguage', 'modelLanguageTag', 'captionLocales', 'bestCaptionLocale', 'captionTargetChoices', 'captionTargets', 'mergeCaptionWords', 'captionRoll', 'captionWordsKept', 'captionSegments', 'captionPaused', 'captionLines', 'captionPairLines', 'captionView', 'captionSpot', 'CAPTION_SCALES', 'captionSizeOf', 'captionSizeStep', 'captionBlockedNotice', 'captionModeError', 'captionOfflineNotice', 'captionModeStart', 'captionModeEnd', 'captionMode', 'captionStatusKey', 'captionNetKind', 'captionRetryMs', 'downloadFailure', 'downloadStep', 'downloadNoteKey', 'downloadNeedsRetry']);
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
  assert.deepEqual(plain(waiting.steps[0]), { mode: 'none', restart: false, notice: 'server-blocked-download' });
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
test('on-device fails: it stays on this computer (never the server), only Try again restarts it; the microphone refused stops', () => {
  const failed = run({ ...OFF, local: 'available', mode: 'on-device' }, [{ type: 'error', code: 'language-not-supported' }]);
  assert.deepEqual(plain(failed.steps[0]), { mode: 'none', restart: false, notice: 'local-failed' });
  const later = run(failed.state, [{ type: 'online' }, { type: 'offline' }, { type: 'online' }, { type: 'retry' }, { type: 'end', quick: true }]);
  assert.deepEqual(later.steps.map(step => step.mode), ['none', 'none', 'none', 'none', 'none']);
  assert.ok(later.steps.every(step => !step.restart));
  assert.equal(h.captionStatusKey(failed.state), 'captions.state.deviceFailed');
  const again = run(failed.state, [{ type: 'retryDevice' }]);
  assert.deepEqual(plain(again.steps[0]), { mode: 'on-device', restart: true, notice: '' });
  assert.equal(run(failed.state, [{ type: 'start', online: true, local: 'unavailable' }]).state.deviceFailed, false);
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
  assert.deepEqual(plain(h.captionLocales('nl-BE')), ['nl-BE', 'nl-NL', 'nl']);
  assert.deepEqual(plain(h.captionLocales('nl_be')), ['nl-BE', 'nl-NL', 'nl'], 'written the usual way first');
  assert.deepEqual(plain(h.captionLocales('FR')), ['fr', 'fr-FR', 'fr-BE', 'fr-CA', 'fr-CH']);
  assert.deepEqual(plain(h.captionLocales('pt-br')), ['pt-BR', 'pt']);
  assert.deepEqual(plain(h.bestCaptionLocale([{ locale: 'nl-BE', state: 'unavailable' }, { locale: 'nl-NL', state: 'downloadable' }])), { locale: 'nl-NL', state: 'downloadable' });
  assert.deepEqual(plain(h.bestCaptionLocale([{ locale: 'nl-BE', state: 'unknown' }, { locale: 'nl-NL', state: 'unavailable' }])), { locale: 'nl-BE', state: 'unknown' }, 'no clear answer: still worth a try');
  assert.equal(h.bestCaptionLocale([{ locale: 'nl-NL', state: 'unknown' }, { locale: 'nl', state: 'downloadable' }]).locale, 'nl');
  assert.equal(h.bestCaptionLocale([{ locale: 'x', state: 'unavailable' }]), null);
  assert.equal(h.captionStatusKey({ mode: 'off', online: true, local: 'unknown' }), 'captions.state.unknown');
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
  assert.deepEqual(plain(h.captionLines('', 'nl', [], '')), []);
  assert.deepEqual(plain(h.captionLines('', 'nl', lines, '')).map(line => line.lang), ['fr', 'en']);   // (only translations sent: no empty original)
});

test('captionLines: translated keeps every translation and never the original, not even before the first translation', () => {
  const lines = [{ lang: 'fr', text: 'bonjour' }, { lang: 'en', text: 'hello' }];
  assert.deepEqual(plain(h.captionLines('hallo', 'nl', lines, 'translated')).map(line => line.lang), ['fr', 'en']);
  assert.deepEqual(plain(h.captionLines('hallo', 'nl', [], 'translated')), []);
  assert.deepEqual(plain(h.captionLines('', 'nl', [], 'nl')), []);   // (a reading viewer who picked the spoken language gets nothing when it is not sent)
});

const pairOf = (source, at = 0) => ({ source, at, lines: [{ lang: 'fr', text: 'T(' + source + ')' }] });
const view = now => plain(h.captionView({ targets: 1, only: '', age: 0, waitMs: 600, behind: false, ...now }));
test('captionView translated only: never the spoken words; a quiet dot until the first translation, then the latest translation', () => {
  assert.deepEqual(view({ text: 'hallo', pair: null, only: 'translated' }), { text: '', lines: [], listening: true });
  assert.deepEqual(view({ text: 'hallo daar', pair: pairOf('hallo'), only: 'translated', age: 5000 }), { text: '', lines: [{ lang: 'fr', text: 'T(hallo)' }], listening: false });
  assert.deepEqual(view({ text: 'hallo', pair: null, only: 'translated', targets: 0 }), { text: '', lines: [], listening: true });   // (no translator ready yet: still nothing spoken)
  assert.deepEqual(view({ text: '', pair: null, only: 'translated' }), { text: '', lines: [], listening: false });
});
test('captionView with the original: shown with its own translation at the same moment', () => {
  assert.deepEqual(view({ text: 'hallo', pair: pairOf('hallo') }), { text: 'hallo', lines: [{ lang: 'fr', text: 'T(hallo)' }], listening: false });
  assert.deepEqual(view({ text: 'hallo', pair: null, age: 100 }), { text: '', lines: [], listening: true });   // (the first words wait a moment for their translation)
  assert.deepEqual(view({ text: 'hallo daar', pair: pairOf('hallo'), age: 200 }), { text: 'hallo', lines: [{ lang: 'fr', text: 'T(hallo)' }], listening: false });   // (the newest words wait: the pair before them shows)
});
test('captionView with a slow translator: the original shows after the wait, with the last translation; never back to older words', () => {
  assert.deepEqual(view({ text: 'hallo', pair: null, age: 700 }), { text: 'hallo', lines: [], listening: false });
  assert.deepEqual(view({ text: 'hallo daar', pair: pairOf('hallo'), age: 900 }), { text: 'hallo daar', lines: [{ lang: 'fr', text: 'T(hallo)' }], listening: false });
  assert.deepEqual(view({ text: 'hallo daar jij', pair: pairOf('hallo daar'), age: 100, behind: true }).text, 'hallo daar jij');
  assert.deepEqual(view({ text: 'hallo', pair: null, targets: 0 }), { text: 'hallo', lines: [], listening: false });   // (no translation chosen: the words at once)
});
test('captionSpot: over the slide at the chosen place, or in an empty band of the window when the box fits there', () => {
  assert.equal(h.captionSpot('bottom', { above: 0, below: 0 }, 60), 'bottom');
  assert.equal(h.captionSpot('top', { above: 0, below: 0 }, 60), 'top');
  assert.equal(h.captionSpot('bottom', { above: 100, below: 100 }, 60), 'band-bottom');
  assert.equal(h.captionSpot('bottom', { above: 100, below: 100 }, 60, 72), 'bottom');   // (the controls bar would cover it)
  assert.equal(h.captionSpot('top', { above: 100, below: 0 }, 60), 'band-top');
  assert.equal(h.captionSpot('top', { above: 70, below: 0 }, 60), 'top');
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

test('captionPairLines: every chosen language stays, a failed one keeps its last words, in the order chosen', () => {
  const codes = ['fr', 'nl'];
  assert.deepEqual(plain(h.captionPairLines(codes, [{ lang: 'fr', text: 'bonjour' }, { lang: 'nl', text: 'hallo' }], null)), [{ lang: 'fr', text: 'bonjour' }, { lang: 'nl', text: 'hallo' }]);
  const previous = [{ lang: 'fr', text: 'bonjour' }, { lang: 'nl', text: 'hallo' }];
  assert.deepEqual(plain(h.captionPairLines(codes, [null, { lang: 'nl', text: 'hallo wereld' }], previous)), [{ lang: 'fr', text: 'bonjour' }, { lang: 'nl', text: 'hallo wereld' }]);
  assert.deepEqual(plain(h.captionPairLines(['de', 'fr', 'nl'], [{ lang: 'de', text: 'hallo' }, null, { lang: 'nl', text: 'hoi' }], null)), [{ lang: 'de', text: 'hallo' }, { lang: 'nl', text: 'hoi' }]);
});
test('captionLines and captionView: two and three translations all show, each with the original or alone (translated only)', () => {
  const lines = [{ lang: 'fr', text: 'bonjour' }, { lang: 'nl', text: 'hallo' }, { lang: 'de', text: 'hallo' }];
  const pair = { source: 'hello', lines };
  const shown = h.captionView({ text: 'hello', pair, targets: 3, only: '', age: 0, waitMs: 600, behind: false });
  assert.deepEqual(plain(h.captionLines(shown.text, 'en', shown.lines, '')).map(line => line.lang), ['en', 'fr', 'nl', 'de']);
  const only = h.captionView({ text: 'hello', pair, targets: 3, only: 'translated', age: 0, waitMs: 600, behind: false });
  assert.deepEqual(plain(h.captionLines(only.text, 'en', only.lines, 'translated')).map(line => line.lang), ['fr', 'nl', 'de']);
});

test('captionLines: a translation that is still the spoken words shows "…" under its badge (round 186)', () => {
  const lines = [{ lang: 'nl', text: 'Le pilote coûte 4 900 euros.' }, { lang: 'en', text: 'The pilot costs 4,900 euros.' }];
  const shown = plain(h.captionLines('Le pilote coûte 4 900 euros', 'fr', lines, ''));
  assert.deepEqual(shown.map(line => line.text), ['Le pilote coûte 4 900 euros', '…', 'The pilot costs 4,900 euros.']);
  assert.equal(plain(h.captionLines('Merci', 'fr', [{ lang: 'nl', text: 'Merci' }], ''))[1].text, 'Merci');   // (one word may be the same in both)
});

test('stopped while the window is away (a click in the audience window): started again later, never counted as failing', () => {
  const { steps, state } = run({ ...OFF, local: 'available', mode: 'on-device' }, Array(6).fill({ type: 'end', quick: true, away: true }));
  assert.ok(steps.every(step => step.mode === 'on-device' && !step.restart && step.notice === ''));
  assert.equal(state.later, true);
  assert.equal(state.quickEnds, 0);
});
test('a blocked speech server: said once, then quiet retries that wait longer each time; a result resets them', () => {
  let { steps, state } = run({ ...OFF, local: 'unavailable', mode: 'server' }, [{ type: 'error', code: 'network' }]);
  assert.deepEqual(plain(steps[0]), { mode: 'none', restart: false, notice: 'server-blocked' });
  ({ steps, state } = run(state, [{ type: 'retry' }, { type: 'error', code: 'network' }]));
  assert.deepEqual(plain(steps[0]), { mode: 'server', restart: true, notice: '' });
  assert.equal(steps[1].notice, '');
  assert.equal(state.retries, 2);
  assert.deepEqual([1, 2, 3, 9].map(n => h.captionRetryMs(15000, n)), [15000, 30000, 60000, 300000]);
  assert.equal(run(state, [{ type: 'retry' }, { type: 'result' }]).state.retries, 0);
  ({ state } = run({ ...OFF, local: 'unavailable', mode: 'server' }, [{ type: 'end', quick: true }, { type: 'end', quick: true }, { type: 'end', quick: true }]));
  assert.equal(state.mode, 'none');
  assert.equal(run(state, [{ type: 'retry' }]).state.mode, 'server');   // (quick stops once marked the server failed for good)
});
test('downloads: progress, a stall without progress, going on, a failure in plain words', () => {
  let state = h.downloadStep(null, { type: 'start' }, 0, 1000);
  assert.equal(h.downloadNoteKey(state), 'download.progress');
  state = h.downloadStep(state, { type: 'progress', share: 0 }, 500, 1000);
  state = h.downloadStep(state, { type: 'tick' }, 900, 1000);
  assert.equal(state.phase, 'downloading');
  state = h.downloadStep(state, { type: 'tick' }, 1100, 1000);   // (a progress event without growth is no progress)
  assert.equal(state.phase, 'stalled');
  assert.ok(h.downloadNeedsRetry(state));
  state = h.downloadStep(state, { type: 'progress', share: 0.4 }, 1200, 1000);
  assert.deepEqual([state.phase, state.share], ['downloading', 0.4]);
  assert.equal(h.downloadStep(state, { type: 'done' }, 1300, 1000).phase, 'done');
  const failed = h.downloadStep(state, { type: 'fail', error: { name: 'NetworkError', message: 'x' } }, 1300, 1000);
  assert.equal(h.downloadNoteKey(failed), 'download.failedNetwork');
  assert.deepEqual([{ name: 'NotAllowedError' }, { name: 'QuotaExceededError' }, new Error('Not enough disk space'), new Error('odd'), { name: 'NotSupportedError' }].map(h.downloadFailure), ['click', 'space', 'space', 'other', 'busy']);
  assert.equal(h.downloadNoteKey(null), '');
});

test('round 194: stops while away wait longer each time (1 s, 2 s, 4 s … at most 30 s); a result or a new start resets the wait', () => {
  const { state } = run({ ...OFF, local: 'available', mode: 'on-device' }, Array(7).fill({ type: 'end', quick: true, away: true }));
  assert.equal(state.awayRetries, 7);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(n => h.captionRetryMs(1000, n, 30000)), [1000, 2000, 4000, 8000, 16000, 30000, 30000]);
  assert.equal(run(state, [{ type: 'result' }]).state.awayRetries, 0);
  assert.equal(run(state, [{ type: 'start', local: 'available' }]).state.awayRetries, 0);
});
test('round 194: stops that are not away (an aborted recognition in a focused window) count as quick stops and end with a message', () => {
  const { steps } = run({ ...OFF, local: 'unsupported', mode: 'on-device' }, Array(3).fill({ type: 'end', quick: true, away: false }));
  assert.deepEqual(plain(steps[2]), { mode: 'off', restart: false, notice: 'stopped' });
});
test('round 194: notice and state line for online and offline by kind of failure', () => {
  const quick = Array(3).fill({ type: 'end', quick: true });
  const cases = [   // [local, online, events, notice, state line]
    ['unavailable', true, quick, 'server-blocked', 'captions.state.serverRetry'],
    ['downloadable', true, quick, 'server-blocked-download', 'captions.state.serverRetry'],
    ['unavailable', true, [{ type: 'error', code: 'network' }], 'server-blocked', 'captions.state.serverRetry'],
    ['downloadable', true, [{ type: 'error', code: 'service-not-allowed' }], 'server-blocked-download', 'captions.state.serverRetry'],
    ['unavailable', false, [{ type: 'offline' }], 'no-offline', 'captions.state.waiting'],
    ['downloadable', false, [{ type: 'offline' }], 'not-installed', 'captions.state.waiting'],
    ['available', true, quick, 'switched', 'captions.state.onDevice'],
  ];
  cases.forEach(([local, online, events, notice, line]) => {
    const { steps, state } = run({ ...OFF, local, online, mode: 'server' }, events);
    assert.equal(steps[steps.length - 1].notice, notice, local + ' ' + online + ' ' + events[0].type);
    assert.equal(h.captionStatusKey(state), line, local + ' ' + online + ' ' + events[0].type);
  });
});
test('round 194: a download that goes on after a stall can stall again', () => {
  let state = h.downloadStep(null, { type: 'start' }, 0, 1000);
  state = h.downloadStep(state, { type: 'tick' }, 1100, 1000);
  assert.equal(state.phase, 'stalled');
  state = h.downloadStep(state, { type: 'progress', share: 0.5 }, 1200, 1000);
  assert.equal(state.phase, 'downloading');
  assert.equal(h.downloadStep(state, { type: 'tick' }, 2300, 1000).phase, 'stalled');
});

test('round 194: a long caption line loses whole recognised phrases, never half a sentence', () => {
  let segments = [];
  ['we gaan vandaag kijken naar de cijfers', 'die we vorig jaar hebben gehaald', 'en wat we daarvan leren'].forEach(phrase => { segments = h.captionSegments(segments, phrase, 12); });
  assert.deepEqual(plain(segments), ['die we vorig jaar hebben gehaald', 'en wat we daarvan leren']);
  assert.deepEqual(plain(h.captionSegments(['een heel lange zin van veel meer dan vier woorden'], '', 4)), ['een heel lange zin van veel meer dan vier woorden']);   // (the last phrase always stays)
  assert.deepEqual(plain(h.captionSegments([], '  ', 4)), []);
});

test('captionRoll: the box rolls up in whole pieces, never a word at each new word', () => {
  const words = n => Array.from({ length: n }, (_, i) => 'w' + i).join(' ');
  let roll = h.captionRoll(words(10), null, 18, 6);
  assert.equal(roll.start, 0);
  roll = h.captionRoll(words(18), roll, 18, 6);
  assert.equal(roll.start, 0);
  roll = h.captionRoll(words(19), roll, 18, 6);
  assert.equal(roll.start, 6);   // (one word too many: a whole row of 6 goes)
  assert.equal(roll.text.split(' ')[0], 'w6');
  for (let n = 20; n <= 24; n++) { roll = h.captionRoll(words(n), roll, 18, 6); assert.equal(roll.start, 6); }   // (the next words do not move the first one)
  roll = h.captionRoll(words(25), roll, 18, 6);
  assert.equal(roll.start, 12);
});
test('captionRoll: prefers a sentence start, and finds its first word again when the line lost words at its front', () => {
  const text = 'one two three four. five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen';
  const roll = h.captionRoll(text, { start: 0, anchor: 'one two three' }, 18, 6);
  assert.equal(roll.text.split(' ')[0], 'five');
  const later = h.captionRoll(text.split(' ').slice(2).join(' '), roll, 18, 6);   // (the oldest phrase of the line went)
  assert.equal(later.text, roll.text);
  assert.equal(h.captionRoll('', null, 18, 6).text, '');
  const reworded = h.captionRoll('Today I would like to talk about our new energy plan', { start: 6, anchor: 'want to talk', count: 6 }, 18, 6);   // (a new translation: its first words are not found again)
  assert.equal(reworded.start, 5);   // (as many words as before at least)
});
test('captionWordsKept: words that stay, words gone at the front, new words', () => {
  assert.deepEqual(plain(h.captionWordsKept(['a', 'b', 'c'], ['a', 'b', 'c', 'd'])), { drop: 0, keep: 3 });
  assert.deepEqual(plain(h.captionWordsKept(['a', 'b', 'c'], ['a', 'b', 'x', 'd'])), { drop: 0, keep: 2 });   // (the last word was revised)
  assert.deepEqual(plain(h.captionWordsKept(['a', 'b', 'c', 'd'], ['c', 'd', 'e'])), { drop: 2, keep: 2 });   // (a roll-up)
  assert.deepEqual(plain(h.captionWordsKept(['a', 'b'], ['x', 'y'])), { drop: 2, keep: 0 });
  assert.deepEqual(plain(h.captionWordsKept([], ['x'])), { drop: 0, keep: 0 });
});

test('captionSizeOf: s, m, l and xl are kept, anything else is m', () => {
  for (const size of ['s', 'm', 'l', 'xl']) assert.equal(h.captionSizeOf(size), size);
  for (const bad of [undefined, null, '', 'xxl', 'L', 3, 'constructor']) assert.equal(h.captionSizeOf(bad), 'm');
});
test('captionSizeStep: one step smaller or bigger, never past the ends, an unknown size counts as m', () => {
  assert.equal(h.captionSizeStep('m', 1), 'l');
  assert.equal(h.captionSizeStep('l', 1), 'xl');
  assert.equal(h.captionSizeStep('xl', 1), 'xl');
  assert.equal(h.captionSizeStep('m', -1), 's');
  assert.equal(h.captionSizeStep('s', -1), 's');
  assert.equal(h.captionSizeStep('nonsense', 1), 'l');
  assert.equal(h.captionSizeStep(undefined, -1), 's');
});
test('CAPTION_SCALES: each step is clearly bigger than the one before', () => {
  const scales = Object.values(plain(h.CAPTION_SCALES));
  for (let i = 1; i < scales.length; i++) assert.ok(scales[i] / scales[i - 1] >= 1.25);
});
