// Unit tests of the round 40 full review, part 4 (editor files): private data, drafts, imports, copies and saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, slideStub } from './helpers.mjs';

/** A node with attributes and, for the selectors used here, fixed answers. */
const node = (attributes = {}, extra = {}) => ({
  get attributes() { return Object.entries(attributes).map(([name, value]) => ({ name, value })); },
  getAttribute: name => (name in attributes ? attributes[name] : null), setAttribute(name, value) { attributes[name] = String(value); },
  removeAttribute(name) { delete attributes[name]; }, hasAttribute: name => name in attributes, querySelectorAll: () => [], querySelector: () => null, ...extra,
});

test('a shared copy of another talk clears this talk\'s data; a copy of this talk keeps it', () => {
  const { takeTalkData, sameTalkAs } = load([['takeTalkData', '17-editor-panel.js'], 'sameTalkAs']);
  assert.equal(sameTalkAs('deck-a', 'deck-a-copy-x1', 'T', 'U'), true);
  assert.equal(sameTalkAs('presentation', 'presentation', 'Mine', 'Theirs'), false, 'the example\'s id alone says nothing');
  assert.equal(sameTalkAs('deck-a', 'deck-b', 'T', 'T'), false);
  const run = (theirId, fresh) => {
    const calls = [], mine = node({ 'data-deck-id': 'deck-a', 'data-languages': '[]' });
    const context = load([['takeTalkData', '17-editor-panel.js']], { sameTalkAs });
    context.takeTalkData.call({ model: { title: 'T', getElementById: () => mine }, dropTalkData: () => calls.push('data'), dropTalkBlocks: () => calls.push('blocks'), startTalk: () => calls.push('new id'), setTalkAttribute: minutes => calls.push('minutes ' + minutes) },
      { title: 'U', getElementById: () => node({ 'data-deck-id': theirId, 'data-talk-minutes': '20' }) }, fresh);
    return calls;
  };
  assert.deepEqual(run('deck-b', false), ['data', 'minutes 20']);
  assert.deepEqual(run('deck-a', false), []);
  assert.deepEqual(run('deck-b', true), ['blocks', 'new id'], 'the welcome\'s Import over the example is a new talk');
  assert.ok(takeTalkData);
});

test('a slide that names a file its own deck lacks does not show this deck\'s file of that name', () => {
  const written = [], assets = { 'img/logo.png': 'data:private' };
  const picture = node({ 'data-asset': 'img/logo.png' });
  const { takeFilesAlong } = load([['takeFilesAlong', '17-editor-panel.js']], {
    assetRefsOf: () => [{ name: 'img/logo.png', attribute: 'data-asset', element: picture }], hasOwn: (object, key) => Object.prototype.hasOwnProperty.call(object, key),
    writeAssetsOf: (model, files) => written.push(files), addAsset: () => 'x',
  });
  const missing = new Map();
  takeFilesAlong.call({ modelAssets: () => assets, animations: () => ({}) }, [node()], {}, {}, missing);
  assert.equal(picture.getAttribute('data-asset'), 'img/logo-missing.png');
  assert.equal(missing.size, 1);
});

test('ids inside a copied drawing get a new name and what points at them follows', () => {
  const gradient = node({ id: 'glow' }, { closest: () => ({}) }), use = node({ fill: 'url(#glow)', href: '#glow' });
  const { ownDrawingIds } = load(['ownDrawingIds']);
  ownDrawingIds(node({}, { querySelectorAll: selector => (selector === '[id]' ? [gradient] : [gradient, use]) }), 'ab12');
  assert.equal(gradient.getAttribute('id'), 'glow-cab12');
  assert.equal(use.getAttribute('fill'), 'url(#glow-cab12)');
  assert.equal(use.getAttribute('href'), '#glow-cab12');
});

test('a built slide is never named like a layout, so its notes stay', () => {
  let named = '';
  const { finishBuilt } = load(['finishBuilt'], { writeSpeakerNotes() {}, slugOf: () => 'template-design' });
  finishBuilt.call({ titleOf: () => 'Template design', SECONDS: {} }, node({}, { setAttribute: (name, value) => { if (name === 'data-name') named = value; } }), { notes: [] });
  assert.equal(named, 'design');
});

test('a save keeps the other tabs\' drafts of the file before it findable', async () => {
  const store = {};
  const localStorage = { getItem: key => store[key] || null, setItem: (key, value) => { store[key] = value; } };
  const context = load(['draftLineage', 'noteDraftLineage', 'readDrafts'], {
    DRAFT_LINEAGE_KEY: 'k', localStorage, editor: {}, fileFingerprintSoon: async () => 'new', fileFingerprint: () => 'new', draftKey: () => 'draft-new~me',
    editorDrafts: { keys: async () => ['draft-old~b', 'draft-other~c'], get: async () => ({ at: 1, html: 'x' }) }, isDraft: () => true, livePages: { ownerOpen: () => false },
  });
  assert.deepEqual(plain(await context.readDrafts()), []);
  context.noteDraftLineage('old', 'new');
  const found = await context.readDrafts();
  assert.deepEqual(plain(found.map(one => [one.key, one.earlier])), [['draft-old~b', true]]);
});

