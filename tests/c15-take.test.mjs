// Unit tests of Record a take (cycle 15): B157 Retake asks before later slides go, B158 a kept take keeps its size and word crops, B159 Esc first ends a tool.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const cues = [['a', 0, 0], ['b', 0, 3000], ['c', 0, 6000]];

test('B157: retake from an earlier slide asks first and records only after the press; the last slide records at once', () => {
  const calls = [];
  const { takeRecorder, takeJoinPlan } = load(['takeJoinPlan', 'takeRetakeCut', 'takeRecorder'], { scenes: [{ dataset: { name: 'a' } }, { dataset: { name: 'b' } }, { dataset: { name: 'c' } }], slideHeadingOf: scene => 'Heading ' + scene.dataset.name, ui: (key, values) => key + (values ? ' ' + values.name + ' ' + values.count : '') });
  Object.assign(takeRecorder, { phase: 'list', segments: [{ id: 's', ms: 9000, cut: null, cues }], begin: index => calls.push(['begin', index]), showList: () => calls.push('list'),
    showCard: (title, words, part, buttons) => calls.push([words, buttons]) });
  const visits = takeJoinPlan(takeRecorder.segments).slides;
  takeRecorder.retake(visits[1]);
  assert.equal(calls.length, 1, 'nothing records yet');
  assert.equal(calls[0][0], 'take.retakeAsk Heading b 1', 'it names the slide by its heading and says how many go');
  calls[0][1][1][1]();
  assert.deepEqual(calls.pop(), 'list', 'Keep the take goes back to the list');
  calls[0][1][0][1]();
  assert.deepEqual(calls.pop(), ['begin', 1]);
  calls.length = 0;
  takeRecorder.retake(visits[2]);
  assert.deepEqual(calls, [['begin', 2]]);
});

test('B158: a kept take brings back its shape, size and word crops over what the new tab asked', () => {
  const { takeRecorder } = load(['takeRecorder']);
  takeRecorder.chosen = { shape: '', height: 1080, crops: new Map([['z', 1]]) };
  takeRecorder.options = { ...takeRecorder.chosen };
  takeRecorder.keptOptions({ shape: 'shorts', height: 720, crops: new Map([['a', 2]]) });
  assert.equal(takeRecorder.options.shape, 'shorts');
  assert.equal(takeRecorder.options.height, 720);
  assert.deepEqual([...takeRecorder.options.crops.keys()].sort(), ['a', 'z']);
  takeRecorder.options = { ...takeRecorder.chosen };
  takeRecorder.keptOptions({});   // (a take kept before this)
  assert.equal(takeRecorder.options.height, 1080);
});

test('B159: while recording, Esc goes to the talk when a tool is on; else it stops the take', () => {
  const ink = { mode: '' }, pointer = { on: false, isPinned() { return this.on; } }, popout = { layer: null }, end = { element: null };
  const { takeRecorder } = load(['takeRecorder'], { settingsPanel: { isOpen: () => false }, viewerKeys: { isOpen: () => false }, ink, pointerTools: pointer, picturePopout: popout, talkEnd: end, KEYS: { editor: ['e'] } });
  let stopped = 0, held = 0;
  Object.assign(takeRecorder, { phase: 'recording', stop: () => stopped++ });
  const press = () => takeRecorder.onKey({ key: 'Escape', preventDefault: () => held++, stopImmediatePropagation() {} });
  for (const [on, off] of [[() => ink.mode = 'pen', () => ink.mode = ''], [() => pointer.on = true, () => pointer.on = false], [() => popout.layer = {}, () => popout.layer = null], [() => end.element = {}, () => end.element = null]]) {
    on(); press(); off();
  }
  assert.deepEqual([stopped, held], [0, 0]);
  press();
  assert.deepEqual([stopped, held], [1, 1]);
});

