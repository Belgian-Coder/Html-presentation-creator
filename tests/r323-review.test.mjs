// Round 323, from the review of round 322: a retake, a joined take, Edit data, a model download and an animation taken away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

/** A take of two segments with a store of notes that can be read back; `size` is what each recording holds. */
function takeStub(more = {}, size = 5) {
  const forgotten = [], stored = new Map(), words = [], unmarked = new Set();
  const localStorage = { getItem: key => (unmarked.has(key) ? null : '1'), removeItem: key => unmarked.add(key) };   // (every retake was marked)
  const { takeRecorder } = load(['takeRecorder', ['takeRetakeCut', '20e-editor-take-window.js'], ['takeRetakenElsewhere', '20e-editor-take-window.js'], ['takeForget', '20e-editor-take-window.js'], ['takeLockName', '20e-editor-take-window.js'], ['takeHold', '20e-editor-take-window.js']], { DECK_ID: 'x', localStorage, IDBKeyRange: { bound: low => low }, deck: { classList: { remove() {}, add() {} } }, document: { title: '' }, Blob, performance: { now: () => 9000 }, clearInterval() {}, clearTimeout, setTimeout, showToast: text => words.push(text),
    ui: (key, values) => key + (values && values.error ? ' ' + values.error : ''), ...more });
  Object.assign(takeRecorder, { phase: 'recording', options: { height: 1080 }, blobs: new Map(), showList() { this.phase = 'list'; }, card: { querySelector: () => ({}) }, showCard() {}, bar: null,
    segments: [{ id: 'a', ms: 5000, cues: [] }, { id: 'b', ms: 4000, cues: [] }], forget: async ids => { forgotten.push(...ids); ids.forEach(id => stored.delete(id)); },
    async ask(mode, make) {
      const notes = { put: note => stored.set(note.id, structuredClone(note)), delete: id => stored.delete(id), getAll: () => structuredClone([...stored.values()]) };
      const chunks = { delete: ([id]) => forgotten.push(id), getAllKeys: () => ({ result: [...stored.keys()].filter(id => id !== 'new' || size).map(id => [id, 0]) }) };
      return { value: make(notes, chunks) };
    } });
  return { takeRecorder, forgotten, stored, words };
}
const retake = chunks => ({ segment: { id: 'new', mime: 'video/webm', ms: 1000, cues: [], retakes: { keep: [['a', 2000]], drop: ['b'], marked: true } }, chunks, writes: Promise.resolve(), started: 0, cut: { keep: [{ id: 'a', ms: 5000, cut: 2000, cues: [] }], drop: ['b'] } });

test('Retake: the old end goes only once the new recording holds something', async () => {
  const failed = takeStub();
  await failed.takeRecorder.finish(retake([]));
  assert.deepEqual([failed.takeRecorder.segments.map(item => item.id), failed.forgotten, failed.words], [['a', 'b'], ['new'], ['take.retakeEmpty']]);
  const done = takeStub();
  await done.takeRecorder.finish(retake([new Blob(['video'])]));
  assert.deepEqual([done.takeRecorder.segments.map(item => [item.id, item.cut]), done.forgotten], [[['a', 2000], ['new', undefined]], ['b']]);
  assert.equal('retakes' in done.stored.get('new'), false);
});

test('Retake: a tab closed meanwhile keeps the new end when it holds video, and the old one when it does not', async () => {
  for (const [size, expected] of [[5, [['a', 2000], ['new', undefined]]], [0, [['a', undefined], ['b', undefined]]]]) {
    const { takeRecorder, stored } = takeStub({}, size);
    [{ id: 'a', at: 1, ms: 5000 }, { id: 'b', at: 2, ms: 4000 }, Object.assign({ at: 3 }, retake([]).segment)].forEach(note => stored.set(note.id, note));
    takeRecorder.blobOf = async () => ({ size });
    assert.deepEqual((await takeRecorder.stored()).map(item => [item.id, item.cut]), expected);
    assert.equal(stored.has('new'), !!size, 'an empty retake leaves the store');
  }
});

