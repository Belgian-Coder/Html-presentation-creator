// Round 336, the show (second review): what a person who presents or watches can notice, and loops that never rest.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { load, plain, jsParts, sourceOf, readRepo } from './helpers.mjs';

const part = name => jsParts.find(item => item.name === name).text;
/** The effects one part pushes, and its context (the whole part run with stubs). */
function partOf(file, stubs = {}, instead = {}) {
  const context = vm.createContext({ effects: [], ...stubs });
  vm.runInContext(part(file), context);
  Object.assign(context, instead);
  context.byName = Object.fromEntries(context.effects.map(effect => [effect.name, effect]));
  return context;
}
const classes = (...start) => {
  const set = new Set(start);
  return { add: (...names) => names.forEach(name => set.add(name)), remove: (...names) => names.forEach(name => set.delete(name)), contains: name => set.has(name), toggle: (name, on) => (on ? set.add(name) : set.delete(name)), list: () => [...set] };
};

test('a clip stopped at its End at is not sought again and again', () => {
  const { mediaTrim } = load(['mediaTrim'], { HTMLMediaElement: Object, clearTimeout() {}, setTimeout() {} });
  let seeks = 0;
  const media = { paused: true, loop: false, getAttribute: name => (name === 'data-trim-end' ? '5' : null), hasAttribute: () => true, pause() {}, get currentTime() { return 5; }, set currentTime(value) { seeks++; } };
  mediaTrim.keep(media, 'timeupdate');
  assert.equal(seeks, 0);
});

test('a live screen cropped again takes the frame once, and nothing outside the crop shows', () => {
  const context = partOf('07-fx-live-screen.js', { clamp: (value, min, max) => Math.min(max, Math.max(min, value)), window: null });
  const listeners = {};
  context.window = { addEventListener: (type, run) => { listeners[type] = run; }, removeEventListener() {} };
  const view = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) }, select = { style: {} };
  const el = { classList: classes('is-cropping'), querySelector: selector => (selector === '.fx-ls-view' ? view : select) };
  const crop = { x: .5, y: .5, w: .5, h: .5 };
  const liveScreen = vm.runInContext('liveScreen', context);
  const run = { crop, fitted: context.liveCropFit(crop, 1, 1) };
  let chosen = null;
  liveScreen.run = () => run;
  liveScreen.setCrop = (element, next) => { chosen = next; };
  liveScreen.dragStart(el, { button: 0, pointerId: 1, clientX: 0, clientY: 0, stopPropagation() {}, preventDefault() {} });
  listeners.pointerup({ pointerId: 1, clientX: 100, clientY: 100 });
  assert.deepEqual(plain(chosen), crop);
  const media = [{ style: {} }, { style: {} }];
  const fitted = { querySelector: selector => (selector === '.fx-ls-view' ? { clientWidth: 100, clientHeight: 100 } : selector === '.fx-ls-video' ? media[0] : media[1]) };
  liveScreen.runs.set(fitted, { crop: { x: .25, y: 0, w: .25, h: 1 } });
  liveScreen.fit(fitted);
  assert.equal(media[0].style.clipPath, 'inset(0% 50% 0% 25%)');
});

test('a chart count rests while its bar is held', () => {
  let asked = 0;
  const { chartCounter } = load(['chartCounter'], { requestAnimationFrame: () => ++asked, chartCountText: () => '0', cubicBezier: () => 0 });
  const node = { textContent: '' };
  chartCounter.run(node, '42', { playState: 'paused', effect: { getComputedTiming: () => ({ localTime: 1, delay: 0, duration: 100 }) } }, '.');
  asked = 0;
  chartCounter.tick();
  assert.deepEqual([node.textContent, asked, chartCounter.runs.size], ['42', 0, 0]);
});

test('two values a hair apart draw an axis instead of looping for ever', () => {
  let pushes = 0;
  const source = sourceOf('chartTicks').replace('list.push(', 'guard(); list.push(');
  const context = vm.createContext({ chartNiceMax: load(['chartNiceMax']).chartNiceMax, guard: () => { if (++pushes > 1000) throw new Error('endless'); } });
  vm.runInContext(source + '\nresult = chartTicks(1, 1.0000000000000002);', context);
  assert.deepEqual(plain(context.result.list), [1, 1.0000000000000002]);
  assert.match(sourceOf('intervalAxis'), /Number\.isSafeInteger/);
});

test('kinetic words take times in seconds', () => {
  const context = partOf('07-fx-text.js', {
    cssTimeMs: (el, name) => (name === '--split-stagger' ? 400 : 300), getComputedStyle: () => ({ getPropertyValue: name => (name === '--split-stagger' ? '0.4s' : '0.3s') }),
    setTimeout: () => 0, performance: { now: () => 0 },
  }, { kineticStop() {}, kineticStep: gap => gap });
  let written;
  context.fxRuntimeVars = (element, vars) => { written = vars; };
  const el = { _fx: { timers: [] }, classList: classes(), querySelectorAll: () => [], querySelector: () => null, parentElement: {} };
  context.byName.kinetic.enter(el, null, {});
  assert.equal(written['--kin-step'], '400ms');
});

