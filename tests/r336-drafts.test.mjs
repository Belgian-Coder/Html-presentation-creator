// Round 336: drafts, saves, earlier versions and narration takes are not lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, uiStub } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

/** A small database in memory: a transaction is atomic, and data past `room` bytes aborts it with a quota error. */
function memoryDatabase(room = Infinity) {
  const held = { meta: new Map(), data: new Map() };
  const db = { held, room, broken: null, closed: false, close() { this.closed = true; } };
  db.transaction = () => {
    const copy = { meta: new Map(held.meta), data: new Map(held.data) }, queue = [], transaction = {};
    const request = run => { const made = {}; queue.push(() => { made.result = run(); if (made.onsuccess) made.onsuccess(); }); return made; };
    transaction.objectStore = name => ({
      getAll: () => request(() => [...copy[name].values()].map(value => ({ ...value }))),
      get: key => request(() => (name === 'data' ? copy.data.get(key) : copy[name].get(key) && { ...copy[name].get(key) })),
      getKey: key => request(() => (copy[name].has(key) ? key : undefined)),
      put: (value, key) => request(() => copy[name].set(key ?? value.id, value)),
      delete: key => request(() => copy[name].delete(key)),
    });
    setImmediate(() => {
      for (let at = 0; at < queue.length; at++) queue[at]();
      const size = [...copy.data.values()].reduce((sum, bytes) => sum + bytes.byteLength, 0);
      const grew = [...copy.data].some(([key, bytes]) => held.data.get(key) !== bytes);
      const error = grew && (db.broken || (db.refused && [...copy.data.keys()].some(db.refused) && 'QuotaExceededError') || (size > db.room && 'QuotaExceededError'));
      if (error) { transaction.error = { name: error }; transaction.onabort(); return; }
      held.meta = copy.meta; held.data = copy.data;
      transaction.oncomplete();
    });
    return transaction;
  };
  return db;
}

const page = names => '<div id="stage">' + names.map(name => '<section class="scene" data-name="' + name + '" data-title="T ' + name + '"></section>').join('') + '</div>';

test('a file saved again while the Replace question waited is not written over: asked anew', async () => {
  let asked = 0, written = 0, modified = 2;
  const { writeInto, stampOf } = load(['writeInto', 'stampOf'], { showToast() {}, ui: uiStub() });
  const editor = { writeInto, stampOf, allowWriting: async () => true, readHandle: async () => ({ size: 5, lastModified: modified }),
    ownsFreshFile: () => { written++; throw new Error('writing'); } };
  await editor.writeInto({}, {}, { stamp: '5:1', ask: () => asked++ });
  assert.equal(asked, 1);
  assert.equal(written, 0);
  modified = 1;
  await assert.rejects(editor.writeInto({}, {}, { stamp: '5:1', ask: () => asked++ }), /writing/);
});

test('a picked file that cannot be read is asked about, not written as an empty one', async () => {
  const log = [];
  const { pickAndSave } = load(['pickAndSave'], { saveFileName: () => 'a.html', currentFileName: () => 'a.html', PICKER_FAILED: {}, ui: uiStub(), saveTransaction: work => work({}) });
  await pickAndSave.call({ pickFile: async () => ({ name: 'a.html' }), readHandle: async () => null, askToReplace: () => log.push('ask'), saveInto: async () => log.push('saved') });
  assert.deepEqual(log, ['ask']);
});

test('a draft that could not be read is not removed by the clean-up', async () => {
  const removed = [];
  const { pruneDrafts } = load(['pruneDrafts'], { CONFIG: { editor: { draftKeepDays: 30 } }, fileFingerprint: () => 'f', draftKey: () => 'draft-f~me', livePages: { ownerOpen: () => false },
    editorDrafts: { keys: async () => ['draft', 'draft-f~gone', 'draft-f~old'], get: async key => (key === 'draft-f~old' ? { at: 1 } : undefined), remove: async key => removed.push(key) } });
  await pruneDrafts();
  assert.deepEqual(removed, ['draft-f~old']);
});

test('continuing with one draft leaves the other tabs\' drafts for good', async () => {
  const model = parseDocument('<div id="deck"></div><div id="stage"></div><script id="deckAssets"></script>');
  const drafts = [{ key: 'draft-f~a', draft: { at: 2, html: 'x' } }, { key: 'draft-f~b', draft: { at: 1, html: 'y' } }];
  const { loadModel } = load(['loadModel'], { parseOriginalInSteps: async () => model, originalHtml: () => '', readDrafts: async () => drafts, editorStorage: {}, formatClockTime: () => '', draftSummary: async () => '',
    askAboutDraft: async () => 'restore', draftText: async () => '', DOMParser: class { parseFromString() { return model; } }, settingsPanel: { themeState: () => ({}) }, draftKey: () => 'mine', livePages: { start() {} }, editorDrafts: { set: async () => 'mine', move: async () => 'mine', remove: async () => {} } });
  const editor = { dropOpenLanguage() {}, restoreSlideClipboard() {}, takeFreshTalk: async () => {} };
  await loadModel.call(editor);
  assert.equal(editor.declinedDrafts, undefined, 'nothing is lined up for removal');
});

