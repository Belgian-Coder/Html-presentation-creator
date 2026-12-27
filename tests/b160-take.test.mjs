// B160: a second recording tab leaves a retake alone while the first tab still records it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, uiText } from './helpers.mjs';

/** Web Locks as far as a take uses them: shared or exclusive, only ever `ifAvailable`. */
function lockStand() {
  const held = [];
  return { held, request: async (name, { mode, ifAvailable }, run) => {
    assert.equal(ifAvailable, true);
    const free = !held.some(lock => lock.name === name && (mode === 'exclusive' || lock.mode === 'exclusive'));
    if (!free) return run(null);
    const lock = { name, mode };
    held.push(lock);
    try { return await run(lock); } finally { held.splice(held.indexOf(lock), 1); }
  } };
}
const fns = ['takeLetGo', 'takeForget', 'takeRetakenElsewhere', 'takeLockName', 'takeHold'].map(name => [name, '20e-editor-take-window.js']);

/** Another tab's view of the store while a retake records: the old take (a, b) and, unless it did not fit, the new part with its `retakes`. `recording`: that tab still runs. */
function secondTab(recording, { note = true, storeIsOld = false, ms = 1000, video = 5 } = {}) {
  const forgotten = [], words = [], locks = lockStand();
  if (recording) locks.held.push({ name: 'deck-take-talk', mode: 'exclusive' });
  const stored = new Map([{ id: 'a', session: 'a', at: 1, ms: 5000 }, { id: 'b', session: 'a', at: 2, ms: 4000 }].concat(note ? [{ id: 'new', session: 'a', at: 3, ms, retakes: { keep: [['a', 2000]], drop: ['b'], marked: true } }] : []).map(item => [item.id, item]));
  const { takeRecorder, takeRetakenElsewhere } = load(['takeRecorder', ...fns], { DECK_ID: 'talk', localStorage: { getItem: () => '1', removeItem() {} }, navigator: { locks }, askToConfirm: () => true, showToast: text => words.push(text), ui: key => key, IDBKeyRange: { bound: low => low }, Blob });
  Object.assign(takeRecorder, { phase: 'list', segments: [], blobs: new Map(), leftInStore: [], storeIsOld, options: {}, blobOf: async item => ({ size: item.id === 'new' ? video : 5 }),
    forget: async ids => { forgotten.push(...ids); ids.forEach(id => stored.delete(id)); }, showList() { this.phase = 'list'; }, release() {}, showStart() {},
    async ask(mode, make, name) {
      const notes = { put: item => stored.set(item.id, item), delete: id => stored.delete(id), getAll: () => structuredClone([...stored.values()]) };
      const chunks = { delete: ([id]) => forgotten.push(id), getAllKeys: () => ({ result: [...stored.keys()].filter(id => id !== 'new' || video).map(id => [id, 0]) }) };
      return { value: make(notes, chunks) };
    } });
  return { takeRecorder, takeRetakenElsewhere, forgotten, words, locks, stored };
}

test('a paused original stays private until its recording tab closes', async () => {
  const { takeRecorder, stored, locks, forgotten } = secondTab(false, { note: false });
  stored.get('b').partial = true;
  locks.held.push({ name: 'deck-take-talk', mode: 'shared' });
  assert.equal((await takeRecorder.stored()).length, 0);
  assert.deepEqual(forgotten, []);
  locks.held.length = 0;
  assert.deepEqual((await takeRecorder.stored()).map(note => note.id), ['a', 'b']);
});

test('a retake that still records: a second tab shows the old take whole and drops nothing', async () => {
  for (const options of [{}, { note: false }, { note: false, storeIsOld: true }]) {   // (storage full: no note of the retake)
    const { takeRecorder, forgotten, words } = secondTab(true, options);
    takeRecorder.segments = await takeRecorder.stored();
    assert.deepEqual(takeRecorder.segments.map(item => [item.id, item.cut]), [['a', undefined], ['b', undefined]]);
    await takeRecorder.discard();
    assert.deepEqual([forgotten, words], [[], ['take.recordingElsewhere']], 'Discard there keeps the parts the retake stands on');
  }
});

