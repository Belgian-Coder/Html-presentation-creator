// Round 336, the show: what a reload or a late window keeps, breaks, muted video, charts, keys, older browsers.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { load, plain, jsParts, sourceOf } from './helpers.mjs';

/** The effects one part pushes (the whole part run with stubs). */
function effectsOf(file, stubs = {}, instead = {}) {
  const context = vm.createContext({ effects: [], ...stubs });
  vm.runInContext(jsParts.find(part => part.name === file).text, context);
  Object.assign(context, instead);   // (in place of the part's own functions)
  return Object.fromEntries(context.effects.map(effect => [effect.name, effect]));
}
const classes = (...start) => {
  const set = new Set(start);
  return { add: name => set.add(name), remove: (...names) => names.forEach(name => set.delete(name)), contains: name => set.has(name), toggle: (name, on) => (on ? set.add(name) : set.delete(name)) };
};

test('a story chart with one value column draws once, it does not call itself for ever', () => {
  let drawn = 0;
  const context = load(['chartStoryAt'], { chartStories: new WeakMap(), chartStoryless: new WeakSet(), drawChart: figure => { drawn++; context.chartStoryAt(figure, 1); } });
  const figure = {};
  context.chartStoryAt(figure, 1);
  context.chartStoryAt(figure, 2);
  assert.equal(drawn, 1);
});

test('a break that is over is in the snapshot and stays over when the slide comes on again', () => {
  const over = Date.now() - 5000;
  const timer = { breakEndsAt: over, breakMinutes: 10, style: { setProperty() {} }, classList: classes() };
  const scene = { dataset: { name: 'pause' }, querySelectorAll: () => [timer], classList: classes('is-active') };
  const { breakTimers, startBreakTimer } = load(['breakTimers', 'startBreakTimer'], {
    scenes: [scene], currentScene: () => scene, clearTimeout() {}, playsByItself: () => false, sync: { isAudience: true },
    breakTimerParts: () => ({ time: {}, countdown: {}, minutes: 10 }), formatClockTime: () => '', formatDuration: () => '', slideTimeout() {},
  });
  assert.deepEqual(plain(breakTimers.endTimes()), [{ slideName: 'pause', endsAt: over }]);
  timer.breakEndsAt = 0;
  breakTimers.apply({ slideName: 'pause', endsAt: over });
  startBreakTimer(timer, scene, false);   // (the slide comes on again, from its start)
  assert.equal(timer.breakEndsAt, over);
  startBreakTimer(timer, scene, false);   // (a later visit from the start: a new break)
  assert.ok(timer.breakEndsAt > Date.now());
});

test('a video muted because the browser refused its sound stays muted at the next click', () => {
  const video = { forcedMute: true, defaultMuted: false, muted: true, paused: false, ended: false, classList: classes(), getAttribute: () => null };
  const { updateVideos } = load(['updateVideos'], {
    MEDIA_PLAYED: 'video', presenter: {}, peerWindow: () => null, sync: { kind: {} }, playStepOf: () => 0, mediaCaptions: { refresh() {} },
  });
  updateVideos({ querySelectorAll: () => [video], classList: classes('is-active') }, 1);
  assert.equal(video.muted, true);
});

test('run-time styles reach only their element in a browser without @scope', () => {
  const made = [], attributes = {};
  const el = { querySelector: () => null, appendChild: node => made.push(node), setAttribute: (name, value) => { attributes[name] = value; } };
  const context = load(['fxScopedCss', 'fxRuntimeVars'], { document: { createElement: () => ({ setAttribute() {} }) } });
  context.fxRuntimeVars(el, { '--w': '3' });
  const own = '[data-fx-scope="' + attributes['data-fx-scope'] + '"]';
  assert.equal(made[0].textContent, own + ' { --w: 3; }');
  assert.equal(context.fxScopedCss(el, '.lab, .v { a: 1; } :scope > ol { b: 2; }').replace(/\s+/g, ' '), own + ' .lab, ' + own + ' .v { a: 1; }' + own + ' > ol { b: 2; }');
  context.CSSScopeRule = function () {};
  assert.equal(context.fxScopedCss({}, '.lab { a: 1; }'), '@scope { .lab { a: 1; } }');
});

test('a slide that moves on by itself waits again after it closed a picture', () => {
  let scheduled = 0, closed = 0;
  const { goNext } = load(['goNext'], { scenes: [{}], state: { currentIndex: 0 },
    scenes: [{}], nextWaitsForSlide: () => false, picturePopout: { layer: {}, close: () => closed++ }, playsByItself: () => false, selfRunning: { schedule: () => scheduled++ },
  });
  goNext(true);
  assert.deepEqual([closed, scheduled], [1, 1]);
});

