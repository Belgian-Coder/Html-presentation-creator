// Round 323, from the long review: Find after typing, an empty first take, a joined take, a reordered talk version, the reading view's count and a click a person chose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

test('Find: Next after typing looks again first, and Replace all counts words typed on a slide without a match', () => {
  const old = { isConnected: false }, fresh = { isConnected: true, name: 'one' }, shown = [];
  const editor = { selected: old, modelScenes: () => [fresh], selectedIndex: () => 0, select: scene => shown.push(scene) };
  const { editorFind } = load(['editorFind'], { editor, editorCanvas: { finishTyping() { editor.selected = fresh; } } });
  let scans = 0;
  Object.assign(editorFind, { matches: [{ spot: { scene: old }, index: 0 }, { spot: { scene: old }, index: 1 }], current: 0, shown: true, paint() {},
    scan() { scans += 1; this.matches = [{ spot: { scene: fresh }, index: 0 }, { spot: { scene: fresh }, index: 1 }]; } });
  editorFind.step(1);
  assert.deepEqual([scans, shown.includes(old), editorFind.current], [1, false, 0]);
  editorFind.step(1);
  assert.deepEqual([scans, editorFind.current], [1, 1], 'nothing typed: the next match');
  Object.assign(editorFind, { matches: [{ spot: { scene: fresh }, index: 0 }], scan() { scans += 1; this.matches = []; } });
  editorFind.replaceAll();
  assert.equal(scans, 2, 'Replace all always looks again');
});

test('Record a take: a first take that holds nothing goes back to Start, not to an empty list', async () => {
  const { takeRecorder } = load([['takeRecorder', '20e-editor-take.js']], { deck: { classList: { remove() {} } }, document: { title: '' }, Blob, performance: { now: () => 0 }, clearInterval() {}, ui: key => key, showToast() {} });
  const cards = [];
  Object.assign(takeRecorder, { phase: 'recording', segments: [], bar: null, release: () => cards.push('off'), forget: async () => {}, showList: () => cards.push('list'), showStart: problem => cards.push('start ' + problem) });
  await takeRecorder.finish({ segment: { id: 'a', mime: 'video/webm', ms: 0 }, chunks: [], writes: Promise.resolve(), started: 0 });
  assert.deepEqual([cards, takeRecorder.phase], [['off', 'start take.empty'], 'idle']);
});

test('Record a take: a slide change before the recorder really runs is no moment of the video', async () => {
  let now = 0, recorder = null;
  class MediaRecorder { static isTypeSupported() { return true; } constructor() { recorder = this; this.on = {}; } addEventListener(type, action) { this.on[type] = action; } start() {} }
  const names = ['a', 'b', 'c'], state = { step: 0 }; let at = 0;
  const { takeRecorder } = load([['takeRecorder', '20e-editor-take.js']], { liveCaptions: { on: false }, MediaRecorder, MediaStream: class {}, VIDEO_AUDIO_BITS: 1, videoBitrate: () => 1, videoIsTab: () => true, videoMimeChoice: () => ({ type: 'video/webm' }), canRecordSound: () => false,
    deck: { classList: { add() {}, remove() {} } }, performance: { now: () => now }, goToSlide() {}, takeWatch: { watch() {} }, transcriptKeeper: { talkStarted() {} }, setInterval: () => 1, state, currentScene: () => ({ dataset: { name: names[at] } }), videoRecorder: { narrow: async () => 'tab' }, takeHold: async () => () => {}, takeLockName: () => '' });
  Object.assign(takeRecorder, { options: { format: 'auto' }, owner: () => 'x', mixed: () => null, journal() {}, countIn: async () => true });
  await takeRecorder.record({ getVideoTracks: () => [{ addEventListener() {} }] }, 0, 1080, null);
  now = 2600; at = 1; takeRecorder.mark();   // (the PC is busy: the recorder starts only after this)
  now = 3000; recorder.on.start();
  now = 4000; at = 2; takeRecorder.mark();
  assert.deepEqual(plain(takeRecorder.current.segment.cues), [['b', 0, 0], ['c', 0, 1000]]);
});

