import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, until } from './helpers.mjs';

const failedSave = async (size, html = '<p>work</p>') => {
  const downloads = [], toasts = [];
  const context = load([['writeInto', '17-editor-save-pick.js'], ['sayWriteFailed', '17-editor-save-pick.js']], {
    showToast: text => toasts.push(text), ui: key => key, currentFileName: () => 'talk.html', CONFIG: { editor: { storageWaitMs: 20 } }, setTimeout,
    downloadFile: (name, text) => downloads.push([name, text]) });
  const editor = { allowWriting: async () => true, ownsFreshFile: () => false, serialize: () => html, readHandle: size < 0 ? () => new Promise(() => {}) : async () => ({ size }), sayWriteFailed: context.sayWriteFailed };
  await context.writeInto.call(editor, { name: 'talk.html' }, { write: async () => { throw new Error('disk full'); } });
  return { downloads, toasts };
};

test('a write that fails into a file the save window emptied downloads the talk', async () => {
  const { downloads, toasts } = await failedSave(0);
  assert.deepEqual(downloads.map(each => [...each]), [['talk.html', '<p>work</p>']]);
  assert.deepEqual([...toasts], ['editor.fileEmptied']);
});

test('a write that fails into a file that keeps its content only says so', async () => {
  const { downloads, toasts } = await failedSave(1200);
  assert.equal(downloads.length, 0);
  assert.deepEqual([...toasts], ['editor.saveFailed']);
});

test('work newer than the save is kept as a draft of its own before the editor opens, so it is offered and never written over', async () => {
  const events = [];
  const context = load([['finishSaveAfterReload', '17-editor-save-transaction.js']], {
    dataBlocks: { keptFor: () => ({ has: () => true }) }, hasEditor: () => true, deck: { getAttribute: () => 'stamp' }, sessionStorage: { setItem() {}, removeItem() {} }, SESSION_KEYS: {},
    CONFIG: { storageKeys: {} }, storage: { write() {} }, talkRoutes: { list: [] }, DECK_ID: 'deck-1', editorLanguages: {}, editorTalkView: {},
    editor: { model: {}, open: async () => events.push(['open']) }, restoreEditorPlace() {}, imageSwaps: { clearStore: async () => {} },
    whenIdle() {}, editorVersions: { keepLater() {} }, savedPill() {}, noteDraftLineage() {}, editorHeldImports: { afterReload: () => '' }, colorSettings: { auto: () => false },
    isDraft: () => true, fileFingerprint: () => 'new', draftKey: () => 'draft-new~page',
    editorDrafts: { get: async () => ({ rev: 2, html: 'work' }), move: async (from, key) => events.push(['move', key, from]) },
  });
  await context.finishSaveAfterReload({ savedAt: 'stamp', draftKey: 'draft-old~x', savedRevision: 1 });
  assert.deepEqual(events.map(each => each[0]), ['move', 'open']);
  assert.match(events[0][1], /^draft-new~saved-/);
  assert.equal(events[0][2], 'draft-old~x');
});

test('a new talk with a file of its own locks and announces under that file', () => {
  const { editedFile } = load([['editedFile', '17-editor-save-transaction.js']], { DECK_ID: 'example', currentFileName: () => 'Presentation.html', boundFreshFile: () => ({ deckId: 'mine', name: 'my-talk.html' }) });
  assert.equal(editedFile(), 'mine:my-talk.html');
});

test('a new talk\'s first save moves the two-tab lock also when this tab held none', async () => {
  let closed = 0, taken = 0;
  const { rebind } = load([['rebind', '17-editor-save-transaction.js']], { editor: { isOpen: () => true }, setTimeout });
  const lock = { release: null, named: 'example', name: () => 'mine', channel: { close: () => closed++ }, take: () => { taken++; lock.named = 'mine'; } };
  rebind.call(lock);
  await until(() => taken === 1);
  assert.deepEqual([closed, taken, lock.channel], [1, 1, null]);
  rebind.call(lock);   // (a later save of the same file)
  await new Promise(done => setTimeout(done, 20));
  assert.equal(taken, 1);
});

test('a draft write that ends after closing updates the note over the slides', () => {
  let shown = 0;
  const { draftWritten } = load([['draftWritten', '17-editor-undo.js']], { showToast() {}, ui: key => key, pruneDrafts() {}, editorStorage: { stalledAt: 0 }, draftStrip: { element: { hidden: false }, show: () => shown++ } });
  draftWritten.call({ renderStatus() {}, draftsPruned: true }, false);
  assert.equal(shown, 1);
});

test('a drive that stops answering after a failed write does not keep the save waiting', async () => {
  const { downloads, toasts } = await failedSave(-1);
  assert.equal(downloads.length, 0);
  assert.deepEqual([...toasts], ['editor.saveFailed']);
});

test('replacing a new talk\'s own file takes the save lock', async () => {
  const locks = [];
  const { saveInto } = load([['saveInto', '17-editor-save-pick.js']], { saveFileName: () => 'my-talk.html', currentFileName: () => 'Presentation.html', saveTransaction: async (work, locked) => locks.push(locked) });
  await saveInto.call({}, { name: 'my-talk.html' }, null);
  assert.deepEqual(locks, [true]);
});