test('Esc and an emptied field leave a number as it was', () => {
  const listeners = () => { const map = {}; return { map, addEventListener: (type, run) => { map[type] = run; } }; };
  const input = Object.assign(listeners(), { value: '', setAttribute() {}, blur() {}, focus() {} });
  const button = () => ({ setAttribute() {} });
  const bar = Object.assign(listeners(), { setAttribute() {}, querySelector: selector => (selector === 'input' ? input : button()), querySelectorAll: () => [input] });
  const element = { setAttribute() {}, appendChild() {}, addEventListener() {} };
  const set = [];
  const { adjustableValues } = load(['adjustableValues'], { document: { createElement: () => bar }, ui: key => key, deck: { hasAttribute: () => true, focus() {} }, clamp: (value, min, max) => Math.min(max, Math.max(min, value)) });
  adjustableValues.set = (effect, el, value) => set.push(value);
  adjustableValues.attach({ adjust: { read: () => 42, min: 0, max: 100 } }, element);
  input.value = '';
  input.map.change();
  assert.deepEqual(set, []);
  for (const run of [bar.map.keydown, input.map.keydown]) {
    input.value = '7';
    run({ key: 'Escape', target: input, preventDefault() {}, stopPropagation() {} });
    assert.equal(String(input.value), '42');
  }
});

test('the applause result comes back after a reload', () => {
  const applause = effectsOf('07-fx-applause.js', {}).applause;
  const context = load(['applauseMeter'], {});
  context.applauseMeter.draw = () => {};
  const before = { _ap: { final: 87, peak: 0.9, shown: 0.9 } }, after = { _ap: { final: null, peak: 0, shown: 0 } };
  const data = context.applauseMeter.kept(before);
  context.applauseMeter.keep(after, plain(data));
  context.applauseMeter.enter(after, null, { showEndState: true });
  assert.equal(after._ap.final, 87);
  assert.equal(typeof applause.kept, 'function');
  assert.equal(typeof applause.keep, 'function');
});

test('a slider moved by hand keeps its place in a late window', () => {
  const shown = [];
  const whatIf = effectsOf('07-fx-what-if.js', { chartInstant() {}, effectTriggers: () => [], revealStepOf: () => 1 }, { whatIfShow: (el, i) => shown.push(i), whatIfLetGo() {} })['what-if'];
  const wi = () => ({ slider: { baseIndex: 2 }, chips: [], index: 7 });
  const there = { _wi: wi() }, here = { _wi: wi() };
  whatIf.message(there, { i: 7 });
  whatIf.keep(here, plain(whatIf.kept(there)));
  shown.length = 0;
  whatIf.step(here, 0, null, { showEndState: true });
  assert.equal(shown.at(-1), 7);
});

test('a scratched card and counted votes are kept for a reload', () => {
  const set = [];
  const effects = effectsOf('07-fx-audience-poll.js', { adjustableValues: { set: (effect, el, value) => set.push(value) }, effectFirstClick: () => 0 });
  const opened = [], card = { _fx: {} };
  effects.scratch.open = () => opened.push(true);
  effects.scratch.keep(card, plain(effects.scratch.kept({ _fx: { open: true } })));
  effects.scratch.step(card, 0, null, { showEndState: true });
  assert.equal(opened.length, 1);
  effects.poll.keep({}, plain(effects.poll.kept.call({ adjust: { read: () => 12 } }, { _voted: true })));
  assert.deepEqual(set, [12]);
});

test('the snapshot says the end of a data-end-state slide only while its last click shows', () => {
  const source = sourceOf('sendSnapshot').match(/showEndState: ([^\n]*?),\n/)[1];
  const sent = step => vm.runInNewContext(source, { isAtEnd: false, state: { step }, scene: { classList: { contains: () => true } }, stepsOf: () => 2 });
  assert.equal(sent(1), false);
  assert.equal(sent(2), true);
});

test('a held audience window still takes a swapped picture and the laser dot', () => {
  const { ignoresPeerMessage } = load(['ignoresPeerMessage'], { sync: { isAudience: true, waitingForSnapshot: false, helloReceived: true }, audienceIsHeld: () => true });
  for (const type of ['image', 'laser']) assert.equal(ignoresPeerMessage(type), false, type);
});