test('Talk position: a slide left out for this run keeps its place in a version with an order of its own', () => {
  const scenes = ['s0', 's1', 's2', 's3', 's4'].map(name => ({ dataset: { name } }));
  const talkRoutes = { active: { order: true, slides: ['s0', 's3', 's1', 's2'] }, sequence: [0, 1, 2], positions: new Map([[0, 0], [1, 1], [2, 2]]) };
  const { talkPosition } = load(['talkPosition'], { scenes, mainSlideCount: 5, talkRoutes });
  assert.deepEqual([0, 3, 1, 2].map(talkPosition), [0, .5, 1, 2]);
  assert.equal(talkPosition(4), 2.5, 'a slide the version never had: by the file, as before');
});

test('Reading view: another talk version on the same slide draws the count and the bar again', () => {
  let place = 1, length = 10, timers = 0;
  const { readingView } = load(['readingView'], { CONFIG: { storageKeys: {} }, state: { currentIndex: 2, step: 0 }, stage: { querySelectorAll: () => [] }, deckLanguages: { code: 'en' }, sync: { snapshotApplied: true }, talkPosition: () => place, talkLength: () => length, clearTimeout() {}, setTimeout: () => { timers += 1; } });
  Object.assign(readingView, { box: {}, pinned: 2, shownIndex: () => 2, onLive: () => false, updateStatus() {} });
  readingView.update(); readingView.update();
  assert.equal(timers, 1);
  length = 5; readingView.update();
  place = 0; readingView.update();
  assert.equal(timers, 3);
});

test('A click number a person chose is theirs: Animation None leaves it, and takes the effect of a click it added', () => {
  const element = values => ({ values, querySelectorAll: () => [], classList: { toggle() {} }, style: { getPropertyValue: () => '', removeProperty() {} }, parentElement: null, matches: () => false, hasAttribute(name) { return name in this.values; },
    getAttribute(name) { return name in this.values ? this.values[name] : null; }, setAttribute(name, value) { this.values[name] = String(value); }, removeAttribute(name) { delete this.values[name]; } });
  const added = () => element({ 'data-animation': 'wobble', 'data-reveal-step': '1', 'data-editor-step-added': '' });
  const place = load([['placeAndAppearChanges', '18-canvas-element-place.js'], ['setAppear', '18-canvas-element-place.js'], ['setClickNumber', '18-canvas-element-place.js']],
    { clamp: (value, low, high) => Math.min(high, Math.max(low, value)), revealStepOf: item => Number(item.getAttribute('data-reveal-step')), playStepOf: () => 0, editorLayers: { speedOf: () => '', easeOf: () => '', setSpeed() {}, setEase() {} } });
  const { chooseAnimation } = load([['chooseAnimation', '18-canvas-element-animations.js']]);
  const typed = added(), numbered = added(), again = added(), effect = added();
  place.placeAndAppearChanges({ element: typed, value: '3' }).step();
  place.setClickNumber(numbered, 4);
  place.setAppear.call({ nextClickStep: () => 2, nextOrder: () => 1 }, again, 'click');
  effect.setAttribute('data-reveal-effect', 'zoom');
  [typed, numbered, again, effect].forEach(item => chooseAnimation(item, ''));
  assert.deepEqual(plain([typed, numbered, again, effect].map(item => item.values)), [{ 'data-reveal-step': '3' }, { 'data-reveal-step': '4' }, { 'data-reveal-step': '1' }, {}]);
});

test('Copies without the editor carry no mark of a click the editor added; a key name is part of its sentence', () => {
  const { COPY_POLICY } = load(['COPY_UNUSED_TEXTS', 'COPY_POLICY']), { INLINE_TAGS } = load(['INLINE_TAGS']);
  assert.ok(COPY_POLICY.some(([where, what, names]) => /\bview\b/.test(where) && what === 'attr' && String(names).split(' ').includes('data-editor-step-added')));
  assert.deepEqual(['KBD', 'ABBR', 'Q', 'TIME', 'WBR'].map(tag => INLINE_TAGS.has(tag)), [true, true, true, false, false]);
  assert.ok(!COPY_POLICY.some(([where, what, names]) => /\bslideCopy\b/.test(where) && String(names).includes('data-editor-step-added')), 'a slide the editor copies stays in the editor: the mark stays too');
});

