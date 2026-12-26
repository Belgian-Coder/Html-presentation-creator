// I27: Record a take pauses and resumes: the paused time is in no length, cue or subtitle, and the talk goes on where it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until } from './helpers.mjs';

/** A take that records with a clock `at.now`; the slide on show is state.currentIndex. */
function pausedStand(options = {}, extra = {}) {
  const at = { now: 0 }, calls = [], timers = [], notes = [], state = { currentIndex: 0, step: 0 }, names = ['a', 'b', 'c'];
  const stage = { dataset: {}, classList: { add() {}, remove() {} }, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, getAnimations: () => [] }, selfRunning = { paused: false, schedule() { calls.push('advance ' + (this.paused ? 'off' : 'on')); } };
  const { takeRecorder, takeWatch } = load(['takeRecorder', 'takeJoinPlan', 'takeHoldTalk', 'takeWatch'], { performance: { now: () => at.now }, state, stage, selfRunning, currentScene: () => ({ dataset: { name: names[state.currentIndex] }, contains: () => true, querySelectorAll: () => [] }),
    slideComponents: { mediaPlaces: () => [], resumeMedia() {} }, finishQuietly() {}, forceReflow() {}, playStepOf: () => 0, resetVideo() {},
    goToSlide: (index, end, restore) => { state.currentIndex = index; state.step = restore?.step ?? 0; }, goToStep: step => { state.step = step; }, setTimeout: (run, ms) => timers.push({ run, ms }), clearTimeout() {}, clearInterval() {}, document: { title: '' }, Blob,
    deck: { classList: { remove() {}, add() {} } }, ui: key => key, uiIcon: () => '', escapeHtml: text => text, formatMinutesSeconds: seconds => String(seconds), shortsBar() {}, runSafely: (name, run) => run(), showToast() {}, KEYS: { editor: ['e'] }, ink: {}, pointerTools: { isPinned: () => false }, picturePopout: {}, talkEnd: {}, settingsPanel: { isOpen: () => false }, viewerKeys: { isOpen: () => false }, ...extra });
  const recorder = { state: 'recording', pause() { this.state = 'paused'; calls.push('pause'); }, resume() { this.state = 'recording'; calls.push('resume'); }, requestData() { calls.push('flush'); }, stop() { this.state = 'inactive'; calls.push('stop'); } };
  const current = { segment: { id: 's', mime: 'video/webm', ms: 0, cues: [] }, recorder, chunks: [], seq: 0, writes: Promise.resolve(), started: 0, begun: true };
  Object.assign(takeRecorder, { phase: 'recording', options, current, stores: true, blobs: new Map(), showList() { this.phase = 'list'; }, showStart() {}, release() {}, forget: async () => {}, ask: async (mode, make, store) => ({ value: store ? 1 : make({ delete() {}, put: note => { notes.push(JSON.parse(JSON.stringify(note))); } }) }) });
  takeRecorder.mark();
  return { takeRecorder, takeWatch, at, calls, timers, notes, state, current };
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
  assert.deepEqual(notes.map(note => note.ms), [0, 4000, 4000, 4000], 'a tab closed while paused keeps the length up to the pause');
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
  const settle = timers.filter(timer => timer.ms === takeRecorder.SETTLE_MS);
  assert.equal(settle.length, 1);
  at.now = 5000; settle[0].run();
  assert.deepEqual(calls, ['pause', 'advance off', 'flush', 'resume', 'advance on']);
  assert.deepEqual(plain(current.segment.cues), [['a', 0, 0], ['b', 2, 1000]]);
});