test('a remembered handle of another tab does not clear the open file for a copy to go over it', async () => {
  const other = { name: 'talk.html', isSameEntry: async () => false };
  const picked = { name: 'talk.html', getFile: async () => ({ size: 10 }) };
  const { isOpenFile } = load([['isOpenFile', '17-editor-save.js']], { boundFreshFile: () => null, freshFileName: () => '', currentFileName: () => 'talk.html' });
  assert.equal(await isOpenFile.call({ fileHandle: null, ownHandle: async () => other, handleBound: () => true, isThisPage: async () => true }, picked), true);
  assert.equal(await isOpenFile.call({ fileHandle: null, ownHandle: async () => { throw new Error('gone'); }, handleBound: () => true }, picked), 'stop');
});

test('a slide with the author\'s own notes, narration or picture is no empty cover', () => {
  const { holdsOwn } = load(['holdsOwn'], { editor: { templateScenes: () => [], sampleWord: () => '' }, editorLanguages: { originalCode: () => 'en' } });
  const line = { textContent: 'My own words', closest: () => null, querySelector: () => null };
  assert.equal(holdsOwn(node()), false);
  assert.equal(holdsOwn(node({ 'data-narration': 'a' })), true);
  assert.equal(holdsOwn(node({}, { querySelectorAll: selector => (selector.startsWith('.speaker-notes p, ') ? [line] : []) })), true);
  assert.equal(holdsOwn(node({}, { querySelectorAll: selector => (selector === 'img[data-asset]' ? [node({ 'data-asset': 'img/me.jpg' })] : []) })), true);
});

test('a Word table of contents and an unticked section header leave nothing behind', () => {
  const { plan } = load([['plan', '17-editor-office-read.js']]);
  const record = (title, layout, points = []) => ({ title, layout, points: points.map(text => ({ text, level: 0 })), notes: [], pictures: [], subtitle: '', table: null, hidden: false });
  const slides = plan.call({ MAX_POINTS: 8 }, [record('Secret', 'secHead'), record('Shown', '', ['a'])], () => {});
  assert.equal(slides[1].chapterSource, 0);
});

test('Save waits while a window holds typed words', () => {
  const said = [];
  const { saveBlockedByWindow } = load(['saveBlockedByWindow'], { showToast: text => said.push(text), ui: key => key });
  const editorWith = (found, hidden = false) => ({ element: { querySelector: () => ({ hidden, querySelector: selector => found[selector] || null }) } });
  assert.equal(saveBlockedByWindow.call(editorWith({ '.capedit': {} })), true);
  assert.equal(saveBlockedByWindow.call(editorWith({ '.outline-box textarea': { value: '# A' } })), true);
  assert.equal(saveBlockedByWindow.call(editorWith({ '.outline-box textarea': { value: '' } })), false);
  assert.equal(saveBlockedByWindow.call(editorWith({ '.capedit': {} }, true)), false);
  assert.equal(said.length, 2);
});

test('copied slides keep their files, also for a paste after a reload', () => {
  const session = {};
  const scene = { outerHTML: '<section></section>', getAttribute: () => null, querySelectorAll: () => [] };
  const stubs = {
    assetRefsOf: () => [{ name: 'img/a.png' }], hasOwn: (object, key) => Object.prototype.hasOwnProperty.call(object, key), DECK_ID: 'd', runSafely: (what, run) => run(),
    sessionStorage: { setItem: (key, value) => { session[key] = value; }, getItem: key => session[key] || null, removeItem() {} },
  };
  const context = load(['holdSlideClipboard', 'restoreSlideClipboard'], stubs);
  context.holdSlideClipboard.call({ modelAssets: () => ({ 'img/a.png': 'data:a' }), animations: () => ({}), slideClipboard: [scene], slideClipboardMark: 'slides 1' });
  const later = { model: { createElement: () => ({ content: { firstElementChild: slideStub('a') } }) } };
  context.restoreSlideClipboard.call(later);
  assert.equal(later.slideClipboardMark, 'slides 1');
  assert.deepEqual(plain(later.slideClipboardTakes.files), { 'img/a.png': 'data:a' });
});

test('a chapter stays "can be left out" when its first slide is hidden', () => {
  const slides = [node({ 'data-name': 'one', 'data-title': 'C', 'data-skip': '' }), node({ 'data-name': 'two', 'data-title': 'C' })];
  const { optionalKeys } = load([['optionalKeys', '17-editor-routes.js']], { editor: { modelScenes: () => slides } });
  const keys = optionalKeys.call({ optionalStored: () => ['one'], talkScenes: () => slides, chapters: () => [{ title: 'C', scenes: [slides[1]] }], chapterKey: chapter => chapter.scenes[0].getAttribute('data-name') });
  assert.deepEqual([...keys], ['two']);
});
