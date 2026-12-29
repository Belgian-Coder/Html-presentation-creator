// Round 323: unit tests of the Translations window: notes keep their formatting, Esc keeps the typed field, inline tags stay tags, twin rows that differ come back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const BOLD = '<p><b>Bonjour</b> à tous</p><ul><li>Un</li></ul>';
const LINES = 'Bonjour à tous\nUn';

/** editorLanguages with a page whose elements are { words, translations: {nl}, state } and a count of undo steps. */
function setUp(stubs = {}) {
  const page = parseDocument(''), made = { edits: 0, merged: [] };
  const document = {
    activeElement: null,
    createElement: tag => (tag === 'textarea' ? { set innerHTML(value) { this.value = value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); } } : page.createElement(tag)),
  };
  const context = load(['noteLinesOf', 'escapeHtml', 'editorLanguages'], {
    document,
    editor: { changedNodes: new Set(), edit(work) { made.edits++; work(); } },
    deckLanguages: { readUnit: element => element.words, translationOf: (element, code) => element.translations[code] ?? null },
    translationMarks: { ATTRIBUTE: 'data-trans-state', status: element => element.state || 'done' },
    machineTranslation: { job: null },
    notesHtmlMerged: (html, text) => { made.merged.push([html, text]); return 'merged'; },
    ui: key => key,
    frenchTypography: text => text,
    frenchTypographyHtml: text => text,
    ...stubs,
  });
  const languages = context.editorLanguages;
  Object.assign(languages, {
    target: 'nl',
    noteLines: html => String(html).split(/<\/(?:p|li)>/).map(part => part.replace(/<[^>]*>/g, '')).filter(Boolean),
    store(element, code, value) { element.translations[code] = value; return true; },
  });
  return { languages, context, made, document };
}
const element = (words, nl, state) => ({ words, translations: nl === undefined ? {} : { nl }, state, isConnected: true });

test('Translations: Ctrl+Enter on unchanged notes keeps their formatting; an edit is merged into them', () => {
  const { languages, made } = setUp();
  const notes = element('<p>Hello all</p>', BOLD), row = { element: notes, kind: 'notes' };
  languages.commit(row, LINES, false);
  assert.equal(made.edits, 0);
  assert.equal(notes.translations.nl, BOLD);
  languages.commit(row, 'Bonsoir à tous\nUn', false);
  assert.deepEqual(made.merged, [[BOLD, 'Bonsoir à tous\nUn']]);
  assert.equal(notes.translations.nl, 'merged');
});

test('Translations: Copy gives the notes the original as it is, formatting and all', () => {
  const { languages } = setUp();
  const notes = element('<p><b>Hello</b> all</p><ul><li>One</li></ul>', '<p>oud</p>');
  languages.commit({ element: notes, kind: 'notes' }, 'Hello all\nOne', true);
  assert.equal(notes.translations.nl, notes.words);
});

test('Importing an unchanged picture description preserves its spaces without an undo step', () => {
  const { languages, made } = setUp({ showToast() {} });
  const picture = element('Room  2', 'Zaal  2');
  const row = { element: picture, kind: 'alt', id: 's#1', scene: {} };
  Object.assign(languages, { rows: () => [row], list: () => [{ code: 'nl' }], say() {} });
  languages.importText('id,kind,nl\ns#1,alt,"Zaal  2"', 'words.csv');
  assert.equal(made.edits, 0);
  assert.equal(picture.translations.nl, 'Zaal  2');
});

test('Translations: an imported notes file keeps the formatting of the translation', () => {
  const said = [];
  const { languages, made } = setUp({ showToast() {}, askToConfirm: () => true });
  const notes = element('<p>Hello all</p><p>One</p>', BOLD), row = { element: notes, kind: 'notes', id: 's#1', scene: { getAttribute: () => 's' } };
  Object.assign(languages, { rows: () => [row], list: () => [{ code: 'nl' }], say: words => said.push(words), toText: (kind, html) => languages.noteLines(html).join('\n') });
  languages.readFile = () => ({ code: 'nl', entries: [{ id: 's#1', slide: 's', text: LINES.replace('\n', '\r\n') }] });
  languages.importText('x', 'x.csv');
  assert.equal(made.edits, 0);
  assert.equal(notes.translations.nl, BOLD);
  languages.readFile = () => ({ code: 'nl', entries: [{ id: 's#1', slide: 's', text: 'Salut à tous\r\nUn' }] });
  languages.importText('x', 'x.csv');
  assert.equal(notes.translations.nl, 'merged');
  assert.deepEqual(made.merged, [[BOLD, 'Salut à tous\nUn']]);
});