test('newer work that could not be kept keeps the page open after a save', async () => {
  const run = async draftFails => {
    let reloads = 0;
    const toasts = [], stamped = [];
    const { reloadAfterSave } = load([['reloadAfterSave', '17-editor-save-pick.js']], {
      DECK_ID: 'deck-1', SESSION_KEYS: { reopenEditor: 'r', heldImports: 'h' }, sessionStorage: { setItem() {}, getItem: () => null }, editorCanvas: {}, editorLanguages: { code: () => '' }, editorTalkView: {},
      editorVersions: { idle: async () => {} }, location: { reload: () => reloads++ }, showToast: text => toasts.push(text), ui: key => key, setTimeout, deck: { setAttribute: (name, value) => stamped.push([name, value]) } });
    const editor = { cleanHtml: 'opened', cleanPrint: 'p', revision: 2, wroteDraft: true, model: { getElementById: () => ({ getAttribute: () => 'deck-1' }) }, savedPulse() {}, flushDraft: async function () { this.draftFailed = draftFails; }, lastDraftWrite: null };
    await reloadAfterSave.call(editor, 'stamp', 1);
    return { reloads, toasts: [...toasts], reloading: editor.reloading, dirty: editor.dirty, stamp: stamped.map(each => each[1]).join(), clean: editor.cleanHtml || editor.cleanPrint || '', ahead: !!editor.savedAhead };
  };
  assert.deepEqual(await run(true), { reloads: 0, toasts: ['editor.savedNotNewest'], reloading: false, dirty: true, stamp: 'stamp', clean: '', ahead: true });
  assert.deepEqual(await run(false), { reloads: 1, toasts: [], reloading: true, dirty: false, stamp: '', clean: 'opened', ahead: false });
});

test('newer work that cannot be kept where it is offered is downloaded', async () => {
  const downloads = [], toasts = [];
  const context = load([['finishSaveAfterReload', '17-editor-save-transaction.js']], {
    dataBlocks: { keptFor: () => ({ has: () => true }) }, hasEditor: () => true, deck: { getAttribute: () => 'stamp' }, sessionStorage: { setItem() {}, removeItem() {} }, SESSION_KEYS: {},
    CONFIG: { storageKeys: {} }, storage: { write() {} }, talkRoutes: { list: [] }, DECK_ID: 'deck-1', editorLanguages: {}, editorTalkView: {},
    editor: { model: {}, open: async () => {} }, restoreEditorPlace() {}, imageSwaps: { clearStore: async () => {} },
    whenIdle() {}, editorVersions: { keepLater() {} }, savedPill() {}, noteDraftLineage() {}, editorHeldImports: { afterReload: () => '' }, colorSettings: { auto: () => false },
    isDraft: () => true, fileFingerprint: () => 'new', saveFileName: () => 'talk.html', draftText: async draft => draft.html, ui: key => key, showToast: text => toasts.push(text),
    downloadFile: (name, text) => downloads.push([name, text]), editorDrafts: { get: async () => ({ rev: 2, html: 'newer' }), move: async () => undefined },
  });
  await context.finishSaveAfterReload({ savedAt: 'stamp', draftKey: 'draft-old~x', savedRevision: 1 });
  assert.deepEqual(downloads.map(each => [...each]), [['talk.html', 'newer']]);
  assert.deepEqual([...toasts].pop(), 'editor.newestDownloaded');
});

test('after a save that could not keep newer work, a later draft still counts as not kept, and Discard takes the draft and marks the note', async () => {
  const { draftWritten } = load([['draftWritten', '17-editor-undo.js']], { showToast() {}, ui: key => key, pruneDrafts() {}, draftStrip: { element: null } });
  const ahead = { savedAhead: 'deck', renderStatus() {}, draftsPruned: true };
  draftWritten.call(ahead, true);
  assert.equal(ahead.draftFailed, true);
  const removed = [], notes = new Map([['deck-1.reopen', '{"savedAt":"a"}'], ['deck-2.reopen', '{"savedAt":"a"}']]);
  let reloads = 0;
  const { discardWork } = load([['discardWork', '17-editor-core-editor.js']], {
    clearTimeout() {}, editorDrafts: { remove: async key => removed.push(key) }, draftKey: () => 'draft-old', SESSION_KEYS: { reopenEditor: 'deck-1.reopen' }, DECK_ID: 'deck-1',
    sessionStorage: { getItem: key => notes.get(key) || null, setItem: (key, value) => notes.set(key, value) }, location: { reload: () => reloads++ },
  });
  await discardWork.call({ savedAhead: 'deck-2', dirty: true });
  assert.deepEqual([removed, reloads], [['draft-old'], 1]);
  assert.deepEqual([...notes.values()].map(note => JSON.parse(note).discarded), [true, true]);
});

test('after Discard the reload clears the browser\'s old settings and opens no editor', async () => {
  const cleared = [];
  let opened = 0;
  const { finishSaveAfterReload } = load([['finishSaveAfterReload', '17-editor-save-transaction.js']], {
    hasEditor: () => true, deck: { getAttribute: () => 'stamp' }, sessionStorage: { setItem() {}, removeItem() {} }, SESSION_KEYS: {}, DECK_ID: 'deck-1',
    dataBlocks: { keptFor: () => ({ has: () => false }) }, document: {}, imageSwaps: { clearStore: async () => cleared.push('swaps') }, whenIdle() {}, editorVersions: { keepLater() {} }, editorFiles: { get: async () => undefined },
    CONFIG: { storageKeys: { estimates: 'estimates', theme: 'theme' } }, noteDraftLineage() {}, fileFingerprint: () => 'new', storage: { write: key => cleared.push(key) }, talkRoutes: { list: [] }, editor: { open: async () => opened++ },
  });
  await finishSaveAfterReload({ savedAt: 'stamp', draftKey: 'draft-old', discarded: true });
  assert.ok(cleared.includes('estimates') && cleared.includes('theme'));
  await finishSaveAfterReload({ savedAt: 'other', discarded: true });
  assert.equal(opened, 0);
});
