// Round 19: Record a take's Save, Discard and Stop, Read aloud, bubble charts read in words, caption languages, the notebook's export.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const TAKE = [['takeRecorder', '20e-editor-take.js']];
const tick = () => new Promise(done => setImmediate(done));

/** A take on its list card, its one video still being read from the store (`read` gives it). */
function savingTake() {
  const seen = { downloads: 0, offers: 0, lists: 0, forgotten: [] };
  let read;
  const { takeRecorder } = load(TAKE, { takeIsWhole: () => true, takeJoinPlan: () => ({ total: 1000 }), ui: key => key, showToast() {}, exportFileName: () => 'take.webm', exportStem: () => 'x',
    formatMinutesSeconds: () => '0:01', downloadFile: () => { seen.downloads++; }, transcriptKeeper: { offerForTake: () => { seen.offers++; } }, askToConfirm: () => true });
  Object.assign(takeRecorder, { phase: 'list', segments: [{ id: 's1', mime: 'video/webm' }], leftInStore: [], blobOf: () => new Promise((done, fail) => { read = { done, fail }; }),
    forget: async ids => { seen.forgotten.push(...ids); }, release() {}, showCard() {}, showStart() {}, showList() { seen.lists++; this.phase = 'list'; } });
  return { takeRecorder, seen, read: () => read };
}

test('Record a take: a second Save video, or Discard, while the video is read does nothing', async () => {
  const { takeRecorder, seen, read } = savingTake();
  const first = takeRecorder.save(), reader = read();
  takeRecorder.save();
  await takeRecorder.discard();
  assert.deepEqual([seen.forgotten, takeRecorder.segments.length], [[], 1]);
  reader.done({ size: 5, type: 'video/webm' });
  read().done({ size: 5, type: 'video/webm' });
  await first;
  await tick();
  assert.deepEqual([seen.downloads, seen.offers, takeRecorder.phase], [1, 1, 'idle']);
});

test('Record a take: a save that fails shows the take list again', async () => {
  const { takeRecorder, seen, read } = savingTake();
  const saving = takeRecorder.save();
  read().fail(new Error('gone'));
  await assert.rejects(saving);
  assert.deepEqual([seen.lists, takeRecorder.phase, takeRecorder.segments.length], [1, 'list', 1]);
});

/** A take that records, with a recorder whose stop() does `stop`; `timers` collects the fallbacks. */
function recordingTake(stop, state = 'recording') {
  const timers = [], finished = [];
  const { takeRecorder } = load(TAKE, { clearInterval() {}, setTimeout: (run, ms) => timers.push({ run, ms }), performance: { now: () => 100 } });
  const current = { segment: {}, started: 0, recorder: { state, stop } };
  Object.assign(takeRecorder, { phase: 'recording', current, mark() {}, finish: async item => { finished.push(item); } });
  return { takeRecorder, current, timers, finished };
}

test('Record a take: Stop keeps the take when the recorder throws or sends no stop event', () => {
  const broken = recordingTake(() => { throw new Error('InvalidStateError'); });
  broken.takeRecorder.stop();
  assert.equal(broken.finished[0], broken.current);

  const silent = recordingTake(() => {});
  silent.takeRecorder.stop();
  assert.equal(silent.finished.length, 0);
  assert.equal(silent.timers[0].ms, 15000, 'a slow computer gets time for its last data');
  silent.timers[0].run();
  assert.equal(silent.finished[0], silent.current);

  const later = recordingTake(() => {});
  later.takeRecorder.stop();
  later.takeRecorder.current = { segment: {} };   // (another take by then)
  later.timers[0].run();
  assert.equal(later.finished.length, 0);
});

test('Record a take: after a recorder error the last data may still come; finish runs once and late data changes nothing', async () => {
  const failed = recordingTake(() => {}, 'inactive');
  failed.takeRecorder.stop(true);
  assert.deepEqual([failed.finished.length, failed.takeRecorder.phase], [0, 'stopping']);
  failed.timers[0].run();
  assert.equal(failed.finished.length, 1);

  const { takeRecorder } = load(TAKE, {});
  const closed = { finished: true, chunks: [], seq: 0, writes: null };
  await takeRecorder.finish(closed);   // (returns at once)
  takeRecorder.saveChunk(closed, {});
  assert.equal(closed.chunks.length, 0);
});

