// Round 336, second presenter pass: rehearsal recordings, what other windows get, talk versions, the phone, Stream Deck and operator.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo, sourceOf } from './helpers.mjs';

const no = () => false;

test('a recording put together after a crash survives a second look at the report', async () => {
  const forgotten = [];
  const { rehearsalAudio } = load(['rehearsalAudio'], { rehearsals: { stored: () => [], forgetAudio() {} } });
  Object.assign(rehearsalAudio, { kept: () => [], isHeld: no, isMaking: no, forget: async id => forgotten.push(id),
    ask: async (mode, make) => ({ value: make({ getAllKeys: () => ['a'], get: () => ({ partial: true, blob: {}, updated: Date.now() }) }) }) });
  await rehearsalAudio.prune(false);
  assert.deepEqual(forgotten, []);
});

test('closing Settings stops the player and a load that is still on its way', () => {
  let paused = 0;
  const { stopPlaying } = load([['stopPlaying', '10-timer-rehearsal-audio.js']]);
  const audio = { playToken: 3, player: { pause: () => paused++ } };
  stopPlaying.call(audio);
  assert.deepEqual([audio.playToken, paused], [4, 1]);
  assert.match(sourceOf('close', '13-settings-panel-open.js'), /rehearsalAudio\.stopPlaying\(\)/);
});

test('taking a recording out keeps a sound a slide still uses; the report and Clear stay with their talk version', () => {
  assert.match(sourceOf('unkeep', '10-timer-rehearsal-audio.js'), /assetRefsOf\(editor\.model\)\.some/);
  assert.match(sourceOf('drawRecordings'), /rehearsals\.shownRuns\(\)/);
  assert.match(sourceOf('renderView', '10-rehearsal-view.js'), /rehearsals, others\.length \? others : null/);
});

test('a slide named constructor can be rehearsed', () => {
  const { rehearsals } = load(['rehearsals']);
  Object.assign(rehearsals, { minimumSlideMs: 1000, passMs: 4000 });
  const runs = [{ slides: { constructor: { ms: 9000 } } }];
  assert.equal(rehearsals.measured(runs).constructor.planMs, 9000);
  assert.equal(rehearsals.averages(runs).constructor, 10);
});

test('the storage probe of another tab does not draw Settings again', () => {
  let drawn = 0;
  const { handleStorageChange } = load(['handleStorageChange'], { storage: { forget() {}, memory: new Map() }, settingsPanel: { isOpen: () => true, render: () => drawn++ }, clicker: {}, CONFIG: { storageKeys: {} }, colorSettings: {} });
  handleStorageChange({ key: 'deck-storage-probe' });
  assert.equal(drawn, 0);
});

test('the note to the speaker reaches the confidence monitor only', () => {
  const got = {};
  const { send, keepsBack } = load([['send', '12c-extra-windows.js'], ['keepsBack', '12c-extra-windows.js']], { SYNC_ORIGIN: '*', WINDOW_KINDS: { confidence: { receive: { confidence() {} } }, prompter: { receive: { confidence() {} } }, second: {} } });
  const item = view => ({ view, win: { postMessage: message => { got[view] = message.payload.message; } } });
  send.call({ list: [1], keepsBack, alive: () => [item('confidence'), item('prompter'), item('second')] }, { type: 'confidence', payload: { message: 'wrap up' } });
  assert.deepEqual(got, { confidence: 'wrap up', prompter: '' });
});

test('a reloaded presenter can turn the audience spotlight off again', () => {
  const { pointerTools } = load(['pointerTools'], { sync: { isAudience: true }, clamp: value => value, CONFIG: { pointer: {}, stage: {} }, spotlightRadiusMinPx: () => 0, spotlightRadiusMaxPx: () => 1 });
  pointerTools.render = () => {};
  pointerTools.apply({ spotlight: true, version: 7, session: 'one' });
  pointerTools.apply({ spotlight: false, version: 1, session: 'two' });
  assert.equal(pointerTools.spotlight, false);
});

test('the operator window hears the log of a reloaded presenter', () => {
  const { receive } = load([['receive', '12c-operator-desk.js']], { performance: { now: () => 1 } });
  const desk = { session: 'one', primed: true, shown: { log: '3:3' }, refresh() {} };
  receive.call(desk, { session: 'two' });
  assert.deepEqual([desk.primed, desk.shown.log], [false, undefined]);
});

test('a Stream Deck key goes to the slide its picture shows', () => {
  const went = [];
  const { press } = load([['press', '12e-stream-deck.js']], { hidDevices: { pressed() {}, mayAct: () => true }, ui: key => key, closePrivatePreview() {}, goToSlide: index => went.push(index), updatePresenterView() {} });
  press.call({}, { plan: { keys: [{ type: 'slide', key: 0, index: 0 }], slides: [8] }, faces: [{ key: { type: 'slide', index: 0 }, slide: 2 }] }, 0);
  assert.deepEqual(went, [2]);
});

