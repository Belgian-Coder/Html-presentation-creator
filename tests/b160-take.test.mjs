// B160: a second recording tab leaves a retake alone while the first tab still records it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** Another tab's view of the store while a retake records: the old take (a, b) and the new part with its `retakes`. `locked`: that tab still runs. */
function secondTab(locked) {
  const forgotten = [], words = [];
  const stored = new Map([{ id: 'a', session: 'a', at: 1, ms: 5000 }, { id: 'b', session: 'a', at: 2, ms: 4000 }, { id: 'new', session: 'a', at: 3, ms: 1000, retakes: { keep: [['a', 2000]], drop: ['b'] } }].map(note => [note.id, note]));
  const navigator = { locks: { query: async () => ({ held: locked ? [{ name: 'deck-take-retake-new' }] : [] }) } };
  const { takeRecorder } = load(['takeRecorder', ['takeLetGo', '20e-editor-take-window.js'], ['takeRetakenElsewhere', '20e-editor-take-window.js'], ['takeHeld', '20e-editor-take-window.js'], ['takeRetakeLock', '20e-editor-take-window.js']], { navigator, askToConfirm: () => true, showToast: text => words.push(text), ui: key => key, IDBKeyRange: { bound: low => low }, Blob });
  Object.assign(takeRecorder, { phase: 'list', segments: [], blobs: new Map(), leftInStore: [], storeIsOld: false, blobOf: async () => ({ size: 5 }),
    forget: async ids => { forgotten.push(...ids); ids.forEach(id => stored.delete(id)); }, showList() { this.phase = 'list'; }, release() {}, showStart() {},
    ask: async (mode, make) => ({ value: make({ put: note => { stored.set(note.id, note); }, getAll: () => [...stored.values()] }) }) });
  return { takeRecorder, forgotten, words };
}

test('a retake that still records: a second tab shows the old take whole and drops nothing', async () => {
  const { takeRecorder, forgotten, words } = secondTab(true);
  takeRecorder.segments = await takeRecorder.stored();
  assert.deepEqual(takeRecorder.segments.map(item => [item.id, item.cut]), [['a', undefined], ['b', undefined]]);
  await takeRecorder.discard();
  assert.deepEqual([forgotten, words], [[], ['take.changedElsewhere']], 'Discard there keeps the parts the retake stands on');
});

test('a retake whose tab is gone replaces the old end, as before', async () => {
  const { takeRecorder, forgotten } = secondTab(false);
  assert.deepEqual((await takeRecorder.stored()).map(item => [item.id, item.cut]), [['a', 2000], ['new', undefined]]);
  assert.deepEqual(forgotten, ['b']);
});
