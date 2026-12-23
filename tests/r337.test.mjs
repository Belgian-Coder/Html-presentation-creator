// Round 21 of the improvement loop (round 337): saving after a new talk, and what follows from the full check of round 20.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf, uiStub } from './helpers.mjs';

test('a new talk never saves into the file of another talk, nor into the example', async () => {
  let bound = null, named = '';
  const mine = { name: 'talk-1.html' }, example = { name: 'Presentation.html' };
  const { ownHandle } = load([['ownHandle', '17-editor-save.js']], { boundFreshFile: () => bound, freshFileName: () => named, editorFiles: { get: async () => example } });
  const editor = { ownHandle, freshFile: { handle: mine }, fileHandle: mine };
  assert.equal(await editor.ownHandle(), example, 'Undo of Start fresh: the example again');
  named = 'talk-2.html';
  assert.equal(await editor.ownHandle(), null, 'a second new talk: its first Save picks a file of its own');
  bound = editor.freshFile;
  assert.equal(await editor.ownHandle(), mine);
  bound = null; named = '';
  assert.equal(await ownHandle.call({ freshFile: null, fileHandle: mine }), mine, 'an ordinary file');
  for (const name of ['saveNow', 'isOpenFile']) assert.match(sourceOf(name, '17-editor-save.js'), /await this\.ownHandle\(\)/);
});

test('the first Save into the open file writes this presentation, not a copy with another id: the browser empties a file as soon as it is picked', async () => {
  const log = [], file = size => ({ name: 'talk.html', getFile: async () => ({ size }) });
  const { pickAndSave } = load(['pickAndSave'], { saveFileName: () => 'talk.html', currentFileName: () => 'talk.html', PICKER_FAILED: {}, ui: uiStub(), saveTransaction: work => work({}) });
  const editor = { pickAndSave, readHandle: handle => handle.getFile(), isThisPage: async () => false, askToReplace: () => log.push('ask'), saveInto: async () => log.push('saved'), saveCopyInto: async () => log.push('copy') };
  await editor.pickAndSave.call({ ...editor, pickFile: async () => file(0) });
  await editor.pickAndSave.call({ ...editor, pickFile: async () => file(9) });
  assert.deepEqual(log, ['saved', 'ask'], 'a file that still holds something else is asked about');
});

test('a copy picked over the page of a new talk with its own file: the page gets its own text back, the talk keeps its file', async () => {
  const written = [], entry = name => ({ name, getFile: async () => ({ size: 0 }), isSameEntry: async function (other) { return this === other; } }), mine = entry('talk-1.html');
  const editor = load([['isOpenFile', '17-editor-save.js'], ['ownHandle', '17-editor-save.js'], ['putBackOpenFile', '17-editor-save-pick.js']], { boundFreshFile: () => ({ handle: mine }), freshFileName: () => '', currentFileName: () => 'Presentation.html',
    editorFiles: { get: async () => null }, ui: uiStub(), askChoice: async () => 'open', editorShare: {}, editorNarration: { state: 'idle' }, originalHtml: () => '<html>the page</html>', saves: { maybeLanded: new Set() }, textFingerprint: String, showToast() {},
    saveTransaction: async work => work({ write: async (handle, html) => { written.push([handle.name, html]); } }) });
  Object.assign(editor, { freshFile: { handle: mine }, fileHandle: mine, handleBound: () => true, runSave: work => work(), takeBrowserSettings() {}, saveInto: async handle => { written.push([handle.name, 'the talk']); return true; } });
  assert.equal(await editor.isOpenFile(mine), true);
  assert.equal(await editor.isOpenFile(entry('other.html')), false);
  const page = entry('Presentation.html'), answer = await editor.isOpenFile(page);
  assert.equal(answer, 'page');
  await editor.putBackOpenFile(page, answer === 'page');
  await editor.putBackOpenFile(mine, false);
  assert.deepEqual(plain(written), [['Presentation.html', '<!doctype html><html>the page</html>'], ['talk-1.html', 'the talk']]);
});

test('Undo of Start fresh brings the review id counter back, never a lower one', () => {
  const values = { 'data-deck-id': 'a', 'data-rid-next': '40' }, modelDeck = { getAttribute: name => values[name] ?? null, setAttribute: (name, value) => { values[name] = value; } };
  const review = load([['keepCounter', '17-editor-review.js'], ['putCounter', '17-editor-review.js']], { editor: { model: { getElementById: () => modelDeck } } });
  review.keepCounter();
  values['data-deck-id'] = 'new'; delete values['data-rid-next']; review.putCounter();
  assert.equal(values['data-rid-next'], undefined, 'not on the new talk');
  values['data-deck-id'] = 'a'; review.putCounter();
  assert.equal(values['data-rid-next'], '40');
  values['data-rid-next'] = '55'; review.putCounter();
  assert.equal(values['data-rid-next'], '55');
});

test('Earlier versions of a new talk that was downloaded are read where they were kept', async () => {
  const opened = [];
  let now = 'deck-new';
  const versions = load([['openDatabase', '17-editor-versions.js']], { CONFIG: { editor: { storageWaitMs: 50 } }, setTimeout, clearTimeout, boundFreshFile: () => null, openIdb: async (name, version, stores, owner) => { opened.push(owner); return { close() {} }; },
    editor: { downloadedDeck: 'deck-new', model: { getElementById: () => ({ getAttribute: () => now }) } } });
  await versions.openDatabase();
  now = 'deck-example'; await versions.openDatabase();
  await versions.openDatabase('own');
  assert.deepEqual(opened, ['deck-new', undefined, 'own']);
});
