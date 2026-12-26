// B126: what the OBS window answers to a word of the presenter view reaches it, also when it answers at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until } from './helpers.mjs';

test('Save the list from the presenter view: the OBS window\'s answer passes the real message handling', async () => {
  const sent = [], sync = { isAudience: true, view: 'obs', helloSent: true, kind: { follows: true }, applyingRemoteMessage: false };
  const presenter = { postMessage: message => sent.push([message.type, message.payload.text]) };
  const app = load(['OBS_KEYS', 'kindMessages', 'isReply', 'isGreeting', 'sendToPeer', 'ignoresPeerMessage', 'handlePeerMessage', 'applyPeerMessage', 'obsWindow'], {
    sync, setTimeout, performance, MESSAGE_SOURCE: 'deck', SYNC_ORIGIN: '*', EXTRA_CODE: '', DECK_ID: 'x', slideSettle: { moved() {} },
    WINDOW_KINDS: { obs: { reply: { 'obs-log': 1 } } }, peerWindow: () => presenter, audienceIsHeld: () => false, sendToExtraWindows() {},
    extraWindowMessage: () => false, answerProtocolMessage: () => false, updatePresenterView() {}, currentScene: () => null,
    hasOwn: (object, key) => Object.prototype.hasOwnProperty.call(object, key), heldForGreeting: () => null,
  });
  sync.kind.receive = { obs: payload => app.obsWindow.command(payload) };
  Object.assign(app.obsWindow, { wayNow: () => 'later', list: () => 'take,time_s' });
  app.handlePeerMessage({ data: { source: 'deck', type: 'obs', payload: { cmd: 'list' } }, source: presenter, origin: '*' });
  await new Promise(done => setTimeout(done, 20));   // (a later turn of the loop: the answer may wait for one)
  assert.deepEqual(plain(sent), [['obs-log', 'take,time_s']]);
});
