import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const failedSave = async (size, html = '<p>work</p>') => {
  const downloads = [], toasts = [];
  const context = load([['writeInto', '17-editor-save-pick.js'], ['sayWriteFailed', '17-editor-save-pick.js']], {
    showToast: text => toasts.push(text), ui: key => key, currentFileName: () => 'talk.html',
    downloadFile: (name, text) => downloads.push([name, text]) });
  const editor = { allowWriting: async () => true, ownsFreshFile: () => false, serialize: () => html, readHandle: async () => ({ size }), sayWriteFailed: context.sayWriteFailed };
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
    whenIdle() {}, savedPill() {}, editorHeldImports: { afterReload: () => '' }, colorSettings: { auto: () => false },
    isDraft: () => true, fileFingerprint: () => 'new', draftKey: () => 'draft-new~page',
    editorDrafts: { get: async () => ({ rev: 2, html: 'work' }), set: async key => { events.push(['set', key]); return key; }, remove: async key => events.push(['remove', key]) },
  });
  await context.finishSaveAfterReload({ savedAt: 'stamp', draftKey: 'draft-old~x', savedRevision: 1 });
  assert.deepEqual(events.map(each => each[0]), ['set', 'remove', 'open']);
  assert.match(events[0][1], /^draft-new~saved-/);
});

test('a new talk with a file of its own locks and announces under that file', () => {
  const { editedFile } = load([['editedFile', '17-editor-save-transaction.js']], { DECK_ID: 'example', currentFileName: () => 'Presentation.html', boundFreshFile: () => ({ deckId: 'mine', name: 'my-talk.html' }) });
  assert.equal(editedFile(), 'mine:my-talk.html');
});
