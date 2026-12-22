// Round 21 of the improvement loop (round 337): saving after a new talk, and what follows from the full check of round 20.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf } from './helpers.mjs';

test('the file of a new talk is no longer the one Save writes into once the work is another talk', async () => {
  let bound = null;
  const mine = { name: 'talk-1.html' }, example = { name: 'Presentation.html' };
  const { ownHandle } = load([['ownHandle', '17-editor-save.js']], { boundFreshFile: () => bound, editorFiles: { get: async () => example } });
  const editor = { ownHandle, freshFile: { handle: mine }, fileHandle: mine };
  assert.equal(await editor.ownHandle(), example, 'a second new talk, or Undo of Start fresh');
  bound = editor.freshFile;
  assert.equal(await editor.ownHandle(), mine);
  assert.equal(await ownHandle.call({ freshFile: null, fileHandle: mine }), mine, 'an ordinary file');
  for (const name of ['saveNow', 'isOpenFile']) assert.match(sourceOf(name, '17-editor-save.js'), /await this\.ownHandle\(\)/);
});
