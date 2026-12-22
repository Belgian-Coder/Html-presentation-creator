// Round 319: unit tests of presenter fixes: a rehearsal store that cannot be read; a reload with five kept rehearsals; Delete all recordings while one is being made; two recordings pressed quickly;
// Enter and Close before the private search ran; a skipped slide in the pace; the lower third after a jump; notes edited on the confidence monitor; the strip on a backup slide; the audience timeout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until } from './helpers.mjs';

const AUDIO = '10-timer-rehearsal-audio.js';
const wait = () => new Promise(done => setTimeout(done, 5));

test('rehearsalAudio.prune: a store that cannot be read forgets no recording', async () => {
  const forgotten = [];
  const { prune } = load([['prune', AUDIO]], { rehearsals: { stored: () => [{ audio: 'rec-1' }], forgetAudio: ids => forgotten.push(...ids) } });
  await prune.call({ ask: async () => null, kept: () => [], finishing: new Set(), current: null }, false);
  assert.deepEqual(forgotten, []);
});

/** rehearsals over a store holding `runs`, with a 9 s run being recorded. */
function rehearsing(runs) {
  const store = { runs }, audio = { leaving: false, end: () => '', prune() {}, mark() {} };
  const { rehearsals } = load(['rehearsals'], {
    storage: { read: () => plain(store.runs), write: (key, list) => { store.runs = plain(list); } }, CONFIG: { storageKeys: { rehearsals: 'k' } },
    state: { step: 0 }, presenterTimer: { elapsedMs: () => 9000 }, currentScene: () => ({ dataset: { name: 'two' } }), performance: { now: () => 0 },
    showToast() {}, ui: key => key, rehearsalAudio: audio, rehearsalCoach: { end: () => null }, hasOwn: Object.hasOwn,
  });
  Object.assign(rehearsals, { allowed: () => true, renderButton() {} });
  rehearsals.run = { at: 100, kind: 'rehearsal', slides: {} };
  rehearsals.place = { name: 'two', step: 0, click: 0, sinceMs: 0, visitMs: 0 };
  return { rehearsals, store, audio };
}

test('rehearsals: a reload keeps the oldest of five runs; at most five stay when the run ends', () => {
  const five = [1, 2, 3, 4, 5].map(at => ({ at, kind: 'rehearsal', slides: {} })), times = list => plain(list.map(run => run.at));
  const { rehearsals, store, audio } = rehearsing(five);
  audio.leaving = true;
  const run = plain(rehearsals.run);
  run.slides = { two: { ms: 9000, steps: [9000], early: [], visits: [] } };
  rehearsals.stop();
  audio.leaving = false;
  assert.deepEqual(times(rehearsals.saved()), [2, 3, 4, 5, 100], 'a page closed for good: the unfinished run is kept, five shown');
  rehearsals.resumeAfterReload({ run, visitMs: 0 });
  assert.deepEqual(times(store.runs), [1, 2, 3, 4, 5]);
  rehearsals.stop();
  assert.deepEqual(times(store.runs), [2, 3, 4, 5, 100]);
});

test('rehearsals: Esc and then Undo in the presenter view keep the oldest of five runs', () => {
  const { rehearsals, store } = rehearsing([1, 2, 3, 4, 5].map(at => ({ at, kind: 'rehearsal', slides: {} })));
  const run = plain(rehearsals.run);
  run.slides = { two: { ms: 9000, steps: [9000], early: [], visits: [] } };
  rehearsals.closing = { toast: null };
  rehearsals.stop();
  rehearsals.closing = null;
  rehearsals.resumeAfterReload({ run, visitMs: 0 }, 'rehearse.resumedUndo');
  assert.deepEqual(plain(store.runs.map(kept => kept.at)), [1, 2, 3, 4, 5]);
});

