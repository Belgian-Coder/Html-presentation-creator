// Round 256 presenting live: the ready light (slideSettle in the audience window, readyLight in the presenter view), the counter without the chapters left out
// for this run (L8), a reload that keeps them (L2), "12 Enter" with the keyboard on Next (L1), no key lines on the projector (L3), the recovery card over Coming up (L4),
// the Run of show's band time (L5), the tablet's caption (L6) and the end of the talk (L7).
// node --test tests/present-256.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, readRepo as read, englishUi } from './helpers.mjs';

const CONFIG = { presenter: { readyMaxMs: 4000, readyDoubleMs: 250 }, storageKeys: { ignoreNextBuilding: 'ignore' } };

/** slideSettle with a stage whose animations are `animations()`, frames and timers run by hand. */
function settleWith({ isAudience = true, view = '', reduced = false, animations = () => [] } = {}) {
  const sent = [], frames = [], timers = [], building = [];
  const context = load([['slideSettle', '21-audience-settle.js']], {
    sync: { isAudience, view }, motion: { reduced }, CONFIG, state: { step: 2 }, currentScene: () => ({ dataset: { name: 'what-if' } }),
    stage: { getAnimations: () => animations() }, sendToPeer: (type, payload) => sent.push([type, payload]), presenterSlideBuilding: () => building.push(1),
    requestAnimationFrame: fn => frames.push(fn), setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout: () => {} });
  const flushFrames = () => { while (frames.length) frames.shift()(); };
  return { slideSettle: context.slideSettle, sent, frames, timers, building, flushFrames };
}
const animation = (playState, endTime = 900) => ({ playState, effect: { getComputedTiming: () => ({ endTime }) } });

test('slideSettle: the audience window says settled when no finite animation runs any more, once; a paused or endless one builds nothing', () => {
  let running = [animation('running'), animation('paused'), animation('running', Infinity)];
  const s = settleWith({ animations: () => running });
  s.slideSettle.moved();
  assert.equal(s.timers[0].ms, 4000);   // (the cap)
  s.flushFrames();
  assert.equal(s.sent.length, 0);   // (one entrance still runs)
  const poll = s.timers.find(timer => timer.ms === s.slideSettle.POLL_MS);
  assert.ok(poll, 'it asks again');
  running = [animation('paused'), animation('finished'), animation('running', Infinity)];
  poll.fn();
  assert.deepEqual(JSON.parse(JSON.stringify(s.sent)), [['settled', { name: 'what-if', step: 2 }]]);
  s.timers[0].fn();   // (the cap after it: nothing more)
  assert.equal(s.sent.length, 1);
});

test('slideSettle: less motion is settled at once; the cap answers a slide that never stops; a newer change makes the older answer stale', () => {
  const calm = settleWith({ reduced: true, animations: () => [animation('running')] });
  calm.slideSettle.moved(); calm.flushFrames();
  assert.equal(calm.sent.length, 1);
  const busy = settleWith({ animations: () => [animation('running')] });
  busy.slideSettle.moved(); busy.flushFrames();
  busy.timers[0].fn();
  assert.equal(busy.sent.length, 1);
  const twice = settleWith({ animations: () => [] });
  twice.slideSettle.moved();
  const first = twice.frames.slice();
  twice.slideSettle.moved();
  first.forEach(fn => fn());   // (the first change's frames: stale)
  assert.equal(twice.sent.length, 0);
  twice.flushFrames();
  assert.equal(twice.sent.length, 1);
});

test('slideSettle: an extra window says nothing; the presenting window lights "building" instead', () => {
  const extra = settleWith({ view: 'operator' });
  extra.slideSettle.moved(); extra.flushFrames();
  assert.equal(extra.sent.length + extra.timers.length + extra.building.length, 0);
  const presenting = settleWith({ isAudience: false });
  presenting.slideSettle.moved();
  assert.equal(presenting.building.length, 1);
  assert.equal(presenting.sent.length, 0);
});