test('review 24: two visits at one moment still ask; Enter on a button of the card goes to the button, not the talk', () => {
  const calls = [];
  const { takeRecorder, takeJoinPlan } = load(['takeJoinPlan', 'takeRetakeCut', 'takeRecorder'], { scenes: [], ui: key => key, KEYS: { editor: [] } });
  Object.assign(takeRecorder, { phase: 'list', segments: [{ id: 's', ms: 9000, cut: null, cues: [['a', 0, 0], ['b', 0, 0]] }], begin: () => calls.push('begin'), showCard: () => calls.push('ask') });
  takeRecorder.retake(takeJoinPlan(takeRecorder.segments).slides[0]);
  assert.deepEqual(calls, ['ask']);
  const button = {}, held = [];
  takeRecorder.card = null;
  takeRecorder.bar = { contains: target => target === button };
  takeRecorder.phase = 'recording';
  for (const key of ['Enter', ' ']) takeRecorder.onKey({ key, target: button, stopImmediatePropagation: () => held.push(key), preventDefault: () => assert.fail('the button keeps the key') });
  takeRecorder.bar = null;
  takeRecorder.phase = 'list';
  held.length = 0;
  takeRecorder.card = { contains: target => target === button };
  for (const key of ['Enter', ' ']) takeRecorder.onKey({ key, target: button, stopImmediatePropagation: () => held.push(key), preventDefault: () => assert.fail('the button keeps the key') });
  assert.deepEqual(held, ['Enter', ' ']);
  let stopped = 0;
  takeRecorder.onKey({ key: 'Enter', repeat: true, target: button, stopImmediatePropagation() {}, preventDefault: () => stopped++ });
  assert.equal(stopped, 1, 'a held Enter presses nothing on the card that just opened');
  calls.length = 0;
  takeRecorder.retake(takeJoinPlan(takeRecorder.segments).slides[1]);
  assert.deepEqual(calls, ['begin'], 'the second of two visits at one moment is the last');
});
test('B165: Esc reaches Settings and closes the key list even when the shared stage keeps focus', () => {
  let panel = 'settings';
  const { takeRecorder } = load(['takeRecorder'], {
    settingsPanel: { isOpen: () => panel === 'settings' }, viewerKeys: { isOpen: () => panel === 'keys', close: () => { panel = ''; } },
    ink: {}, pointerTools: { isPinned: () => false }, picturePopout: {}, talkEnd: {},
  });
  const calls = [];
  Object.assign(takeRecorder, { phase: 'recording', stop: () => calls.push('stop') });
  const esc = () => takeRecorder.onKey({ key: 'Escape', preventDefault() {}, stopImmediatePropagation: () => calls.push('held') });
  esc();
  panel = 'keys';
  esc();
  assert.equal(panel, '');
  assert.deepEqual(calls, ['held']);
  esc();
  assert.deepEqual(calls, ['held', 'held', 'stop']);
});

test('B185: returning to the same slide in the same millisecond distinguishes the first and last visit', () => {
  const calls = [];
  const { takeRecorder, takeJoinPlan } = load(['takeJoinPlan', 'takeRetakeCut', 'takeRecorder'], {
    scenes: [], ui: (key, values) => values?.count ?? key,
  });
  Object.assign(takeRecorder, { phase: 'list', segments: [{ id: 's', ms: 500, cues: [['a', 0, 0], ['b', 0, 0], ['a', 0, 0]] }],
    begin: () => calls.push('record'), showCard: (title, count) => calls.push(count) });
  const visits = takeJoinPlan(takeRecorder.segments).slides;
  visits.forEach(visit => takeRecorder.retake(visit));
  assert.deepEqual(calls, [2, 1, 'record']);
});

test('B174: a reopened vertical take frames the moved words in its new part', () => {
  const { takeRecorder, SHORTS, shortsCrop } = load(['takeRecorder', 'SHORTS', 'shortsCrop', 'carouselCrop']);
  const old = { x: 0, y: 0, width: 0.1, height: 0.1 }, moved = { ...old, x: 0.9, y: 0.9 };
  takeRecorder.chosen = { crops: new Map([['title', moved]]) };
  takeRecorder.options = {};
  takeRecorder.keptOptions({ shape: 'shorts', crops: new Map([['title', old]]) });
  const crop = shortsCrop(takeRecorder.options.crops.get('title'), SHORTS.slide);
  assert.ok(crop.x + crop.width >= 1 && crop.y + crop.height >= 1);
});
