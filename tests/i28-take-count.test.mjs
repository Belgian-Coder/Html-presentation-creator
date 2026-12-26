// I28: Record a take counts 3, 2, 1 before a start and before a retake; the count can be cancelled and is in no video.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until } from './helpers.mjs';

/** A recording tab with a share, a recorder and timers that run when the test says so (`tick`). */
function countStand({ cut = null, shape = '', extra = {} } = {}) {
  const at = { now: 0 }, calls = [], timers = [], shown = [], ended = [], state = { currentIndex: 0, step: 0 }, names = ['a', 'b', 'c'];
  let recorder = null;
  class MediaRecorder {
    static isTypeSupported() { return true; }
    constructor() { recorder = this; this.state = 'inactive'; this.on = {}; }
    addEventListener(type, run) { this.on[type] = run; }
    start() { this.state = 'recording'; calls.push('start'); }
  }
  const { takeRecorder } = load(['takeRecorder', 'takeHoldTalk', 'takeWatch', 'countDown'], { MediaRecorder, MediaStream: class {}, VIDEO_SIZES: { 1080: [1920, 1080] }, VIDEO_AUDIO_BITS: 1, videoBitrate: () => 1, videoIsTab: () => true, videoCanRecord: () => true, videoMimeChoice: () => ({ type: 'video/webm' }),
    videoShareThisTab: async () => { calls.push('share'); return display; }, videoRecorder: { narrow: async () => 'element' }, canRecordSound: () => false, shortsComposer: { start: () => ({ track: {}, snap() { calls.push('snap'); }, stop() { calls.push('composer off'); } }) },
    takeHold: async (name, mode) => { calls.push('lock ' + mode); return () => calls.push('unlock'); }, takeLockName: () => 'x', takeRetakenElsewhere: async () => false, liveCaptions: { on: false }, transcriptKeeper: { talkStarted() {} },
    state, currentScene: () => ({ dataset: { name: names[state.currentIndex] }, contains: () => true, querySelectorAll: () => [], getAttribute: () => null }), slideComponents: { mediaPlaces: () => [], resumeMedia() {} }, finishQuietly() {}, forceReflow() {}, playStepOf: () => 0, resetVideo() {},
    goToSlide: (index, end, restore) => { state.currentIndex = index; state.step = restore?.step ?? 0; }, restartCurrentSlide: () => { state.step = 0; }, goToStep: step => { state.step = step; },
    stage: { dataset: {}, classList: { add() {}, remove() {} }, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, getAnimations: () => [] }, selfRunning: { paused: false, schedule() {} }, deck: { classList: { add() {}, remove() {} } }, document: { title: '' }, performance: { now: () => at.now },
    setTimeout: (run, ms) => { timers.push({ run, ms }); return timers.length; }, clearTimeout() {}, setInterval: () => 1, clearInterval() {}, audioContextClass: () => null, microphone: { close() {} }, cameraBubble: { stop() {} }, KEYS: { editor: ['e'] }, showToast() {}, ui: key => key, ...extra });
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
    assert.deepEqual(calls.slice(2), ['composer off', 'unlock', 'share off', cut ? 'list' : 'card']);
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
    assert.ok(calls.includes('unlock') && calls.includes('share off') && calls.includes('list'));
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

test('2: cancelling a count resets the slide media without playing them, and retrying the same slide restarts it', async () => {
  const played = [], reset = [], restarts = [];
  const clip = { paused: false, currentTime: 3, playRequested: true, pause() { this.paused = true; }, play() { this.paused = false; played.push(1); return Promise.resolve(); } };
  const on = {}, state = { currentIndex: 0, step: 0 };
  const { takeRecorder } = load(['takeRecorder', 'takeHoldTalk', 'takeWatch', 'countDown'], {
    MediaRecorder: class { static isTypeSupported() { return true; } constructor() { this.state = 'inactive'; } addEventListener() {} start() { this.state = 'recording'; } },
    MediaStream: class {}, VIDEO_SIZES: { 1080: [1920, 1080] }, VIDEO_AUDIO_BITS: 1, videoBitrate: () => 1, videoIsTab: () => true, videoCanRecord: () => true, videoMimeChoice: () => ({ type: 'video/webm' }),
    videoShareThisTab: async () => ({ getVideoTracks: () => [{ readyState: 'live', addEventListener() {} }], getAudioTracks: () => [], getTracks: () => [{ stop() {} }] }),
    videoRecorder: { narrow: async () => 'element' }, canRecordSound: () => false,
    takeHold: async () => () => {}, takeLockName: () => 'x', takeRetakenElsewhere: async () => false,
    state, currentScene: () => ({ dataset: { name: 'a' }, contains: () => true, querySelectorAll: () => [], getAttribute: () => null }),
    slideComponents: { mediaPlaces: () => [], resumeMedia() {} }, finishQuietly() {}, forceReflow() {}, playStepOf: () => 0,
    goToSlide() {}, restartCurrentSlide: () => restarts.push(state.currentIndex), goToStep() {},
    resetVideo: media => { media.pause(); media.currentTime = 0; media.playRequested = false; reset.push(media); },
    stage: { dataset: {}, classList: { add() {}, remove() {} }, querySelectorAll: () => [clip], addEventListener: (t, fn) => { on[t] = fn; }, removeEventListener() {}, getAnimations: () => [] },
    selfRunning: { paused: false, schedule() {} }, deck: { classList: { add() {}, remove() {} } }, document: { title: '' },
    performance: { now: () => 0 }, setTimeout: () => 1, setInterval: () => 1, clearInterval() {}, clearTimeout() {},
    audioContextClass: () => null, microphone: { close() {} }, cameraBubble: { stop() {} }, KEYS: { editor: ['e'] }, showToast() {}, ui: key => key,
  });
  Object.assign(takeRecorder, { phase: 'idle', options: { height: 1080, format: 'auto', shape: '' }, owner: () => 'x', segments: [], closeCard() {}, showBar() {}, renderBar() {}, removeBar() {}, showStart() {} });
  takeRecorder.begin(0);
  await until(() => takeRecorder.phase === 'counting');
  assert.equal(clip.paused, true);
  takeRecorder.cancelCount();
  assert.equal(played.length, 0, 'media must not play behind the Start card after cancel');
  assert.equal(reset.length, 1);
  assert.equal(clip.currentTime, 0);
  assert.equal(clip.playRequested, false);
  takeRecorder.begin(0);
  await until(() => takeRecorder.phase === 'counting');
  assert.equal(restarts.length, 2, 'retrying the same slide restarts it');
});

test('5 and 4 (count-in): ending a count on a Shorts take hides the bar and snaps the crop when the slide moved', async () => {
  const { takeRecorder, state, calls, tick } = countStand({ shape: 'shorts' });
  const classes = new Set();
  takeRecorder.bar = { classList: { add: c => classes.add(c), remove: c => classes.delete(c), toggle() {} }, querySelector: () => ({ textContent: '', innerHTML: '', hidden: false, setAttribute() {} }) };
  takeRecorder.begin(1);
  await tick(1000);
  state.currentIndex = 2;
  await tick(1000); await tick(1000);
  assert.equal(classes.has('is-away'), true, 'count finishing hides the tucked bar');
  assert.equal(calls.filter(item => item === 'snap').length, 1, 'crop snaps back before SETTLE_MS');
  await tick(250);
  assert.equal(takeRecorder.phase, 'recording');
});

test('8, 11 and 12 (count-in): animations and opening wait during count, moved slide returns without transition, Ctrl+K stays off', async () => {
  const deckClasses = new Set(), stageClasses = new Set(), finished = [], timers = [], rafQueue = [], goCalls = [];
  const anim = { playState: 'running', pause() { this.playState = 'paused'; }, play() { this.playState = 'running'; } };
  let now = 0, tid = 0, rid = 0;
  const origin = { dataset: { name: 'a' }, contains: () => true, querySelectorAll: () => [], getAttribute: () => null };
  const other = { dataset: { name: 'b' }, contains: () => false, querySelectorAll: () => [], getAttribute: () => null };
  const state = { currentIndex: 0, step: 0, pushBusyUntil: 500 };
  const bar = { inert: false };
  const deck = { children: [bar], classList: { add: c => deckClasses.add(c), remove: c => deckClasses.delete(c), contains: c => deckClasses.has(c) } };
  const stage = { dataset: { transition: 'push' }, classList: { add: c => stageClasses.add(c), remove: c => stageClasses.delete(c) }, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, getAnimations: () => [anim] };
  const addTimer = (run, ms) => { const id = ++tid; timers.push({ id, run, ms }); return id; };
  const dropTimer = id => { const at = timers.findIndex(t => t.id === id); if (at >= 0) timers.splice(at, 1); };
  const cinematicOpening = { scene: null, timer: 0, durationMs: 2400, start(s) { this.scene = s; this.timer = addTimer(() => this.finish(), this.durationMs); }, finish() { this.scene = null; } };
  const windowStub = { addEventListener() {}, requestAnimationFrame: fn => { const id = ++rid; rafQueue.push({ id, fn }); return id; }, cancelAnimationFrame: id => { const at = rafQueue.findIndex(r => r.id === id); if (at >= 0) rafQueue.splice(at, 1); } };
  const goToBox = { opened: false, available: () => true, behindWindow: () => false, isOpen() { return this.opened; }, open() { this.opened = true; bar.inert = true; },
    onGlobalKey(event) { if (event.ctrlKey && event.key.toLowerCase() === 'k' && this.available() && !this.behindWindow()) { this.open(); return true; } return false; } };
  const { takeRecorder, takeWatch } = load(['takeRecorder', 'takeHoldTalk', 'takeWatch', 'countDown', 'MEDIA_PLAYED'], {
    MediaRecorder: class { static isTypeSupported() { return true; } constructor() { this.state = 'inactive'; } addEventListener() {} start() { this.state = 'recording'; } },
    MediaStream: class {}, VIDEO_SIZES: { 1080: [1920, 1080] }, VIDEO_AUDIO_BITS: 1, videoBitrate: () => 1, videoIsTab: () => true, videoCanRecord: () => true, videoMimeChoice: () => ({ type: 'video/webm' }),
    videoShareThisTab: async () => ({ getVideoTracks: () => [{ readyState: 'live', addEventListener() {} }], getAudioTracks: () => [], getTracks: () => [{ stop() {} }] }),
    videoRecorder: { narrow: async () => 'element' }, canRecordSound: () => false,
    takeHold: async () => () => {}, takeLockName: () => 'x', takeRetakenElsewhere: async () => false, liveCaptions: { on: false }, transcriptKeeper: { talkStarted() {} },
    state, stage, deck, document: { title: '' }, window: windowStub, goToBox, addEditorStyles() {}, cinematicOpening,
    currentScene: () => state.currentIndex === 0 ? origin : other,
    slideComponents: { mediaPlaces: () => [{ time: 0, playing: false }], resumeMedia() {} },
    finishQuietly: s => finished.push(s.dataset.name), forceReflow() {}, playStepOf: () => 0, resetVideo() {},
    goToSlide: (index, end, restore) => { goCalls.push({ index, restore: plain(restore), instant: stageClasses.has('is-take-instant') }); state.currentIndex = index; state.step = restore?.step ?? 0; },
    restartCurrentSlide: () => { cinematicOpening.start(origin); }, goToStep: step => { state.step = step; },
    selfRunning: { paused: false, schedule() {} }, performance: { now: () => now },
    setTimeout: addTimer, clearTimeout: dropTimer, setInterval: () => 1, clearInterval() {},
    audioContextClass: () => null, microphone: { close() {} }, cameraBubble: { stop() {} }, KEYS: { editor: ['e'] }, showToast() {}, ui: key => key,
  });
  Object.assign(takeRecorder, { owner: () => 'x', stored: async () => [], showStart() {}, showList() {}, closeCard() {}, showBar() {}, renderBar() {}, removeBar() {}, journal() {} });
  await takeRecorder.setUp({ height: 1080, format: 'auto', camera: '', shape: '', crops: new Map() });
  takeRecorder.begin(0);
  await until(() => takeRecorder.phase === 'counting');
  assert.equal(deckClasses.has('is-take-held'), true);
  assert.equal(anim.playState, 'paused');
  assert.equal(goToBox.onGlobalKey({ ctrlKey: true, key: 'k' }), false);
  assert.equal(bar.inert, false);
  assert.equal(timers.filter(t => t.ms === 2400).length, 0, 'opening timer waits during count');
  now = 3000;
  state.currentIndex = 1;
  for (let second = 0; second < 3; second++) {   // (each second's timer is taken once)
    const [timer] = timers.splice(timers.findIndex(item => item.ms === 1000), 1);
    timer.run();
    await new Promise(done => setImmediate(done));
  }
  assert.deepEqual(goCalls, [{ index: 0, restore: { step: 0, media: [{ time: 0, playing: false }] }, instant: true }]);
  assert.equal(stage.dataset.transition, 'none');
  assert.deepEqual(finished, ['b', 'a']);
});

test('a retake cuts recognition and excludes countdown words padded past the start', async () => {
  const heard = [];
  const { takeRecorder, tick } = countStand({ cut: CUT, extra: {
    transcriptKeeper: { session: {}, cut: () => heard.push('cut'), talkStarted() {} },
    liveCaptions: { on: true, listening: () => true, listen: () => heard.push('listen') },
  } });
  takeRecorder.begin(1, CUT);
  await tick(1000); await tick(1000); await tick(1000); await tick(250);
  const { segment } = takeRecorder.current;
  assert.deepEqual(heard, ['cut', 'listen']);
  assert.ok(segment.countAt <= segment.at);
  const { transcriptForTake } = load(['transcriptForTake']);
  const lines = [{ text: 'one', start: 2800, end: 3400 }, { text: 'hello', start: 3250, end: 4000 }];
  const out = transcriptForTake(lines, 0, [{ countAt: 0, at: 3250, ms: 1000 }]);
  assert.deepEqual(plain(out.map(line => line.text)), ['hello']);
});

test('the first cue uses the intended slide even after navigation in the last 250 ms', async () => {
  const { takeRecorder, state, tick } = countStand();
  takeRecorder.begin(1);
  await tick(1000); await tick(1000); await tick(1000);
  state.currentIndex = 2;
  state.step = 1;
  await tick(250);
  assert.deepEqual(plain(takeRecorder.current.segment.cues), [['b', 0, 0]]);
});

test('B171: a busy or changed take turns off the retake share and microphone', async () => {
  for (const busy of [true, false]) {
    const stopped = [];
    const { takeRecorder } = countStand({ cut: CUT, extra: {
      canRecordSound: () => true, microphone: { openLive: async () => ({}), close: () => stopped.push('mic') },
      takeHold: async () => busy ? null : () => stopped.push('lock'),
      takeRetakenElsewhere: async () => true,
    } });
    takeRecorder.mixed = () => null;
    const display = { getVideoTracks: () => [{ addEventListener() {} }], getTracks: () => [{ stop: () => stopped.push('share') }] };
    await takeRecorder.record(display, 0, 1080, CUT);
    assert.deepEqual(stopped.sort(), busy ? ['mic', 'share'] : ['lock', 'mic', 'share']);
    assert.equal(takeRecorder.phase, 'list');
  }
});

test('I28: Stop sharing while the microphone is asked for: nothing is recorded and every device goes off', async () => {
  for (const cut of [null, CUT]) {
    const stopped = [], track = { readyState: 'live', addEventListener() {} };
    const { takeRecorder, calls } = countStand({ cut, extra: { canRecordSound: () => true, microphone: { openLive: async () => { track.readyState = 'ended'; return {}; }, close: () => stopped.push('mic') } } });
    takeRecorder.mixed = () => null;
    takeRecorder.phase = 'asking';
    await takeRecorder.record({ getVideoTracks: () => [track], getTracks: () => [{ stop: () => stopped.push('share') }] }, 0, 1080, cut);
    assert.deepEqual(stopped.sort(), ['mic', 'share']);
    assert.ok(calls.includes('unlock') && !calls.includes('start'));
    assert.deepEqual([takeRecorder.phase, takeRecorder.current], [cut ? 'list' : 'idle', null]);
  }
});

test('I28: Stop sharing beside the list turns the microphone and the camera off', () => {
  const { takeRecorder } = countStand({ cut: CUT }), done = [];
  Object.assign(takeRecorder, { release: () => done.push('off'), stop: () => done.push('stop') });
  for (const phase of ['list', 'recording', 'asking', 'stopping']) { takeRecorder.phase = phase; takeRecorder.shareEnded(); }
  assert.deepEqual(done, ['off', 'stop', 'off']);
});

test('I28: Stop sharing while the camera prompt waits turns the microphone off at once, and its answer starts nothing', async () => {
  for (const cut of [null, CUT]) {
    const stopped = [], ended = [], answers = [];
    const { takeRecorder, calls } = countStand({ cut, extra: { canRecordSound: () => true, microphone: { openLive: async () => 'voice', close: stream => stopped.push(stream) },
      cameraBubble: { open: () => new Promise(done => answers.push(done)), stop: stream => { if (stream) stopped.push(stream); } } } });
    const track = { readyState: 'live', addEventListener: (type, run) => ended.push(run) };
    Object.assign(takeRecorder, { phase: 'asking', corner: 'top-left' });
    const start = takeRecorder.record({ getVideoTracks: () => [track], getAudioTracks: () => [], getTracks: () => [{ stop: () => stopped.push('share') }] }, 0, 1080, cut);
    await until(() => answers.length);
    track.readyState = 'ended';
    ended[0]();
    assert.deepEqual(stopped.slice().sort(), ['share', 'voice']);
    assert.deepEqual([takeRecorder.phase, takeRecorder.mic, calls], [cut ? 'list' : 'idle', null, [cut ? 'list' : 'card take.denied']]);
    answers[0]('camera');
    await start;
    assert.ok(stopped.includes('camera'), 'a late yes does not leave the camera on');
    assert.deepEqual([takeRecorder.camera, takeRecorder.corner, calls.length], [null, 'top-left', 1]);
  }
});

test('I28: a microphone allowed after Stop sharing goes off again', async () => {
  const stopped = [], ended = [], answers = [];
  const { takeRecorder, calls } = countStand({ extra: { canRecordSound: () => true, microphone: { openLive: () => new Promise(done => answers.push(done)), close: stream => stopped.push(stream) } } });
  takeRecorder.phase = 'asking';
  const start = takeRecorder.record({ getVideoTracks: () => [{ readyState: 'live', addEventListener: (type, run) => ended.push(run) }], getAudioTracks: () => [], getTracks: () => [] }, 0, 1080, null);
  await until(() => answers.length);
  ended[0]();
  answers[0]('voice');
  await start;
  assert.deepEqual([stopped, takeRecorder.mic, calls], [['voice'], null, ['card take.denied']]);
});

test('I28: captions whose language is still being checked at the start go off with the take', async () => {
  const stopped = [], liveCaptions = { on: false, startToken: 4, stop() { stopped.push(this.on); } };
  const { takeRecorder, tick } = countStand({ extra: { liveCaptions, transcriptKeeper: { talkStarted() { liveCaptions.startToken++; } } } });
  takeRecorder.begin(0);
  await tick(1000); await tick(1000); await tick(1000); await tick(250);
  assert.equal(takeRecorder.phase, 'recording');
  takeRecorder.stopCaptions();
  assert.deepEqual(stopped, [false]);
});

test('I27: held captions stop the recognition and its microphone, and a restart waits for the end of the hold', async () => {
  const calls = [];
  class Recognition { start() { calls.push('start'); } abort() { calls.push('abort'); } }
  const { liveCaptions } = load(['liveCaptions'], { clearTimeout() {}, performance: { now: () => 0 }, microphone: { forSpeech: () => false }, releaseMicrophone: stream => { if (stream) calls.push('mic off'); } });
  Object.assign(liveCaptions, { on: true, machine: { mode: 'server' }, trackStream: {}, Recognition: () => Recognition, speechApi: () => null, language: () => 'en' });
  liveCaptions.listen();
  liveCaptions.holdListening();
  liveCaptions.listen();   // (a retry that comes meanwhile)
  assert.deepEqual(calls, ['start', 'abort', 'mic off']);
  await liveCaptions.listenAgain();
  await liveCaptions.listenAgain();
  assert.deepEqual(calls, ['start', 'abort', 'mic off', 'start']);
  liveCaptions.holdListening();
  liveCaptions.on = false;   // (turned off meanwhile)
  await liveCaptions.listenAgain();
  assert.equal(calls.filter(call => call === 'start').length, 2);
});