test('Retake with a full browser storage: the store keeps the old take, this tab has the new end, and Discard empties both', async () => {
  const { takeRecorder, forgotten, words, stored } = takeStub({ askToConfirm: () => true }), ask = takeRecorder.ask, current = retake([]);
  takeRecorder.segments.forEach(note => stored.set(note.id, note));
  Object.assign(takeRecorder, { stores: true, ask: async (mode, make, name) => (name === 'chunks' ? null : ask(mode, make)), release() {}, showStart() {} });
  takeRecorder.saveChunk(Object.assign(current, { seq: 0 }), new Blob(['video']));
  await takeRecorder.finish(current);
  assert.deepEqual([takeRecorder.segments.map(item => [item.id, item.cut]), forgotten, words, takeRecorder.blobs.has('new')], [[['a', 2000], ['new', null]].map(([id, cut]) => [id, cut === null ? undefined : cut]), ['new'], ['take.notKept'], true]);
  await takeRecorder.discard();
  assert.deepEqual(forgotten, ['new', 'a', 'new', 'b']);
});

test('A second retake after one that did not fit stays out of the store too: it keeps the old take whole', async () => {
  const { takeRecorder, forgotten, stored } = takeStub({ askToConfirm: () => true }), ask = takeRecorder.ask, first = retake([]);
  [{ id: 'a', ms: 5000 }, { id: 'b', ms: 4000 }].forEach(note => stored.set(note.id, note));
  Object.assign(takeRecorder, { stores: true, ask: async (mode, make, name) => (name === 'chunks' ? null : ask(mode, make)), release() {}, showStart() {} });
  takeRecorder.saveChunk(Object.assign(first, { seq: 0 }), new Blob(['video']));
  await takeRecorder.finish(first);
  const second = retake([new Blob(['shorter'])]);
  Object.assign(second.segment, { id: 'second' });
  second.cut = { keep: [{ id: 'a', ms: 5000, cut: 1000, cues: [] }], drop: ['new'] };
  takeRecorder.phase = 'recording';
  await takeRecorder.finish(second);   // (this one would fit)
  assert.deepEqual([...stored.values()].map(note => [note.id, note.cut]), [['a', undefined], ['b', undefined]], 'the store: the old take, not a mix');
  assert.deepEqual([takeRecorder.segments.map(item => item.id), takeRecorder.blobs.has('second')], [['a', 'second'], true], 'this tab: the newest take');
  takeRecorder.phase = 'list';
  await takeRecorder.discard();
  assert.deepEqual([stored.size, takeRecorder.storeIsOld], [0, false], 'Discard empties the store');
});

test('Save video: a recorder that gives up during the last part fails the save, and the parts stay', async () => {
  const video = { readyState: 0, pause() {}, play: async () => {}, getContext: () => ({}), captureStream: () => ({ getVideoTracks: () => [{ stop() {} }] }), error: null, currentTime: 1, ended: true };
  Object.defineProperty(video, 'src', { set() { setTimeout(() => this.onloadeddata(), 0); } });
  class MediaRecorder { static isTypeSupported() { return true; } constructor() { this.state = 'inactive'; } addEventListener(type, action) { this[type] = action; }
    start() { this.state = 'recording'; this.dataavailable({ data: { size: 5 } }); this.state = 'inactive'; if (this.error) this.error({ error: new Error('encoder') }); } pause() {} resume() {} stop() {} }
  const downloads = [], { takeRecorder, forgotten, words } = takeStub({ CONFIG: load(['CONFIG']).CONFIG, VIDEO_SIZES: { 1080: [1920, 1080] }, audioContextClass: () => null, MediaRecorder, MediaStream: class {}, videoBitrate: () => 1, VIDEO_AUDIO_BITS: 1, videoMimeChoice: () => ({ type: 'video/webm' }),
    URL: { createObjectURL: () => 'blob:a', revokeObjectURL() {} }, requestAnimationFrame: () => 1, cancelAnimationFrame() {}, formatMinutesSeconds: () => '', document: { title: '', createElement: () => video, addEventListener() {}, removeEventListener() {} }, holdJoinWhileHidden: job => { job.hold = () => {}; return () => {}; },
    takeIsWhole: () => false, takeJoinPlan: () => ({ total: 10, pieces: [{ id: 'a', start: 0, to: 10 }] }), downloadFile: name => downloads.push(name), exportFileName: () => 'take.webm', exportStem: () => '', transcriptKeeper: { offerForTake() {} } });
  Object.assign(takeRecorder, { phase: 'list', blobOf: async () => 'x', release() {} });
  await takeRecorder.save();
  assert.deepEqual([downloads, forgotten, words, takeRecorder.segments.length], [[], [], ['take.joinFailed encoder'], 2]);
});

