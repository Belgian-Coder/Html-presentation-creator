// I28: Record a take counts 3, 2, 1 before a start and before a retake; the count can be cancelled and is in no video.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until } from './helpers.mjs';

/** A recording tab with a share, a recorder and timers that run when the test says so (`tick`). */
function countStand({ cut = null, shape = '' } = {}) {
  const at = { now: 0 }, calls = [], timers = [], shown = [], ended = [], state = { currentIndex: 0, step: 0 }, names = ['a', 'b', 'c'];
  let recorder = null;
  class MediaRecorder {
    static isTypeSupported() { return true; }
    constructor() { recorder = this; this.state = 'inactive'; this.on = {}; }
    addEventListener(type, run) { this.on[type] = run; }
    start() { this.state = 'recording'; calls.push('start'); }
  }
  const { takeRecorder } = load(['takeRecorder', 'takeHoldTalk', 'countDown'], { MediaRecorder, MediaStream: class {}, VIDEO_SIZES: { 1080: [1920, 1080] }, VIDEO_AUDIO_BITS: 1, videoBitrate: () => 1, videoIsTab: () => true, videoCanRecord: () => true, videoMimeChoice: () => ({ type: 'video/webm' }),
    videoShareThisTab: async () => { calls.push('share'); return display; }, videoRecorder: { narrow: async () => 'element' }, canRecordSound: () => false, shortsComposer: { start: () => ({ track: {}, stop() { calls.push('composer off'); } }) },
    takeHold: async (name, mode) => { calls.push('lock ' + mode); return () => calls.push('unlock'); }, takeLockName: () => 'x', takeRetakenElsewhere: async () => false, liveCaptions: { on: false }, transcriptKeeper: { talkStarted() {} },
    state, currentScene: () => ({ dataset: { name: names[state.currentIndex] }, contains: () => true }), goToSlide: index => { state.currentIndex = index; state.step = 0; }, goToStep: step => { state.step = step; },
    stage: { querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} }, selfRunning: { paused: false, schedule() {} }, deck: { classList: { add() {}, remove() {} } }, document: { title: '' }, performance: { now: () => at.now },
    setTimeout: (run, ms) => { timers.push({ run, ms }); return timers.length; }, setInterval: () => 1, clearInterval() {}, audioContextClass: () => null, microphone: { close() {} }, cameraBubble: { stop() {} }, KEYS: { editor: ['e'] }, showToast() {}, ui: key => key });
  const display = { getVideoTracks: () => [{ readyState: 'live', addEventListener: (type, run) => ended.push(run) }], getAudioTracks: () => [], getTracks: () => [{ stop() { calls.push('share off'); } }] };
  Object.assign(takeRecorder, { phase: cut ? 'list' : 'idle', options: { height: 1080, format: 'auto', shape, crops: new Map() }, owner: () => 'x', segments: cut ? [{ id: 'old', ms: 5000, cues: [] }] : [], journal() { calls.push('note'); }, closeCard() {},
    showBar() { shown.push('bar'); }, renderBar() { shown.push(this.count); }, removeBar() { shown.push('gone'); }, showStart: problem => calls.push('card' + (problem ? ' ' + problem : '')), showList() { this.phase = 'list'; calls.push('list'); } });
  /** Runs the timer that waits now, once there is one. */
  const tick = async (ms = 0) => { await until(() => timers.length); at.now += ms; timers.shift().run(); await new Promise(done => setImmediate(done)); };
  return { takeRecorder, calls, timers, shown, ended, state, tick, recorder: () => recorder };
}
const CUT = { keep: [{ id: 'old', ms: 5000, cut: 2000, cues: [] }], drop: [] };
const key = (takeRecorder, name) => { let held = false; takeRecorder.onKey({ key: name, target: {}, preventDefault() { held = true; }, stopImmediatePropagation() {} }); return held; };

