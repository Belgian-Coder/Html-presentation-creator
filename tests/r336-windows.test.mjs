// Round 336: messages between the presentation's windows stay with its own pages, and slides from another file keep their place without their CSS.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { load, sourceOf } from './helpers.mjs';

/** The extra windows' list with stubs: what each window got, as "kind type". */
function windows(held = false) {
  const sent = [], win = name => ({ closed: false, postMessage: (message, origin) => sent.push(name + ' ' + message.type + ' ' + origin) });
  const hold = { on: held }, kinds = { second: { audience: true }, reading: {}, overlay: { reply: { 'overlay-ack': () => sent.push('ack') } }, confidence: { receive: { confidence() {} }, state: () => sent.push('state') } };
  const self = load(['alive', 'find', 'send', 'onMessage', 'pingAll', 'greet', 'keepsBack', 'snapshotTo', 'answerState'].map(name => [name, '12c-extra-windows.js']), {
    audienceHold: hold, WINDOW_KINDS: kinds, SYNC_ORIGIN: 'https://talk.example', sync: { view: '', isAudience: false }, performance: { now: () => 5000 }, isOwnAudienceWindow: () => true,
    hasOwn: (object, key) => !!object && Object.prototype.hasOwnProperty.call(object, key),
    postToWindow: (target, type) => target.postMessage({ type }, 'post'), sendSnapshot: target => target.postMessage({ type: 'snapshot' }, 'post'),
  });
  Object.assign(self, { list: Object.keys(kinds).map(view => ({ view, win: win(view) })), seq: 0, onAnswer() {}, startTimer() {}, renderRow() {} });
  return { self, sent, hold };
}

test('SYNC_ORIGIN: a web page names its own site, a file or a closed-off frame cannot', () => {
  const originOf = origin => { const context = vm.createContext({ window: { origin } }); vm.runInContext(sourceOf('SYNC_ORIGIN', '05-sync.js') + ';globalThis.out = SYNC_ORIGIN;', context); return context.out; };
  assert.equal(originOf('https://talk.example'), 'https://talk.example');
  assert.equal(originOf('null'), '*');
  assert.equal(originOf('file://'), '*');
});

test('a message from another site is not read', () => {
  const taken = [];
  const { handlePeerMessage } = load(['handlePeerMessage'], { MESSAGE_SOURCE: 'presentation-deck', SYNC_ORIGIN: 'https://talk.example', extraWindowMessage: () => { taken.push(1); return true; } });
  handlePeerMessage({ origin: 'https://other.example', data: { source: 'presentation-deck', type: 'go' } });
  assert.equal(taken.length, 0);
  handlePeerMessage({ origin: 'https://talk.example', data: { source: 'presentation-deck', type: 'go' } });
  assert.equal(taken.length, 1);
});

test('on hold the reading view and the stream overlay get no slide, click or caption', () => {
  const { self, sent, hold } = windows(true);
  ['go', 'step', 'caption', 'snapshot'].forEach(type => self.send({ type }));
  assert.deepEqual([...new Set(sent.map(line => line.split(' ')[0]))], ['second', 'confidence']);
  sent.length = 0;
  self.greet(self.list[1]);
  assert.deepEqual(sent, [], 'a reading view opened during the hold waits');
  hold.on = false;
  self.send({ type: 'snapshot' });
  assert.deepEqual(sent.map(line => line.split(' ')[0]), ['second', 'reading', 'overlay', 'confidence']);
});

test('the confidence state goes only to the windows that take it', () => {
  const { self, sent } = windows();
  self.send({ type: 'confidence', payload: { message: 'Slower' } });
  assert.deepEqual(sent, ['confidence confidence https://talk.example']);
});

test('a window that stopped answering gets questions only, and is brought up to date when it answers', () => {
  const { self, sent } = windows(), gone = self.list[3];
  for (let n = 0; n < 6; n++) self.pingAll();
  sent.length = 0;
  self.send({ type: 'go' });
  assert.deepEqual(sent, []);
  self.onMessage({ source: gone.win }, { type: 'pong', payload: { view: 'confidence' } });
  assert.ok(sent.includes('confidence snapshot post') && sent.includes('state'));
  sent.length = 0;
  self.send({ type: 'go' });
  assert.deepEqual(sent, ['confidence go https://talk.example']);
});

test('an unknown kind of window or a built-in name as a reply does nothing', () => {
  const { self } = windows(), before = self.list.length;
  assert.equal(self.onMessage({ source: {} }, { type: 'hello', payload: { view: 'bogus' } }), true);
  assert.equal(self.onMessage({ source: {} }, { type: 'hello', payload: { view: 'constructor' } }), true);
  assert.equal(self.list.length, before);
  assert.doesNotThrow(() => self.onMessage({ source: self.list[2].win }, { type: 'constructor', payload: { view: 'overlay' } }));
});

test('a slide of another file whose CSS cannot be checked comes without it and is counted', () => {
  const styles = [{ removed: false, remove() { this.removed = true; } }];
  const scene = { outerHTML: 'with css', cloneNode: () => ({ querySelectorAll: () => styles, get outerHTML() { return styles[0].removed ? 'bare' : 'with css'; } }) };
  const node = { querySelectorAll: () => [], matches: () => true };
  const self = load([['foreignSlidesOf', '17-editor-panel.js']], {
    editorCode: { parseHtml: html => (html === 'bare' ? { node } : { error: 'css' }) }, readAssetsOf: () => ({}), dataBlocks: { read: () => ({}) }, editorMotion: {},
  });
  self.cleanForeign = () => {};
  const result = self.foreignSlidesOf({ querySelectorAll: () => [scene] });
  assert.equal(result.scenes.length, 1);
  assert.equal(result.withoutCss, 1);
});
