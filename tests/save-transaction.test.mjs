// saveTransaction (src/js/17-editor-save-transaction.js): one save owns the lock and the write; Cancel only stops the waiting.
// Stubs: a file handle whose close() the test releases, a Web Locks object, and the editor's "Still saving… Cancel" window.
import test from 'node:test';
import assert from 'node:assert/strict';
import { until } from './helpers.mjs';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SOURCE = readFileSync(new URL('../src/js/17-editor-save-transaction.js', import.meta.url), 'utf8');
const later = () => new Promise(resolve => setTimeout(resolve, 15));

/** A fresh page: the part's code with stubs; `locks` null means no Web Locks. */
function page({ locks = true } = {}) {
  const log = { toasts: [], conflicts: 0, stalled: null, requests: 0, made: [] };
  let held = false;
  const lockApi = { request: async (name, options, callback) => {
    log.requests++;
    if (held) return callback(null);
    held = true;
    try { return await callback({ name }); } finally { held = false; }
  } };
  const context = vm.createContext({
    CONFIG: { editor: { saveStallMs: 5, saveLockGiveUpMs: 120 } }, DECK_ID: 'd', currentFileName: () => 'a.html', Blob,
    ui: key => key, showToast: message => log.toasts.push(message), textFingerprint: text => 'fp:' + text,
    editor: { revision: 7, showSaveStalled: cancel => { log.stalled = cancel; }, hideSaveStalled: () => { log.stalled = null; }, askSaveConflict: () => { log.conflicts++; } },
    navigator: locks ? { locks: lockApi } : {}, setTimeout, clearTimeout,
    document: { dispatchEvent: event => log.made.push(event) }, CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
  });
  vm.runInContext(SOURCE + '\nglobalThis.saveTransaction = saveTransaction; globalThis.saves = saves;', context);
  return { ...context, log, isHeld: () => held };
}

/** A handle; `close` and `abort` are 'ok', 'fail' or 'hang' (the test calls .release() / .fail() on it). */
function handle({ close = 'ok', abort = 'ok' } = {}) {
  const file = { text: null, closed: false, aborted: false, opened: 0 };
  const pending = kind => kind === 'ok' ? Promise.resolve()
    : new Promise((resolve, reject) => { file[kind === 'fail' ? 'failNow' : 'release'] = kind === 'fail' ? () => reject(new Error('disk full')) : resolve; });
  file.createWritable = async () => {
    file.opened++;
    return { write: async blob => { file.text = await blob.text(); },
      close: async () => { await (close === 'fail' ? Promise.reject(new Error('disk full')) : pending(close)); file.closed = true; },
      abort: async () => { if (abort === 'fail') throw new Error('no abort'); file.aborted = true; } };
  };
  return file;
}

test('a normal save writes, returns the revision and holds nothing afterwards', async () => {
  const p = page(), file = handle();
  const revision = await p.saveTransaction(async save => { await save.write(file, 'one'); return save.revision; }, true);
  await later();
  assert.equal(revision, 7);
  assert.deepEqual([file.text, file.closed, p.isHeld()], ['one', true, false]);
  await p.saveTransaction(save => save.write(file, 'two'), true);
  assert.equal(file.text, 'two');
});

test('Cancel during a slow close: the save fails, the lock and the next save wait until close() settles', async () => {
  const p = page(), file = handle({ close: 'hang', abort: 'fail' });
  const first = p.saveTransaction(save => save.write(file, 'one'), true);
  first.catch(() => {});
  await until(() => p.log.stalled);
  assert.ok(p.log.stalled, 'Still saving… is shown');
  p.log.stalled();
  await assert.rejects(first, /editor.saveCancelled/);
  assert.equal(p.isHeld(), true, 'the lock is held while close() is pending');
  assert.ok(p.saves.maybeLanded.has('fp:one'), 'that text may still land: it counts as ours');
  let secondRan = false;
  const second = p.saveTransaction(async save => { secondRan = true; await save.write(file, 'two'); }, true);
  second.catch(() => {});
  await later();
  assert.equal(secondRan, false, 'no second save meanwhile');
  assert.ok(p.log.stalled, 'the wait for the first can be cancelled too');
  p.log.stalled();
  await assert.rejects(second, /editor.saveStillWriting/);
  assert.equal(p.log.conflicts, 0, 'this tab is not "another tab"');
  file.release();
  await later();
  assert.equal(p.isHeld(), false);
  const third = await p.saveTransaction(async save => { await save.write(handle(), 'three'); return 'done'; }, true);
  assert.equal(third, 'done');
});