/** readyLight with a stubbed presenter view (no panel: only the phase is kept). */
function lightWith({ room = 'live', reduced = false, ignore = false } = {}) {
  const timers = [];
  let now = 1000;
  const state = { step: 0 };
  const context = load([['readyLight', '10b-presenter-live.js']], {
    presenter: { panel: { querySelectorAll: () => [], querySelector: () => null } }, presenterStates: { room: () => room }, motion: { reduced }, CONFIG, state,
    currentScene: () => ({ dataset: { name: 'numbers' } }), storage: { read: key => (key === 'ignore' ? ignore : null) }, ui: englishUi, byId: () => null,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout: () => {}, performance: { now: () => now } });
  return { readyLight: context.readyLight, timers, state, advance: ms => { now += ms; } };
}

test('readyLight: building on a change while LIVE, ready when the audience window names this slide and click, off without an audience window, ready at once with less motion', () => {
  const live = lightWith();
  live.readyLight.building();
  assert.equal(live.readyLight.phase, 'building');
  assert.equal(live.timers[0].ms, 5000);   // (readyMaxMs and a second: a lost answer)
  live.readyLight.settled({ name: 'numbers', step: 1 });   // (another click: stale)
  assert.equal(live.readyLight.phase, 'building');
  live.readyLight.settled({ name: 'numbers', step: 0 });
  assert.equal(live.readyLight.phase, 'ready');
  const alone = lightWith({ room: '' });
  alone.readyLight.building();
  assert.equal(alone.readyLight.phase, '');
  const held = lightWith({ room: 'held' });
  held.readyLight.building();
  assert.equal(held.readyLight.phase, '');
  const calm = lightWith({ reduced: true });
  calm.readyLight.building();
  assert.equal(calm.readyLight.phase, 'ready');
  const lost = lightWith();
  lost.readyLight.building();
  lost.timers[0].fn();
  assert.equal(lost.readyLight.phase, 'ready');
});

test('readyLight.holdsNext: off by default; on, only a second Next within 250 ms while the slide builds is ignored', () => {
  const off = lightWith();
  off.readyLight.building();
  assert.equal(off.readyLight.holdsNext(), false);
  off.advance(60);
  assert.equal(off.readyLight.holdsNext(), false);
  const on = lightWith({ ignore: true });
  assert.equal(on.readyLight.holdsNext(), false);   // (the first press)
  on.readyLight.building();
  on.advance(60);
  assert.equal(on.readyLight.holdsNext(), true);   // (a bounce)
  on.advance(300);
  assert.equal(on.readyLight.holdsNext(), false);   // (a press of its own, 360 ms after the first)
  on.readyLight.settled({ name: 'numbers', step: 0 });
  on.advance(60);
  assert.equal(on.readyLight.holdsNext(), false);   // (ready: every press counts)
});

test('L8: the counter keeps the file\'s numbers (as the slide labels, Go to and typed numbers) and says how many slides this run leaves out; a route and backup slides keep their numbers', () => {
  const scenes = Array.from({ length: 8 }, (x, i) => ({ i }));
  const runSkips = new Set([scenes[2], scenes[3]]);
  const { slideCounterText } = load([['slideCounterText', '08-navigation.js']], {
    scenes, mainSlideCount: 6, runSkips, talkRoutes: { sequence: null }, isBackupSlide: index => index >= 6, ui: englishUi, slideNumberText: index => String(index + 1), talkLength: () => 6 });
  assert.equal(slideCounterText(4), '5 / 6 · 2 left out');
  assert.equal(slideCounterText(2), '3 / 6 · 2 left out');
  runSkips.clear();
  assert.equal(slideCounterText(4), '5 / 6');
  assert.match(slideCounterText(6), /1/);
});

test('L2: the presenting window keeps the chapters left out for this run over a reload and tells the audience window', () => {
  const sync = read('src/js/05-sync-messages.js');
  assert.match(sync, /skips: Array\.from\(runSkips\)\.map\(left => left\.dataset\.name\), savedAt: Date\.now\(\)/);
  assert.match(sync, /if \(Array\.isArray\(place\.skips\) && place\.skips\.length\) \{ applyRunSkips\(place\.skips\); sendRunSkips\(\); \}/);
  assert.doesNotMatch(read('src/js/10-talk-routes.js'), /a reload, Reset or Put back brings them back/);
});

