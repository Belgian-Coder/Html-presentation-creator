// Unit tests of round 344: the faults the deep review of rounds 21 to 30 found (saving, undo, the two-tab lock, cue and title languages).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

/** finishSaveAfterReload with everything a reload needs stubbed; `more` overrides. */
function reload(events, more) {
  return load([['finishSaveAfterReload', '17-editor-save-transaction.js']], Object.assign({
    dataBlocks: { keptFor: () => ({ has: () => false }) }, hasEditor: () => true, deck: { getAttribute: () => 'stamp' }, sessionStorage: { setItem() {}, removeItem() {} }, SESSION_KEYS: {}, document: {},
    CONFIG: { storageKeys: {} }, storage: { write() {} }, talkRoutes: { list: [] }, DECK_ID: 'new', editorLanguages: {}, editorTalkView: {},
    editor: { model: {}, open: async () => {} }, restoreEditorPlace() {}, imageSwaps: { clearStore: async () => events.push('swaps') }, editorVersions: { keep: () => events.push('version'), keepLater: work => work() }, originalHtml: () => '', whenIdle: work => work(),
    savedPill() {}, editorHeldImports: { afterReload: () => '' }, colorSettings: { auto: () => false }, showToast: text => events.push(text), ui: key => key,
    isDraft: () => true, fileFingerprint: () => 'fp', saveFileName: () => 'talk.html', draftText: async draft => draft.html, downloadFile: (name, text) => events.push('download ' + text), draftKey: () => 'k'
  }, more));
}

test('after Start fresh, newer work this page cannot keep is downloaded, not left in the old talk\'s store', async () => {
  const events = [];
  const context = reload(events, {
    editorDrafts: { set: async () => undefined },
    editorStore: () => ({ get: async () => ({ rev: 2, html: 'newer' }), remove: async () => events.push('removed') })
  });
  await context.finishSaveAfterReload({ savedAt: 'stamp', draftKey: 'd', draftDeck: 'old', savedRevision: 1 });
  assert.ok(events.includes('download newer'));
  assert.ok(!events.includes('removed'), 'the old draft stays');
});

test('a save that went into another copy forgets that copy, so the next Save asks again', async () => {
  const removed = [];
  const context = reload([], { deck: { getAttribute: () => 'older' }, editorFiles: { get: async () => ({ savedAt: 'stamp' }), remove: async key => removed.push(key) } });
  await context.finishSaveAfterReload({ savedAt: 'stamp', discarded: true });
  assert.deepEqual(removed, ['fileSaved', 'file']);
  removed.length = 0;
  const other = reload([], { deck: { getAttribute: () => 'older' }, editorFiles: { get: async () => ({ savedAt: 'an earlier save' }), remove: async key => removed.push(key) } });
  await other.finishSaveAfterReload({ savedAt: 'stamp', discarded: true });
  assert.deepEqual(removed, [], 'the file saved before stays remembered');
});

test('the confirmed save retires only the swaps known at serialization before the editor takes browser settings', async () => {
  const events = [], session = new Map(), handle = { name: 'talk.html' };
  const sessionStorage = { setItem: (key, value) => session.set(key, value), removeItem: key => session.delete(key) };
  const editor = { applied: { swaps: { 'a#image1': 'first' } }, wroteDraft: true, model: { getElementById: () => ({ getAttribute: () => 'new' }) },
    allowWriting: async () => true, ownsFreshFile: () => false, serialize: () => 'html', readHandle: async () => null,
    savedPulse() {}, open: async () => events.push('open') };
  const { writeInto, reloadAfterSave } = load([['writeInto', '17-editor-save-pick.js'], ['reloadAfterSave', '17-editor-save-pick.js']], {
    DECK_ID: 'new', currentFileName: () => handle.name, saves: { maybeLanded: new Set() }, textFingerprint: () => 'print',
    editorFiles: { set() {} }, SESSION_KEYS: { reopenEditor: 'note' }, sessionStorage, editorCanvas: {}, editorLanguages: { code: () => '' },
    editorTalkView: { route: () => null }, draftKey: () => '', fileLineage: () => '', setTimeout: fn => fn(), editorVersions: { idle() {} }, location: { reload() {} },
  });
  editor.reloadAfterSave = reloadAfterSave;
  await writeInto.call(editor, handle, { write() { editor.applied.swaps['a#image1'] = 'later'; } });
  const note = JSON.parse(session.get('note'));
  const context = reload(events, { editor, deck: { getAttribute: () => note.savedAt }, imageSwaps: { clearStore: swaps => events.push(swaps) } });
  await context.finishSaveAfterReload(note);
  assert.deepEqual(events, [{ 'a#image1': 'first' }, 'open', 'version']);
});