test('Find: a phrase goes on across a key name, and stops at a line break', () => {
  const { isApart } = load([['isApart', '20-editor-find.js']], { Node: { DOCUMENT_POSITION_FOLLOWING: 4 } });
  const node = at => ({ at, compareDocumentPosition(other) { return other.at > this.at ? 4 : 2; } });
  const across = tagName => isApart.call({ SKIP: '.count-up' }, { querySelectorAll: () => [Object.assign(node(2), { tagName, matches: () => false })] }, node(1), node(3));
  assert.deepEqual(['KBD', 'Q', 'WBR', 'BR'].map(across), [false, false, false, true]);
});

test('A new row of a data table on another slide never doubles a glide name there, also with no slide on the canvas', () => {
  const asked = [], slide = { querySelector: text => { asked.push(text); return {}; } };
  const copy = { classList: { remove() {} }, names: new Set(['data-morph']), querySelectorAll: () => [], hasAttribute(name) { return this.names.has(name); }, getAttribute: () => 'metric', removeAttribute(name) { this.names.delete(name); } };
  const stubs = { CSS: { escape: text => text }, editorReview: { stripIds() {} }, editorLayers: { unmark() {} }, editorTools: { unmarkSample() {} }, editorCanvas: { scene: null, stripTranslations() {} } };
  stubs.editorCanvas.freshCopy = load([['freshCopy', '18-canvas-buttons-2.js']], stubs).freshCopy;
  load(['fxNewCopy'], stubs).fxNewCopy({ cloneNode: () => copy, closest: () => slide });
  assert.deepEqual([asked.length, copy.names.size], [1, 0]);
});

test('A click number moves the clip in its frame along, also from the Element tab', () => {
  const item = (step, name) => ({ dataset: {}, step, getAttribute() { return String(this.step); }, setAttribute(key, value) { this.step = Number(value); }, removeAttribute() {}, matches: () => false, name });
  const video = item(2), frame = Object.assign(item(1), { querySelectorAll: () => [video] });
  const tab = load([['placeAndAppearChanges', '18-canvas-element-place.js'], ['setClickNumber', '18-canvas-element-place.js']], { clamp: (value, low, high) => Math.min(high, Math.max(low, value)), revealStepOf: element => element.step, playStepOf: element => element.step });
  tab.placeAndAppearChanges({ element: frame, value: '3' }).step();
  assert.deepEqual([frame.step, video.step], [3, 4]);
});

test('Phone as remote: a link that drops says so, not that it never connected', () => {
  const said = [], { phoneRemoteHost } = load(['phoneRemoteHost'], { remoteScanner: { stop() {} }, clearTimeout() {}, clearInterval() {}, showToast() {}, ui: key => key });
  const connection = { connectionState: 'failed', close() {} };
  Object.assign(phoneRemoteHost, { connection, stateTimer: 5, disconnect() { this.connection = null; }, say: (kind, key) => said.push(key), render() {}, isConnected: () => false });
  phoneRemoteHost.onConnectionState(connection);
  assert.deepEqual(said, ['remote.lost']);
});

test('A number in brackets is negative in a data table too, and words in brackets are not', () => {
  const { dataNumberText } = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'numberInBrackets', 'dataNumberText'], { root: { getAttribute: () => 'en' }, deckLanguages: { code: 'en' }, document: { documentElement: { lang: 'en' }, getElementById: () => null } });
  assert.deepEqual(['(100)', '(1,250)', '100', '-5', 'Revenue (2026)', ''].map(dataNumberText), ['-100', '-1250', '100', '-5', '2026', '0']);
});

test('A recorder that cannot be made lets the whole microphone go', () => {
  const closed = [], { makeRecorder } = load(['makeRecorder'], { MediaRecorder: class { static isTypeSupported() { return false; } constructor() { throw new Error('no'); } }, microphone: { close: stream => closed.push(stream) }, releaseMicrophone() {} });
  assert.equal(makeRecorder('voice'), null);
  assert.deepEqual(closed, ['voice']);
});