test('L1: Enter ends a typed slide number before a focused button takes it, never from a text field', () => {
  const keys = read('src/js/09-controls-keys.js');
  const guard = keys.indexOf("if (event.key === 'Enter' && slideNumberEntry.digits && !event.ctrlKey && !event.altKey && !event.metaKey && !textEditor.isTyping() && !(active && (active.isContentEditable || active.matches('input:"), focused = keys.indexOf("(event.key === ' ' || event.key === 'Enter') && active && active.matches('.presenter-drawer button");
  assert.ok(guard > 0 && guard < focused);
});

test('the feature is wired: the settled message is the presenter\'s own (never forwarded), Next asks first, Settings has the switch, the texts are English', () => {
  const sync = read('src/js/05-sync.js');
  assert.match(sync, /'camera', 'camera-state', 'settled', 'demo-key'\];/);
  assert.match(read('src/js/05-sync-messages.js'), /case 'settled':[^\n]*\n\s+if \(!sync\.isAudience\) presenterSlideSettled\(payload\);/);
  assert.match(read('src/js/08-navigation-2.js'), /if \(nextWaitsForSlide\(automatic\)\) return;/);
  assert.match(read('src/markup/settings.html'), /<input type="checkbox" id="ignoreNextBuilding">/);
  assert.equal(englishUi('settings.ignoreNextBuilding'), 'Ignore Next while a slide builds');
  assert.equal(englishUi('ready.building'), 'Slide still animating');   // (round 303: plain words, not "Building…")
  const bridges = read('src/js/10-presenter-bridges.js'), settle = read('src/js/21-audience-settle.js');
  assert.match(bridges, /function presenterSlideBuilding\(\) \{ if \(hasPresenterView\(\)\) readyLight\.building\(\); \}/);
  assert.doesNotMatch(settle, /readyLight/);   // (shared code names the presenter view only through its bridges)
});

test('L3-L7: the style sheet: no key lines in the audience and extra windows, the card over Coming up, the band time clear of the bars, the caption keeps its room, the end has no empty rows', () => {
  assert.match(read('src/css/presenter-phone-qa.css'), /#deck:is\(\.is-audience, \.is-extra\) :is\(\.on-touch, \.on-keys\) \{ display: none; \}\n#deck:is\(\.is-audience, \.is-extra\) b > \.on-keys \{ display: inline; \}/);
  assert.match(read('src/css/presenter-speakers.css'), /\.presenter-side\.has-recover-card\[data-recover-over="upnext"\] > \.presenter-upnext \{ visibility: hidden; \}/);   // (round 303: only when no line of Coming up fits under the card)
  assert.match(read('src/css/presenter-runshow.css'), /\.runshow-track::before \{[^}]*z-index: 2; --lbl: clamp\(13px, 1vh, 18px\); top: calc\(27px - var\(--lbl\) \* \.92\);[^}]*font-size: var\(--lbl\);[^}]*background-color:/);   // (round 307: the pace words on a dark chip of at least 13 px, below the bars, a 12 px line box ending 2 px above the LIVE chip)
  assert.match(read('src/css/presenter-qa.css'), /\.presenter-preview-caption\[hidden\] \{ visibility: hidden; \}/);
  assert.match(read('src/css/presenter-glance.css'), /\[data-talk-ended="true"\] \.presenter-next-head > :is\(\.presenter-cue, \.presenter-next-words\) \{ display: none; \}/);
  const light = read('src/css/presenter-panel.css');
  assert.match(light, /\.presenter-ready:not\(\[data-ready="building"\]\) \.presenter-ready-word \{ visibility: hidden; \}/);   // (the word's room is kept: nothing moves)
  assert.doesNotMatch(light.slice(light.indexOf('The ready light')), /(?:^|[;{ ])(?:border|outline|transition|background|font|margin|padding|inset):[^;]*var\(/);
});
