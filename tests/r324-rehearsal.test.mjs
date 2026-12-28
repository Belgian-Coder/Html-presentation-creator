// Round 324: rehearsals keep the recorded voice, free the microphone, start at the talk's first slide and follow its version.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

/** rehearsalAudio over a store in memory; `rows` are the recordings, `pieces` their chunks; `fail` names requests that fail. */
function audioWith({ rows = [], pieces = [], run = null, fail = {} } = {}) {
  const records = new Map(rows.map(row => [row.id, row])), chunks = [...pieces], forgotten = [];
  const rehearsals = { run, stored: () => [], forgetAudio: ids => forgotten.push(...ids) };
  const audio = load(['rehearsalAudio'], {
    rehearsals, window: { addEventListener() {} }, IDBKeyRange: { bound: low => low[0] },
    ui: key => key, formatMinutesSeconds: String, fileSizeText: String, Blob, URL,
  }).rehearsalAudio;
  audio.kept = () => [];
  audio.ask = async (mode, make, name = 'recordings') => {
    let value = true, failed = false;
    make({
      getAllKeys: () => { value = [...records.keys()]; },
      get: id => { value = records.get(id); },
      getAll: id => { if (name !== 'chunks') { value = [...records.values()]; return; } failed = !!fail.readPieces; value = chunks.filter(piece => piece.id === id); },
      put: row => { if (name === 'chunks') chunks.push(row); else if (row.blob && fail.putSound) failed = true; else records.set(row.id, row); },
      delete: id => { if (name !== 'chunks') records.delete(id); else for (let at = chunks.length - 1; at >= 0; at--) if (chunks[at].id === id) chunks.splice(at, 1); },
    });
    return failed ? null : { value };
  };
  return { audio, records, chunks, forgotten };
}

test('the clean-up keeps the recording of the run being recorded, and still removes an orphan', async () => {
  const { audio, records, forgotten } = audioWith({ run: { audio: 'mine' }, rows: [{ id: 'mine', blob: 1 }, { id: 'orphan', blob: 1 }] });
  await audio.prune(false);
  assert.deepEqual([...records.keys()], ['mine']);
  assert.deepEqual(forgotten, []);
});

test('a recording that is gone is also taken off the run being recorded', () => {
  const rehearsals = { run: { audio: 'gone' }, forgetAudio: null };
  const { forgetAudio } = load([['forgetAudio', '10-rehearsals.js']], { storage: { read: () => null, write() {} }, CONFIG: { storageKeys: {} } });
  forgetAudio.call(rehearsals, ['gone']);
  assert.equal(rehearsals.run.audio, undefined);
});

test('when the whole sound cannot be stored, the pieces already stored stay', async () => {
  const { audio, records, chunks, forgotten } = audioWith({ fail: { putSound: true }, rows: [{ id: 'a', partial: true }], pieces: [{ id: 'a', seq: 0, blob: new Blob(['x']) }] });
  await audio.store({ id: 'a', seq: 1, chunks: [new Blob(['x'])], cues: [], writes: Promise.resolve() }, 1000);
  assert.equal(chunks.length, 1);
  assert.ok(records.has('a'));
  assert.deepEqual(forgotten, []);
});

test('when the whole sound cannot be stored, pieces after a missing first one stay', async () => {
  const { audio, records, chunks, forgotten } = audioWith({ fail: { putSound: true }, rows: [{ id: 'a', partial: true }], pieces: [{ id: 'a', seq: 1, blob: new Blob(['later']) }] });
  assert.equal(await audio.store({ id: 'a', seq: 2, chunks: [new Blob(['first']), new Blob(['later'])], cues: [], writes: Promise.resolve() }, 2000), 'rehearse.recNoStorage');
  assert.equal(chunks.length, 1);
  assert.ok(records.has('a'));
  assert.deepEqual(forgotten, []);
});

test('a recording the store is too full to put together is still listed and played, from its pieces', async () => {
  const { audio, chunks } = audioWith({ fail: { putSound: true }, rows: [{ id: 'a', partial: true, updated: 1 }], pieces: [{ id: 'a', seq: 0, blob: new Blob(['x']) }] });
  assert.equal((await audio.stored()).map(item => item.id).join(), 'a');
  assert.equal(chunks.length, 1, 'its pieces stay');
  assert.match(await audio.urlOf({ id: 'a', browser: true }), /^blob:/);
  assert.equal((await audio.soundOf({ id: 'a', partial: true })).size, 1, 'Keep in the file takes the same sound');
});

test('in a browser without a store no rehearsal keeps the name of a recording that does not exist', async () => {
  const { audio, forgotten } = audioWith();
  Object.assign(audio, { ask: async () => null, open: async () => null });
  assert.equal(await audio.store({ id: 'a', seq: 1, chunks: [new Blob(['x'])], cues: [], writes: Promise.resolve() }, 1000), 'rehearse.recNoStorage');
  assert.equal(forgotten.join(), 'a');
});

test('pieces that cannot be read do not get their recording deleted', async () => {
  const { audio, records, chunks } = audioWith({ fail: { readPieces: true }, rows: [{ id: 'a', partial: true }], pieces: [{ id: 'a', seq: 0, blob: new Blob(['x']) }] });
  assert.equal(await audio.recover(records.get('a')), null);
  assert.ok(records.has('a'));
  assert.equal(chunks.length, 1);
});

test('a recorder that cannot be made closes the whole microphone', () => {
  const closed = [], stream = { getTracks: () => [] };
  class MediaRecorder { static isTypeSupported() { return false; } constructor() { throw new Error('no'); } }
  const { makeRecorder } = load(['makeRecorder', 'releaseMicrophone'], { MediaRecorder, microphone: { close: one => closed.push(one) } });
  assert.equal(makeRecorder(stream), null);
  assert.deepEqual(closed, [stream]);
});

