// Round 336: transcripts, narrated copies, the notebook, the booth and the reading view keep and show the right words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const scene = (attributes = {}) => ({ dataset: { name: 's' }, getAttribute: key => attributes[key] ?? null, hasAttribute: key => key in attributes, querySelectorAll: () => [] });
const toasts = [];

function keeper(extra = {}) {
  const stubs = { showToast: text => toasts.push(text), ui: key => key, liveCaptions: { on: true, saved: () => ({ keepTranscript: true }), language: () => 'en' }, sync: {}, ...extra };
  return load(['transcriptKeeper'], stubs);
}

test('a transcript the browser cannot store is said once and stays exportable', async () => {
  toasts.length = 0;
  const { transcriptKeeper: keep } = keeper({ IDBKeyRange: { bound: () => null } });
  keep.ask = async () => null;
  keep.render = () => {};
  const session = { id: 'a', writes: Promise.resolve(), marks: [], seq: 1, ms: 5, at: 0, lang: 'en', title: 't' };
  keep.write(session, { id: 'a', seq: 0, text: 'hello', tr: {} });
  keep.journal(session);
  await session.writes;
  assert.deepEqual(toasts, ['subs.notKept']);
  assert.equal((await keep.stored()).length, 1);
  assert.equal((await keep.linesOf({ id: 'a', browser: true }))[0].text, 'hello');
});

test('lines that cannot be read do not give up the old transcript', async () => {
  const { transcriptKeeper: keep } = keeper({ captionBase: lang => lang, shownTitle: () => 't', IDBKeyRange: { bound: () => null }, setInterval: () => 1, clearInterval() {} });
  keep.talkStart = () => 0;
  keep.ask = async () => null;
  keep.stored = async () => [{ id: 'old', browser: true, partial: true, lang: 'en', updated: Date.now(), at: 0, ms: 0, marks: [] }];
  keep.tick = keep.journal = keep.render = () => {};
  await keep.begin();
  assert.notEqual(keep.session.id, 'old');
});

test('a transcript another window writes is not taken over', async () => {
  const navigator = { locks: { request: (name, options, run) => Promise.resolve(run(name.endsWith('-old') ? null : {})) } };
  const { transcriptKeeper: keep } = keeper({ navigator, captionBase: lang => lang, shownTitle: () => 't', setInterval: () => 1, clearInterval() {} });
  keep.talkStart = () => 0;
  keep.stored = async () => [{ id: 'old', browser: true, partial: true, lang: 'en', updated: Date.now(), at: 0, ms: 0, marks: [] }];
  keep.linesOf = async () => [];
  keep.tick = keep.journal = keep.render = () => {};
  await keep.begin();
  assert.notEqual(keep.session.id, 'old');
});

test('a clip that loops is not waited for; a computer voice waits for a real clip', () => {
  const said = [], speech = { stop: () => said.push('stop') };
  const { shareSound } = load([['shareSound', '16-narrated-play.js']], { speech });
  const clip = { paused: false, ended: false, loop: true };
  const play = { waiting: false, policyOf: () => 'pause', clipsOf: () => [clip], audio: { pause() {} }, restoreClips() {}, mixAudience() {}, ducked: new Map(), shareSound };
  assert.equal(play.shareSound(), false);
  clip.loop = false;
  Object.assign(play, { audio: null, tts: [{}], ttsDone: false, waiting: false, speakFrom: at => said.push('from ' + at), ttsAt: 1 });
  assert.equal(play.shareSound(), true);
  clip.ended = true;
  assert.equal(play.shareSound(), false);
  assert.deepEqual(said, ['stop', 'from 1']);
});

test('a repeated sentence is marked at its own place', () => {
  const { speaking } = load([['speaking', '16-transcript-captions.js']]);
  const lines = [{ text: 'Try again.', sentence: 0, count: 1 }, { text: 'Try again.', sentence: 1, count: 1 }];
  let current = null;
  const at = scene();
  const panel = { entries: [{ scene: at, lines }], setCurrent: line => { current = line; }, speaking };
  panel.speaking(at, 'Try again.', 1);
  assert.equal(current, lines[1]);
});

