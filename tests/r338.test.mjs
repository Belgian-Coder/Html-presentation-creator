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
