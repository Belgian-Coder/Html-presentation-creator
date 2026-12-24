// Round 323: comments and Find after typing, the presenter's plan and windows in a talk version, a reviewer's name, texts imported unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

/** An element of the model with attributes; `isConnected` says whether it is still in it. */
function part(attributes, isConnected = true) {
  return { attributes, isConnected, getAttribute: key => (key in attributes ? attributes[key] : null), setAttribute(key, value) { attributes[key] = value; }, removeAttribute(key) { delete attributes[key]; }, hasAttribute: key => key in attributes };
}

test('Comments: a reply, Resolve or Delete right after typing on the slide reaches the slide as it is now', () => {
  const fresh = part({ 'data-editor-note': 'Typo' }), old = part({ 'data-editor-note': 'Typo' }), scene = part({ 'data-name': 'one' }), drawn = [];
  const { change, reply, live } = load([['change', '20-editor-comments.js'], ['reply', '20-editor-comments.js'], ['live', '20-editor-comments.js']], {
    ui: key => key, editorCanvas: { finishTyping() { old.isConnected = false; } }, editor: { edit: work => work(), renderPanel: () => drawn.push('panel') } });
  let threads = [{ scene, element: fresh, n: 0 }];
  const tab = { change, reply, live, items: [{ scene: part({ 'data-name': 'one' }, false), element: old, n: 0 }], threads: () => threads };
  tab.reply(0, 'Fixed!');
  assert.deepEqual([fresh.attributes['data-editor-note'], old.attributes['data-editor-note']], ['Typo\nFixed!', 'Typo']);
  threads = [];   // (the commented words were typed away)
  tab.reply(0, 'Again');
  assert.deepEqual([fresh.attributes['data-editor-note'], drawn], ['Typo\nFixed!', ['panel']]);
});

test('Find: Replace all right after typing works on the words the slides hold now', () => {
  const spot = isConnected => ({ scene: { isConnected }, replaced: 0, replace() { this.replaced++; } }), old = spot(true), now = spot(true);
  const { replaceAll, replaceOne, foundAgain } = load([['replaceAll', '20-editor-find.js'], ['replaceOne', '20-editor-find.js'], ['foundAgain', '20-editor-find.js']], {
    ui: key => key, showToast() {}, translationMarks: { of: () => ({}) }, deckLanguages: { readUnit: () => '' }, editorCanvas: { finishTyping() { old.scene.isConnected = false; } }, editor: { edit: work => work(), modelScenes: () => [now.scene], changedNodes: new Set() } });
  const bar = () => ({ replaceAll, replaceOne, foundAgain, shows: 0, current: 0, shown: true, replaceText: 'x', matches: [{ spot: old, index: 0 }], pattern: () => /a/g, scan() { this.matches = [{ spot: now, index: 0 }]; }, translatedOriginals: () => new Map(), readTitles() {}, search() {}, paint() {}, show() { this.shows++; },
    element: { querySelector: () => ({ focus() {} }) } });
  bar().replaceAll();
  assert.deepEqual([old.replaced, now.replaced], [0, 1]);
  old.scene.isConnected = true;
  const one = bar();
  one.replaceOne();   // (the words changed: this press shows the match that is there now)
  assert.deepEqual([old.replaced, now.replaced, one.shows], [0, 1, 1]);
  one.replaceOne();
  assert.equal(now.replaced, 2);
});

test('Find: words typed on a slide without a match until now are found by Replace all', () => {
  const slide = name => ({ scene: { isConnected: true, name }, replaced: 0, replace() { this.replaced++; } }), one = slide('one'), two = slide('two'), editor = { selected: 'two', edit: work => work(), modelScenes: () => [one.scene, two.scene], changedNodes: new Set() };
  const { replaceAll, foundAgain } = load([['replaceAll', '20-editor-find.js'], ['foundAgain', '20-editor-find.js']], { ui: key => key, showToast() {}, translationMarks: { of: () => ({}) }, deckLanguages: { readUnit: () => '' }, editorCanvas: { finishTyping() { editor.selected = 'two again'; } }, editor });
  replaceAll.call({ foundAgain, current: 0, shown: true, replaceText: 'x', matches: [{ spot: one, index: 0 }], pattern: () => /a/g, scan() { this.matches = [{ spot: one, index: 0 }, { spot: two, index: 0 }]; }, translatedOriginals: () => new Map(), readTitles() {}, search() {}, paint() {}, element: { querySelector: () => ({ focus() {} }) } });
  assert.deepEqual([one.replaced, two.replaced], [1, 1]);
});

/** talkPosition of a talk of `count` slides, some left out for this run. */
const talk = (count, left = []) => {
  const scenes = Array.from({ length: count }, (_, at) => ({ dataset: { name: 's' + at } }));
  return { scenes, talkPosition: index => index, runSkips: new Set(left.map(at => scenes[at])), timePlan: { durationMs: () => 1000 }, presenterTimer: { initialized: true, waitingForFirstAdvance: false, elapsedMs: () => 500 }, paceTracker: { startIndex: 1, planElapsedMs: () => 500 } };
};

