// Core logic split into named steps: which peer messages a window ignores, the link's own messages, the command keys,
// and small pure helpers of the wheel, what-if and interval effects.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

/** ignoresPeerMessage with a window in the given state. */
function ignoring({ isAudience = true, waiting = false, held = false, hello = true } = {}) {
  const sync = { isAudience, waitingForSnapshot: waiting, helloReceived: hello };
  return load(['ignoresPeerMessage'], { sync, audienceIsHeld: () => held }).ignoresPeerMessage;
}

test('an audience window waiting for its snapshot takes only the snapshot, move and share', () => {
  const ignores = ignoring({ waiting: true });
  assert.equal(ignores('snapshot'), false);
  assert.equal(ignores('move'), false);
  assert.equal(ignores('share'), false);
  assert.equal(ignores('go'), true);
  assert.equal(ignores('step'), true);
});

test('a held window takes the hold, snapshot, black screen and settings, never a slide or a click', () => {
  const ignores = ignoring({ held: true });
  for (const type of ['hold', 'snapshot', 'blank', 'move', 'share', 'mediacaptions', 'motion', 'calm']) assert.equal(ignores(type), false, type);
  for (const type of ['go', 'step', 'media', 'ink']) assert.equal(ignores(type), true, type);
});

test('the presenter ignores the audience window until its hello came', () => {
  assert.equal(ignoring({ isAudience: false, hello: false })('go'), true);
  assert.equal(ignoring({ isAudience: false, hello: true })('go'), false);
  assert.equal(ignoring()('go'), false);
});

test('the link answers a ping in the audience window and says other messages are not its own', () => {
  const sent = [];
  const sync = { isAudience: true, snapshotApplied: true, kind: {}, view: '' };
  const { answerProtocolMessage } = load(['answerProtocolMessage'], {
    sync, state: { currentIndex: 4, step: 2 }, isGreeting: type => type === 'hello', pingFrames() {}, isBlank: () => false,
    audienceIsHeld: () => false, isFullscreenWindow: () => true, frameAnswer: () => null, sendToPeer: (type, payload) => sent.push([type, payload]),
  });
  assert.equal(answerProtocolMessage({ type: 'ping', payload: { seq: 7 } }), true);
  assert.deepEqual(plain(sent), [['pong', { slideIndex: 4, step: 2, blank: false, held: false, waiting: false, isFullscreen: true, seq: 7, frame: null, prompter: null }]]);
  assert.equal(answerProtocolMessage({ type: 'go', payload: {} }), false);
  assert.equal(answerProtocolMessage({ type: 'hello' }), true);   // (the audience window does nothing with a hello, but it is the link's)
});

/** commandKey with stubs that record what ran; returns { run(key, extra), log }. */
function commands({ isAudience = false, blank = false, white = false, presenterView = true } = {}) {
  const log = [];
  const stubs = {
    sync: { isAudience }, document: { fullscreenElement: null }, demoMode: {},
    isBlank: () => blank, isWhite: () => white, setBlank: (on, asWhite) => log.push(['blank', on, asWhite]),
    updatePresenterView() {}, toggleFullscreen: () => log.push(['fullscreen']), hasPresenterView: () => presenterView, holdAudience: () => log.push(['hold']),
    openPresenterView: () => log.push(['presenter']), hasEditor: () => true, presenter: { panel: null }, editor: { open: () => log.push(['editor']), askBeforePresenting: () => false }, settingsPanel: { open: () => log.push(['settings']) },
  };
  const { commandKey } = load(['KEYS', 'isKey', 'commandKey', 'presentGuarded', 'presenterGuarded'], stubs);
  const run = (key, extra = {}) => commandKey({ key, code: '', shiftKey: false, repeat: false, preventDefault() {}, ...extra });
  return { run, log };
}

test('B blacks the screen, W on a black screen makes it white, and Next is no command', () => {
  let keys = commands();
  assert.equal(keys.run('b'), true);
  assert.deepEqual(plain(keys.log), [['blank', true, false]]);
  keys = commands({ blank: true });
  keys.run('w');
  assert.deepEqual(plain(keys.log), [['blank', true, true]]);
  assert.equal(commands().run('ArrowRight'), false);
});