test('Cancel with abort() confirmed: the text is dropped and the lock is free at once', async () => {
  const p = page(), file = handle({ close: 'hang' });
  const save = p.saveTransaction(s => s.write(file, 'one'), true);
  save.catch(() => {});
  await until(() => p.log.stalled);
  await later();
  p.log.stalled();
  await assert.rejects(save, /saveCancelled/);
  await later();
  assert.equal(file.aborted, true);
  assert.equal(p.saves.maybeLanded.size, 0);
  assert.equal(p.isHeld(), false);
});

test('a close that never settles: the lock is let go after saveLockGiveUpMs, with a message', async () => {
  const p = page(), file = handle({ close: 'hang', abort: 'fail' });
  const save = p.saveTransaction(s => s.write(file, 'one'), true);
  save.catch(() => {});
  await until(() => p.log.stalled);
  await later();
  p.log.stalled();
  await assert.rejects(save);
  await until(() => !p.isHeld());
  assert.equal(p.isHeld(), false);
  assert.deepEqual(p.log.toasts, ['editor.saveLockGaveUp']);
});

test('a close that fails: the error reaches the caller, nothing is kept, the next save works', async () => {
  const p = page();
  await assert.rejects(p.saveTransaction(s => s.write(handle({ close: 'fail' }), 'one'), true), /disk full/);
  await later();
  assert.deepEqual([p.isHeld(), p.saves.maybeLanded.size], [false, 0]);
  const file = handle();
  await p.saveTransaction(s => s.write(file, 'two'), true);
  assert.equal(file.text, 'two');
});

test('no Web Locks: the save runs, and a cancelled write still blocks the next save', async () => {
  const p = page({ locks: false }), file = handle({ close: 'hang', abort: 'fail' });
  const first = p.saveTransaction(s => s.write(file, 'one'), true);
  first.catch(() => {});
  await until(() => p.log.stalled);
  await later();
  p.log.stalled();
  await assert.rejects(first, /saveCancelled/);
  let ran = false;
  const second = p.saveTransaction(async () => { ran = true; }, true);
  await later();
  assert.equal(ran, false);
  file.release();
  await second;
  assert.equal(ran, true);
  assert.equal(p.log.requests, 0);
});

test('another tab holds the lock: nothing runs and the choice window opens', async () => {
  const p = page();
  let release;
  p.navigator.locks.request('presentation-save:d:a.html', {}, () => new Promise(resolve => { release = resolve; }));
  let ran = false;
  await p.saveTransaction(async () => { ran = true; }, true);
  assert.deepEqual([ran, p.log.conflicts], [false, 1]);
  release();
});

test('a save without a lock (another file name) does not touch the lock', async () => {
  const p = page(), file = handle();
  await p.saveTransaction(s => s.write(file, 'x'), false);
  assert.deepEqual([file.text, p.log.requests], ['x', 0]);
});

test('two saves asked behind a slow write run one after the other, in the order asked', async () => {
  const p = page(), slow = handle({ close: 'hang' }), shared = handle(), order = [];
  const first = p.saveTransaction(s => s.write(slow, 'one'), false);
  await later();
  const second = p.saveTransaction(async s => { order.push('start two'); await s.write(shared, 'two'); order.push('end two'); }, false);
  const third = p.saveTransaction(async s => { order.push('start three'); await s.write(shared, 'three'); order.push('end three'); }, false);
  await later();
  assert.deepEqual(order, [], 'both wait for the slow write');
  slow.release();
  await Promise.all([first, second, third]);
  assert.deepEqual(order, ['start two', 'end two', 'start three', 'end three']);
  assert.equal(shared.text, 'three');
});

test('round 241 (SH4, final): a write itself never says "a file was made" (a plain Save makes nothing new; writeNewFile says it after the write); a close that fails says nothing', async () => {
  const p = page(), slow = handle({ close: 'hang' });
  const saving = p.saveTransaction(save => save.write(slow, 'hello'), true);
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(p.log.made.length, 0);   // (the picker has returned and the text is written, but close() is still running)
  slow.release();
  await saving;
  assert.equal(slow.closed, true);
  assert.equal(p.log.made.length, 0);
  const q = page(), failing = handle({ close: 'fail' });
  await assert.rejects(q.saveTransaction(save => save.write(failing, 'hello'), true));
  assert.equal(q.log.made.length, 0);
});