test('particles that stand still ask for no more frames', () => {
  let asked = 0;
  const context = partOf('07-fx-special.js', { requestAnimationFrame: () => ++asked, clamp: (value, min, max) => Math.min(max, Math.max(min, value)), performance: { now: () => 0 } });
  const drawing = { clearRect() {}, fillRect() {} };
  const rest = Object.assign([[1, 1]], { draw() {} });
  const el = { _fx: { running: true, last: 0, which: 0, sets: [rest], particles: [{ x: 1, y: 1, vx: 0, vy: 0, wake: 0, k: .1, tone: 0, size: 2 }], solid: 1, pointer: null, context: drawing, colors: [], cssWidth: 1, cssHeight: 1 } };
  context.particlesFrame(el, 16);
  assert.equal(asked, 0);
  el._fx.pointer = { x: 500, y: 500 };
  context.particlesFrame(el, 32);
  assert.equal(asked, 1);
});

test('the second particle headline is held back until its click, and a still copy shows the first', () => {
  const context = partOf('07-fx-special.js');
  const particles = context.byName.particles;
  const el = { _fx: {}, classList: classes() };
  context.particlesShow = () => {};
  particles.step(el, 1, null, {});
  assert.ok(el.classList.contains('is-second'));
  particles.step(el, 0, null, {});
  assert.ok(!el.classList.contains('is-second'));
  particles.first(el);
  assert.ok(el.classList.contains('fx-static'));
  assert.match(part('06-behaviours.js'), /\.fx-particles\.fx-live:not\(\.is-second\) \.fx-particles-second/);
});

test('ranking and chat have a picture of their own before the first click', () => {
  const context = partOf('07-fx-compare-media.js');
  const placed = [], ranking = context.byName.ranking || context.effects.find(effect => effect.slotsAt);
  const row = { style: { removeProperty() {} }, querySelector: () => null };
  const list = { querySelectorAll: () => [row] };
  ranking.slotsAt = () => [3];
  ranking.place = (el, slots, animate) => placed.push([slots, animate]);
  ranking.first(list);
  assert.deepEqual(plain(placed), [[[3], false]]);
  const chat = context.effects.find(effect => effect.typingBubble), message = { classList: classes('fx-in') }, waits = [];
  chat.waiting = (el, first) => waits.push(first);
  chat.first({ classList: classes(), querySelectorAll: () => [message], querySelector: () => message });
  assert.deepEqual([message.classList.contains('fx-in'), waits[0] === message], [false, true]);
});

test('a still copy of the applause slide shows its sample again', () => {
  const { applauseMeter } = load(['applauseMeter', 'applauseSample'], { fxRuntimeVars() {}, scenes: [], clamp: value => value });
  const el = { classList: classes('is-measured', 'is-stamped'), closest: () => ({}), getAttribute: () => null, querySelector: () => null };
  applauseMeter.build(el);
  assert.deepEqual(el.classList.list(), []);
});

test('the end of the talk under a hold screen ends the camera there, and a shared screen stops', () => {
  const calls = [], live = {};
  const { open } = load([['open', '08-talk-end.js']], {
    state: { currentIndex: 0 }, presenterTimer: { elapsedMs: () => 0 }, transcriptKeeper: { talkEnded() {} }, sync: { isAudience: false },
    liveCamera: { stopAll: tell => calls.push(['camera', tell]) }, currentScene: () => ({ querySelectorAll: () => [live] }), liveScreen: { stop: el => calls.push(['screen', el === live]) },
  });
  assert.throws(() => open.call({ element: null, build: () => { throw new Error('far enough'); } }), /far enough/);
  assert.deepEqual(calls, [['camera', true], ['screen', true]]);
});

test('the closing grid is not taken away by the end of its own opening zoom', () => {
  const listeners = {}, later = [], removed = [];
  const grid = { style: {} }, view = { classList: classes('is-zooming'), querySelector: () => grid, querySelectorAll: () => [], addEventListener: (type, run) => { listeners[type] = run; } };
  const { leave } = load([['leave', '08-talk-end.js']], { curtainCall: { clear() {} }, sendToPeer() {}, setTimeout: (run, ms) => later.push([ms, run]) });
  leave.call({ release() {}, zoomOn: () => ({ transform: 't', origin: 'o' }), remove: gone => removed.push(gone) }, view, null);
  listeners.transitionend({ target: grid });
  assert.equal(removed.length, 0);
  later.find(([ms]) => ms === 250)[1]();
  listeners.transitionend({ target: grid });
  assert.equal(removed.length, 1);
});