test('a new talk\'s draft keeps which talk it is and its file, and Restore takes them back', async () => {
  const editor = { freshDeckId: 'deck-new', freshNameSlide: { deckId: 'deck-new', name: 'a' }, freshFile: { deckId: 'deck-new', record: { print: 'p' } } };
  const { freshTalkDraft } = load(['freshTalkDraft'], { editor });
  const draft = freshTalkDraft({ at: 1 });
  const stored = { file: { name: 'new.html' }, fileSaved: { print: 'a newer save from another tab' } };
  const { takeFreshTalk } = load(['takeFreshTalk'], { editorStore: (store, owner) => ({ get: async key => (owner === 'deck-new' ? stored[key] : undefined) }) });
  const back = {};
  await takeFreshTalk.call(back, draft.fresh);
  assert.equal(back.freshDeckId, 'deck-new');
  assert.deepEqual(plain(back.freshFile), { handle: stored.file, name: 'new.html', record: { print: 'p' }, deckId: 'deck-new' }, 'the save the draft goes on from: a newer one is asked about');
  assert.equal(back.fileHandle, stored.file);
});

function versions(db, more = {}) {
  const context = load(['idbRun', 'editorVersions'], {
    navigator: { storage: { estimate: async () => ({ usage: 0, quota: Infinity }) } }, setTimeout, clearTimeout, DECK_ID: 'd', fileLineage: () => 'line', currentFileName: () => 'a.html', editor: { model: {} }, ui: uiStub(), showToast() {},
    DOMParser: class { parseFromString(text) { const parsed = parseDocument(text); return { querySelectorAll: () => parsed.querySelectorAll('section.scene') }; } }, sessionStorage: { getItem: () => null, setItem() {} }, ...more,
  });
  const { editorVersions } = context, owners = [];
  Object.assign(editorVersions, { openDatabase: async owner => { owners.push(owner); return db; }, pack: async html => ({ gzip: false, bytes: new ArrayBuffer(html.length) }) });
  return { editorVersions, owners };
}

test('a new talk\'s save is kept with its own talk and file name', async () => {
  const db = memoryDatabase();
  const { editorVersions, owners } = versions(db);
  await editorVersions.keepSaved(page(['x']), 'stamp', { deck: 'deck-new', file: 'new.html', parent: 'line' });
  assert.deepEqual(owners, ['deck-new']);
  assert.equal([...db.held.meta.values()][0].file, 'new.html');
});

test('a kept "when you opened it" copy is never written over', async () => {
  const db = memoryDatabase();
  const { editorVersions } = versions(db);
  await editorVersions.keep(page(['x']), 'opened');
  const meta = db.held.meta.get('opened:line'), bytes = db.held.data.get('opened:line');
  meta.pin = { name: 'Approved' };
  await editorVersions.keep(page(['x', 'y']), 'opened');
  await editorVersions.keep(page(['x']), 'opened');
  assert.equal(db.held.data.get('opened:line'), bytes);
  assert.equal(db.held.data.size, 2, 'the other one has a copy of its own, once');
});

test('Save waits for a recording and for its take', () => {
  const toasts = [];
  const context = load(['beforeSave'], { showToast: text => toasts.push(text), ui: uiStub() });
  const narration = state => ({ keepTypedWords() {}, beforeSave: context.beforeSave, ...state });
  assert.equal(narration({ state: 'recording' }).beforeSave(), false);
  assert.equal(narration({ state: 'idle', taking: 1 }).beforeSave(), false);
  assert.equal(narration({ state: 'idle', taking: 0 }).beforeSave(), true);
  assert.equal(toasts.length, 2);
  const { save } = load([['save', '17-editor-save.js']], { editorNarration: { beforeSave: () => false }, machineTranslation: { job: null } });
  let ran = 0;
  save.call({ saveBlockedByWindow: () => false, runSave: () => ran++ });
  assert.equal(ran, 0);
});