test('Edit data: the comparison and the highlighted series go with their names when a paste has another order', () => {
  const { keepSeriesMarks } = load([['keepSeriesMarks', '19c-grid-window.js']]), grid = { bare: text => text.replace(/^\*/, '') };
  const paste = head => { const state = { rows: [{ cells: head }] }; keepSeriesMarks.call(grid, state, {}, ['', 'Ours', 'B', 'C'], [false, true, false, false], 2); return plain([state.rows[0].cells, state.compare]); };
  assert.deepEqual(paste(['', 'Ours', 'C', 'B']), [['', '*Ours', 'C', 'B'], 'B']);
  assert.deepEqual(paste(['', 'C', 'Ours', 'B']), [['', 'C', '*Ours', 'B'], 'B']);
  assert.deepEqual(paste(['', 'Ours', 'Rival', 'C']), [['', '*Ours', 'Rival', 'C'], 'Rival']);   // (renamed: it stays in its column)
  assert.deepEqual(paste(['', 'Ours', 'C']), [['', '*Ours', 'C'], null]);   // (it is gone)
});

test('Edit data: Keep, then Drop: undoing the paste still brings the target line back', () => {
  const { keptNote } = load([['keptNote', '19c-grid-window.js']], { dataTargetRatio: () => 50, parseWrittenNumber: Number, ui: key => key }), before = {}, said = [];
  const state = { rows: [] };
  keptNote.call({ say: (at, text, buttons) => said.push(buttons), commit() {} }, state, { value: 500, text: '500' }, before);
  said[0][0][1]();
  assert.deepEqual([state.dropTarget, plain(before.targetWas)], [true, { undo: true, value: 500, text: '500' }]);
});

test('Find: Next after typing on the slide opens the slide as it is now, not the old one', () => {
  const { select } = load([['select', '17-editor-slides.js']], { editorCanvas: { finishTyping() {}, selectElement() {} }, editorLayoutChip: { hide() {} }, editorMotion: {}, editorNotify() {} });
  const slide = (name, isConnected) => ({ isConnected, getAttribute: () => name }), now = slide('one', true);
  const box = { selected: now, passing: true, modelScenes: () => [now], selectedIndex: () => 0 };
  select.call(box, slide('one', false));
  assert.equal(box.selected, now);
  select.call(box, slide('gone', false));   // (a slide that was deleted: the one on show stays)
  assert.equal(box.selected, now);
});

test('Forget both files: no download starts until the files are gone', async () => {
  let go;
  const { modelDownload } = load(['modelDownload'], { AI_DL: {}, aiDlModel: () => ({ id: 'm' }), localAI: { init: async () => {}, files: {} } });
  Object.assign(modelDownload, { job: null, sources: { runtime: { parts: [] }, models: [] }, redraw() {}, stop() {}, kept: () => { throw new Error('started'); } });
  const forget = modelDownload.discardAll(() => new Promise(done => { go = done; }));
  await new Promise(done => setImmediate(done));
  await modelDownload.start('m');
  assert.equal(modelDownload.job, null);
  go();
  await forget;
  await assert.rejects(modelDownload.start('m'), /started/);   // (from now on it may)
  const twice = [modelDownload.discardAll(async () => {}), modelDownload.discardAll(() => new Promise(done => { go = done; }))];
  await twice[0]; await new Promise(done => setImmediate(done));
  await modelDownload.start('m');   // (pressed twice: the first one done, the second one not yet)
  go();
  await twice[1];
});

test('Animation › None takes the click away that came with the animation, and keeps one a person gave', () => {
  const { chooseAnimation } = load([['chooseAnimation', '18-canvas-element-animations.js']]);
  const element = names => ({ names: new Set(names), hasAttribute(name) { return this.names.has(name); }, removeAttribute(name) { this.names.delete(name); } });
  const added = element(['data-animation', 'data-reveal-step', 'data-editor-step-added']), own = element(['data-animation', 'data-reveal-step']);
  chooseAnimation(added, ''); chooseAnimation(own, '');
  assert.deepEqual([[...added.names], [...own.names]], [[], ['data-reveal-step']]);
});

