// Round 226 presenter fixes: time recovery waits for a real delay (not in the first chapter), its `open` flag is a boolean, a typed slide number
// survives a slow typist and swallows the Enter that follows its timeout, and a snapshot carries the closing grid.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, slideStub, plain } from './helpers.mjs';

const slides = [['intro', 'One'], ['two', 'Two'], ['three', 'Three'], ['four', 'Four']].map(([name, title]) =>
  Object.assign(slideStub(name, { 'data-name': name, 'data-title': title }), { dataset: { name, title } }));

function recovery({ late, here = 1, remaining = 600 }) {
  const tr = load(['parseJsonOr', 'timeRecovery'], {
    scenes: slides, mainSlideCount: slides.length, deck: { getAttribute: () => '["three"]' }, console,
    state: { currentIndex: here }, isBackupSlide: () => false, presenterTimer: { initialized: true, waitingForFirstAdvance: false, elapsedMs: () => 300000 }, paceTracker: { plannedTotalMs: () => 900000, deviationMs: () => 0 }, formatClockTime: () => '15:00', timePlan: { totalMs: () => 900000 },
    CONFIG: { pace: { onTimeMarginMs: 15000 }, recovery: { askAgainMs: 60000, minLateMs: 60000, minShare: 0.05 } }, currentScene: () => slides[here],
    chaptersToCut: list => list, nextSlideIndex: () => -1,
  }).timeRecovery;
  tr.lateMs = () => late;
  tr.ahead = () => [{ key: 'three', title: 'Three', indexes: [2], seconds: remaining }];
  return tr;
}

test('timeRecovery.open is a boolean from the start (a toggle with undefined flickers the box)', () => {
  assert.equal(recovery({ late: 0 }).open, false);
});

test('timeRecovery.suggest: 20 s late in the first chapters is no reason to cut', () => {
  assert.equal(recovery({ late: 20000, here: 1 }).suggest(), null);
  assert.equal(recovery({ late: 120000, here: 0 }).suggest(), null);   // (the first chapter: never)
});

test('timeRecovery.suggest: a minute late suggests the optional chapter', () => {
  const found = recovery({ late: 90000, here: 1 }).suggest();
  assert.ok(found && found.chapters.length === 1);
});

test('slideNumberEntry: the typed number waits 5 s, and the Enter that comes just after the timeout is swallowed, not Next', () => {
  const timers = [];
  let now = 1000, went = null;
  const entry = load(['slideNumberEntry'], {
    typedDigit: event => (/^\d$/.test(event.key) ? event.key : ''), adjustableValues: { typeInto: () => false },
    CONFIG: { controls: { numberTypingMs: 5000 } }, setTimeout: fn => timers.push(fn), clearTimeout() {}, ui: key => key, sync: { isAudience: false },
    document: { createElement: () => ({ setAttribute() {}, classList: { toggle() {} } }) }, deck: { appendChild() {} }, presenterHint() {},
    talkLength: () => 9, talkRoutes: { sequence: null }, state: { currentIndex: 0 }, goToSlide: index => { went = index; },
    Date: { now: () => now },
  }).slideNumberEntry;
  const press = key => { const event = { key, prevented: false, preventDefault() { this.prevented = true; } }; return [entry.onKey(event), event]; };
  assert.equal(plain(press('5')[0]), true);
  now += 4000;   // (still typing after 4 s: the old 1.5 s limit dropped the number here)
  assert.equal(entry.digits, '5');
  timers[timers.length - 1]();   // (the timeout)
  assert.equal(entry.digits, '');
  now += 300;
  const [took, late] = press('Enter');
  assert.equal(took, true);
  assert.equal(late.prevented, true);   // (the late Enter is the end of that number, not Next)
  now += 3000;
  assert.equal(press('Enter')[0], false);   // (an Enter long after goes on as Next)
  assert.equal(went, null);
});

test('the typing pause of a slide number is 5 s', () => {
  assert.match(readFileSync(new URL('../src/js/01-config.js', import.meta.url), 'utf8'), /numberTypingMs: 5000/);
});

test('talkResume.take keeps a white screen as white (it used to come back black)', () => {
  const kept = JSON.stringify({ slide: 'a', step: 0, media: [], breaks: [], presenter: false, blank: true, white: true, savedAt: 1000 });
  const resume = load(['parseJsonOr', 'talkResume'], {
    sessionStorage: { getItem: () => kept, removeItem() {} }, SESSION_KEYS: { talkPlace: 'k' }, sync: { isAudience: false }, scenes: [{ dataset: { name: 'a' }, querySelector: () => null }],
    Date: { now: () => 2000 }, CONFIG: { presenter: { placeMaxAgeMs: 1e6 } }, effectRuns: { list: () => [], apply() {} }, breakTimers: { apply() {} }, hasPresenterView: () => false, agenda: {}, agendaNames: () => null, agendaFromNames: () => null, console,
  }).talkResume;
  const place = plain(resume.take(0));
  assert.equal(place.blank, true);
  assert.equal(place.white, true);
});

test('sendSnapshot tells a window that joins late whether the closing grid is open', () => {
  const sent = [];
  const make = open => load(['sendSnapshot'], {
    peerWindow: () => ({}), currentScene: () => ({ classList: { contains: () => false } }), stepsOf: () => 2, state: { currentIndex: 3, step: 0 }, sendToPeer: (type, payload) => sent.push([type, payload]),
    isBlank: () => false, isWhite: () => false, holdForSnapshot: () => ({ on: false }), agenda: { returnTo: null }, isMotionForced: () => false, isCalmMotion: () => false, runSeed: { value: 's' },
    talkRoutes: { activeId: () => '' }, runSkips: new Set(), deckLanguages: { code: 'en' }, slideComponents: { mediaPlaces: () => [] }, effectRuns: { list: () => [], apply() {} }, breakTimers: { endTimes: () => [] },
    adjustableValues: { changedList: () => [] }, liveCamera: { snapshot: () => null }, pointerTools: { send() {} }, ink: { sendAll() {} }, talkEnd: { element: open ? {} : null }, picturePopout: { snapshot: () => null }, colorSettings: { kept: () => ({}) }, storage: { read: () => null }, CONFIG: { storageKeys: {} },
  }).sendSnapshot;
  make(true)(); make(false)();
  const snapshots = sent.filter(([type]) => type === 'snapshot');
  assert.equal(snapshots[0][1].talkEnd, true);
  assert.equal(snapshots[1][1].talkEnd, false);
});

test('showPresenterView on a one-screen device keeps following a still-linked audience window, and a mouse laptop is offered the audience window', () => {
  const run = (linked, mouse = true) => {
    const sync = { isAudience: false, helloReceived: true }, toasts = [];
    const context = load(['showPresenterView'], {
      sync, soloToastShown: false, location: { protocol: 'file:' }, soloScreen: () => true, peerWindow: () => (linked ? { focus() {} } : null), presenter: { panel: {} }, updatePresenterView() {}, deck: { querySelector: () => null },
      window: { matchMedia: () => ({ matches: mouse }) }, showToast: () => {}, showSoloHint() {}, ui: key => key, goToBox: { close() {} },
    });
    context.showPresenterView();
    return [sync.helloReceived, context.soloHintWanted ? 1 : 0];   // (the hint is asked for; it is drawn once the presenter view exists)
  };
  assert.deepEqual(run(true), [true, 0]);     // (reset here, the presenter stopped following its audience window)
  assert.deepEqual(run(false), [false, 1]);   // (no window yet, a mouse: the toast offers one)
  assert.deepEqual(run(false, false), [false, 0]);   // (a phone: its own screen is the audience's)
});