test('a take another tab retook meanwhile is not discarded, also from a tab whose own retake did not fit', async () => {
  for (const storeIsOld of [false, true]) {
    const { takeRecorder, forgotten, words } = secondTab(false, { storeIsOld });
    takeRecorder.segments = [{ id: 'a', session: 'a' }, { id: 'b', session: 'a' }];
    await takeRecorder.discard();
    assert.deepEqual([forgotten, words], [[], ['take.changedElsewhere']]);
  }
});

test('a retake left before its first video does not block the take', async () => {
  const { takeRecorder, forgotten } = secondTab(false, { ms: 0 });
  takeRecorder.segments = await takeRecorder.stored();
  await takeRecorder.discard();
  assert.deepEqual(forgotten, ['a', 'b']);
});

test('an open tab is not blocked by a retake left with a length but no video', async () => {
  const { takeRecorder, forgotten, words } = secondTab(false, { ms: 3, video: 0 });
  takeRecorder.segments = [{ id: 'a', session: 'a' }, { id: 'b', session: 'a' }];
  await takeRecorder.discard();
  assert.deepEqual([forgotten, words], [['a', 'b'], []]);
});

test('a failed read of the notes keeps the take', async () => {
  const { takeRecorder, forgotten, words } = secondTab(false, { note: false });
  takeRecorder.segments = [{ id: 'a', session: 'a', ms: 5000 }, { id: 'b', session: 'a', ms: 4000 }];
  takeRecorder.stores = true;
  takeRecorder.ask = async () => null;
  await takeRecorder.discard();
  assert.deepEqual([forgotten, words], [[], ['take.changedElsewhere']]);
});

test('a tab that listed a recording while it was shorter does not discard the longer take', async () => {
  const { takeRecorder, forgotten, words } = secondTab(false, { note: false });
  takeRecorder.segments = [{ id: 'a', session: 'a', ms: 2000 }];
  await takeRecorder.discard();
  assert.deepEqual([forgotten, words], [[], ['take.changedElsewhere']]);
});

test('a retake whose tab is gone replaces the old end, as before, and lets the lock go', async () => {
  const { takeRecorder, forgotten, locks } = secondTab(false);
  assert.deepEqual((await takeRecorder.stored()).map(item => [item.id, item.cut]), [['a', 2000], ['new', undefined]]);
  assert.deepEqual(forgotten, ['b']);
  await new Promise(done => setImmediate(done));
  assert.deepEqual(locks.held, []);
});

test('B179: the changed-take message points back to Record a take in the editor', () => {
  const advice = uiText('take.changedElsewhere');
  assert.ok(advice.includes(uiText('take.title')));
  assert.doesNotMatch(advice, /reload/i);
});

test('B172: a missing part or a discarded take blocks a retake from a stale list', async () => {
  for (const ids of [['a'], ['a', 'b']]) {
    const { takeRecorder, takeRetakenElsewhere, stored, words } = secondTab(false, { note: false });
    takeRecorder.segments = await takeRecorder.stored();
    ids.forEach(id => stored.delete(id));
    assert.equal(await takeRetakenElsewhere(takeRecorder), true);
    assert.deepEqual(words, ['take.changedElsewhere']);
  }
});

test('B175: a positive length without any video cannot hide a real take or open an empty list', async () => {
  for (const recording of [true, false]) {
    const { takeRecorder, stored } = secondTab(recording, { note: false });
    const chunks = { getAllKeys: () => ({ result: [['a', 0], ['b', 0]] }) };
    takeRecorder.ask = async (mode, make, names) => ({ value: make(names === 'chunks' ? chunks : {
      getAll: () => structuredClone([...stored.values()]),
    }, chunks) });
    stored.set('empty', { id: 'empty', session: 'empty', at: 4, ms: 7, partial: true });
    assert.deepEqual((await takeRecorder.stored()).map(note => note.id), ['a', 'b']);
    stored.delete('a');
    stored.delete('b');
    assert.deepEqual(await takeRecorder.stored(), []);
  }
});