test('Go on where you left off moves a click on the slide on screen', () => {
  const calls = [], state = { currentIndex: 0 };
  const { goOn } = load([['goOn', '16c-viewer-place.js']], { state, goToStep: step => calls.push(step), goToSlide: () => {} });
  const place = { offer: { index: 0, step: 2 }, goOn };
  place.goOn();
  assert.deepEqual(calls, [2]);
});

test('an untouched notebook field overwrites nothing', () => {
  let changed = 0;
  const { flushNote } = load([['flushNote', '16c-notebook.js']], { clearTimeout() {} });
  const book = { dialog: { querySelector: () => ({ value: '' }) }, spotOpen: { name: 's' }, items: () => [], find: () => ({ note: 'from the other window' }), change: () => changed++, flushNote };
  book.flushNote();
  assert.equal(changed, 0);
});

test('a kiosk keeps no quiz picks', () => {
  const kept = { quiz: { s: { i: 1 } } };
  let wrote = 0;
  const { picks, keepPick } = load([['picks', '16c-phone-play.js'], ['keepPick', '16c-phone-play.js']], { boothMode: { kiosk: true }, storage: { read: () => kept, write: () => wrote++ }, CONFIG: { storageKeys: {} } });
  const view = { picks, keepPick };
  assert.deepEqual(plain(view.picks().quiz), {});
  view.keepPick('quiz', 's', {});
  assert.equal(wrote, 0);
});

test('a quiz answer fits after the slide language changed', () => {
  const card = text => ({ untranslated: null, text });
  const cards = [card('yes'), card('no')];
  const { printOf } = load([['printOf', '16-lesson-paths.js']], { djb2: text => text.length + text });
  const lesson = { quizOf: () => ({ cards, rightIndex: 0 }), answerText: item => item.text, printOf };
  const before = lesson.printOf({});
  cards.forEach((item, at) => { item.untranslated = { text: item.text }; item.text = ['ja', 'nee'][at]; });
  assert.equal(lesson.printOf({}), before);
});

test('the reading view keeps back the series and callouts the clicks have not shown', () => {
  let head = null, asked = [];
  const stubs = { chartRowsOf: () => [{ label: 'x', value: 1, valueText: '1', values: [1, 2, 3] }], chartSeriesOf: () => [{ name: 'Ours' }, { name: 'A' }, { name: 'B' }], chartUnitOf: () => '', ui: key => key, chartStepNow: () => 0, revealStepOf: () => 1,
    interfaceWords: text => text, slideText: key => key, chartShown: value => String(value), chartMultiSetup: () => null, chartNotesOf: () => [{ i: 0, s: 2, step: 0, text: 'later' }], slidesNotEnglish: () => false, englishHtml: text => text, escapeHtml: text => text };
  const { chartHtml } = load([['chartHtml', '16c-reading-tables.js']], stubs);
  const figure = { getAttribute: () => null, hasAttribute: name => name === 'data-reveal-series', querySelector: () => null };
  const view = { cx: { hidden: () => false }, text: () => '', dataTableHtml: (caption, columns) => { head = columns; return ''; }, chartHtml };
  const html = view.chartHtml(figure);
  assert.deepEqual(plain(head).slice(1), ['Ours']);
  assert.ok(!html.includes('reading.chartNote'));
});

test('a swipe with nowhere to go leaves following on', () => {
  const handlers = {};
  let paused = 0;
  const { swipeOn } = load([['swipeOn', '16c-reading-view.js']], { CONFIG: { swipe: { minDistancePx: 10, horizontalRatio: 1 } }, readingStep: () => -1, state: { currentIndex: 1 }, hapticTick() {}, nextSlideIndex() {}, previousSlideIndex() {}, talkPosition() {} });
  const view = { following: true, shownIndex: () => 1, limited: index => index, linked: () => true, pause: () => paused++, move() {}, swipeOn };
  view.swipeOn({ addEventListener: (type, run) => { handlers[type] = run; } });
  handlers.touchstart({ touches: [{ clientX: 100, clientY: 0 }], target: { closest: () => null } });
  handlers.touchend({ touches: [], changedTouches: [{ clientX: 0, clientY: 0 }] });
  assert.equal(paused, 0);
});