test('the coach lets go of the chosen microphone when recognition refuses it, and stops when nothing starts', () => {
  const released = [], toasts = [], track = { readyState: 'live' };
  const stream = { getAudioTracks: () => [track] };
  class Recognition { start() { throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); } abort() {} }
  const coach = load(['rehearsalCoach'], {
    liveCaptions: { Recognition: () => Recognition, on: false }, speechModelApi: () => ({ setLocal() {} }),
    releaseMicrophone: one => { if (one) released.push(one); }, showToast: text => toasts.push(text), ui: key => key,
    rehearsals: { place: null }, clearInterval() {}, setTimeout() {},
  }).rehearsalCoach;
  coach.renderHint = () => {};
  Object.assign(coach, { stream, listening: true });
  coach.listen();
  assert.deepEqual(released, [stream]);
  assert.equal(coach.stream, null);
  assert.equal(coach.listening, false);
  assert.deepEqual(toasts, ['coach.stopped']);
});

test('Start rehearsal goes to the first slide of the talk', () => {
  const went = [];
  const { startFromFirstSlide } = load([['startFromFirstSlide', '10-rehearsal-view.js']], {
    presentGuarded: run => run(), editorIsOpen: () => false, settingsPanel: { close() {} }, presenter: { panel: {} },
    firstSlideOfTalk: () => 2, goToSlide: index => went.push(index), rehearsals: { rehearsing: true },
  });
  startFromFirstSlide();
  assert.deepEqual(went, [2]);
});

test('Plan from offers and averages only the rehearsals of the version shown', () => {
  const full = { at: 1 }, short = { at: 2 };
  const rehearsals = { saved: () => [full, short], shownRuns: () => [short], whenText: String, averages: runs => runs };
  const stubs = { rehearsals, ui: key => key };
  const { planSources, planSecondsOf } = load([['planSources', '13-settings-panel-open.js'], ['planSecondsOf', '13-settings-panel-open.js']], stubs);
  assert.deepEqual(plain(planSources()).map(row => row[0]), ['talk', 'run:2']);
  assert.deepEqual(plain(planSecondsOf('average')), [short]);
});

test('Reset on the opening slide of a paused timer waits for the first Next again', () => {
  const { presenterTimer } = load(['presenterTimer'], {
    state: { currentIndex: 0 }, firstSlideOfTalk: () => 0, logPresenterEvent() {}, putBackRunSkips() {}, rehearsals: {}, paceTracker: { reset() {} },
  });
  Object.assign(presenterTimer, { paused: true, waitingForFirstAdvance: false, render() {} });
  presenterTimer.reset();
  assert.equal(presenterTimer.waitingForFirstAdvance, true);
});

test('after a jump to another line, words from before the jump do not count as said', () => {
  let counted = null;
  const follow = load(['voiceFollow'], {
    editorIsOpen: () => false, voiceWords: text => String(text).split(' ').filter(Boolean), voiceLocate: () => ({ unit: 1 }),
    voiceDone: (unit, heard) => { counted = heard; return false; }, CONFIG: { voice: { recentWords: 5 } },
  }).voiceFollow;
  Object.assign(follow, { group: [{ words: [] }, { words: [] }], said: ['earlier'], saved: () => ({}), prepare() {}, send() {}, render() {} });
  follow.heard('now', 'more');
  assert.deepEqual(plain(counted), ['now', 'more']);
});

test('a second press while a recording loads still waits for it', async () => {
  const { audio } = audioWith();
  const listeners = {}, asked = [];
  audio.heard = 'a';
  audio.player = {
    readyState: 0, duration: NaN, error: null, play() {},
    addEventListener: (type, run) => { listeners[type] = run; }, removeEventListener() {},
    set currentTime(value) { asked.push(value); },
  };
  const { playAt } = load([['playAt', '10-timer-rehearsal-audio.js']], { document: { querySelector: () => null }, setTimeout() {} });
  const playing = playAt.call(audio, { id: 'a' }, 3000, '', false);
  await new Promise(setImmediate);
  assert.deepEqual(asked, []);
  Object.assign(audio.player, { readyState: 1, duration: 10 });
  listeners.loadedmetadata();
  await playing;
  assert.deepEqual(asked, [3]);
});


test('57: recovery keeps the continuous prefix and trims cues after its last chunk', async () => {
  const record = { id: 'a', partial: true, ms: 3100, cues: [['a', 0, 0], ['a', 1, 1000], ['b', 0, 1100]] };
  const { audio, chunks } = audioWith({ rows: [record], pieces: [
    { id: 'a', seq: 2, endMs: 3000, blob: new Blob(['later']) },
    { id: 'a', seq: 0, endMs: 1000, blob: new Blob(['prefix']) },
  ] });
  assert.equal(await (await audio.soundOf(record)).text(), 'prefix');
  const recovered = await audio.recover(record);
  assert.equal(await recovered.blob.text(), 'prefix');
  assert.equal(recovered.ms, 1000);
  assert.deepEqual(plain(recovered.cues), record.cues.slice(0, 2));
  assert.equal(chunks.length, 2);   // (pieces after a gap stay stored: nothing recorded is deleted unheard)
});

test('57: an older chunk with no end time retains the recorded timing', async () => {
  const record = { id: 'a', partial: true, ms: 2000, cues: [['a', 0, 0], ['b', 0, 2000]] };
  const { audio } = audioWith({ rows: [record], pieces: [{ id: 'a', seq: 0, blob: new Blob(['first']) }] });
  const recovered = await audio.recover(record);
  assert.equal(recovered.ms, record.ms);
  assert.deepEqual(plain(recovered.cues), record.cues);
});