test('two tabs that recorded apart are two takes: the newest is shown, the older stays in the store (B2)', async () => {
  const { takeRecorder, stored } = takeStub();
  [{ id: 'a', at: 1, ms: 5000, session: 'a' }, { id: 'b', at: 2, ms: 4000, session: 'b' }, { id: 'c', at: 3, ms: 3000, session: 'a' }].forEach(note => stored.set(note.id, note));
  assert.deepEqual((await takeRecorder.stored()).map(item => item.id), ['a', 'c']);
  assert.equal(stored.size, 3);
});

test('B168: a failed finish releases the recording lock exactly once', async () => {
  const { takeRecorder } = takeStub();
  let released = 0;
  const current = { ...retake([new Blob(['video'])]), letGo: () => released++ };
  takeRecorder.current = current;
  takeRecorder.ask = async () => { throw new Error('store closed'); };
  await assert.rejects(takeRecorder.finish(current), /store closed/);
  await takeRecorder.finish(current);
  assert.equal(released, 1);
  assert.equal(takeRecorder.current, null);
});

// A second tab reads after every committed write. A failed transaction publishes none of its changes.
function retakeStore(fail = '') {
  const { takeRecorder, stored, words } = takeStub();
  const current = retake([new Blob(['video'])]), views = [];
  takeRecorder.stores = true;
  takeRecorder.segments.forEach((note, i) => stored.set(note.id, { ...note, at: i + 1 }));
  current.segment.at = 3;
  stored.set('new', structuredClone(current.segment));
  const view = async () => (await takeRecorder.readStored(false)).map(note => [note.id, note.cut ?? note.ms]);
  takeRecorder.ask = async (mode, make, names) => {
    const next = new Map(stored), chunks = { delete() {}, getAllKeys: () => ({ result: [...stored.keys()].map(id => [id, 0]) }) };
    let failed = false;
    const store = {
      getAll: () => structuredClone([...stored.values()]),
      put(note) {
        if (note.id === fail && !note.retakes) failed = true;
        next.set(note.id, structuredClone(note));
      },
      delete(id) { if (id === fail) failed = true; next.delete(id); },
    };
    const value = make(names === 'chunks' ? chunks : store, chunks);
    if (failed) return null;
    if (mode === 'readwrite') {
      stored.clear();
      next.forEach((note, id) => stored.set(id, note));
      views.push(await view());
    }
    return { value };
  };
  takeRecorder.forget = load([['forget', '20e-editor-take-store.js']], { IDBKeyRange: { bound: low => low } }).forget;
  return { takeRecorder, stored, words, current, views, view };
}

test('B166: a tab opened during retake completion sees only a whole old or new ending', async () => {
  const { takeRecorder, current, views, view } = retakeStore();
  const old = [['a', 5000], ['b', 4000]], done = [['a', 2000], ['new', 1000]];
  assert.deepEqual(await view(), old);
  await takeRecorder.finish(current);
  assert.deepEqual(await view(), done);
  for (const visible of views) assert.deepEqual(visible, visible.at(-1)?.[0] === 'new' ? done : old);
});

test('B173: a failed cut, deletion or replacement warns and keeps the new video in this tab', async () => {
  for (const fail of ['a', 'b', 'new']) {
    const { takeRecorder, current, words, view } = retakeStore(fail);
    await takeRecorder.finish(current);
    assert.deepEqual(words, ['take.notKept'], fail);
    assert.equal(takeRecorder.storeIsOld, true);
    assert.deepEqual(await view(), [['a', 5000], ['b', 4000]]);
    assert.equal(takeRecorder.blobs.get('new').size, 5);
    assert.deepEqual(takeRecorder.segments.map(note => [note.id, note.cut ?? note.ms]), [['a', 2000], ['new', 1000]]);
  }
});

