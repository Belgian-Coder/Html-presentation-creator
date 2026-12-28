// Round 320: unit tests of presenter fixes: extra windows that missed a hold or release; a Spotlight and Forget; the coach's microphone; printing All slides
// while chapters are left out; the phone remote's close timer; time won back in a talk version.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

test('extraWindows.onAnswer: a missed hold or release is sent again, also seen through the translation inside', () => {
  const sent = [], hold = { on: true, payload: () => ({ on: true }) };
  const self = load([['onAnswer', '12c-extra-windows.js'], ['keepsBack', '12c-extra-windows.js'], ['snapshotTo', '12c-extra-windows.js']], {
    performance: { now: () => 0 }, state: { currentIndex: 2, step: 0 }, isBlank: () => false, audienceHold: hold, CONFIG: { checks: { outOfSyncAfterAnswers: 3 } },
    WINDOW_KINDS: { second: { audience: true }, split: { audience: true }, confidence: { audience: false } },
    postToWindow: (win, type) => sent.push(win + ' ' + type), sendSnapshot: win => sent.push(win + ' snapshot'),
  });
  const at = { slideIndex: 2, step: 0, blank: false, waiting: false };
  const answer = (view, payload) => { const item = { view, win: view, out: 0 }; self.onAnswer(item, payload); return item; };
  assert.equal(answer('second', { ...at, held: false }).out, 1);
  assert.equal(answer('second', { ...at, held: true, slideIndex: 0 }).out, 0, 'a held window waits on its slide');
  assert.equal(answer('confidence', { ...at, held: false }).out, 0, 'the confidence monitor is never held');
  assert.equal(answer('split', { ...at, held: true, frame: { ...at, held: false } }).out, 1);
  assert.deepEqual(sent, ['second hold', 'split hold']);
  hold.on = false;
  sent.length = 0;
  assert.equal(answer('second', { ...at, held: true }).out, 1);
  assert.equal(answer('split', { ...at, held: false, frame: { ...at, held: true } }).out, 1);
  assert.deepEqual(sent, ['second snapshot', 'split snapshot']);
});

test('spotlightRemote: a detach while the buttons are diverted gives them back and diverts no more', async () => {
  const flags = [];
  const { detach, divert } = load([['detach', '12e-spotlight.js'], ['divert', '12e-spotlight.js']], { HIDPP: { REPROG: 1, CID_NEXT: 0xda, CID_BACK: 0xdc }, clearInterval() {}, deviceLog: { add() {} } });
  const entry = { hidpp: { index: 1, features: { 1: 4 }, cids: [], diverted: false } };
  let answer;
  const self = { divert, endHold() {}, request: (item, device, feature, fn, params) => { flags.push(params[2]); return flags.length === 1 ? new Promise(done => { answer = done; }) : Promise.resolve(); } };
  const diverting = divert.call(self, entry, true);
  entry.detached = true;
  const restoring = detach.call(self, entry);
  answer();
  await Promise.all([diverting, restoring]);
  await divert.call(self, entry, true);   // (a wake-up that comes late)
  assert.deepEqual(flags, [0x33, 0x02, 0x02]);
  assert.equal(entry.hidpp.diverted, false);
});

test('hidDevices.forget: the device is released once and closes after the restore report, or after a bounded wait', async () => {
  const run = async hangs => {
    const log = [], waits = [];
    let done;
    const { forget, drop, release } = load([['forget', '12e-hid-devices.js'], ['drop', '12e-hid-devices.js'], ['release', '12e-hid-devices.js']], {
      spotlightRemote: { detach: () => { log.push('restore'); return new Promise(resolve => { done = () => { log.push('restored'); resolve(); }; }); } },
      streamDeck: {}, deviceLog: { add() {} }, setTimeout: (action, ms) => { waits.push(ms); if (hangs) action(); }, clearInterval() {},
    });
    const device = { removeEventListener() {}, close: async () => log.push('close'), forget: async () => log.push('forget') };
    const entry = { device, kind: 'spotlight', onReport() {} };
    const self = { entries: [entry], release, drop, render() {} };
    const forgetting = forget.call(self, entry);
    await null;
    if (!hangs) done();
    await forgetting;
    assert.ok(waits.every(ms => ms > 0 && ms <= 2000));
    return log;
  };
  assert.deepEqual(await run(false), ['restore', 'restored', 'close', 'forget']);
  assert.deepEqual(await run(true), ['restore', 'close', 'forget']);
});

test('a HID device can be opened again after a failed attempt', async () => {
  let attempts = 0, finishOpening;
  const listeners = [];
  const { open } = load([['open', '12e-hid-devices.js']], {
    ui: key => key, deviceLog: { add() {} }, LOGITECH_PRODUCTS: {},
    streamDeck: { attach: entry => { entry.model = { protocol: 1, name: 'Stream Deck' }; } },
  });
  const device = {
    vendorId: 0x0fd9, productId: 1, collections: [],
    addEventListener: type => listeners.push(type),
    async open() {
      if (++attempts === 1) throw new Error('device busy');
      await new Promise(resolve => { finishOpening = resolve; });
      this.opened = true;
    },
  };
  const devices = { open, entries: [], kindOf: () => 'streamdeck', render() {}, startTick() {} };
  await devices.open(device);
  assert.equal(devices.entries[0].status, 'devices.openFailed');

  const retry = devices.open(device);
  await devices.open(device);
  assert.equal(attempts, 2, 'one retry even if Connect is used again while opening');
  finishOpening();
  await retry;
  await devices.open(device);
  assert.deepEqual(devices.entries.map(entry => entry.status), ['devices.ready']);
  assert.deepEqual(listeners, ['inputreport']);
  assert.equal(attempts, 2);
});

