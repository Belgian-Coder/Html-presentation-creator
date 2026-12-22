// Round 329, devices during a talk: the Spotlight's requests, the operator's desk, the phone as remote, the overlay, the screens dialog, cues and poll votes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until } from './helpers.mjs';

/** The Spotlight's request and onReport, with timers the test fires itself. */
function spotlight() {
  const timers = new Set();
  const ctx = load([['HIDPP', '12e-spotlight.js'], ['hidppRequest', '12e-spotlight.js'], ['hidppParse', '12e-spotlight.js'], ['request', '12e-spotlight.js'], ['onReport', '12e-spotlight.js']], {
    deviceLog: { add() {}, hex: () => '' },
    setTimeout: run => { const timer = { run }; timers.add(timer); return timer; }, clearTimeout: timer => timers.delete(timer),
  });
  const entry = { hidpp: { features: {}, pending: new Map() }, device: { sendReport: async () => {} } };
  const answer = value => ctx.onReport(entry, { reportId: 0x11, data: new DataView(Uint8Array.from([1, 5, (1 << 4) | 0x0a, value, 0, 0]).buffer) });
  return { entry, answer, ask: () => ctx.request(entry, 1, 5, 1, [2]), fire: () => [...timers].forEach(timer => { timers.delete(timer); timer.run(); }) };
}

test('Spotlight: the same request twice gets both answers', async () => {
  const { entry, answer, ask, fire } = spotlight();
  const got = [];
  ask().then(message => got.push(message ? message.params[0] : null));
  ask().then(message => got.push(message ? message.params[0] : null));
  answer(7);
  answer(8);
  fire();
  await until(() => got.length === 2);
  assert.deepEqual(got, [7, 8]);
  assert.equal(entry.hidpp.pending.size, 0);
});

test('Spotlight: a request that times out leaves the next one waiting', async () => {
  const timers = [], ctx = load([['HIDPP', '12e-spotlight.js'], ['hidppRequest', '12e-spotlight.js'], ['request', '12e-spotlight.js']], {
    deviceLog: { add() {}, hex: () => '' }, setTimeout: run => timers.push(run), clearTimeout() {},
  });
  const entry = { hidpp: { pending: new Map() }, device: { sendReport: async () => {} } };
  ctx.request(entry, 1, 5, 1, []);
  ctx.request(entry, 1, 5, 1, []);
  timers[0]();
  assert.equal([...entry.hidpp.pending.values()].length, 1);
  assert.equal([].concat([...entry.hidpp.pending.values()][0]).length, 1);
});

test('operator desk: a cue that was done and comes again wants a new Done', () => {
  const { operatorDesk } = load(['operatorDesk'], { DECK_ID: 'test', scenes: [{}], titleOf: () => 'A' });
  const item = { id: 'a#1', index: 0, cue: { kind: 'Sound', text: 'x', overlay: false } };
  operatorDesk.moved(item, 'standby', 'go');
  operatorDesk.acks['a#1'].go = 5;
  operatorDesk.moved(item, 'go', 'done');
  operatorDesk.moved(item, 'done', 'go');
  assert.equal((operatorDesk.acks['a#1'] || {}).go, undefined);
});

test('operator window: a go that is not the last new log line still beeps as a go', () => {
  const tones = [];
  const { operatorDesk } = load(['operatorDesk'], {
    DECK_ID: 'test', ui: key => key, peerWindow: () => null, performance: { now: () => 0 }, formatClockTime: () => '', audienceFlag: { state: () => '', render() {} },
    playTone: pitch => tones.push(pitch), setTimeout: run => run(), isTouchScreen: () => false, navigator: {}, slideWordsSpan: () => '',
    document: { createElement: () => ({ dataset: {}, append() {}, querySelector: () => ({}) }) },
  });
  const part = () => ({ replaceChildren() {}, classList: { toggle() {} } });
  operatorDesk.box = { classList: { toggle() {} }, querySelector: part };
  operatorDesk.put = (key, signature, run) => { if (key === 'log') run(); };
  operatorDesk.settings = { beep: true };
  const line = (n, event) => ({ n, event, at: 0, kind: 'Sound', text: '', where: '' });
  const show = log => { operatorDesk.data = { slide: {}, cues: [], log }; operatorDesk.refresh(); };
  show([line(1, 'standby')]);
  show([line(1, 'standby'), line(2, 'go'), line(3, 'missed')]);
  assert.deepEqual(tones, [880, 880]);
});

/** Chunk texts "index/count:data" stand for QR chunks; the joined data "goodgood" is the only one that decodes. */
function codec() {
  return {
    parseChunk: text => { const [, index, count, data] = /^(\d)\/(\d):(\w+)$/.exec(text); return { kind: text.kind, id: 'ab', index: Number(index), count: Number(count), data }; },
    join: chunks => (chunks.length === chunks[0].count ? [...chunks].sort((a, b) => a.index - b.index).map(chunk => chunk.data).join('') : null),
    decode: async body => { if (body !== 'goodgood') throw new Error('code'); return body; },
  };
}

