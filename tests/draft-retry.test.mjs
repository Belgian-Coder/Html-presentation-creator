// A draft that was not written because the database did not answer is written again later (B3).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { sourceOf } from './helpers.mjs';

const make = (stalledAt) => {
  let written = 0;
  const editor = vm.runInNewContext('({' + sourceOf('keepOwnDraft', '17-editor-undo.js').trim().replace(/,$/, '') + '})',
    { editorStorage: { stalledAt }, CONFIG: { editor: { storageRetryMs: 30000 } }, editorDrafts: { get: async () => 'kept' }, draftKey: () => 'k', Date });
  Object.assign(editor, { dirty: true, model: {}, wroteDraft: true, draftFailed: true, draftStalled: true, draftPending: false, draftWrites: 0, flushDraft() { written++; } });
  return { editor, written: () => written };
};

test('a stalled database: written again once it may be asked, not before', async () => {
  const soon = make(Date.now() - 1000);
  await soon.editor.keepOwnDraft();
  assert.equal(soon.written(), 0);
  const later = make(Date.now() - 31000);
  await later.editor.keepOwnDraft();
  assert.equal(later.written(), 1);
});

test('a store that refuses is not hammered', async () => {
  const full = make(0);
  full.editor.draftStalled = false;
  await full.editor.keepOwnDraft();
  assert.equal(full.written(), 0);
});

test('a draft the database did not answer for is written again, also after another request was answered meanwhile', async () => {
  const answered = make(0);
  await answered.editor.keepOwnDraft();
  assert.equal(answered.written(), 1);
});