test('the snapshot clears the drawn lines before the presenter’s lines follow', () => {
  let rendered = 0;
  const ink = { strokes: new Map([[1, ['old line']]]), render: () => rendered++ };
  const { applySnapshot } = load(['applySnapshot'], {
    ink, sync: { kind: {} }, applyAudienceHold() {}, runSeed: {}, stage: { classList: classes() }, agenda: {}, state: { currentIndex: 0 }, adjustableValues: {}, breakTimers: {}, effectRuns: { apply() {} },
    goToSlide() {}, showBlank() {}, showAudienceWaiting() {}, keepHeldAudienceQuiet() {}, requestAnimationFrame() {},
  });
  applySnapshot({ slideIndex: 1 });
  assert.equal(ink.strokes.size, 0);
  assert.equal(rendered, 1);
});

test('the kept place goes while the editor is open, and an effect alone is enough to restore', () => {
  const store = new Map([['place', 'old']]);
  const stubs = {
    SESSION_KEYS: { talkPlace: 'place' }, sync: { isAudience: false }, currentScene: () => ({}), editorIsOpen: () => true,
    sessionStorage: { getItem: key => store.get(key) || null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) },
    scenes: [{ dataset: { name: 'a' }, querySelector: () => null }], effectRuns: { apply() {} }, breakTimers: { apply() {} }, hasPresenterView: () => false, CONFIG: { presenter: { placeMaxAgeMs: 1e6 } }, agenda: {}, agendaNames: () => null, agendaFromNames: () => null,
  };
  const { talkResume } = load(['parseJsonOr', 'talkResume'], stubs);
  talkResume.save();
  assert.equal(store.has('place'), false);
  store.set('place', JSON.stringify({ slide: 'a', step: 0, savedAt: Date.now(), effects: [{ name: 'scratch', slideName: 'a', index: 0, data: { open: true } }] }));
  assert.ok(talkResume.take(0));
});

test('a way back inside a way back is sent to the audience window', () => {
  const told = [];
  const context = load(['agenda'], { state: { currentIndex: 3, step: 0 }, goToSlide: () => told.push(context.agenda.returnTo) });
  const { agenda } = context;
  const outer = { agendaIndex: 0, firstIndex: 1, untilIndex: 5 };
  for (const take of ['takeNext', 'takeBack']) {
    agenda.returnTo = { agendaIndex: 2, firstIndex: 3, untilIndex: 3, outer };
    agenda.atChapterEnd = () => true;
    assert.equal(agenda[take](), true);
    assert.equal(told.pop(), outer, take);
  }
});

test('Enter and Space on a button of the end card press that button', () => {
  const button = { matches: selector => selector.includes('.talk-end-card button') };
  const { onKey } = load([['onKey', '08-talk-end.js']], { document: { activeElement: button } });
  const talkEnd = { element: { querySelectorAll: () => [] } };
  for (const key of ['Enter', ' ']) assert.equal(onKey.call(talkEnd, { key }), true);
});

test('the Sankey list on a slide is in the slides’ language', () => {
  const texts = JSON.parse(/<script[^>]*>([\s\S]*?)<\/script>/.exec(readFileSync(new URL('../src/data/slide-texts.html', import.meta.url), 'utf8'))[1]);
  for (const code of ['en', 'nl', 'fr']) assert.ok(texts[code]['said.sankeyLink'], code);
  assert.match(jsParts.find(part => part.name === '07-fx-sankey-decision.js').text, /item\.textContent = slideText\('said\.sankeyLink'/);
});

test('the canvas drawing of an effect keeps its scope mark, and the saved slide does not', () => {
  const attributes = {}, to = { setAttribute: (name, value) => { attributes[name] = value; } };
  const { moveParts, stripRuntime } = load([['moveParts', '18-editor-canvas-fx.js'], ['stripRuntime', '18-editor-canvas-3.js']]);
  moveParts({ getAttribute: name => (name === 'data-fx-scope' ? 'fx7' : null), querySelectorAll: () => [] }, to);
  assert.deepEqual(attributes, { 'data-fx-scope': 'fx7' });
  const removed = [], marked = { classList: { remove() {} }, removeAttribute: name => removed.push(name) };
  try { stripRuntime({ classList: { remove() {} }, querySelectorAll: selector => (selector.includes('[data-fx-scope]') ? [marked] : []) }); } catch (error) { /* the rest of it needs a page */ }
  assert.ok(removed.includes('data-fx-scope'));
});
