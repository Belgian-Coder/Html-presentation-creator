// The table of window kinds (WINDOW_KINDS, JS section 5, with the presenter-only parts attached in section 12c): what each kind derives.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { sourceOf, plain } from './helpers.mjs';

const extra = readFileSync(new URL('../src/js/12c-broadcast-overlay.js', import.meta.url), 'utf8');
const attached = extra.slice(extra.indexOf('const sendConfidence'), extra.indexOf('/* PRESENTER-ONLY-END */'));
const code = ['WINDOW_KINDS', 'kindMessages', 'isReply', 'OWN_MESSAGES', 'isForwarded'].map(sourceOf).join('\n') + '\n' + attached +
  '\nglobalThis.out = { WINDOW_KINDS, isReply, isForwarded };';
const context = vm.createContext({});
vm.runInContext(code, context);
const { WINDOW_KINDS, isReply, isForwarded } = context.out;
const kindsWith = flag => Object.keys(WINDOW_KINDS).filter(view => WINDOW_KINDS[view][flag] && (typeof WINDOW_KINDS[view][flag] !== 'object' || Object.keys(WINDOW_KINDS[view][flag]).length));

test('the audience outputs go on hold, the other kinds keep the presenter slide', () => {
  assert.deepEqual(kindsWith('audience'), ['', 'second', 'split', 'frame']);
});

test('only the audience window and the presenter take keys and swipes; every extra window follows', () => {
  assert.deepEqual(kindsWith('follows'), Object.keys(WINDOW_KINDS).filter(view => view));
  assert.deepEqual(kindsWith('key'), ['prompter', 'reading', 'operator', 'overlay']);
});

test('one window of a kind: the production and reading windows, not the language windows', () => {
  assert.deepEqual(kindsWith('single'), ['confidence', 'prompter', 'reading', 'operator', 'overlay']);
});

test('the language windows keep their language and name what they were opened for', () => {
  assert.deepEqual(kindsWith('keepsLanguage'), ['second', 'frame']);
  assert.deepEqual(plain({ second: WINDOW_KINDS.second.code, split: WINDOW_KINDS.split.code }), { second: 'lang', split: 'pair' });
});

test('every extra window has a title text', () => {
  assert.deepEqual(Object.keys(WINDOW_KINDS).filter(view => view && !WINDOW_KINDS[view].title), []);
});

test('what a kind receives: the confidence message goes to the monitor and the teleprompter only', () => {
  const takes = view => Object.keys(WINDOW_KINDS[view].receive || {});
  assert.deepEqual(plain({ confidence: takes('confidence'), prompter: takes('prompter'), operator: takes('operator'), overlay: takes('overlay'), second: takes('second') }),
    { confidence: ['confidence'], prompter: ['confidence', 'prompter'], operator: ['cues'], overlay: ['overlay'], second: [] });
});

test('the replies of the kinds count as answers, and no other message does', () => {
  ['pong', 'prompter-ack', 'cue-ack', 'overlay-ack'].forEach(type => assert.ok(isReply(type), type));
  ['go', 'step', 'hello', 'cues'].forEach(type => assert.ok(!isReply(type), type));
});

test('a move in the audience window goes on to the extra windows, but not what belongs to one window', () => {
  ['go', 'step', 'blank', 'caption'].forEach(type => assert.ok(isForwarded(type), type));
  ['hello', 'presence', 'ping', 'pong', 'snapshot', 'hold', 'lang', 'confidence', 'cues', 'cue-ack', 'overlay', 'overlay-ack', 'prompter-ack'].forEach(type => assert.ok(!isForwarded(type), type));
});

test('state goes to the monitor, the teleprompter and the operator; the overlay is greeted instead', () => {
  assert.deepEqual(kindsWith('state'), ['confidence', 'prompter', 'operator']);
  assert.deepEqual(kindsWith('greet'), ['overlay']);
});