test('a talk of one slide starts over', () => {
  const done = [];
  const context = load(['startOver'], { firstSlideOfTalk: () => 0, state: { currentIndex: 0 }, restartCurrentSlide: () => done.push('again'), goToSlide: () => done.push('go') });
  context.startOver();
  assert.deepEqual(done, ['again']);
  assert.match(sourceOf('selfRunning'), /startOver\(\)/);
});

test('closing the presenter view stops the camera a slide shows in the audience window', () => {
  const sent = [];
  const presenting = load([['stopAll', '07-fx-live-camera.js']], { sync: { isAudience: false }, peerWindow: () => ({}), sendToPeer: (type, payload) => sent.push(payload) });
  presenting.stopAll.call({ remote: { live: true }, look: () => ({}), letGo() {} }, true);
  assert.equal(sent[0].stop, true);
  const audience = load([['fromPresenter', '07-fx-live-camera.js']], { sync: { isAudience: true, view: '' } });
  const calls = [];
  audience.fromPresenter.call({ stopAll: () => calls.push('all'), set: () => calls.push('bubble') }, sent[0]);
  assert.deepEqual(calls, ['all']);
});

test('clicks in the audience window reach a rehearsal', () => {
  const calls = [];
  const { applyPeerMessage } = load(['applyPeerMessage'], {
    currentScene: () => ({}), markAudienceTalking() {}, followPeerStep() {}, followPeerSlide() {}, sync: { isAudience: false, kind: {} }, rehearsals: { follow: () => calls.push('follow') },
  });
  applyPeerMessage('go', {});
  applyPeerMessage('step', {});
  assert.equal(calls.length, 2);
});

test('a reload keeps the changed numbers and where Back on a backup slide goes', () => {
  const store = new Map(), values = [{ slideName: 'b', index: 0, value: 7 }], got = [], state = { step: 1, returnIndex: 0 };
  const scenes = ['a', 'b'].map(name => ({ dataset: { name }, querySelector: () => null }));
  const { talkResume } = load(['parseJsonOr', 'talkResume'], {
    SESSION_KEYS: { talkPlace: 'place' }, sync: { isAudience: false }, currentScene: () => scenes[1], editorIsOpen: () => false, state, scenes, CONFIG: { presenter: { placeMaxAgeMs: 1e6 } },
    sessionStorage: { getItem: key => store.get(key) || null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) },
    adjustableValues: { changedList: () => values, receive: value => got.push(value) }, effectRuns: { list: () => [], apply() {} }, breakTimers: { endTimes: () => [], apply() {} },
    slideComponents: { mediaPlaces: () => [] }, runSeed: {}, runSkips: new Set(), deck: { classList: classes() }, isBlank: () => false, isWhite: () => false, heldForResume: () => null,
    rehearsals: { snapshot: () => null }, presenterTimer: { initialized: false }, hasPresenterView: () => false, agenda: {}, agendaNames: () => null, agendaFromNames: () => null,
  });
  talkResume.save();
  state.returnIndex = -1;
  talkResume.take(1);
  assert.equal(state.returnIndex, 0);
  assert.deepEqual(plain(got), values);
});

test('a vote corrected in the other window redraws the reading view', () => {
  const readingView = { renderedKey: 'same' };
  const { adjustableValues } = load(['adjustableValues'], { scenes: [{ dataset: { name: 'a' } }], effectsIn: () => [[{ adjust: {} }, {}]], readingView });
  adjustableValues.set = () => {};
  adjustableValues.receive({ slideName: 'a', index: 0, value: 3 });
  assert.equal(readingView.renderedKey, '');
});

test('a still copy with an effect that measures itself is laid out while it is built', () => {
  const host = { appendChild() {}, remove() {} }, seen = [];
  const copy = { isConnected: false, dataset: { name: 'a' }, remove: () => seen.push('out') };
  const { whileLaidOut } = load(['whileLaidOut'], { effectsIn: () => [[{ measures: true }, {}]], offscreenBox: () => host, stillDeckBox: () => host, document: { createElement: () => ({ appendChild: () => seen.push('in') }) } });
  whileLaidOut(copy, () => seen.push('work'));
  assert.deepEqual(seen, ['in', 'work', 'out']);
  for (const file of ['07-fx-diagrams.js', '07-fx-sankey-decision.js', '07-fx-audience.js', '07-fx-analysis.js']) assert.match(part(file), /measures: true/, file);
});

test('lines and layers still to come stay back in a still copy, and calm motion stops the cover’s loops', () => {
  assert.match(readRepo('src/css/effects-diagrams.css'), /\.fx-org-tree li:has\(> \.node\.is-previewing\)::before/);
  assert.match(readRepo('src/css/slides-design-layouts.css'), /\.fx-pyramid > li\.is-previewing > \.layer/);
  const calm = readRepo('src/css/print.css');
  assert.match(calm, /html\.calm-motion [^{}]*hero-turn > \.content::after/);
  assert.match(calm, /html\.calm-motion [^{}]*\.scene\.hero-split::before/);
});