test('B173: failed recovery leaves the retake instructions for the next open', async () => {
  const { takeRecorder, stored, words, view } = retakeStore('a');
  takeRecorder.blobOf = async () => new Blob(['video']);
  const recovered = await takeRecorder.stored();
  assert.deepEqual(recovered.map(note => [note.id, note.cut ?? note.ms]), [['a', 2000], ['new', 1000]]);
  assert.deepEqual(words, ['take.notKept']);
  assert.ok(stored.get('new').retakes);
  assert.deepEqual(await view(), [['a', 5000], ['b', 4000]]);
});

test('B173: a retake that failed and could not be deleted never replaces the old end; one left while it recorded does', async () => {
  for (const failed of [true, false]) {
    const kept = new Map(), localStorage = { setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key), getItem: key => kept.get(key) ?? null };
    const { takeRecorder, stored } = takeStub({ localStorage }), current = retake([new Blob(['video'])]);
    takeRecorder.stores = true;
    takeRecorder.segments.forEach((note, i) => stored.set(note.id, { ...note, at: i + 1 }));
    current.segment.at = 3;
    current.segment.retakes.marked = takeRecorder.markRetake('new');
    stored.set('new', structuredClone(current.segment));
    takeRecorder.forget = async () => false;   // (the store refuses every deletion)
    if (failed) {
      await takeRecorder.finish(Object.assign(current, { failed }));
      assert.deepEqual([takeRecorder.leftInStore.join(), kept.size], ['new', 0]);
    }
    takeRecorder.blobOf = async () => ({ size: 5 });
    assert.deepEqual((await takeRecorder.readStored(true)).map(note => [note.id, note.cut ?? note.ms]), failed ? [['a', 5000], ['b', 4000]] : [['a', 2000], ['new', 1000]]);
  }
});

test('B173: a retake that is stored whole stays in the store when it cannot be put in the take, so the next open can', async () => {
  const { takeRecorder, stored, current, words } = retakeStore('a');
  await takeRecorder.finish(Object.assign(current, { kept: 1, noted: true }));
  assert.deepEqual(words, ['take.notKept']);
  assert.ok(stored.get('new').retakes);
  assert.deepEqual([...stored.keys()], ['a', 'b', 'new']);
  assert.equal(takeRecorder.blobs.get('new').size, 5);
});

test('B173: a retake without a mark, or whose last note was not stored, never replaces the old end when it cannot be put in the take', async () => {
  for (const [marked, noteFailed] of [[false, false], [true, true]]) {
    for (const deletes of [true, false]) {
      const { takeRecorder, stored, current, words } = retakeStore('a');
      current.segment.retakes.marked = marked;
      current.segment.ms = 4000;
      stored.set('new', { ...structuredClone(current.segment), ms: 3000 });   // (the last note that was stored)
      if (!deletes) takeRecorder.forget = async () => false;
      await takeRecorder.finish(Object.assign(current, { kept: 4, noted: true, noteFailed }));
      assert.deepEqual([words, stored.has('new')], [['take.notKept'], !deletes]);
      assert.deepEqual(takeRecorder.segments.map(note => [note.id, note.cut ?? note.ms]), [['a', 2000], ['new', 4000]], 'this tab has the whole retake');
      takeRecorder.blobOf = async () => ({ size: 5 });
      assert.deepEqual((await takeRecorder.readStored(true)).map(note => [note.id, note.cut ?? note.ms]), [['a', 5000], ['b', 4000]]);
    }
  }
});

test('B173: a failed retake never replaces the old end where the browser kept no mark and refused to delete it', async () => {
  const localStorage = { setItem() { throw new Error('full'); }, removeItem() {}, getItem: () => null };
  const { takeRecorder, stored } = takeStub({ localStorage }), current = retake([new Blob(['video'])]);
  takeRecorder.stores = true;
  takeRecorder.segments.forEach((note, i) => stored.set(note.id, { ...note, at: i + 1 }));
  current.segment.at = 3;
  current.segment.retakes.marked = takeRecorder.markRetake('new');
  assert.equal(current.segment.retakes.marked, false);
  stored.set('new', structuredClone(current.segment));
  takeRecorder.forget = async () => false;
  await takeRecorder.finish(Object.assign(current, { failed: true }));
  takeRecorder.blobOf = async () => ({ size: 5 });
  assert.deepEqual((await takeRecorder.readStored(true)).map(note => [note.id, note.cut ?? note.ms]), [['a', 5000], ['b', 4000]]);
});
