// I27: Record a take pauses and resumes: the paused time is in no length, cue or subtitle, and the talk goes on where it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

/** A take that records with a clock `at.now`; the slide on show is state.currentIndex. */
function pausedStand(options = {}) {
  const at = { now: 0 }, calls = [], timers = [], notes = [], state = { currentIndex: 0, step: 0 }, names = ['a', 'b', 'c'];
  const stage = { querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} }, selfRunning = { paused: false, schedule() { calls.push('advance ' + (this.paused ? 'off' : 'on')); } };
  const { takeRecorder } = load(['takeRecorder', 'takeJoinPlan', 'takeHoldTalk'], { performance: { now: () => at.now }, state, stage, selfRunning, currentScene: () => ({ dataset: { name: names[state.currentIndex] }, contains: () => true }),
    goToSlide: index => { state.currentIndex = index; state.step = 0; }, goToStep: step => { state.step = step; }, setTimeout: (run, ms) => timers.push({ run, ms }), clearInterval() {}, document: { title: '' }, Blob,
    deck: { classList: { remove() {}, add() {} } }, ui: key => key, formatMinutesSeconds: seconds => String(seconds), shortsBar() {}, runSafely: (name, run) => run(), showToast() {}, KEYS: { editor: ['e'] }, ink: {}, pointerTools: { isPinned: () => false }, picturePopout: {}, talkEnd: {} });
  const recorder = { state: 'recording', pause() { this.state = 'paused'; calls.push('pause'); }, resume() { this.state = 'recording'; calls.push('resume'); }, requestData() { calls.push('flush'); }, stop() { this.state = 'inactive'; calls.push('stop'); } };
  const current = { segment: { id: 's', mime: 'video/webm', ms: 0, cues: [] }, recorder, chunks: [], seq: 0, writes: Promise.resolve(), started: 0, begun: true };
  Object.assign(takeRecorder, { phase: 'recording', options, current, stores: true, blobs: new Map(), showList() { this.phase = 'list'; }, showStart() {}, release() {}, forget: async () => {}, ask: async (mode, make, store) => ({ value: store ? 1 : make({ delete() {}, put: note => { notes.push(JSON.parse(JSON.stringify(note))); } }) }) });
  takeRecorder.mark();
  return { takeRecorder, at, calls, timers, notes, state, current };
}
/** A key press on the take; returns what became of it. */
function key(takeRecorder, name, more = {}) {
  const seen = { stopped: false, prevented: false };
  takeRecorder.onKey({ key: name, target: {}, stopImmediatePropagation() { seen.stopped = true; }, preventDefault() { seen.prevented = true; }, ...more });
  return seen;
}

test('two pauses: the cues, the stored notes and the length hold only recorded time', async () => {
  const { takeRecorder, at, notes, state, current } = pausedStand();
  at.now = 4000; takeRecorder.pause();
  at.now = 64000; takeRecorder.saveChunk(current, new Blob(['x'])); takeRecorder.resume();
  at.now = 65000; state.currentIndex = 1; takeRecorder.mark();
  at.now = 66000; takeRecorder.pause();
  at.now = 96000; takeRecorder.resume();
  at.now = 97000; state.step = 1; takeRecorder.mark();
  at.now = 98000; takeRecorder.stop();
  await current.writes;
  assert.deepEqual(plain(current.segment.cues), [['a', 0, 0], ['b', 0, 5000], ['b', 1, 7000]]);
  assert.equal(current.segment.ms, 8000);
  assert.deepEqual(plain(current.segment.pauses), [[4000, 60000], [6000, 30000]]);
  assert.deepEqual(notes.map(note => note.ms), [0, 4000, 5000, 7000], 'a tab closed while paused keeps the length up to the pause');
});

test('a talk that moved while paused comes back to its slide and click before the recorder goes on', () => {
  const { takeRecorder, at, calls, timers, state, current } = pausedStand();
  state.currentIndex = 1; state.step = 2; at.now = 1000;
  takeRecorder.pause();
  state.currentIndex = 2; state.step = 0;
  takeRecorder.tick();
  takeRecorder.resume(); takeRecorder.resume();   // (pressed twice)
  assert.deepEqual([state.currentIndex, state.step], [1, 2]);
  assert.ok(!calls.includes('resume'), 'the other slide must leave the shared picture first');
  assert.equal(timers.length, 1);
  at.now = 5000; timers[0].run();
  assert.deepEqual(calls, ['pause', 'advance off', 'flush', 'resume', 'advance on']);
  assert.deepEqual(plain(current.segment.cues), [['a', 0, 0], ['b', 2, 1000]]);
});