test('after Discard the saved file still clears its picture swaps and goes into Earlier versions', async () => {
  const events = [];
  await reload(events, {}).finishSaveAfterReload({ savedAt: 'stamp', discarded: true });
  assert.deepEqual(events, ['swaps', 'version']);
});

test('the two-tab lock is not taken again by an editor that closed while the old lock was let go', async () => {
  let open = true, taken = 0;
  const { rebind } = load([['rebind', '17-editor-save-transaction.js']], { editor: { isOpen: () => open }, setTimeout });
  rebind.call({ name: () => 'b', named: 'a', take: () => taken++ });
  open = false;
  await new Promise(done => setTimeout(done, 5));
  assert.equal(taken, 0);
  for (const file of ['17-editor-undo.js', '17-editor-new-2.js']) assert.match(readFileSync(new URL('../src/js/' + file, import.meta.url), 'utf8'), /editorTabLock\.rebind\(\);/, file);
});

test('each talk keeps its own review id counter through two Start fresh and their Undo', () => {
  const values = { 'data-deck-id': 'a', 'data-rid-next': '40' };
  const modelDeck = { getAttribute: name => values[name] ?? null, setAttribute: (name, value) => { values[name] = value; } };
  const review = load([['keepCounter', '17-editor-review.js'], ['putCounter', '17-editor-review.js']], { editor: { model: { getElementById: () => modelDeck } } });
  review.keepCounter();
  Object.assign(values, { 'data-deck-id': 'b', 'data-rid-next': '10' }); review.keepCounter();
  values['data-deck-id'] = 'a'; delete values['data-rid-next']; review.putCounter();
  assert.equal(values['data-rid-next'], '40');
});

test('a cue in the language the file is made in is known and read, and says its language on the cue sheet', () => {
  const { productionCues } = load(['productionCues'], {
    deckLanguages: { code: '', originalCode: 'en' }, shownLanguage: { as: 'fr' }, ui: key => key,
    slideWordsHtml: (text, lang) => '[' + lang + '] ' + text, escapeHtml: text => text
  });
  const cues = productionCues.parse('Sound: intro music | fr = Son: la musique');
  assert.deepEqual(plain(cues[0].problems), []);
  assert.match(productionCues.sheetHtml(cues), /<b>\[fr\] Son/);
  assert.match(productionCues.sheetHtml(productionCues.parse('Sound: intro music')), /<b>\[en\] Sound/);
});

test('a slide title without a heading says it is translated when its title is', () => {
  const { titleLang } = load([['titleLang', '04b-languages.js']]);
  const languages = { code: 'fr', translationOf: scene => scene.tr || null };
  assert.equal(titleLang.call(languages, { tr: 'Titre' }, null), 'fr');
  assert.equal(titleLang.call(languages, { tr: '' }, null), '');
  assert.equal(titleLang.call(languages, { tr: 'Titre' }, { getAttribute: () => null }), '', 'a heading without a mark is in the written language');
});

test('Undo of Start fresh puts the two-tab lock back on the file that was open', () => {
  const freshFile = { deckId: 'new', name: 'mine.html' };
  let id = 'new';
  const { editedFile } = load(['boundFreshFile', 'editedFile'], { DECK_ID: 'example', currentFileName: () => 'Presentation.html', editor: { freshFile, model: { getElementById: () => ({ getAttribute: () => id }) } } });
  assert.equal(editedFile(), 'new:mine.html');
  id = 'example';   // (Undo of Start fresh)
  assert.equal(editedFile(), 'example:Presentation.html');
});