/** Opens the Translations window on stand-in elements; returns the grid (whose whenClosed closeDialog runs) and the window's box. */
function openStandIn() {
  const node = () => {
    const found = new Map(), self = { dataset: {}, addEventListener() {}, setAttribute() {}, appendChild() {}, querySelectorAll: () => [], contains: () => true };
    self.querySelector = selector => { if (!found.has(selector)) found.set(selector, node()); return found.get(selector); };
    return self;
  };
  const dialog = node(), made = setUp({ editorCanvas: { finishTyping() {} }, translationReview: { setUp() {} }, onDeviceAI: { usingLocal: () => false }, LANGUAGE_NAMES: {}, Option: class {}, MutationObserver: class { observe() {} } });
  made.context.editor.openDialog = () => dialog;
  Object.assign(made.languages, { render() {}, showAdd() {}, code: () => 'nl', list: () => [{ code: 'nl' }] });
  made.languages.openWindow();
  return { ...made, grid: dialog.querySelector('.editor-template-grid') };
}

test('Translations: Esc stores the words still being typed, once; an untouched field stores nothing', () => {
  const { languages, grid, document, made } = openStandIn();
  const title = element('Hello', 'Hallo');
  languages.rowList = [{ element: title, kind: 'title' }];
  languages.withTwins = row => [row];
  const field = { value: 'Hallo', dataset: { shown: 'Hallo' }, matches: () => true, closest: () => ({ dataset: { row: '0' } }) };
  document.activeElement = field;
  assert.equal(typeof grid.whenClosed, 'function');
  grid.whenClosed();
  assert.equal(made.edits, 0);
  field.value = 'Goedendag';
  grid.whenClosed();
  grid.whenClosed();
  assert.equal(made.edits, 1);
  assert.equal(title.translations.nl, 'Goedendag');
});

test('Translations: kbd, abbr, q and the like stay tags; scripts and event attributes still go', () => {
  const { languages } = setUp();
  for (const tag of ['kbd', 'abbr', 'cite', 'q', 'samp', 'var', 'del', 'ins', 'time', 'dfn', 'data', 'bdi', 'bdo']) {
    assert.equal(languages.fromText('text', 'Press <' + tag + '>E</' + tag + '> now'), 'Press <' + tag + '>E</' + tag + '> now');
  }
  assert.equal(languages.fromText('text', '<kbd onclick="x()">E</kbd><script>x()</script>'), '<kbd>E</kbd>');
  assert.equal(languages.fromText('text', 'x<y'), 'x&lt;y');
  assert.equal(languages.tagKey('a<wbr>b'), '');
});

test('Translations: a twin whose words, translation or state differ gets its own row again', () => {
  const { languages, context } = setUp();
  const first = element('Overview', 'Overzicht'), second = element('Overview', 'Overzicht');
  const rows = [{ element: first, kind: 'text', id: 'a#1' }, { element: second, kind: 'text', id: 'b#1' }];
  let drawn = 0;
  Object.assign(languages, { isOpen: () => true, rows: () => rows, list: () => [{ code: 'nl' }], render() { drawn++; }, renderProgress() {}, filterRows() {}, box: { querySelectorAll: () => [] } });
  languages.twinGroups = new Map([[first, [second]]]);
  languages.signature = languages.signatureOf(rows);
  languages.refresh();
  assert.equal(drawn, 0);
  second.translations.nl = 'Samenvatting';
  context.machineTranslation.job = {};
  languages.refresh();
  assert.equal(drawn, 0);   // (a run goes: looked at when it ends)
  context.machineTranslation.job = null;
  languages.refresh();
  assert.equal(drawn, 1);
  second.translations.nl = 'Overzicht';
  second.state = 'machine';
  languages.refresh();
  assert.equal(drawn, 2);
  assert.equal(languages.twinsOf(rows, 'nl').size, 0);
  second.state = 'done';
  assert.equal(languages.twinsOf(rows, 'nl').size, 1);
});