test('the phone gets its slide list again when the talk version changes', () => {
  let id = '';
  const sent = [];
  const { phoneRemoteHost } = load(['phoneRemoteHost'], { talkRoutes: { activeId: () => id, listOrder: () => (id ? [2, 0] : [0, 1, 2]) }, slideLabel: index => 'S' + index });
  phoneRemoteHost.send = message => sent.push(message);
  phoneRemoteHost.sendSlides();
  id = 'short';
  assert.notEqual(phoneRemoteHost.slidesKey, phoneRemoteHost.orderKey());
  phoneRemoteHost.sendSlides();
  assert.deepEqual(plain(sent[1].list.map(item => item.index)), [2, 0]);
  assert.match(sourceOf('sendState', '12d-phone-remote.js'), /this\.sendSlides\(\)/);
});

test('the phone buzzes again after the timer was reset', () => {
  const { renderState } = load([['renderState', '12d-phone-remote-pad.js']], { ui: key => key, markInterface() {}, document: { createElement: () => ({}) }, performance: { now: () => 0 } });
  const part = { replaceChildren() {}, setAttribute() {} };
  const pad = { element: { querySelector: () => part }, clock: { ms: 90000 }, pulse: { index: 1, level: 2 }, buzzed: { 1: 2 }, renderClock() {} };
  renderState.call(pad, { index: 1, clock: { ms: 0 } });
  assert.deepEqual(plain([pad.buzzed, pad.pulse.level]), [{}, 0]);
});

test('a Timer key before the presenter view counts no years', () => {
  const { presenterTimer } = load(['presenterTimer'], { paceTracker: { reset() {} }, state: { currentIndex: 3 }, firstSlideOfTalk: () => 0, logPresenterEvent() {}, transcriptKeeper: { talkStarted() {} } });
  presenterTimer.render = () => {};
  assert.equal(presenterTimer.elapsedMs(), 0);
  presenterTimer.togglePause();
  assert.ok(presenterTimer.elapsedMs() < 1000);
});

test('Fit to talk length lands on the length when short slides are held at 5 s', () => {
  const { fitEstimates } = load(['fitEstimates']);
  const result = fitEstimates([{ name: 'a', seconds: 5 }, { name: 'b', seconds: 5 }, { name: 'c', seconds: 290 }], 1);
  assert.equal(result.a + result.b + result.c, 60);
});

test('a chapter left out buys time: the talk ends when it did, before and after passing it', () => {
  const scene = name => ({ dataset: { name }, hasAttribute: no });
  const scenes = [scene('a'), scene('b'), scene('c')], runSkips = new Set([scenes[1]]);
  const { paceTracker } = load(['paceTracker'], {
    scenes, runSkips, mainSlideCount: 3, talkPosition: index => index, talkRoutes: { active: null },
    timePlan: { seconds: [60, 60, 60], startMs: index => [0, 60000, 60000, 120000][index], totalMs: () => 120000 },
  });
  paceTracker.startIndex = 0;
  assert.equal(paceTracker.plannedTotalMs(), 180000);
  assert.equal(paceTracker.plannedStartMs(2), 120000);
  assert.equal(paceTracker.plannedStartMs(0), 0);
});

test('a switch of talk version moves the start of the plan with it', () => {
  const { paceTracker } = load(['paceTracker'], { presenterTimer: { initialized: true }, state: { currentIndex: 2 }, talkPosition: index => index, talkRoutes: { isLeftOut: index => index === 8 }, firstSlideOfTalk: () => 0 });
  Object.assign(paceTracker, { startIndex: 8, furthestIndex: 8 });
  paceTracker.reanchor(false);
  assert.deepEqual([paceTracker.startIndex, paceTracker.furthestIndex], [0, 2]);
});