test('a start and a retake count 3, 2, 1, and the recorder starts only after the count left the picture', async () => {
  for (const cut of [null, CUT]) {
    const { takeRecorder, calls, shown, state, tick } = countStand({ cut });
    takeRecorder.begin(1, cut);
    takeRecorder.begin(1, cut);   // (pressed twice)
    await tick(1000); await tick(1000);
    takeRecorder.begin(1, cut);   // (and once more in the count)
    assert.deepEqual([shown, takeRecorder.phase], [['bar', 3, 2, 1], 'counting']);
    await tick(1000);
    assert.equal(shown.at(-1), 0);
    assert.ok(!calls.includes('start') && !calls.includes('note'), 'nothing is recorded or stored in the count');
    await tick(250);
    assert.deepEqual(calls, ['share', cut ? 'lock exclusive' : 'lock shared', 'start', 'note'], 'the lock is held before the count');
    assert.equal(takeRecorder.phase, 'recording');
    assert.equal(state.currentIndex, 1);
    assert.deepEqual(plain(takeRecorder.current.segment.cues), [['b', 0, 0]], 'the count is no time of the take');
  }
});

test('Esc in the count: the card or the whole take comes back, the lock goes, and nothing starts later', async () => {
  for (const cut of [null, CUT]) {
    const { takeRecorder, calls, tick } = countStand({ cut, shape: 'shorts' });
    takeRecorder.begin(0, cut);
    await tick(1000);
    key(takeRecorder, 'Escape');
    key(takeRecorder, 'Escape');
    assert.deepEqual(calls.slice(2), ['composer off', 'unlock', ...(cut ? ['list'] : ['share off', 'card'])]);
    assert.equal(takeRecorder.current, null);
    await tick(1000);
    assert.ok(!calls.includes('start'));
  }
});

test('Cancel and a new start in the same second: only the new count goes on', async () => {
  const { takeRecorder, calls, timers, shown, tick } = countStand();
  takeRecorder.begin(0);
  await until(() => timers.length === 1);
  takeRecorder.cancelCount();
  takeRecorder.begin(0);
  await until(() => timers.length === 2);
  await tick(500);   // (the old count's second)
  assert.equal(timers.length, 1);
  await tick(500); await tick(1000); await tick(1000); await tick(250);
  assert.equal(calls.filter(call => call === 'start').length, 1);
  assert.deepEqual(shown.filter(item => item > 0), [3, 3, 2, 1]);
});

test('Stop sharing or closing the tab in the count cancels it', async () => {
  for (const how of ['ended', 'release']) {
    const { takeRecorder, calls, ended, tick } = countStand({ cut: CUT });
    takeRecorder.begin(0, CUT);
    await tick(1000);
    if (how === 'ended') ended[0](); else takeRecorder.release();
    assert.ok(calls.includes('unlock') && calls.includes('list'));
    await tick(1000);
    assert.ok(!calls.includes('start'));
  }
});

test('keys wait in the count, and a slide that changed anyway comes back before the recorder starts', async () => {
  const { takeRecorder, state, tick, calls } = countStand();
  takeRecorder.begin(1);
  await tick(1000);
  for (const name of ['PageDown', 'ArrowRight', ' ', 'Enter', 'e']) assert.equal(key(takeRecorder, name), true, name);
  state.currentIndex = 2; state.step = 1;
  await tick(1000); await tick(1000);
  assert.deepEqual([state.currentIndex, state.step, calls.includes('start')], [1, 0, false]);
  await tick(250);
  assert.deepEqual(plain(takeRecorder.current.segment.cues), [['b', 0, 0]]);
});

test('the narration counts with the same countDown; without Count in it starts at once', async () => {
  for (const countIn of [true, false]) {
    const drawn = [], started = [];
    const { editorNarration } = load(['editorNarration', 'countDown'], { canRecordSound: () => true, microphone: { openLive: async () => 'stream', close() {} }, makeRecorder: () => ({}), listenToLevel: () => () => {}, document: { addEventListener() {} }, setTimeout: run => setImmediate(run) });
    Object.assign(editorNarration, { box: { isConnected: true }, countIn, sceneNow: () => ({}), stopPlayer() {}, draw() { drawn.push(this.count); }, startRecording() { started.push(this.count); } });
    await editorNarration.record();
    assert.deepEqual([drawn, started], [countIn ? [3, 2, 1] : [], [0]]);
  }
});