test('Stop while paused, also between Resume and the recorder: the length ends at the pause and the recorder stays stopped', async () => {
  for (const resumed of [false, true]) {
    const { takeRecorder, at, calls, timers, current } = pausedStand({ shape: 'shorts' });
    at.now = 3000; takeRecorder.pause();
    at.now = 9000; if (resumed) takeRecorder.resume();
    takeRecorder.stop();
    if (resumed) timers[0].run();
    assert.equal(current.segment.ms, 3000);
    assert.ok(calls.includes('stop') && !calls.includes('resume'));
    await takeRecorder.finish(current);
    assert.equal(calls.at(-1), 'advance on');
  }
});

test('there is nothing to pause before video records, and once paused a second Pause does nothing', () => {
  const { takeRecorder, calls, current } = pausedStand();
  current.begun = false; takeRecorder.pause();
  assert.deepEqual(calls, []);
  current.begun = true; takeRecorder.pause(); takeRecorder.pause();
  assert.equal(calls.filter(call => call === 'pause').length, 1);
});

test('keys while paused: a clicker waits, Space and Enter resume once, Esc stops, a button of the bar takes its own press', () => {
  for (const name of [' ', 'Enter']) {
    const { takeRecorder, calls, current } = pausedStand();
    takeRecorder.pause();
    assert.deepEqual(key(takeRecorder, 'PageDown'), { stopped: true, prevented: true });
    assert.deepEqual(key(takeRecorder, 'Tab'), { stopped: true, prevented: false });
    key(takeRecorder, name, { repeat: true });
    assert.notEqual(current.pausedAt, null);
    const button = {};
    takeRecorder.bar = { contains: target => target === button };
    assert.deepEqual(key(takeRecorder, name, { target: button }), { stopped: true, prevented: false });
    assert.ok(!calls.includes('resume'));
    takeRecorder.bar = null;
    key(takeRecorder, name);
    assert.equal(calls.filter(call => call === 'resume').length, 1);
    assert.deepEqual(key(takeRecorder, 'PageDown'), { stopped: false, prevented: false }, 'the talk has its keys back');
    takeRecorder.pause();
    key(takeRecorder, 'Escape');
    assert.equal(takeRecorder.phase, 'stopping');
  }
});

test('the videos of the slide wait and go on; the camera and a slide that pauses itself are left alone', () => {
  const played = [], video = name => ({ paused: false, pause() { this.paused = true; }, play() { this.paused = false; played.push(name); return Promise.resolve(); } });
  const clip = video('clip'), camera = Object.assign(video('camera'), { srcObject: {} }), late = video('late'), on = {}, selfRunning = { paused: true, schedule() {} };
  const { takeHoldTalk } = load(['takeHoldTalk'], { state: { currentIndex: 0, step: 0 }, selfRunning, currentScene: () => ({ contains: () => true }), stage: { querySelectorAll: () => [clip, camera], addEventListener: (type, run) => { on[type] = run; }, removeEventListener: type => { delete on[type]; } } });
  const held = takeHoldTalk();
  on.play({ target: late });
  assert.deepEqual([clip.paused, camera.paused, late.paused], [true, false, true]);
  assert.equal(held.back(), false);
  held.free();
  assert.deepEqual([played, on, selfRunning.paused], [['clip', 'late'], {}, true]);
});

test('subtitles of a paused take: words in the pause go, later words move forward, a line over the pause goes on', () => {
  const { transcriptForTake } = load(['transcriptForTake']);
  const segments = [{ at: 1000, ms: 10000, cut: 8000, pauses: [[4000, 60000]] }, { at: 100000, ms: 2000, cut: null }];
  const line = (text, start, end) => ({ text, start, end });
  const out = transcriptForTake([line('before', 2000, 3000), line('over', 4500, 66000), line('in the pause', 10000, 20000), line('after', 67000, 68000), line('cut off', 70000, 71000), line('next', 100500, 101000)], 0, segments);
  assert.deepEqual(plain(out.map(item => [item.text, item.start, item.end])), [['before', 1000, 2000], ['over', 3500, 5000], ['after', 6000, 7000], ['next', 8500, 9000]]);
});
