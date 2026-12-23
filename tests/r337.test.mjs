// Round 21 of the improvement loop (round 337): saving after a new talk, and what follows from the full check of round 20.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo, sourceOf, uiStub } from './helpers.mjs';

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
  const unsaved = load([['isOpenFile', '17-editor-save.js']], { boundFreshFile: () => null, freshFileName: () => 'talk-2.html', currentFileName: () => 'Presentation.html', ui: uiStub(), askChoice: async () => 'open' });
  assert.equal(await unsaved.isOpenFile.call({ ownHandle: async () => null }, page), 'page', 'a new talk not saved yet is never written into the example');
  assert.deepEqual(plain(written), [['Presentation.html', '<!doctype html><html>the page</html>'], ['talk-1.html', 'the talk']]);
});

test('Undo of Start fresh brings the review id counter back, never a lower one', () => {
  const values = { 'data-deck-id': 'a', 'data-rid-next': '40' }, modelDeck = { getAttribute: name => values[name] ?? null, setAttribute: (name, value) => { values[name] = value; } };
  const review = load([['keepCounter', '17-editor-review.js'], ['putCounter', '17-editor-review.js']], { editor: { model: { getElementById: () => modelDeck } } });
  review.keepCounter();
  values['data-deck-id'] = 'new'; delete values['data-rid-next']; review.putCounter(); review.keepCounter();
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

test('a file this page wrote itself is never "changed outside", and Delete the rehearsals takes a recovered voice recording with it at once', async () => {
  const file = { size: 5, lastModified: 9, text: async () => 'mine' };
  const { freshFileCheck } = load([['freshFileCheck', '17-editor-save.js']], { textFingerprint: String, saves: { maybeLanded: new Set(['mine']) } });
  const editor = { allowWriting: async () => true, readHandle: async () => file };
  assert.equal(await freshFileCheck.call(editor, {}, { size: 1, modified: 1, print: 'older' }), 'same');
  file.text = async () => 'someone else';
  assert.equal(await freshFileCheck.call(editor, {}, { size: 1, modified: 1, print: 'older' }), 'changed');
  assert.match(readRepo('src/js/10-rehearsal-view.js'), /voices\.filter\(id => !rehearsalAudio\.isMaking\(id\)\)\.map\(id => \{ rehearsalAudio\.release\(id\); return rehearsalAudio\.forget\(id\); \}\)/);
});

test('a new talk called Presentation, or named without Latin letters, still gets a file of its own', () => {
  for (const heading of ['Presentation', '\u6771\u4eac']) {
    const { freshFileName } = load(['freshFileName', 'fileSlug'], { editor: { model: { title: heading } }, freshNameSource: () => ({ own: heading }) });
    assert.equal(freshFileName(), 'my-presentation.html');
  }
});

test('a turned screen puts a pinch-zoomed slide back inside it', () => {
  const placed = [];
  const element = { style: { setProperty() {} }, classList: { contains: () => false, toggle() {} } };
  const stage = { style: element.style, parentElement: element };
  const touchView = { zoom: 3, x: 500, y: 200, place: (...args) => placed.push(args) };
  const { fitStageToWindow } = load(['fitStageToWindow'], { windowSize: () => ({ width: 400, height: 800 }), rootTextZoom() {}, phoneView: { check() {} }, editorIsOpen: () => false, deck: Object.assign(element, { clientWidth: 400 }), stage, zoomReading: { share: () => 1 },
    CONFIG: { stage: { width: 1600, height: 900 } }, sharedStageScale: 0, presenter: {}, hasPresenterView: () => false, touchView });
  fitStageToWindow();
  touchView.zoom = 1; fitStageToWindow();
  assert.deepEqual(plain(placed), [[3, 500, 200]]);
});

test('keys on a page without a slide (the phone remote) do nothing', () => {
  const { handleKeyDown } = load(['handleKeyDown'], { scenes: [{}], state: { currentIndex: -1 }, keyTakenFirst: () => assert.fail('a key was read') });
  handleKeyDown({ key: 'ArrowRight' });
});

test('a layout\'s example number or title is no author text only while words beside it are still examples too', () => {
  const { isUntouchedExample } = load(['isUntouchedExample'], {});
  const node = (kept, now, beside) => {
    const item = { textContent: 'offices' + now, parentElement: null, matches: () => false, querySelector: () => (beside ? {} : null) };
    const holder = { getAttribute: () => kept, textContent: now, parentElement: item, matches: () => false, querySelector: () => null };
    return { closest: () => (kept === null ? null : holder) };
  };
  assert.equal(isUntouchedExample(node('12,400', ' 12,400 ', true)), true);
  assert.equal(isUntouchedExample(node('3', '3', false)), false, 'the words beside it are typed: it may be their own figure');
  assert.equal(isUntouchedExample(node('12,400', '15', true)), false);
  assert.equal(isUntouchedExample(node(null, '15', true)), false);
  // a gauge: the number and its unit sign, and the label one level up
  const block = { textContent: '72%of the goal', parentElement: null, matches: () => false, querySelector: () => ({}) };
  const value = { textContent: '72%', parentElement: block, matches: () => false, querySelector: () => null };
  const figure = { getAttribute: () => '72', textContent: '72', parentElement: value, matches: () => false, querySelector: () => null };
  assert.equal(isUntouchedExample({ closest: () => figure }), true);
});

test('a file without slides keeps its keys: the editor opens from it', () => {
  let read = 0;
  const { handleKeyDown } = load(['handleKeyDown'], { scenes: [], state: { currentIndex: -1 }, keyTakenFirst: () => { read++; return true; } });
  handleKeyDown({ key: 'e' });
  assert.equal(read, 1);
});
