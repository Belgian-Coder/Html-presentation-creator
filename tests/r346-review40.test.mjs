// Fixes of the round 40 full review: private note on Share, two lesson tabs, transcripts, polls, rehearsals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo, sourceOf } from './helpers.mjs';

test('Share adds the private note only when the viewer says yes', () => {
  assert.match(sourceOf('shareSlide'), /const note = kept && window\.confirm\(ui\('phone\.shareAddNote'\)\) \? kept : '';/);
});

test('two microphones of one model: the chosen one by its id, by its name when the id changed', () => {
  const { pickMicrophone } = load(['pickMicrophone', 'micLabelKey']);
  const inputs = [{ deviceId: 'a', label: 'Clip mic' }, { deviceId: 'b', label: 'Clip mic' }];
  assert.equal(pickMicrophone(inputs, { label: 'Clip mic', id: 'b' }).device.deviceId, 'b');
  assert.equal(pickMicrophone(inputs, { label: 'Clip mic', id: 'gone' }).device.deviceId, 'a');
});

test('a second tab of a lesson keeps the answers of the first; a Start over there clears them', () => {
  let saved = { since: 0, seen: ['two'], answers: { q: 1 }, skipped: {} };
  const { sync } = load([['sync', '16-lesson-paths.js']], { storage: { forget() {}, read: () => saved } });
  const lesson = { storageKey: () => 'k', readProgress: data => ({ ...data }), progress: { seen: ['one'], answers: {}, skipped: { q: true }, at: 'one', via: '' } };
  sync.call(lesson);
  assert.deepEqual(plain(lesson.progress.answers), { q: 1 });
  assert.deepEqual(plain(lesson.progress.seen), ['two', 'one']);
  assert.deepEqual(plain(lesson.progress.skipped), {});
  saved = { since: 5, seen: [], answers: {}, skipped: {} };
  sync.call(lesson);
  assert.deepEqual(plain([lesson.progress.answers, lesson.progress.seen]), [{}, []]);
});

test('a slide change mid-sentence keeps the unfinished words once', () => {
  const written = [];
  const { transcriptKeeper } = load(['transcriptKeeper'], { liveCaptions: { hidesFillers: () => false }, captionTranslation: { ready: () => [] } });
  Object.assign(transcriptKeeper, { session: { id: 's', seq: 0, ms: 0 }, write: (session, record) => written.push(record.text), journal() {}, render() {}, place: () => ({ name: 'b', step: 0 }),
    line: { text: 'we sell', interim: 'boats', start: 0, end: 10, name: 'a', step: 0 } });
  transcriptKeeper.cut(true);
  assert.deepEqual(written, ['we sell']);
  assert.equal(transcriptKeeper.line.interim, 'boats');
  assert.equal(transcriptKeeper.line.text, '');
});

test('a correction that cannot be written stays in memory', async () => {
  const { transcriptKeeper } = load(['transcriptKeeper'], { showToast() {}, ui: key => key });
  transcriptKeeper.ask = async mode => (mode === 'readonly' ? { value: { id: 's', seq: 0, text: 'old' } } : null);
  await transcriptKeeper.rewrite('s', 0, line => { line.text = 'new'; });
  assert.equal(transcriptKeeper.memory.line('s', 0).text, 'new');
});

test('Reset on a later slide of a paused clock starts it at the next move', () => {
  const { presenterTimer } = load(['presenterTimer'], {
    state: { currentIndex: 4 }, firstSlideOfTalk: () => 0, logPresenterEvent() {}, putBackRunSkips() {}, rehearsals: {}, paceTracker: { reset() {} },
  });
  Object.assign(presenterTimer, { paused: true, waitingForFirstAdvance: false, render() {} });
  presenterTimer.reset();
  assert.equal(presenterTimer.resumeOnAdvance, true);
});

test('a review comment that cannot be kept is said', () => {
  assert.match(sourceOf('add', '22b-review-place.js'), /kept \? 'review\.added' : 'review\.notKept'/);
});

test('a version with nothing to play is not switched to; clearing and new times stay with their own slides', () => {
  assert.match(sourceOf('choose', '10-talk-routes.js'), /!this\.sequenceOf\(route\)\.length\) \{ showToast/);
  assert.match(sourceOf('renderView', '10-rehearsal-view.js'), /filter\(run => \(run\.route \|\| ''\) !== talkRoutes\.activeId\(\)\);/);
  assert.match(readRepo('src/js/10-rehearsal-view.js'), /filter\(name => !slides\.some\([^\n]*delete averages\[name\]/);
  assert.match(sourceOf('showSheet'), /\(kept\.route \|\| ''\) !== talkRoutes\.activeId\(\)/);
});

test('a recording taken up again is not removed by another tab', async () => {
  const forgotten = [];
  const { rehearsalAudio } = load(['rehearsalAudio'], { rehearsals: { stored: () => [], forgetAudio() {} } });
  Object.assign(rehearsalAudio, { kept: () => [], isHeld: () => false, isMaking: () => false, forget: async id => forgotten.push(id),
    ask: async (mode, make) => ({ value: make({ getAllKeys: () => ['a'], get: () => ({ blob: {}, held: Date.now() }) }) }) });
  await rehearsalAudio.prune(false);
  assert.deepEqual(forgotten, []);
});

test('a swapped picture that was never read survives the save', async () => {
  const deleted = [];
  const { imageSwaps } = load(['imageSwaps']);
  Object.assign(imageSwaps, { items: [{ key: 'a' }, { key: 'b' }], unread: new Set(['b']), swapped: new Map(), useStore: async (mode, action) => action({ delete: key => deleted.push(key), clear: () => deleted.push('all') }) });
  await imageSwaps.clearStore();
  assert.deepEqual(deleted, ['a']);
  assert.match(sourceOf('open', '17-editor-core-editor.js'), /await imageSwaps\.loading;[^\n]*\n\s*this\.takeBrowserSettings/);
});

test('a kiosk forgets the last poll vote; a reload does not count a vote twice', () => {
  assert.match(sourceOf('resetForVisitor'), /phoneView\.votes\.clear\(\)/);
  const cast = [], picks = { poll: { s: 'Pain' }, row: { s: 0 }, lang: { s: 'en' }, of: { s: 2 } };
  const rows = [{ _voted: true, label: 'Pain' }, { label: 'Bread' }].map(row => ({ ...row, querySelector: () => row.label }));
  const { restoreVote } = load([['restoreVote', '16c-phone-play.js']], { readingText: { text: value => value }, deckLanguages: { code: 'en' }, storage: {}, CONFIG: {} });
  const view = { votes: new Map(), picks: () => picks, castVote: (...args) => cast.push(args) };
  restoreVote.call(view, { dataset: { name: 's' }, querySelectorAll: () => rows });
  assert.deepEqual([view.votes.get('s'), cast.length], ['Pain', 0]);
});