test('Stop while paused, also between Resume and the recorder: the length ends at the pause and the recorder stays stopped', async () => {
  for (const resumed of [false, true]) {
    const { takeRecorder, at, calls, timers, current } = pausedStand({ shape: 'shorts' });
    at.now = 3000; takeRecorder.pause();
    at.now = 9000; if (resumed) takeRecorder.resume();
    takeRecorder.stop();
    if (resumed) timers.find(timer => timer.ms === takeRecorder.SETTLE_MS).run();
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
  const { takeHoldTalk } = load(['takeHoldTalk', 'takeWatch'], { state: { currentIndex: 0, step: 0 }, selfRunning, currentScene: () => ({ contains: () => true, querySelectorAll: () => [] }), stage: { dataset: {}, classList: { add() {}, remove() {} }, querySelectorAll: () => [clip, camera], addEventListener: (type, run) => { on[type] = run; }, removeEventListener: type => { delete on[type]; }, getAnimations: () => [] }, deck: { classList: { add() {}, remove() {} } }, slideComponents: { mediaPlaces: () => [], resumeMedia() {} }, playStepOf: () => 0 });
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

test('1: words spoken only during a pause whose end was padded past resume stay out of subtitles', () => {
  const { transcriptForTake } = load(['transcriptForTake']);
  const segments = [{ at: 0, ms: 10000, cut: null, pauses: [[5000, 10000]] }];
  const out = transcriptForTake([
    { text: 'during pause', start: 14500, end: 15820 },
    { text: 'at resume', start: 15000, end: 16000 },
  ], 0, segments);
  assert.deepEqual(plain(out.map(item => [item.text, item.start, item.end])), [['at resume', 5000, 6000]]);
});

test('3: Pause waits for the flushed chunk write and warns once when the store refuses it', async () => {
  const toasts = [], labels = [], bar = {
    classes: new Set(),
    classList: { toggle(name, on) { if (on) bar.classes.add(name); else bar.classes.delete(name); }, remove(name) { bar.classes.delete(name); }, add(name) { bar.classes.add(name); } },
    querySelector(sel) {
      if (sel === '.take-label') return { set textContent(v) { labels.push(v); }, get textContent() { return labels.at(-1) || ''; } };
      if (sel === '.take-pause') return { innerHTML: '', disabled: false };
      if (sel === '.take-stop span' || sel === '.take-count' || sel === '.take-time' || sel === '.take-camera-toggle' || sel === '.take-camera-move') return { textContent: '', innerHTML: '', hidden: false, setAttribute() {} };
      return null;
    },
    contains: () => false,
  };
  let releaseWrite, writeStarted = false, forgotten = [];
  const { takeRecorder } = load(['takeRecorder', 'takeJoinPlan', 'takeHoldTalk', 'takeWatch'], {
    performance: { now: () => 2000 }, state: { currentIndex: 0, step: 0 },
    stage: { querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, classList: { add() {}, remove() {} }, dataset: {} },
    selfRunning: { paused: false, schedule() {} },
    currentScene: () => ({ dataset: { name: 'a' }, contains: () => true, querySelectorAll: () => [] }),
    slideComponents: { mediaPlaces: () => [], resumeMedia() {} },
    finishQuietly() {}, forceReflow() {}, playStepOf: () => 0,
    setTimeout: () => 1, clearTimeout() {}, clearInterval() {}, document: { title: '', activeElement: null }, Blob,
    deck: { classList: { remove() {}, add() {} } }, ui: key => key, uiIcon: () => '', escapeHtml: s => s,
    formatMinutesSeconds: s => String(s), shortsBar() {}, runSafely: (n, r) => r(), showToast: text => toasts.push(text),
    KEYS: { editor: ['e'] }, ink: {}, pointerTools: { isPinned: () => false }, picturePopout: {}, talkEnd: {},
  });
  const current = { segment: { id: 'r', mime: 'video/webm', ms: 0, cues: [], retakes: { keep: [['old', 1000]], drop: [] } }, recorder: { state: 'recording', pause() { this.state = 'paused'; }, requestData() {} }, chunks: [], seq: 0, writes: Promise.resolve(), started: 0, begun: true };
  Object.assign(takeRecorder, { phase: 'recording', options: {}, bar, current, stores: true, blobs: new Map(), forget: async ids => { forgotten.push(...ids); },
    ask: async (mode, make, store) => {
      if (store === 'chunks') { writeStarted = true; await new Promise(done => { releaseWrite = done; }); return null; }
      return { value: 1 };
    },
  });
  const paused = takeRecorder.pause();
  assert.equal(bar.classes.has('is-paused'), false, 'bar must not say Paused before the flushed chunk is stored');
  takeRecorder.saveChunk(current, new Blob(['x']));
  await new Promise(done => setImmediate(done));
  assert.equal(writeStarted, true);
  assert.equal(bar.classes.has('is-paused'), false, 'still waiting for IndexedDB');
  releaseWrite();
  await paused;
  assert.equal(bar.classes.has('is-paused'), true);
  assert.deepEqual(toasts, ['take.notKept']);
  assert.deepEqual(forgotten, ['r'], 'failed retake is forgotten before Paused shows');
});

test('4: resuming a Shorts take by key adds is-away so the tucked bar hides under the pointer', () => {
  const { takeRecorder, current } = pausedStand({ shape: 'shorts' });
  const classes = new Set();
  takeRecorder.bar = {
    contains: () => false,
    classList: { add: name => classes.add(name), remove: name => classes.delete(name), toggle(name, on) { if (on) classes.add(name); else classes.delete(name); } },
    querySelector: () => ({ textContent: '', innerHTML: '', hidden: false, setAttribute() {} }),
  };
  takeRecorder.pause();
  classes.delete('is-away');
  key(takeRecorder, ' ');
  assert.equal(classes.has('is-away'), true);
  assert.equal(current.resuming, true);
});

test('5: after a slide move, resume snaps the Shorts crop immediately instead of easing from the other slide', () => {
  const { takeRecorder, state, current } = pausedStand({ shape: 'shorts' });
  let snapped = 0;
  takeRecorder.composer = { snap() { snapped++; } };
  state.currentIndex = 0;
  takeRecorder.pause();
  state.currentIndex = 1;
  takeRecorder.resume();
  assert.equal(snapped, 1);
  // Also test shortsComposer.snap() directly
  const drawn = [], crops = new Map([['a', { x: 0.1, y: 0.1, width: 0.4, height: 0.4 }], ['b', { x: 0.5, y: 0.5, width: 0.4, height: 0.4 }]]);
  let active = 'a', now = 0, intervalRun = null;
  const { shortsComposer } = load(['shortsComposer', 'shortsCrop', 'carouselCrop', 'SHORTS'], {
    SHORTS: { size: [1080, 1920], camera: { x: 0, y: 0, width: 1080, height: 740 }, slide: { x: 30, y: 760, width: 930, height: 680 }, middle: { x: 30, y: 420, width: 930, height: 900 }, minCrop: 0.4 },
    document: { createElement: () => ({ width: 0, height: 0, getContext: () => ({}), setAttribute() {}, classList: { toggle() {} }, remove() {}, captureStream: () => ({ getVideoTracks: () => [{ stop() {} }] }) }) },
    getComputedStyle: () => ({ getPropertyValue: () => '#000' }), root: {}, stage: { appendChild() {} },
    shortsFrames: () => ({ read: () => null, stop() {} }), shortsVideo: () => null,
    shortsDraw: (ctx, info) => drawn.push({ name: active, crop: info.crop }),
    currentScene: () => ({ dataset: { name: active } }), performance: { now: () => now },
    setInterval: fn => { intervalRun = fn; return 1; }, clearInterval() {},
  });
  const composer = shortsComposer.start({ getVideoTracks: () => [{}] }, null, crops, 'element');
  intervalRun();
  const cropA = JSON.parse(JSON.stringify(drawn.at(-1).crop));
  active = 'b'; now = 100; intervalRun(); now = 600; intervalRun();
  assert.notDeepEqual(JSON.parse(JSON.stringify(drawn.at(-1).crop)), cropA);
  active = 'a'; now = 700;
  composer.snap();
  assert.deepEqual(JSON.parse(JSON.stringify(drawn.at(-1).crop)), cropA);
  composer.stop();
});

test('6: flushed pause chunk arriving after resume keeps the pause timestamp in keptMs', async () => {
  const { takeRecorder, at, notes, current } = pausedStand();
  at.now = 4000; takeRecorder.pause();
  at.now = 10000; takeRecorder.resume();   // goOn clears pausedAt, shifts started to 6000
  at.now = 10600; takeRecorder.saveChunk(current, new Blob(['ok']));   // passed() is 4600, flushed slice ended at 4000
  await current.writes;
  assert.equal(current.keptMs, 4000);
  let seq = 0;
  takeRecorder.ask = async (mode, make, store) => store === 'chunks' ? null : { value: make({ delete() {}, put: note => notes.push(JSON.parse(JSON.stringify(note))) }) };
  at.now = 11000; takeRecorder.saveChunk(current, new Blob(['full']));
  await current.writes;
  assert.equal(notes.at(-1).ms, 4000);
});

test('7: full store after chunks longer than 1 s keeps real keptMs and cues in journal and finish', async () => {
  const { takeRecorder, at, notes, state, current } = pausedStand();
  at.now = 1200; takeRecorder.saveChunk(current, new Blob(['1']));
  at.now = 2250; state.currentIndex = 1; takeRecorder.mark();
  at.now = 2320; takeRecorder.pause();
  takeRecorder.saveChunk(current, new Blob(['2']));
  await current.writes;
  takeRecorder.ask = async (mode, make, store) => store === 'chunks' ? null : { value: make({ delete() {}, put: note => notes.push(JSON.parse(JSON.stringify(note))) }) };
  takeRecorder.saveChunk(current, new Blob(['3']));
  await current.writes;
  assert.equal(notes.at(-1).ms, 2320);
  assert.deepEqual(plain(notes.at(-1).cues), [['a', 0, 0], ['b', 0, 2250]]);
  await takeRecorder.finish(current);
  assert.equal(notes.at(-1).ms, 2320);
  assert.deepEqual(plain(notes.at(-1).cues), [['a', 0, 0], ['b', 0, 2250]]);
});

test('8: leaving a slide while paused restores it without transition or entrance, at the same click and media position', () => {
  const calls = [], state = { currentIndex: 1, step: 2, pushBusyUntil: 999 }, stageClasses = new Set(), finished = [];
  const origin = { id: 'origin', dataset: { name: 'b' }, contains: () => true, querySelectorAll: () => [clip] };
  const other = { id: 'other', dataset: { name: 'c' }, contains: () => false, querySelectorAll: () => [] };
  const clip = { paused: false, currentTime: 4.2, pause() { this.paused = true; }, play() { this.paused = false; return Promise.resolve(); }, getAttribute: () => null };
  const stage = { dataset: { transition: 'push' }, classList: { add: c => stageClasses.add(c), remove: c => stageClasses.delete(c) }, querySelectorAll: () => [clip], addEventListener() {}, removeEventListener() {}, getAnimations: () => [] };
  const { takeHoldTalk } = load(['takeHoldTalk', 'takeWatch'], {
    MEDIA_PLAYED: 'video, audio', state, stage, deck: { classList: { add() {}, remove() {} } }, selfRunning: { paused: false, schedule() {} },
    currentScene: () => state.currentIndex === 1 ? origin : other,
    slideComponents: { mediaPlaces: s => [{ time: clip.currentTime, playing: !clip.paused }], resumeMedia() {} },
    goToSlide: (index, end, restore) => { calls.push({ index, end, restore: plain(restore), instant: stageClasses.has('is-take-instant') }); state.currentIndex = index; state.step = restore?.step ?? 0; clip.currentTime = restore?.media?.[0]?.time ?? 0; },
    goToStep: step => { state.step = step; },
    finishQuietly: scene => finished.push(scene.id), forceReflow() {}, playStepOf: () => 0, performance: { now: () => 0 },
  });
  const held = takeHoldTalk();
  state.currentIndex = 2; state.step = 0; clip.currentTime = 0;
  assert.equal(held.back(), true);
  assert.deepEqual(calls, [{ index: 1, end: false, restore: { step: 2, media: [{ time: 4.2, playing: true }] }, instant: true }]);
  assert.equal(stage.dataset.transition, 'none');
  assert.equal(state.pushBusyUntil, 0);
  assert.equal(stageClasses.has('is-take-instant'), false);
  assert.deepEqual(finished, ['other', 'origin']);
  assert.equal(clip.currentTime, 4.2);
});

test('9: Resume keeps the remaining automatic-advance delay', () => {
  const timers = [];
  let now = 0, id = 0;
  const addTimer = (run, ms) => { const tid = ++id; timers.push({ id: tid, run, ms }); return tid; };
  const dropTimer = tid => { const at = timers.findIndex(t => t.id === tid); if (at >= 0) timers.splice(at, 1); };
  const selfRunning = { paused: false, timer: null, fire() {}, schedule() { if (this.timer) { dropTimer(this.timer); this.timer = null; } if (!this.paused) this.timer = addTimer(() => this.fire(), 8000); } };
  const { takeHoldTalk, takeWatch } = load(['takeHoldTalk', 'takeWatch'], {
    state: { currentIndex: 0, step: 0 }, CONFIG: { selfRunningMaxSeconds: 600 }, clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
    currentScene: () => ({ getAttribute: name => name === 'data-advance' ? '8' : null, contains: () => true, querySelectorAll: () => [] }),
    stage: { querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, getAnimations: () => [] },
    deck: { classList: { add() {}, remove() {} } }, selfRunning, performance: { now: () => now },
    setTimeout: addTimer, clearTimeout: dropTimer,
  });
  takeWatch.watch();
  selfRunning.schedule();
  assert.equal(timers.at(-1).ms, 8000);
  now = 7000;
  const held = takeHoldTalk();
  now = 20000;
  held.free();
  assert.equal(timers.at(-1).ms, 1000, 'only 1 s remained when paused at 7 s of an 8 s slide');
});

test('10: free() does not start a clip whose click step is ahead of the restored step', () => {
  const played = [], on = {}, state = { currentIndex: 0, step: 1 };
  const make = (name, step) => ({ paused: false, getAttribute: attr => attr === 'data-play-step' ? String(step) : null, pause() { this.paused = true; }, play() { this.paused = false; played.push(name); return Promise.resolve(); } });
  const clipNow = make('step1', 1), clipLater = make('step2', 2);
  const { takeHoldTalk } = load(['takeHoldTalk', 'takeWatch'], {
    state, selfRunning: { paused: false, schedule() {} }, currentScene: () => ({ contains: () => true, querySelectorAll: () => [] }),
    stage: { querySelectorAll: () => [clipNow], addEventListener: (type, fn) => { on[type] = fn; }, removeEventListener() {}, getAnimations: () => [] },
    deck: { classList: { add() {}, remove() {} } }, playStepOf: el => Math.max(0, parseInt(el.getAttribute('data-play-step'), 10) || 0),
  });
  const held = takeHoldTalk();
  state.step = 2; on.play({ target: clipLater });
  state.step = 1;
  held.free();
  assert.deepEqual(played, ['step1']);
});

test('11: slide animations, cinematic opening timer and rAF count-ups pause during a pause and resume cleanly', () => {
  const deckClasses = new Set(), timers = [], rafQueue = [], anim = { playState: 'running', pause() { this.playState = 'paused'; }, play() { this.playState = 'running'; } };
  let now = 0, tid = 0, rid = 0;
  const scene = { contains: () => true, querySelectorAll: () => [], getAttribute: () => null };
  const cinematicOpening = { scene: null, timer: 0, durationMs: 2400, start(s) { this.scene = s; this.timer = setTimeout(() => this.finish(), this.durationMs); }, finish() { this.scene = null; } };
  const windowStub = {
    requestAnimationFrame: fn => { const id = ++rid; rafQueue.push({ id, fn }); return id; },
    cancelAnimationFrame: id => { const at = rafQueue.findIndex(r => r.id === id); if (at >= 0) rafQueue.splice(at, 1); },
  };
  const { takeHoldTalk, takeWatch } = load(['takeHoldTalk', 'takeWatch'], {
    state: { currentIndex: 0, step: 0 }, selfRunning: { paused: false, schedule() {} }, currentScene: () => scene,
    stage: { querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, getAnimations: () => [anim] },
    deck: { classList: { add: c => deckClasses.add(c), remove: c => deckClasses.delete(c) } },
    cinematicOpening, window: windowStub, performance: { now: () => now },
    setTimeout: (run, ms) => { const id = ++tid; timers.push({ id, run, ms }); return id; },
    clearTimeout: id => { const at = timers.findIndex(t => t.id === id); if (at >= 0) timers.splice(at, 1); },
  });
  takeWatch.watch();
  cinematicOpening.start(scene);
  const seen = [];
  now = 1000;
  const held = takeHoldTalk();
  windowStub.requestAnimationFrame(t => seen.push(t));
  assert.equal(deckClasses.has('is-take-held'), true);
  assert.equal(anim.playState, 'paused');
  assert.equal(timers.length, 0, 'cinematic opening timer waits during pause');
  assert.equal(rafQueue.length, 0, 'pending rAF waits during pause');
  now = 6000;
  held.free();
  assert.equal(deckClasses.has('is-take-held'), false);
  assert.equal(anim.playState, 'running');
  assert.equal(timers[0].ms, 1400, 'only 1400 ms remain of the 2400 ms opening');
  assert.equal(rafQueue.length, 1);
  rafQueue.shift().fn(6016);
  assert.deepEqual(seen, [1016], 'rAF callback sees paused time removed');
  const outside = [];
  windowStub.requestAnimationFrame(t => outside.push(t));
  rafQueue.shift().fn(7000);
  assert.deepEqual(outside, [7000], 'a new animation started after resume uses unshifted time');
});

test('12: Ctrl+K does not open Go to or make the take bar inert while paused', async () => {
  const bar = { inert: false }, deckClasses = new Set();
  const deck = { children: [bar], classList: { add: c => deckClasses.add(c), remove: c => deckClasses.delete(c), contains: c => deckClasses.has(c) } };
  const goToBox = { opened: false, available: () => true, behindWindow: () => false, isOpen() { return this.opened; }, open() { this.opened = true; bar.inert = true; },
    onGlobalKey(event) { if (event.ctrlKey && event.key.toLowerCase() === 'k' && this.available() && !this.behindWindow()) { this.open(); return true; } return false; } };
  const { takeRecorder } = load(['takeRecorder', 'takeWatch'], {
    deck, goToBox, addEditorStyles() {}, window: { addEventListener() {} }, document: { title: '' },
  });
  Object.assign(takeRecorder, { stored: async () => [], showStart() {}, showList() {} });
  await takeRecorder.setUp({ height: 1080, format: 'auto', camera: '', shape: '', crops: new Map() });
  deck.classList.add('is-take-recording');
  assert.equal(goToBox.onGlobalKey({ ctrlKey: true, key: 'k' }), false);
  assert.equal(bar.inert, false);
});

test('13: F5 and Shift+F5 while paused are prevented so they do not reload the tab; Tab and F11 still pass through', () => {
  const { takeRecorder, calls } = pausedStand();
  takeRecorder.pause();
  assert.deepEqual(key(takeRecorder, 'F5'), { stopped: true, prevented: true });
  assert.deepEqual(key(takeRecorder, 'F5', { shiftKey: true }), { stopped: true, prevented: true });
  assert.deepEqual(key(takeRecorder, 'Tab'), { stopped: true, prevented: false });
  assert.deepEqual(key(takeRecorder, 'F11'), { stopped: true, prevented: false });
  assert.ok(!calls.includes('resume'));
});

test('1: Pause ends the transcript line and listens to nothing; Resume, or Stop while paused, listens again', () => {
  const { takeRecorder, at, calls, current } = pausedStand({}, { transcriptKeeper: { session: {}, cut() { calls.push('cut'); } }, liveCaptions: { on: true, holdListening() { calls.push('hold'); }, listenAgain() { calls.push('again'); } } });
  const heard = () => calls.filter(item => ['cut', 'hold', 'again', 'resume'].includes(item));
  at.now = 4000; takeRecorder.pause();
  assert.deepEqual(heard(), ['cut', 'hold']);
  at.now = 9000; takeRecorder.resume();
  assert.deepEqual(heard(), ['cut', 'hold', 'resume', 'again']);
  at.now = 10000; takeRecorder.pause();
  at.now = 11000; takeRecorder.stop();
  takeRecorder.finish(current);
  assert.deepEqual(heard().slice(4), ['cut', 'hold', 'again']);
});

test('3: a store that refuses a piece while recording warns at Stop, not in a message the recording hides', async () => {
  const toasts = [];
  const { takeRecorder, at, current } = pausedStand({}, { showToast: text => toasts.push(text) });
  takeRecorder.ask = async (mode, make, store) => store ? null : { value: 1 };
  at.now = 1000; takeRecorder.saveChunk(current, new Blob(['x']));
  await current.writes;
  assert.deepEqual(toasts, []);
  at.now = 2000; takeRecorder.stop();
  takeRecorder.finish(current);
  await until(() => toasts.length);
  assert.deepEqual(toasts, ['take.notKept']);
});

test('8: the same slide moved by a click comes back without transition, its clip where it was', () => {
  const state = { currentIndex: 0, step: 1 }, classes = new Set(), seen = [];
  const clip = { paused: true, currentTime: 3.5, pause() {}, play: () => Promise.resolve() };
  const scene = { contains: () => true, querySelectorAll: () => [clip] };
  const { takeHoldTalk } = load(['takeHoldTalk', 'takeWatch', 'MEDIA_PLAYED'], {
    state, selfRunning: { paused: false, schedule() {} }, currentScene: () => scene, deck: { classList: { add() {}, remove() {} } },
    stage: { dataset: {}, classList: { add: name => classes.add(name), remove: name => classes.delete(name) }, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, getAnimations: () => [] },
    slideComponents: { mediaPlaces: () => [{ time: 3.5, playing: false }], resumeMedia() {} },
    goToStep: step => { seen.push(classes.has('is-take-instant')); state.step = step; clip.currentTime = 0; },
    finishQuietly: () => seen.push('finished'), forceReflow() {}, playStepOf: () => 0, performance: { now: () => 0 },
  });
  const held = takeHoldTalk();
  state.step = 2;
  assert.equal(held.back(), true);
  assert.deepEqual(seen, [true, 'finished']);
  assert.equal(clip.currentTime, 3.5);
  assert.equal(classes.size, 0);
});

test('a pause without a flush warns before the tab can lose the last 700 ms', async () => {
  const warnings = [];
  const { takeRecorder, at, current, timers } = pausedStand({}, { showToast: text => warnings.push(text) });
  at.now = 1000;
  takeRecorder.saveChunk(current, new Blob(['first']));
  await current.writes;
  at.now = 1700;
  const paused = takeRecorder.pause();
  timers.find(timer => timer.ms === 1000).run();
  await paused;
  assert.equal(current.keptMs, 1000);
  assert.deepEqual(warnings, ['take.recoveryIncomplete']);
});

test('Shorts resume rechecks the slide and click after the bar settles', () => {
  const { takeRecorder, state, timers, current } = pausedStand({ shape: 'shorts' });
  takeRecorder.pause();
  takeRecorder.resume();
  state.currentIndex = 2;
  state.step = 1;
  timers.find(timer => timer.ms === takeRecorder.SETTLE_MS).run();
  assert.equal(current.recorder.state, 'recording');
  assert.deepEqual([state.currentIndex, state.step], [0, 0]);
  assert.deepEqual(plain(current.segment.cues), [['a', 0, 0]]);
});

test('an empty pause flush reports an earlier failed write once', async () => {
  const warnings = [];
  const { takeRecorder, current } = pausedStand({}, { showToast: text => warnings.push(text) });
  takeRecorder.ask = async () => null;
  takeRecorder.saveChunk(current, new Blob(['lost']));
  await current.writes;
  assert.deepEqual(warnings, []);
  const paused = takeRecorder.pause();
  current.onFlush();
  await paused;
  assert.deepEqual(warnings, ['take.notKept']);
});

test('a late successful flush journals only the recorded part and its cues', async () => {
  const { takeRecorder, at, current, notes, state } = pausedStand();
  at.now = 1700;
  takeRecorder.pause();
  at.now = 2700;
  takeRecorder.resume();
  at.now = 3000;
  state.currentIndex = 1;
  takeRecorder.mark();
  at.now = 3300;
  takeRecorder.saveChunk(current, new Blob(['late']));
  await current.writes;
  assert.deepEqual(notes.map(note => note.ms), [0, 0, 1700]);
  assert.deepEqual(notes.at(-1).cues, [['a', 0, 0]]);
});

test('only a hold intercepts frames and native ids still cancel during it', () => {
  const cancelled = [], request = () => 1, cancel = id => cancelled.push(id);
  const window = { requestAnimationFrame: request, cancelAnimationFrame: cancel };
  const { takeRecorder, current, takeWatch } = pausedStand({}, { window, currentScene: () => ({ dataset: { name: 'a' }, getAttribute: () => null }) });
  takeWatch.watch();
  assert.equal(window.requestAnimationFrame, request);
  assert.equal(window.cancelAnimationFrame, cancel);
  for (const stop of [false, true]) {
    const id = window.requestAnimationFrame(() => {});
    takeRecorder.pause();
    assert.notEqual(window.requestAnimationFrame, request);
    const queued = window.requestAnimationFrame(() => {});
    window.cancelAnimationFrame(id);
    window.cancelAnimationFrame(queued);
    if (stop) current.held.free(true); else takeRecorder.resume();
    assert.equal(window.requestAnimationFrame, request);
    assert.equal(window.cancelAnimationFrame, cancel);
  }
  assert.deepEqual(cancelled, [1, 1]);
});

test('resume restores a seek even on the same slide and click', () => {
  const clip = { currentTime: 4, paused: true };
  const scene = { dataset: { name: 'a' }, querySelectorAll: () => [clip] };
  const { takeRecorder } = pausedStand({}, { MEDIA_PLAYED: 'video', currentScene: () => scene,
    slideComponents: { mediaPlaces: () => [{ time: clip.currentTime, playing: false }] } });
  takeRecorder.pause();
  clip.currentTime = 1;
  takeRecorder.resume();
  assert.equal(clip.currentTime, 4);
});

test('Ctrl+K and Cmd+K cannot move focus to the browser during recording or pause', () => {
  const { takeRecorder } = pausedStand();
  for (const paused of [false, true]) {
    if (paused) takeRecorder.pause();
    for (const modifier of [{ ctrlKey: true }, { metaKey: true }]) {
      assert.deepEqual(key(takeRecorder, 'k', modifier), { stopped: true, prevented: true });
    }
  }
});

test('I27: Resume by key before the last piece is stored: the button waits until the recorder really goes on', async () => {
  const { takeRecorder, timers, current } = pausedStand({ shape: 'shorts' }), button = { disabled: false }, other = { textContent: '', innerHTML: '', hidden: false, setAttribute() {} };
  takeRecorder.bar = { contains: () => false, classList: { add() {}, remove() {}, toggle() {} }, querySelector: name => (name === '.take-pause' ? button : other) };
  const paused = takeRecorder.pause();
  key(takeRecorder, ' ');
  takeRecorder.saveChunk(current, new Blob(['end']));
  await paused;
  assert.deepEqual([current.resuming, button.disabled], [true, true]);
  timers.find(timer => timer.ms === takeRecorder.SETTLE_MS).run();
  assert.deepEqual([current.resuming, current.pausing, button.disabled], [false, false, false]);
});

test('I27: a piece that was made before Pause does not count as the last one', async () => {
  const { takeRecorder, at, current } = pausedStand();
  at.now = 1700;
  let shown = false;
  const paused = takeRecorder.pause().then(() => { shown = true; });
  takeRecorder.saveChunk(current, new Blob(['queued']), 1000);
  await current.writes;
  await new Promise(done => setImmediate(done));
  assert.deepEqual([shown, current.pausing, current.keptMs, current.flushedAt], [false, true, 1000, 1700]);
  takeRecorder.saveChunk(current, new Blob(['end']), 1701);
  await paused;
  assert.deepEqual([current.pausing, current.keptMs], [false, 1700]);
});

test('I27: every frame of a running count-up leaves out the pause, also after a second one; a loop gets the real time', () => {
  let now = 1000, id = 0;
  const queue = [], seen = [], loop = [];
  const window = { requestAnimationFrame: run => { queue.push(run); return ++id; }, cancelAnimationFrame() {} };
  const { takeWatch } = load(['takeWatch'], { window, performance: { now: () => now } });
  const tick = time => { seen.push(time); window.requestAnimationFrame(tick); };
  const again = time => { loop.push(time); window.requestAnimationFrame(next => again(next)); };
  const frame = time => { now = time; queue.splice(0).forEach(run => run(time)); };
  takeWatch.pauseRaf();
  window.requestAnimationFrame(tick);
  window.requestAnimationFrame(again);
  now = 6000; takeWatch.resumeRaf();
  frame(6016); frame(6032);
  assert.deepEqual(seen, [1016, 1032]);
  assert.deepEqual(loop, [1016, 6032]);
  takeWatch.pauseRaf();
  frame(6048);   // (asked for before the hold)
  now = 9048; takeWatch.resumeRaf();
  frame(9064); frame(9080);
  assert.deepEqual(seen, [1016, 1032, 1048, 1064, 1080]);
});

test('I28: the timers of the text effects wait during a hold and go on with the time they had left', () => {
  let now = 0, id = 0;
  const timers = new Map(), ran = [];
  const { slideClock, takeHoldTalk } = load(['slideClock', 'takeHoldTalk', 'takeWatch'], {
    performance: { now: () => now }, setTimeout: (run, ms) => { timers.set(++id, { run, at: now + ms }); return id; }, clearTimeout: key => timers.delete(key),
    state: { currentIndex: 0, step: 0 }, selfRunning: { paused: false, schedule() {} }, currentScene: () => ({ contains: () => true, querySelectorAll: () => [] }), deck: { classList: { add() {}, remove() {} } },
    stage: { querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, getAnimations: () => [] },
  });
  /** Moves the clock on in steps of 5 ms and runs the timers that are due. */
  const pass = ms => { for (const end = now + ms; now < end;) { now += 5; for (const [key, timer] of [...timers]) if (timer.at <= now) { timers.delete(key); timer.run(); } } };
  slideClock.after(() => ran.push('once ' + now), 100);
  const every = slideClock.every(() => ran.push('every ' + now), 40);
  pass(60);
  assert.deepEqual(ran, ['every 40']);
  const held = takeHoldTalk();
  pass(3000);
  assert.deepEqual([ran.length, slideClock.now()], [1, 60]);
  held.free();
  assert.equal(slideClock.now(), 60);
  pass(20);
  slideClock.clear(every);
  pass(40);
  assert.deepEqual(ran, ['every 40', 'every 3080', 'once 3100']);
  assert.equal(slideClock.waits.size, 0);
});