const COPY_ACTIONS = [
  ['Narrated copy', '17-editor-narration-record.js', 'exportCopy', 'narration', []],
  ['Copy with notes', '17-editor-save-pick.js', 'exportWithoutEditor', 'editor', []],
  ['Copy without presenter view', '17-editor-save-pick.js', 'exportWithout', 'editor', [{ presenter: true }]],
  ['Editable language copy', '17-editor-languages-3.js', 'saveOne', 'language', ['fr', false]],
  ['Show pack', '17-editor-export.js', 'save', 'showPack', [{ backups: true }, 'files']],
  ['Slides-only copy', '17-editor-save-pick.js', 'exportWithout', 'editor', [{ editor: true, presenter: true }], true],
  ['View-only language copy', '17-editor-languages-3.js', 'saveOne', 'language', ['fr', true], true],
];

for (const [label, file, method, owner, args, withoutNotes] of COPY_ACTIONS) {
  test(label + (withoutNotes ? ' can be saved during narration processing' : ' warns before saving while a take is processing'), async () => {
    const toasts = [], outputs = [], serializations = [];
    const editorNarration = { state: 'idle', taking: 1, keepTypedWords() {}, copyHasNarration: () => true };
    const editor = {
      modelScenes: () => [],
      serialize(options) {
        serializations.push(options);
        return options.withoutNotes ? 'slides' : editorNarration.taking ? 'old take' : 'new take';
      },
      async writeNewFile(name, html) { outputs.push(html); },
    };
    const editorLanguages = { code: () => 'fr', saveOneOptions: (code, viewOnly) => ({ language: code, withoutNotes: viewOnly }) };
    const showPack = { baseName: () => 'talk', printLauncher: () => '', cueSheet: () => '', mediaChecklist: () => '', readme: () => '' };
    const context = load(['beforeSave', [method, file]], {
      editorNarration, editor, editorLanguages, editorCanvas: { finishTyping() {} },
      outputScope: { current: () => ({ route: null, names: [] }), serializeScope: () => null },
      exportStem: () => 'talk', ui: key => key, showToast: key => toasts.push(key),
      setTimeout: run => run(), packedTextsOf: async html => html, downloadFile: (name, html) => outputs.push(html),
    });
    editorNarration.beforeSave = context.beforeSave;
    const target = { narration: editorNarration, editor, language: editorLanguages, showPack }[owner];
    const made = [], call = owner === 'showPack' ? args.concat(size => made.push(size)) : args;   // (the show pack says when its files are made)
    await context[method].apply(target, call);
    if (withoutNotes) {
      assert.deepEqual(outputs, ['slides']);
      assert.deepEqual(toasts, []);
      return;
    }

    assert.deepEqual(toasts, ['editor.saveAfterTake']);
    assert.deepEqual(serializations, []);
    assert.deepEqual(outputs, []);
    assert.deepEqual(made, []);
    editorNarration.taking = 0;
    await context[method].apply(target, call);
    assert.equal(serializations.length, 1);
    assert.equal(outputs[0], 'new take');
    if (owner === 'showPack') assert.equal(made.length, 1);
  });
}

test('typed spoken words are kept when the window leaves the slide', () => {
  const kept = [];
  const { keepTypedWords } = load(['keepTypedWords'], { editor: { model: {} } });
  const narration = typed => ({ state: 'idle', name: 'a', ttsFor: 'a', box: { querySelector: selector => (selector === '.narr-tts-text' ? { value: typed } : null) }, sceneNow: () => ({ getAttribute: () => 'Hello' }), at: name => name, saveSpoken: (words, now) => kept.push([words, now]), keepTypedWords });
  narration('Hello\n').keepTypedWords();
  narration('Hello there').keepTypedWords();
  assert.deepEqual(kept, [['Hello there', true]]);
});

test('work of before the last save can be taken as a copy: the file and the draft stay', async () => {
  const model = parseDocument('<div id="deck"></div>'), made = [];
  let offered;
  const { loadModel } = load(['loadModel'], { parseOriginalInSteps: async () => model, originalHtml: () => '', readDrafts: async () => [{ key: 'draft-old~a', draft: { at: 2, html: 'older work' }, earlier: true }],
    editorStorage: {}, formatClockTime: () => '', draftSummary: async () => '', ui: uiStub(), showToast() {}, askAboutDraft: async (time, older, what, earlier) => { offered = earlier; return 'copy'; },
    draftText: async draft => draft.html, downloadFile: (name, text) => made.push([name, text]), editorVersions: { downloadName: () => 'talk-copy.html', separateCopy: html => html + ' (own id)' },
    editorDrafts: { set: async () => assert.fail('written'), move: async () => assert.fail('moved'), remove: async () => assert.fail('removed') } });
  const editor = { dropOpenLanguage() {}, restoreSlideClipboard() {} };
  await loadModel.call(editor);
  assert.equal(offered, true);
  assert.deepEqual(made, [['talk-copy.html', 'older work (own id)']]);
  assert.equal(editor.dirty, undefined, 'the editor shows the file as saved');
});