test('B172: a take the browser cannot delete stays whole, and says so', async () => {
  const { takeRecorder, words, stored } = secondTab(false, { note: false });
  const { forget } = load([['forget', '20e-editor-take-store.js']], { IDBKeyRange: { bound: low => low } });
  takeRecorder.segments = await takeRecorder.stored();
  const ask = takeRecorder.ask, names = [];
  Object.assign(takeRecorder, { stores: true, forget, leftInStore: ['old'], async ask(mode, make, name) { if (mode === 'readonly') return ask(mode, make, name); names.push(name); return null; } });
  takeRecorder.blobs.set('a', 'video');
  await takeRecorder.discard();
  assert.deepEqual([takeRecorder.phase, takeRecorder.segments.length, takeRecorder.leftInStore.length, takeRecorder.blobs.size, stored.size], ['list', 2, 1, 1, 2]);
  assert.equal(names.length, 1, 'the notes and the videos go in one transaction');
  assert.equal(names[0].join(), 'segments,chunks');
  assert.deepEqual(words, ['ai.localForgetFailed']);
});

test('B172: a stored note without its video blocks a retake that would keep it', async () => {
  const { takeRecorder, takeRetakenElsewhere, stored, words } = secondTab(false, { note: false });
  takeRecorder.segments = await takeRecorder.stored();
  takeRecorder.ask = async (mode, make) => ({ value: make({ getAll: () => [...stored.values()] }, { getAllKeys: () => ({ result: [['b', 0]] }) }) });
  assert.equal(await takeRetakenElsewhere(takeRecorder), true);
  assert.deepEqual(words, ['take.changedElsewhere']);
});

test('B172: Save video from a list that another tab changed saves nothing; a take only this tab still has can be saved', async () => {
  const { takeRecorder, takeRetakenElsewhere, stored, words } = secondTab(false, { note: false });
  takeRecorder.segments = await takeRecorder.stored();
  Object.assign(takeRecorder, { stores: true, blobOf: async () => assert.fail('the old take is read'), saved: async () => assert.fail('the old take is saved') });
  stored.get('a').cut = 2000;
  stored.delete('b');
  stored.set('new', { id: 'new', session: 'a', at: 3, ms: 1000 });
  await takeRecorder.save();
  assert.deepEqual([takeRecorder.phase, words], ['list', ['take.changedElsewhere']]);
  takeRecorder.segments.forEach(segment => takeRecorder.blobs.set(segment.id, 'video'));
  stored.clear();
  assert.equal(await takeRetakenElsewhere(takeRecorder, true), false);
  assert.equal(words.length, 1);
});

test('B172: a retake that is still recorded elsewhere does not stop Save video', async () => {
  const { takeRecorder, takeRetakenElsewhere, words } = secondTab(true);
  takeRecorder.segments = await takeRecorder.stored();
  assert.equal(await takeRetakenElsewhere(takeRecorder, true), false);
  assert.deepEqual(words, []);
});

test('B172: a failed read of the store stops Save video from a cached list; the next press reads again', async () => {
  const { takeRecorder, takeRetakenElsewhere, words } = secondTab(false, { note: false });
  takeRecorder.segments = await takeRecorder.stored();
  takeRecorder.segments.forEach(segment => takeRecorder.blobs.set(segment.id, 'video'));
  let opens = true;
  Object.assign(takeRecorder, { stores: true, dbPromise: 'old', ask: async () => null, open: async () => (opens ? {} : null), saved: async () => assert.fail('the old take is saved') });
  await takeRecorder.save();
  assert.deepEqual([takeRecorder.phase, takeRecorder.dbPromise, words], ['list', null, ['take.joinFailed']]);
  takeRecorder.storeIsOld = true;   // (the new end is in this tab only)
  assert.equal(await takeRetakenElsewhere(takeRecorder, true), false);
  takeRecorder.storeIsOld = false;
  opens = false;   // (the store is gone for good: this tab has the only copy within reach)
  assert.equal(await takeRetakenElsewhere(takeRecorder, true), false);
  assert.equal(words.length, 1);
});