test('phone as remote, laptop: a misread chunk of the answer is replaced when it is read again', async () => {
  const remoteCodec = codec(), parse = remoteCodec.parseChunk, said = [];
  remoteCodec.parseChunk = text => Object.assign(parse(text), { kind: 'A' });
  const { phoneRemoteHost } = load(['phoneRemoteHost'], { remoteCodec, remoteScanner: { stop() {} }, CONFIG: { phoneRemote: { connectMs: 1 } }, setTimeout: () => 0, clearTimeout() {} });
  Object.assign(phoneRemoteHost, { id: 'ab', say: (kind, key) => said.push(key), connection: { signalingState: 'have-local-offer', async setRemoteDescription() {} } });
  for (const text of ['1/2:bad', '2/2:good', '1/2:good']) await phoneRemoteHost.takeAnswer(text);
  assert.equal(said.at(-1), 'remote.connecting');
});

test('phone as remote, phone: a misread chunk of the offer is replaced when it is read again', () => {
  const remoteCodec = codec(), parse = remoteCodec.parseChunk, answered = [];
  remoteCodec.parseChunk = text => Object.assign(parse(text), { kind: 'O' });
  const { phoneRemotePad } = load(['phoneRemotePad'], { remoteCodec, remoteScanner: { stop() {} }, storage: { read: () => null, write() {} }, DECK_ID: 'test', CONFIG: { phoneRemote: {} } });
  Object.assign(phoneRemotePad, { say() {}, answer: body => answered.push(body) });
  for (const text of ['1/2:bad', '2/2:good', '1/2:good']) phoneRemotePad.takeOffer(text);
  assert.equal(answered.at(-1), 'goodgood');
});

test('phone as remote: a spotlight turned off on the laptop stays off when the finger is lifted', () => {
  const pointerTools = { spotlight: true, changed() {}, render() {}, send() {} };
  const { phoneRemoteHost } = load(['phoneRemoteHost'], { pointerTools });
  phoneRemoteHost.point({ on: true, x: 1, y: 1 });
  pointerTools.spotlight = false;   // (L or Esc on the laptop)
  phoneRemoteHost.point({ on: false });
  assert.equal(pointerTools.spotlight, false);
  phoneRemoteHost.point({ on: true, x: 1, y: 1 });
  phoneRemoteHost.point({ on: false });
  assert.equal(pointerTools.spotlight, false);   // (and the finger's own spotlight still ends)
});

test('broadcast overlay: a window that says hello after a reload gets the kept captions choice', () => {
  const sent = [];
  const { broadcastOverlay } = load(['broadcastOverlay'], { DECK_ID: 'test', storage: { read: () => ({ captions: true }) }, postToWindow: (win, type, payload) => sent.push(payload) });
  broadcastOverlay.sendConfig({ win: {} });
  assert.deepEqual(plain(sent), [{ cmd: 'config', captions: true }]);
});

test('screens dialog from Connect: opening the window for screen sharing does not go back to Connect', () => {
  const handlers = {}, after = new Map(), reopened = [];
  const part = selector => ({ addEventListener: (type, run) => { handlers[selector + ' ' + type] = run; } });
  const element = { setAttribute() {}, classList: { add() {} }, addEventListener() {}, querySelector: part, querySelectorAll: () => [] };
  const { buildDialog } = load([['buildDialog', '12c-screens.js']], {
    document: { createElement: () => element }, deck: { appendChild() {} }, applyInterfaceTexts() {}, SHARE_PRESETS: [],
    modalWindow: { wire() {}, after }, storage: { write() {} }, CONFIG: { storageKeys: {} },
  });
  const screens = {
    shareChoice: () => ({}), renderShareSize() {}, openShare() {},
    closeDialog() { const back = after.get(this.dialog); after.delete(this.dialog); if (back) back(); },
  };
  buildDialog.call(screens);
  after.set(screens.dialog, () => reopened.push('connect'));
  handlers['.screen-share-open click']();
  assert.deepEqual(reopened, []);
});

test('production cues: a translated cue with a clock time or an address keeps it as its words', () => {
  const { productionCues } = load(['productionCues'], { deckLanguages: { code: 'nl', originalCode: 'en' } });
  const [time] = productionCues.parse('Cue: break | nl = 14:30 pauze');
  assert.deepEqual([time.kind, time.text], ['Cue', '14:30 pauze']);
  const [link] = productionCues.parse('Demo: site | nl = https://example.com');
  assert.deepEqual([link.kind, link.text], ['Demo', 'https://example.com']);
  const [named] = productionCues.parse('Sound: music | nl = Geluid: muziek');
  assert.deepEqual([named.kind, named.text], ['Geluid', 'muziek']);
});

test('poll: a vote typed into an empty count is written', () => {
  const effects = [];
  const node = { textContent: '', firstChild: null };
  const { write } = load([['write', '07-fx-audience-poll.js']], { pollVotes: text => Number(text) || 0, effects });
  write({ querySelector: () => node }, 3);
  assert.equal(node.textContent, '3');
});