test('a version from the hash stays in the address, and a switch ends the rehearsal', () => {
  assert.match(sourceOf('init', '10-talk-routes.js'), /searchParams\.set\('route'/);
  assert.match(sourceOf('choose', '10-talk-routes.js'), /rehearsals\.endForVersion\(\)/);
  const { endForVersion } = load([['endForVersion', '10-rehearsals.js']], { ui: key => key, formatMinutesSeconds: String });
  const run = { run: {}, rehearsing: true, stop: () => ({ slides: { a: 1 }, totalMs: 6000 }), renderButton() {}, recordAlways: () => 'no' };
  assert.equal(endForVersion.call(run), 'rehearse.kept');
  assert.equal(run.rehearsing, false);
});

test('a version\'s rehearsal applied from Settings stays the version\'s; its export lists its slides', () => {
  const asked = [];
  const scenes = ['a', 'b', 'c'].map(name => ({ dataset: { name } }));
  const { applyPlanSeconds } = load(['applyPlanSeconds'], { scenes, hasOwn: Object.hasOwn, CONFIG: { pace: { maxPlanSeconds: 99999 } }, timePlan: { setMany: (...args) => asked.push(args[2]) } });
  applyPlanSeconds({ a: 30 }, true);
  assert.deepEqual(asked, [true]);
  const { buildTimePlanExport } = load(['buildTimePlanExport', 'planRows'], { scenes, mainSlideCount: 3, talkRoutes: { sequence: [2, 0] }, titleOf: () => '', DEFAULT_TITLE: 't', timePlan: { seconds: [60, 60, 60], totalMs: () => 120000 } });
  assert.deepEqual(plain(buildTimePlanExport().slides.map(slide => slide.name)), ['c', 'a']);
});

test('All slides prints the file\'s numbers while a version plays', () => {
  const { slideNumberText } = load(['slideNumberText'], { talkRoutes: { sequence: [2, 0], positions: new Map([[2, 0], [0, 1]]) }, isBackupSlide: no });
  assert.equal(slideNumberText(2), '1');
  assert.equal(slideNumberText(2, true), '3');
  assert.match(sourceOf('buildPrintPages'), /slideNumberText\(index, talkRoutes\.printAll\)/);
});

test('Next pictures on the confidence monitor and the operator window show the slide as it opens', () => {
  assert.match(sourceOf('drawPreview', '12c-confidence-prompter.js'), /makeStillCopy\(next, 0\)/);
  assert.doesNotMatch(sourceOf('drawPictures', '12c-operator-desk.js'), /makeStillCopy\(index\)/);
});

test('an operator window without cues hears a new slide at once', () => {
  let sent = 0;
  const { operatorDesk } = load(['operatorDesk'], { DECK_ID: 'x', sync: {}, state: { currentIndex: 1, step: 0 }, extraWindows: { of: () => [1] }, runSafely: (name, work) => work() });
  Object.assign(operatorDesk, { enabled: no, routeKey: () => '', broadcast: () => sent++ });
  operatorDesk.check();
  assert.equal(sent, 1);
});

test('a phone as remote starts no slide behind its page', () => {
  let started = 0;
  const { initTalk } = load(['initTalk'], { PAGE_PARAMS: new URLSearchParams('view=remote'), phoneRemote: { init: () => started++ }, slideIndexFromHash: () => assert.fail('a slide was looked up') });
  initTalk();
  assert.equal(started, 1);
});

test('Esc elsewhere closes the open sheet or popover, not the presenter view', () => {
  const closed = [];
  const panel = { querySelector: selector => (selector === '.presenter-window-pop' ? { hidden: false } : null) };
  const { closeOpenBox } = load(['closeOpenBox'], { presenter: { panel }, presenterStates: { togglePop: () => closed.push('windows') } });
  assert.equal(closeOpenBox(), true);
  assert.deepEqual(closed, ['windows']);
});

test('Tab stays among the places while a review comment is being placed', () => {
  const focused = [];
  const places = ['a', 'b'].map(name => ({ name, focus: () => focused.push(name) }));
  const { onPickKey } = load([['onPickKey', '22b-review-place.js']]);
  onPickKey.call({ picking: places.map(place => [place]) }, { key: 'Tab', target: { closest: () => places[1] }, preventDefault() {}, stopPropagation() {} });
  assert.deepEqual(focused, ['a']);
});

test('small ones: review words are marked English, the toast rule is outside its comment, a cue sheet says when it did not print', () => {
  assert.match(sourceOf('start', '22b-review.js'), /markInterface\(part\)/);
  assert.match(readRepo('src/css/presenter-phone-qa.css').replace(/\/\*[\s\S]*?\*\//g, ''), /\.deck\.is-presenter \.toast \{/);
  assert.match(sourceOf('print', '10b-presenter-view.js'), /return false;/);
  assert.match(sourceOf('pullSheet'), /try \{ handle\.setPointerCapture/);
  assert.match(sourceOf('encode', '12e-stream-deck.js'), /blob \? await blob\.arrayBuffer\(\) : 0/);
});

test('the talk\'s keys stay behind the rehearsal sheet and off the lists of Extra windows', () => {
  assert.match(sourceOf('showSheet', '10-rehearsals.js'), /!\/\^Page\/\.test\(event\.key\)\) event\.stopPropagation\(\)/);
  assert.match(readRepo('src/js/09-controls-keys.js'), /\[a-z0-9\]\$\)\/i\.test\(event\.key\) && active && active\.matches\('\.presenter-window-pop select'\)/);
});

test('the pointer resting on a segment does no layout work again', () => {
  const { pointSegment } = load(['pointSegment'], { chapterBarButtons: () => assert.fail('the whole bar was walked') });
  pointSegment({ classList: { contains: () => true } });
  assert.match(sourceOf('updatePace'), /getPropertyValue\('--estimate-weight'\) !== weight/);
});