test('Delete all recordings: the recording being made keeps its pieces; pieces of no recording go', async () => {
  const notes = new Map([['old', {}], ['cut', { partial: true, updated: 1 }], ['now', {}], ['other window', { partial: true, updated: Date.now() }]]), pieces = new Set(['old', 'cut', 'now', 'lost', 'other window']), buttons = [];
  const said = [], node = () => ({ dataset: {}, appendChild() {}, append() {}, addEventListener(type, action) { this.press = action; } });
  const { rehearsalAudio } = load(['rehearsalAudio'].map(name => [name, AUDIO]), {
    document: { createElement: tag => { const made = node(); if (tag === 'button') buttons.push(made); return made; } }, IDBKeyRange: { bound: low => low[0] },
    rehearsals: { renderView() {}, whenText: () => '' }, ui: key => key, formatMinutesSeconds: () => '', fileSizeText: () => '', askToConfirm: () => true, editorIsOpen: () => false, showToast: text => said.push(text),
  });
  rehearsalAudio.current = { id: 'now' };
  rehearsalAudio.ask = async (mode, make, name = 'recordings') => ({ value: make({
    clear: () => (name === 'chunks' ? pieces : notes).clear(), delete: id => (name === 'chunks' ? pieces : notes).delete(id),
    get: id => notes.get(id),
    getAllKeys: () => (name === 'chunks' ? [...pieces].map(id => [id, 0]) : [...notes.keys()]),
  }) });
  rehearsalAudio.renderList(node(), [{ id: 'old', at: 1, ms: 1, size: 1, browser: true }], false);
  await buttons.at(-1).press();
  assert.deepEqual([...notes.keys()], ['now', 'other window']);
  assert.deepEqual([...pieces], ['now', 'other window']);
  assert.deepEqual(said, ['rehearse.recStillMade'], 'what stays is said');
});

test('rehearsalAudio.playAt: the later of two quick presses wins and the older address is let go', async () => {
  const urls = {}, revoked = [], status = {}, player = { duration: 9, readyState: 1, addEventListener() {}, removeEventListener() {}, play() {} };
  const { playAt } = load([['playAt', AUDIO]], { URL: { revokeObjectURL: url => revoked.push(url) }, document: { querySelector: () => status }, showToast() {}, ui: key => key });
  const self = { playToken: 0, heard: '', heardUrl: '', ensurePlayer: () => player, urlOf: item => new Promise(done => { urls[item.id] = done; }) };
  const first = playAt.call(self, { id: 'a' }, 1000, 'A'), second = playAt.call(self, { id: 'b' }, 2000, 'B');
  urls.b('blob:b'); await second;
  urls.a('blob:a'); await first;
  assert.deepEqual([player.src, player.currentTime, status.textContent, self.heard], ['blob:b', 2, 'B', 'b']);
  assert.deepEqual(revoked, ['blob:a']);
});

test('private search: Enter before the pause runs the typed words first; Close drops the waiting search', async () => {
  const input = { value: 'bees', matches: selector => selector === '.qa-input' }, searched = [], opened = [];
  const search = { hidden: false }, preview = { hidden: true, replaceChildren() {} };
  const layer = { querySelector: selector => (selector === '.qa-search' ? search : preview), contains: () => false };
  const { qaPreview } = load(['qaPreview'], { document: { activeElement: input }, isKey: () => false, setTimeout, clearTimeout, focusReturn: { restore() {} } });
  Object.assign(qaPreview, {
    element: selector => (selector === '.qa-input' ? input : layer), results: [{ index: 0 }], active: 0,
    runSearch(words) { searched.push(words); this.results = [{ index: 3 }]; }, openPreview: index => opened.push(index),
  });
  let late = 0;
  qaPreview.timer = setTimeout(() => { late++; }, 1);
  qaPreview.onKey({ key: 'Enter', preventDefault() {} });
  await until(() => opened.length);
  assert.deepEqual([searched, opened, late], [['bees'], [3], 0]);
  qaPreview.timer = setTimeout(() => { late++; }, 1);
  qaPreview.closeAll();
  await wait();
  assert.equal(late, 0);
});

