// Round 301 B (the first-time user's journey): the pure helpers. The browser flow is ui_flows part r301b (tests/ui_flows_r301b.mjs).
//   unshownWork: why this tab would not present the work the editor holds; readyQuote and readyNotesMissing: what Ready to present names;
//   iconWordHit and iconTries: the icon library's whole-word matches and the words to try; paceShown: no "ahead" in the first seconds; animationBaseName.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo } from './helpers.mjs';

const r = load([['unshownWork', '17-editor-draft-strip.js'], ['readyQuote', '20e-editor-ready.js'], ['readyNotesMissing', '20e-editor-ready.js'], ['ICON_SYNONYMS', '19b-icon-library.js'],
  ['iconWordHit', '19b-icon-library.js'], ['iconTries', '19b-icon-library.js'], ['iconPrefixHit', '19b-icon-library.js'], ['paceShown', '10b-presenter-view.js'], ['animationBaseName', '18-editor-canvas.js']]);

test('unshownWork: the page asks only while it holds the example and the talk is not this file; unsaved edits of a file present at once', () => {
  assert.equal(r.unshownWork({ model: false, bound: '', fresh: '' }), '', 'no work loaded: the page is the file');
  assert.equal(r.unshownWork({ model: true, bound: '', fresh: '' }), '', 'a normal file, saved or with unsaved edits (the draft strip covers them): presented at once');
  assert.equal(r.unshownWork({ model: true, bound: '', fresh: 'why-bees-matter.html' }), 'fresh');
  assert.equal(r.unshownWork({ model: true, bound: 'why-bees-matter.html', fresh: '' }), 'elsewhere', 'saved into its own file: this tab keeps the example');
  assert.equal(r.unshownWork({ model: true, bound: 'why-bees-matter.html', fresh: 'why-bees-matter.html' }), 'elsewhere');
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

test('iconPrefixHit: a word on its way to an icon name part ("cal" for calendar) is no miss; "bee" in no name part start is', () => {
  assert.equal(r.iconPrefixHit('calendar-days calendar days date', 'cal'), true);
  assert.equal(r.iconPrefixHit('calendar-days calendar days date', 'days'), true);
  assert.equal(r.iconPrefixHit('calendar-days calendar days date', 'ays'), false, 'inside a word is no prefix');
  assert.equal(r.iconPrefixHit('flower plant', 'bee'), false);
});

test('paceShown: "ahead" is said only once the talk has run a while', () => {
  assert.equal(r.paceShown('ahead', 4000, 30000), 'on-time');
  assert.equal(r.paceShown('ahead', 31000, 30000), 'ahead');
  assert.equal(r.paceShown('behind', 4000, 30000), 'behind');
  assert.equal(r.paceShown('on-time', 4000, 30000), 'on-time');
});

test('animationBaseName: the canvas mark names an animation without its preset mark or the editor\'s own copy suffix; real digits stay', () => {
  const known = name => ['bounce-in', 'rise', 'spin', 'bounce'].includes(name);
  assert.equal(r.animationBaseName('preset:bounce-in', known), 'bounce-in');
  assert.equal(r.animationBaseName('rise-2', known), 'rise');
  assert.equal(r.animationBaseName('bounce-in-copy', known), 'bounce-in');
  assert.equal(r.animationBaseName('bounce-in-copy-3', known), 'bounce-in');
  assert.equal(r.animationBaseName('bounce-in-copy-2-2', known), 'bounce-in');
  assert.equal(r.animationBaseName('spin-360', known), 'spin-360', 'a real number in the name is no copy suffix');
  assert.equal(r.animationBaseName('step-2', known), 'step-2', 'no animation "step": its own name');
  assert.equal(r.animationBaseName('rise-2'), 'rise-2');
  assert.equal(r.animationBaseName('bounce', known), 'bounce');
  assert.equal(r.animationBaseName(null), '');
});

test('the texts: the guard, the new talk path, the share button and the presenter clock are in the interface texts, English', () => {
  const texts = readRepo('src/data/ui-texts.html');
  ['guard.fresh', 'guard.elsewhere', 'editor.draftStripElsewhere', 'editor.newHereDemo', 'editor.newHowIntroDemo', 'editor.newHereDoneFresh', 'editor.animHint', 'ready.undoButton',
    'ready.noNotes', 'editor.iconMissTry', 'share.audience.save', 'presenter.startTooltip', 'cmd.rehearseHint'].forEach(key => assert.match(texts, new RegExp('"' + key.replace('.', '\\.') + '": "')));
  assert.match(texts, /"editor\.savedViewCopy": "Saved \{file\} \(\{size\}\)/);
});

test('P, F5, F and the bar buttons share one guard: when the editor asks, presenting waits for the answer; already presenting never asks', () => {
  const log = [];
  const stubs = { sync: { isAudience: false }, demoMode: {}, document: { fullscreenElement: null }, isBlank: () => false, isWhite: () => false, setBlank() {}, updatePresenterView() {}, holdAudience() {},
    toggleFullscreen: () => log.push('fullscreen'), hasPresenterView: () => true, openPresenterView: () => log.push('presenter'), hasEditor: () => true, presenter: { panel: null },
    editor: { open() {}, askBeforePresenting: kind => { log.push('asked ' + kind); return true; } }, settingsPanel: { open() {} } };
  const pieces = ['KEYS', 'isKey', 'commandKey', 'presentGuarded', 'fullscreenGuarded', 'presenterGuarded'];
  const asking = load(pieces, stubs);
  const run = (context, key) => context.commandKey({ key, code: key === 'F5' ? 'F5' : '', shiftKey: false, repeat: false, preventDefault() {} });
  run(asking, 'p'); run(asking, 'F5'); asking.fullscreenGuarded(); asking.presenterGuarded();
  asking.presentGuarded(() => log.push('rehearse'), 'rehearse');
  assert.deepEqual(log, ['asked present', 'asked present', 'asked present', 'asked present', 'asked rehearse']);
  stubs.editor.askBeforePresenting = () => false;
  const free = load(pieces, stubs);
  run(free, 'p'); free.fullscreenGuarded();
  assert.deepEqual(log.slice(5), ['presenter', 'fullscreen']);
  stubs.editor.askBeforePresenting = () => { log.push('asked'); return true; };
  stubs.presenter.panel = {};
  stubs.document.fullscreenElement = {};
  const presenting = load(pieces, stubs);
  run(presenting, 'p'); presenting.fullscreenGuarded();
  assert.deepEqual(log.slice(7), ['presenter', 'fullscreen'], 'the presenter view open, full screen on: closing them never asks');
  stubs.presenter.panel = null; stubs.document.fullscreenElement = null; stubs.hasEditor = () => false;
  const viewer = load(pieces, stubs);
  run(viewer, 'p');
  assert.deepEqual(log.slice(9), ['presenter'], 'a copy without the editor never names it');
});