test('Run of show and the best run: the slide the clock started at may be left out since', () => {
  const { planMs } = load([['planMs', '10b-presenter-runshow.js']], talk(6, [1]));
  const chapters = [{ indexes: [0, 1], plannedMs: 1000 }, { indexes: [2, 3, 4, 5], plannedMs: 4000 }];
  assert.equal(planMs(chapters), 1500);   // (slide 0, and the time since; not the whole talk)
  assert.equal(planMs([{ indexes: [0, 1], plannedMs: 0, out: true }, chapters[1]]), 500);
  const { orderFromStart } = load([['orderFromStart', '10b-presenter-glance.js']], talk(5, [1]));
  assert.deepEqual(plain(orderFromStart.call({ order: () => ['s0', 's2', 's3', 's4'] })), ['s2', 's3', 's4']);
});

test('Side by side window: a sign of life from the translation starts nothing again', () => {
  const sent = [], { splitHost } = load(['splitHost'], { sendToPeer: type => sent.push(type) });
  const source = {};
  Object.assign(splitHost, { frames: [{ contentWindow: source }], shareScale() {} });
  splitHost.fromFrame({ source }, { type: 'presence' });
  splitHost.fromFrame({ source }, { type: 'hello' });
  assert.deepEqual(sent, ['presence', 'hello']);
});

test('Slide times: a slide the talk version leaves out keeps the time typed for it', () => {
  const written = {}, scenes = ['a', 'b'].map(name => ({ dataset: { name } }));
  const { setMany } = load([['setMany', '10-timer.js'], 'versionTimes'], { scenes, talkRoutes: { active: { id: 'short' }, sequence: [0] }, CONFIG: { storageKeys: { estimates: 'plan' } }, storage: { read: key => written[key], write: (key, value) => { written[key] = value; } }, editorIsOpen: () => false });
  const plan = { ownTimes: () => ({ a: 10 }), routeKey: id => 'plan:' + id, load() {} };
  setMany.call(plan, { b: 90 });
  setMany.call(plan, { a: 20 });
  assert.deepEqual(plain(written), { plan: { b: 90 }, 'plan:short': { a: 20 } });
  plan.setMany = setMany;
  plan.setMany({ a: 30, b: 95 });   // (both at once: each to its own plan)
  assert.deepEqual(plain(written), { plan: { b: 95 }, 'plan:short': { a: 30 } });
});

test('Slide times: with the editor open, the times of the version and of the full talk are one undo step', () => {
  const steps = [], editor = { oneStep: null, asOneStep(label, work) { steps.push(label); this.oneStep = {}; try { work(); } finally { this.oneStep = null; } }, writeEstimates: (times, label, id) => steps.push([plain(times), id]) };
  const { setMany } = load([['setMany', '10-timer.js'], 'versionTimes'], { scenes: ['a', 'b'].map(name => ({ dataset: { name } })), talkRoutes: { active: { id: 'short' }, sequence: [0] }, CONFIG: { storageKeys: { estimates: 'plan' } }, storage: { read: () => null, write() {} }, editorIsOpen: () => true, editor, ui: key => key });
  const plan = { ownTimes: () => ({ a: 10 }), routeKey: id => 'plan:' + id, load() {}, setMany };
  plan.setMany({ a: 30, b: 95 });
  assert.deepEqual(steps, [undefined, [{ a: 30 }, 'short'], [{ b: 95 }, undefined]]);
});

test('Reading view: the Live pill follows the order of the talk version', () => {
  const pill = { classList: { remove() {}, add() {} } };
  const { paintPill } = load([['paintPill', '16c-reading-view.js'], 'livePillState'], { state: { currentIndex: 1 }, talkPosition: index => [4, 1, 7].indexOf(index), slideNumberText: index => String([4, 1, 7].indexOf(index) + 1), ui: (key, vars) => 'Live: slide ' + vars.n, motion: { reduced: true } });
  paintPill.call({ box: { querySelector: () => pill }, following: false, pinned: 4, limited: index => index }, false);
  assert.deepEqual([pill.hidden, pill.textContent], [false, 'Live: slide 2']);
});

test('Review copy: Change name keeps the name until OK', () => {
  const field = { value: '', focus() {}, select() {} }, { onPanelClick } = load([['onPanelClick', '22b-review-place.js']]);
  const review = { reviewer: 'Alice', refresh() {}, panel: { querySelector: () => field } };
  onPanelClick.call(review, { target: { closest: () => ({ dataset: {}, classList: { contains: name => name === 'review-name-change' } }) } });
  assert.deepEqual([review.reviewer, review.naming, field.value], ['Alice', true, 'Alice']);
});

test('Texts imported unchanged on a phone change nothing', () => {
  const set = [], { importTexts } = load(['importTexts'], { interfaceTexts: { file: () => ({ close: 'Close (Esc)' }), template: () => 'Close (Esc)', set: key => set.push(key) }, ui: () => 'Close', slideTexts: { items: [] }, refreshInterfaceTexts() {}, textEditor: { markOutOfDate() {}, render() {} } });
  importTexts({ interface: { close: 'Close (Esc)' } });
  assert.deepEqual(set, []);
});