test('paceTracker.deviationMs: a skipped or left-out slide adds no planned time', () => {
  const deviation = (skipped, leftOut) => {
    const { paceTracker } = load(['paceTracker'], {
      presenterTimer: { elapsedMs: () => 100000 }, timePlan: { startMs: index => index * 60000, durationMs: () => 60000 }, state: { currentIndex: 1 }, scenes: [{}, {}], startIndex: 0,
      isBackupSlide: () => false, laterInTalk: Math.max, isSkipped: () => skipped, talkRoutes: { isLeftOut: () => leftOut },
    });
    Object.assign(paceTracker, { startIndex: 0, furthestIndex: 1 });
    return paceTracker.deviationMs();
  };
  assert.deepEqual([deviation(false, false), deviation(true, false), deviation(false, true)], [0, 40000, 40000]);
});

test('broadcastOverlay.check: a jump into the middle of a chapter shows its lower third, once', () => {
  const titles = ['A', 'B', 'B', 'B', 'backup'], shown = [], state = { currentIndex: 0 };
  const { check } = load([['check', '12c-broadcast-overlay.js']], {
    sync: {}, state, scenes: titles, titleOf: title => title, speakers: { of: () => '' }, isBackupSlide: index => index === 4, talkPosition: index => index, previousSlideIndex: index => index - 1,
  });
  const overlay = { lastIndex: 0, cueFor: -1, options: { auto: 'chapter' }, loadOptions() {}, windows: () => [{}], linesFor: index => index, show: index => shown.push(index) };
  for (const index of [2, 3, 2, 3, 4, 3]) { state.currentIndex = index; check.call(overlay); }
  assert.deepEqual(shown, [2]);
});

test('confidenceMonitor.refreshNext: notes edited on the slide on show are drawn again', () => {
  let notes = 'old';
  const drawn = [], cached = {};
  const { refreshNext } = load([['refreshNext', '12c-confidence-prompter.js']], {
    stepsLeft: () => 0, nextSlideIndex: () => -1, agenda: { cue: () => null, nextIndex: () => -1 }, isBackupSlide: () => false, ui: key => key, notesOf: () => notes, state: { step: 0 },
  });
  const monitor = { data: { showNotes: true }, shown: {}, put(name, value, apply) { if (cached[name] === value) return false; cached[name] = value; if (name === 'notes') apply(); return true; }, drawNotes: () => drawn.push(notes), lightStep() {} };
  const box = { clientWidth: 100 };
  refreshNext.call(monitor, box, 0, {});
  refreshNext.call(monitor, box, 0, {});
  notes = 'new';
  refreshNext.call(monitor, box, 0, {});
  assert.deepEqual(drawn, ['old', 'new']);
});

test('runShow.nowMs: on a backup slide the needle stays at the furthest slide of the talk', () => {
  const { runShow } = load(['runShow'], {
    state: { currentIndex: 3 }, isBackupSlide: index => index === 3, paceTracker: { furthestIndex: 2, spentOn: () => 5000 }, presenterTimer: { initialized: true },
    timePlan: { durationMs: () => 60000 }, runSkips: new Set(), scenes: [{}, {}, {}, {}], talkRoutes: { active: null },
  });
  const chapters = [{ indexes: [0, 1], plannedMs: 120000, ahead: false }, { indexes: [2], plannedMs: 60000, ahead: false }];
  assert.equal(runShow.nowMs(chapters), 125000);
  assert.equal(runShow.hereIndex([0, 1]), 1, 'a furthest slide that this version leaves out: the last one before it');
  assert.equal(runShow.hereIndex([]), -1);
});

test('showPresenterView: closing the view drops the wait for the audience window', () => {
  const cleared = [], presenter = { panel: {}, cleanups: [] };
  const { showPresenterView } = load(['showPresenterView'], {
    sync: {}, presenter, location: { protocol: 'file:' }, goToBox: { close() {} }, soloScreen: () => false, peerWindow: () => null, window: { open: () => ({}) }, audienceUrl: () => '',
    screenPlacement: { features: () => '', afterOpen() {} }, audienceConnection: { onOpened() {} }, setTimeout: () => 7, clearTimeout: id => cleared.push(id),
    CONFIG: { presenter: { connectTimeoutMs: 4000 } }, updatePresenterView() {}, showSoloHint() {}, showToast() {}, ui: key => key,
  });
  showPresenterView();
  presenter.cleanups.forEach(run => run());
  assert.deepEqual(cleared, [7]);
});
