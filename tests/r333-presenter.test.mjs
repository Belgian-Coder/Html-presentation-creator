// Round 333, presenter tools during a talk: the tap that closes the slide list, the Stream Deck's Next key and fixed keys, the projector
// at the audience window's hello, a blocked window for screen sharing, "Connection lost" in the teleprompter and the operator window.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

test('the tap that closes the slide list makes no click; a swipe and the next tap are left alone', () => {
  let open = true;
  const { touchView } = load(['touchView'], { slideJump: { isOpen: () => open, close: () => { open = false; } }, settingsPanel: { isOpen: () => false }, editorIsOpen: () => false, sync: { kind: {} }, ink: { mode: '' },
    stage: { parentElement: null, contains: () => false }, deck: { classList: { contains: () => false } }, presenter: {}, pointerTools: { isOn: () => false }, showControlsBriefly() {} });
  const target = { closest: () => null };
  const finger = (x, y) => ({ clientX: x, clientY: y });
  const tap = (from, to, type = 'touchend') => {
    let prevented = false;
    touchView.start({ target, touches: [from], timeStamp: 0 });
    touchView.move({ touches: [to] });
    touchView.end({ type, touches: [], changedTouches: [to], target, timeStamp: 100, preventDefault: () => { prevented = true; } });
    return prevented;
  };
  assert.equal(tap(finger(100, 100), finger(103, 102)), true);
  assert.equal(open, false);
  assert.equal(tap(finger(100, 100), finger(100, 100)), false, 'the next tap works at once');
  open = true;
  assert.equal(tap(finger(100, 100), finger(100, 300)), false, 'a swipe or scroll is not swallowed');
  open = true;
  assert.equal(tap(finger(100, 100), finger(100, 100), 'touchcancel'), false);
});

test('Stream Deck: the Preview key shows click 0 of the next slide, apart from its end state', async () => {
  const asked = [];
  const g = { fillRect() {}, fillText() {}, drawImage() {}, strokeRect() {} };
  const { streamDeck } = load(['streamDeck'], { ui: key => key, scenes: [{}, {}, {}], document: { createElement: () => ({ getContext: () => g }) } });
  streamDeck.nextCue = () => ({ index: 2, step: 0 });
  const draw = streamDeck.thumb;
  streamDeck.thumb = async (index, step) => { asked.push([index, step]); return null; };
  await streamDeck.draw({ type: 'action', action: 'preview' }, { model: { size: 72 } });
  assert.deepEqual(asked, [[2, 0]]);
  streamDeck.thumbs = new Map([['2:0', 'click 0'], ['2:end', 'end']]);
  assert.equal(await draw.call(streamDeck, 2, 0), 'click 0');
  assert.equal(await draw.call(streamDeck, 2, undefined), 'end');
});

test('a fixed key changed on a small Stream Deck keeps the keys of a larger one', () => {
  let stored = { deckKeys: ['back', 'next', 'blank', 'timer', 'spotlight', 'zoom', 'preview', 'pointer'] };
  const { hidDevices } = load(['STREAM_DECK_DEFAULT_KEYS', 'hidDevices'], { storage: { read: () => stored, write: (key, value) => { stored = value; } }, streamDeck: { refresh() {} } });
  const mini = ['next', 'back', 'blank', 'none', 'none'];
  const change = () => {
    const row = { dataset: { device: '0' }, querySelectorAll: () => mini.map(value => ({ value })) };
    hidDevices.entries = [{ kind: 'streamdeck' }];
    hidDevices.render = () => {};
    hidDevices.onChange({ target: { dataset: { set: 'deckKey' }, closest: () => row } });
  };
  change();
  assert.deepEqual(plain(stored.deckKeys), [...mini, 'zoom', 'preview', 'pointer']);
  stored = {};
  change();
  assert.deepEqual(plain(stored.deckKeys), [...mini, 'zoom', 'preview'], 'nothing saved yet: a larger deck keeps its usual keys');
});

test('an audience window that says hello while the screens are read still goes to the projector', async () => {
  const sync = { helloReceived: false }, moved = [];
  const { screenPlacement } = load(['screenPlacement'], { window: { screen: {} }, sync });
  screenPlacement.supported = () => false;
  screenPlacement.load = async () => { sync.helloReceived = true; return true; };   // (the hello came before the screens)
  screenPlacement.targetOf = () => 1;
  screenPlacement.currentIndex = () => 0;
  screenPlacement.onAudienceHello = () => moved.push(screenPlacement.placeOnHello);
  await screenPlacement.afterOpen();
  assert.deepEqual(moved, [1]);
});

test('a blocked window for screen sharing leaves a later window its size', () => {
  const sync = {};
  const { screenPlacement } = load(['screenPlacement'], { sync, peerWindow: () => null, audienceUrl: () => 'file:///deck.html', URL, CONFIG: { screens: {} }, ui: key => key, showToast() {},
    shareWindowPlan: () => ({}), screenWindowFeatures: () => '', audienceConnection: { onOpened() {} }, window: { open: () => null, devicePixelRatio: 1 } });
  screenPlacement.shareTarget = () => ({});
  screenPlacement.placed = { audience: 'Projector' };
  screenPlacement.openShare();
  assert.equal(screenPlacement.shareOnHello, false);
  assert.equal(screenPlacement.placed.audience, 'Projector');
});

test('teleprompter and operator window: a late answer is no lost connection; a closed presenter window is', () => {
  let now = 0, peer = {};
  const stubs = { DECK_ID: 'x', performance: { now: () => now }, peerWindow: () => peer };
  const { prompter } = load(['prompter'], stubs);
  prompter.data = {};
  now = 6000;
  assert.equal(prompter.stale(), false);
  peer = null;
  assert.equal(prompter.stale(), true);
  assert.ok(load(['operatorDesk'], stubs).operatorDesk.STALE_MS > 6000);
});