test('rehearsalCoach: a microphone that opens late starts no second recognition and is let go', async () => {
  const run = async meanwhile => {
    const opened = [], released = [], captions = { on: false, Recognition: () => ({}), canRunLocally: () => true };
    let listens = 0;
    const { rehearsalCoach } = load(['rehearsalCoach'], {
      liveCaptions: captions, document: { documentElement: { lang: 'en' } }, onDeviceLocale: async () => ({ best: { state: 'available', locale: 'en-US' } }),
      rehearsals: { run: {}, note() {} }, microphone: { forSpeech: () => true, open: () => new Promise(done => opened.push(done)) },
      releaseMicrophone: stream => { if (stream) released.push(stream); }, performance: { now: () => 0 }, setInterval: () => 0, ui: key => key,
    });
    Object.assign(rehearsalCoach, { options: () => ({ on: true }), languageName: () => 'English', renderHint() {}, listen() { listens++; },
      end() { this.listening = false; this.asking++; this.stream = null; } });
    const tick = () => new Promise(done => setTimeout(done, 0));
    const runs = [rehearsalCoach.begin()];
    await tick();
    await meanwhile({ rehearsalCoach, captions, runs, tick });
    opened.forEach((done, at) => done('stream' + at));
    await Promise.all(runs);
    return { listens, released, kept: rehearsalCoach.stream };
  };
  assert.deepEqual(plain(await run(({ captions }) => { captions.on = true; })), { listens: 0, released: ['stream0'], kept: null });
  assert.deepEqual(plain(await run(async ({ rehearsalCoach, runs, tick }) => { runs.push(rehearsalCoach.begin()); await tick(); })), { listens: 1, released: ['stream0'], kept: 'stream1' });
});

test('talkRoutes.printOrder: All slides prints what this run leaves out, not a slide marked Skip', () => {
  const scenes = ['a', 'b', 'c'].map(name => ({ name, hasAttribute: key => name === 'c' && key === 'data-skip' }));
  const { talkRoutes } = load(['talkRoutes'], { scenes, mainSlideCount: 3, isSkipped: scene => scene.name !== 'a' });
  Object.assign(talkRoutes, { isLeftOut: () => false, listOrder: () => [0, 1, 2] });
  assert.deepEqual(plain(talkRoutes.printOrder(true)), [0, 1]);
  assert.deepEqual(plain(talkRoutes.printOrder(false)), [0]);
});

test('phoneRemoteHost.disconnect: the timer that closes the pairing window is dropped', () => {
  const cleared = [];
  const { disconnect } = load([['disconnect', '12d-phone-remote.js']], { clearInterval() {}, clearTimeout: id => cleared.push(id) });
  disconnect.call({ closeTimer: 7, connectTimer: 3 });
  assert.ok(cleared.includes(7));
});

test('timeRecovery.recoveredMs: what is left out ahead counts, in the talk and in a version with its own order; a slide outside the version does not', () => {
  const scenes = ['a', 'b', 'c', 'd'].map(name => ({ dataset: { name }, hasAttribute: () => false })), [a, b, c] = scenes, talkRoutes = { active: null }, runSkips = new Set([b, c]);
  let from = 0;
  const { recoveredMs } = load(['runShowOrder', ['recoveredMs', '10b-presenter-recovery.js']], { scenes, mainSlideCount: 4, runSkips, talkRoutes, paceTracker: { planSlide: () => from }, timePlan: { seconds: [10, 20, 30, 40] } });
  assert.equal(recoveredMs(), 50000);
  talkRoutes.active = { slides: ['a', 'c', 'd'] };
  assert.equal(recoveredMs(), 30000);
  from = 3;
  assert.equal(recoveredMs(), 0, 'nothing left out is ahead any more');
  talkRoutes.active = { slides: ['d', 'c', 'a'], order: true };
  assert.equal(recoveredMs(), 30000);
  runSkips.add(a);
  assert.equal(recoveredMs(), 40000);
});

test('a clicker unplugged with a button held: its hold ends; a forgotten one is heard until its buttons are back', async () => {
  const ended = [], heard = new Set(['report']), device = { removeEventListener: () => heard.clear() };
  let back;
  const { drop, release } = load([['drop', '12e-hid-devices.js'], ['release', '12e-hid-devices.js']], { clearInterval() {}, deviceLog: { add() {} }, spotlightRemote: { endHold: entry => ended.push(entry.kind), detach: () => new Promise(done => { back = done; }) }, streamDeck: {} });
  const box = () => ({ entries: [{ device, kind: 'spotlight', onReport() {} }], render() {}, release });
  drop.call(box(), device, true);
  assert.deepEqual(ended, ['spotlight']);
  heard.add('report');
  const restored = drop.call(box(), device, false);
  assert.equal(heard.size, 1, 'the answers to the restoring requests are still heard');
  back(); await restored; await null;
  assert.equal(heard.size, 0);
});