test('the audience window opens no presenter view, editor or settings; H and Shift+H hold only from the presenter (round 307: H is Hold)', () => {
  const audience = commands({ isAudience: true });
  assert.equal(audience.run('p'), false);
  assert.equal(audience.run('e'), false);
  assert.equal(audience.run('s'), false);
  assert.equal(audience.run('H', { shiftKey: true }), true);
  assert.deepEqual(plain(audience.log), []);
  assert.equal(audience.run('h'), true);
  assert.deepEqual(plain(audience.log), []);
  const presenter = commands();
  presenter.run('H', { shiftKey: true });
  presenter.run('h');
  presenter.run('p');
  presenter.run('F5');
  assert.deepEqual(plain(presenter.log), [['hold'], ['hold'], ['presenter'], ['fullscreen']]);
});

test('a copy without the presenter view: H and Shift+H are still the highlighter, Shift+D too, and the clicker check names it (round 307)', () => {
  const log = [];
  const stubs = { hasPresenterView: () => false, ink: { toggle: mode => log.push(mode) }, pointerTools: { toggleSpotlight() {} }, ui: key => key };
  const { toolKey, isKey } = load(['KEYS', 'isKey', 'toolKey'], stubs);
  const press = (key, shiftKey = false) => ({ key, code: '', shiftKey, repeat: false });
  ['h', 'H', 'D'].forEach(key => toolKey(press(key, key !== 'h')));
  toolKey(press('d'));
  assert.deepEqual(plain(log), ['highlighter', 'highlighter', 'highlighter', 'pen']);
  assert.equal(isKey(press('H', true), 'hold'), false);
  assert.equal(commands({ presenterView: false }).run('H', { shiftKey: true }), false);   // (commandKey leaves H to the tools)
  const withView = load(['KEYS', 'isKey'], { hasPresenterView: () => true }).isKey;
  assert.equal(withView(press('H', true), 'hold'), true);
  assert.equal(withView(press('H', true), 'highlighter'), false);
  assert.equal(withView(press('D', true), 'highlighter'), true);
});

test('wheelContrast: black on white is 21, a colour on itself is 1, and the order does not matter', () => {
  const { wheelContrast } = load(['wheelContrast']);
  assert.equal(Math.round(wheelContrast([0, 0, 0], [255, 255, 255])), 21);
  assert.equal(wheelContrast([120, 30, 200], [120, 30, 200]), 1);
  assert.equal(wheelContrast([255, 255, 255], [0, 0, 0]), wheelContrast([0, 0, 0], [255, 255, 255]));
});

test('whatIfDecimals: at most two, none for whole, huge or broken numbers', () => {
  const { whatIfDecimals } = load(['whatIfDecimals']);
  assert.deepEqual([12.5, 700, 0.125, 3.14159, 1e20, NaN, -2.25].map(whatIfDecimals), [1, 0, 2, 2, 0, 0, 2]);
});

test('intervalSpan: the interval stretched to an estimate outside it; none for a heading or a missing end', () => {
  const { intervalSpan } = load(['intervalSpan']);
  const n = value => ({ value, ok: Number.isFinite(value) });
  assert.deepEqual(plain(intervalSpan({ group: false, low: n(2), high: n(5), estimate: n(3) })), { from: 2, to: 5 });
  assert.deepEqual(plain(intervalSpan({ group: false, low: n(5), high: n(2), estimate: n(8) })), { from: 2, to: 8 });
  assert.deepEqual(plain(intervalSpan({ group: false, low: n(2), high: n(5), estimate: n(NaN) })), { from: 2, to: 5 });
  assert.equal(intervalSpan({ group: true, low: n(2), high: n(5), estimate: n(3) }), null);
  assert.equal(intervalSpan({ group: false, low: n(NaN), high: n(5), estimate: n(3) }), null);
});

test('whatIfShownValue: the value as shown, so a change is read from the numbers on screen', () => {
  const { whatIfShownValue } = load(['whatIfShownValue']);
  assert.equal(whatIfShownValue(0.0667, 0), 0);
  assert.equal(whatIfShownValue(4.833, 0), 5);
  assert.equal(whatIfShownValue(2.345, 1), 2.3);
  assert.ok(Number.isNaN(whatIfShownValue(NaN, 0)));
});
