// Round 301 B (the first-time user's journey): the pure helpers. The browser flow is ui_flows part r301b (tests/ui_flows_r301b.mjs).
//   unshownWork: why this tab would not present the work the editor holds; readyQuote and readyNotesMissing: what Ready to present names;
//   iconWordHit and iconTries: the icon library's whole-word matches and the words to try; paceShown: no "ahead" in the first seconds; animationBaseName.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo } from './helpers.mjs';

const r = load([['unshownWork', '17-editor-draft-strip.js'], ['readyQuote', '20e-editor-ready.js'], ['readyNotesMissing', '20e-editor-ready.js'], ['ICON_SYNONYMS', '19b-icon-library.js'],
  ['iconWordHit', '19b-icon-library.js'], ['iconTries', '19b-icon-library.js'], ['paceShown', '10b-presenter-view.js'], ['animationBaseName', '18-editor-canvas.js']]);

test('unshownWork: the page presents the work only when nothing is unsaved and the talk lives in this file', () => {
  assert.equal(r.unshownWork({ model: false, dirty: true, bound: '', fresh: '' }), '', 'no work loaded: the page is the file');
  assert.equal(r.unshownWork({ model: true, dirty: false, bound: '', fresh: '' }), '');
  assert.equal(r.unshownWork({ model: true, dirty: true, bound: '', fresh: '' }), 'unsaved');
  assert.equal(r.unshownWork({ model: true, dirty: true, bound: '', fresh: 'why-bees-matter.html' }), 'fresh');
  assert.equal(r.unshownWork({ model: true, dirty: false, bound: 'why-bees-matter.html', fresh: '' }), 'elsewhere', 'saved into its own file: this tab keeps the example');
  assert.equal(r.unshownWork({ model: true, dirty: true, bound: 'why-bees-matter.html', fresh: '' }), 'elsewhere');
});

test('readyQuote and readyNotesMissing: Ready to present names each removed text and the slides without notes', () => {
  assert.equal(r.readyQuote('Growth'), '“Growth”');
  assert.equal(r.readyQuote('  a   b '), '“a b”');
  assert.equal(r.readyQuote('x'.repeat(60), 10), '“' + 'x'.repeat(9) + '…”');
  assert.equal(r.readyNotesMissing([true, true]), null);
  assert.deepEqual(plain(r.readyNotesMissing([true, true, false, false, true])), { count: 2, numbers: '3, 4' });
  assert.deepEqual(plain(r.readyNotesMissing([false, false, false], 2)), { count: 3, numbers: '1, 2, …' });
});

test('iconWordHit and iconTries: "bee" is no "beef", and the words to try are ones the library has', () => {
  assert.equal(r.iconWordHit('beef meat food', 'bee'), false);
  assert.equal(r.iconWordHit('bug insect', 'bug'), true);
  assert.equal(r.iconWordHit('flower-2 flower plant', 'flower'), true);
  assert.equal(r.iconWordHit('flower plant', 'flowers'), true, 'a plural finds its word');
  assert.equal(r.iconWordHit('user person', 'users'), true);
  assert.deepEqual(plain(r.iconTries(['bee'], word => word !== 'sprout')), ['bug', 'flower']);
  assert.deepEqual(plain(r.iconTries(['teamwork'], () => true)), []);
  assert.ok(r.iconTries(['bee', 'farm', 'team', 'success'], () => true).length <= 4);
  Object.values(r.ICON_SYNONYMS).forEach(list => assert.ok(Array.isArray(list) && list.length));
});

test('paceShown: "ahead" is said only once the talk has run a while', () => {
  assert.equal(r.paceShown('ahead', 4000, 30000), 'on-time');
  assert.equal(r.paceShown('ahead', 31000, 30000), 'ahead');
  assert.equal(r.paceShown('behind', 4000, 30000), 'behind');
  assert.equal(r.paceShown('on-time', 4000, 30000), 'on-time');
});

test('animationBaseName: the canvas mark names an animation without its preset mark or copy number', () => {
  assert.equal(r.animationBaseName('preset:bounce-in'), 'bounce-in');
  assert.equal(r.animationBaseName('rise-2'), 'rise');
  assert.equal(r.animationBaseName('bounce'), 'bounce');
  assert.equal(r.animationBaseName(null), '');
});

test('the texts: the guard, the new talk path, the share button and the presenter clock are in the interface texts, English', () => {
  const texts = readRepo('src/data/ui-texts.html');
  ['guard.unsaved', 'guard.fresh', 'guard.elsewhere', 'editor.draftStripElsewhere', 'editor.newHereDemo', 'editor.newHowIntroDemo', 'editor.newHereDoneFresh', 'editor.animHint', 'ready.undoButton',
    'ready.noNotes', 'editor.iconMissTry', 'share.audience.save', 'presenter.startTooltip', 'cmd.rehearseHint'].forEach(key => assert.match(texts, new RegExp('"' + key.replace('.', '\\.') + '": "')));
  assert.match(texts, /"editor\.savedViewCopy": "Saved \{file\} \(\{size\}\)/);
});

test('P and F5 on the page ask the editor first: when it asks, the presenter view and full screen wait for the answer', () => {
  const log = [];
  const stubs = { sync: { isAudience: false }, document: { fullscreenElement: null }, isBlank: () => false, isWhite: () => false, setBlank() {}, updatePresenterView() {}, holdAudience() {},
    toggleFullscreen: () => log.push('fullscreen'), hasPresenterView: () => true, openPresenterView: () => log.push('presenter'), hasEditor: () => true, presenter: { panel: null },
    editor: { open() {}, askBeforePresenting: kind => { log.push('asked ' + kind); return true; } }, settingsPanel: { open() {} } };
  const { commandKey } = load(['KEYS', 'isKey', 'commandKey'], stubs);
  const run = key => commandKey({ key, code: key === 'F5' ? 'F5' : '', shiftKey: false, repeat: false, preventDefault() {} });
  run('p'); run('F5');
  assert.deepEqual(log, ['asked present', 'asked present']);
  stubs.editor.askBeforePresenting = () => false;
  const free = load(['KEYS', 'isKey', 'commandKey'], stubs);
  free.commandKey({ key: 'p', code: '', shiftKey: false, repeat: false, preventDefault() {} });
  assert.deepEqual(log.slice(2), ['presenter']);
});