test('A bubble chart with decimal commas is read with its own numbers', () => {
  const { multiplesCells } = load(['commaPieces', 'multiplesCells'], { parseWrittenNumber: word => ({ value: Number(word.replace(',', '.')) }) });
  const { bubbleHtml } = load([['bubbleHtml', '16c-reading-tables.js']], { multiplesCells, ui: (key, values) => (key === 'reading.bubbleRow' ? [values.a, values.b, values.c].join('|') : key === 'reading.labelThen' ? values.words : key) });
  const item = { querySelector: tag => (tag === 'span' ? '2,5; 3,5; 10' : 'A') };
  const read = bubbleHtml.call({ text: part => part, skipped: () => false, listHtml: rows => rows }, { getAttribute: () => '', querySelectorAll: () => [item] });
  assert.equal(plain(read)[0][0], '2,5|3,5|10');
});

test('Opening the editor stops Read aloud of the slide', () => {
  let stopped = 0, words = 0;
  const off = () => {};
  const { open } = load([['open', '17-editor-core-editor.js']], { peerWindow: () => null, boothMode: { on: false, stop: off }, narratedPlay: { on: false }, window: {}, showToast: off, ui: key => key,
    closePresenterView: off, settingsPanel: { close: off }, document: {}, focusReturn: { take: off }, readAloud: { stopWords() { words++; }, stop: () => { stopped++; } }, liveCamera: { stopAll: off }, stage: { querySelectorAll: () => [] }, addEditorStyles: off, sync: {}, deck: { hasAttribute: () => false } });
  open.call({ isOpen: () => false, enterTheme: off, loadModel: () => new Promise(off) });
  assert.deepEqual([stopped, words], [1, 1]);
});

test('Read aloud of the words goes off when the voice fails, not when it is stopped', () => {
  let options;
  const { readAloud } = load(['readAloud'], { speech: { say: (sentences, given) => { options = given; return 1; }, speaking: () => true, stop() {} }, ui: key => key, showToast() {} });
  Object.assign(readAloud, { stop() {}, speed: () => 1, lang: () => 'en', paint() {}, finish() { this.where = ''; } });
  for (const [error, follow] of [['canceled', true], ['', true], ['not-allowed', false]]) {
    Object.assign(readAloud, { follow: true, wordsKey: '3:1' });
    readAloud.start('words', [{ text: 'a' }]);
    options.onEnd(error);
    assert.equal(readAloud.follow, follow, error);
  }
});

test('Reading view: a caption language that comes twice is offered once', () => {
  const field = {}, select = { replaceChildren(...items) { this.items = items; } };
  const { readingView } = load(['readingView'], { CONFIG: { storageKeys: {} }, ui: key => key, LANGUAGE_NAMES: {}, Option: class { constructor(text, value) { this.value = value; } } });
  Object.assign(readingView, { captionLangs: [], captionOnly: '', box: { querySelector: name => (name === '.rv-caplang' ? select : field) } });
  readingView.noteCaptionLanguages('nl', [{ lang: 'nl' }]);
  assert.deepEqual([plain(readingView.captionLangs), field.hidden], [['nl'], true]);
});

test('Notebook export: the title gets the slides\' language, not the slide number it reads like', () => {
  const { audienceNotebook } = load(['audienceNotebook'], { CONFIG: { storageKeys: {} }, scenes: [{ dataset: { name: 'one' } }], isBackupSlide: () => false, escapeHtml: text => text, slideWordsHtml: text => '<span lang="nl">' + text + '</span>' });
  Object.assign(audienceNotebook, { titleOf: () => '1' });
  assert.equal(audienceNotebook.label({ name: 'one', step: 0 }, false, true), '1. <span lang="nl">1</span>');
});
