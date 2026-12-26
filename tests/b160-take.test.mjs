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
  const stored = new Map([{ id: 'a', session: 'a', at: 1, ms: 5000 }, { id: 'b', session: 'a', at: 2, ms: 4000 }].concat(note ? [{ id: 'new', session: 'a', at: 3, ms, retakes: { keep: [['a', 2000]], drop: ['b'] } }] : []).map(item => [item.id, item]));
  const { takeRecorder, takeRetakenElsewhere } = load(['takeRecorder', ...fns], { DECK_ID: 'talk', navigator: { locks }, askToConfirm: () => true, showToast: text => words.push(text), ui: key => key, IDBKeyRange: { bound: low => low }, Blob });
  Object.assign(takeRecorder, { phase: 'list', segments: [], blobs: new Map(), leftInStore: [], storeIsOld, options: {}, blobOf: async item => ({ size: item.id === 'new' ? video : 5 }),
    forget: async ids => { forgotten.push(...ids); ids.forEach(id => stored.delete(id)); }, showList() { this.phase = 'list'; }, release() {}, showStart() {},
    async ask(mode, make, name) {
      if (name === 'chunks') return video === null ? null : { value: make({ count: () => video }) };
      const notes = { put: item => stored.set(item.id, item), delete: id => stored.delete(id), getAll: () => structuredClone([...stored.values()]) };
      const chunks = { delete: ([id]) => forgotten.push(id), getAllKeys: () => ({ result: [...stored.keys()].filter(id => id !== 'new' || video).map(id => [id, 0]) }) };
      return { value: make(notes, chunks) };
    } });
  return { takeRecorder, takeRetakenElsewhere, forgotten, words, locks, stored };
}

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

test('a failed read of another retake keeps the take', async () => {
  const { takeRecorder, forgotten, words } = secondTab(false, { video: null });
  takeRecorder.segments = [{ id: 'a', session: 'a' }, { id: 'b', session: 'a' }];
  await takeRecorder.discard();
  assert.deepEqual([forgotten, words], [[], ['take.changedElsewhere']]);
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
