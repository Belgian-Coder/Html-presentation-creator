// Round 304 B: every output holds All slides or one talk version (outputScope, src/js/20e-editor-output-scope.js): the choice it starts on, the scope serialize
// narrows a copy with, the names of the files, and narrowToSlides writing a version's own times before COPY_POLICY runs (the rest: tests/ui_flows_r304b.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const scene = (name, attributes = {}) => ({ getAttribute: key => (key === 'data-name' ? name : key in attributes ? attributes[key] : null), hasAttribute: key => key in attributes });
const SLIDES = [scene('a'), scene('b'), scene('c'), scene('x', { 'data-backup': '' })];
const ROUTES = [{ id: 'v-short', name: 'Five minutes', slides: ['c', 'a'], times: { a: 40 } }, { id: 'v-long', name: 'Long talk', slides: ['a', 'b', 'c'] }];

/** outputScope with a deck of SLIDES and ROUTES; `active`: what editorTalkView.active holds (the version the editor works in; undefined or null: none). */
function scopeWith(active, options = {}) {
  const routes = options.routes || ROUTES;
  const editorRoutes = { routes: () => routes, talkScenes: () => SLIDES.filter(item => !item.hasAttribute('data-backup')), playedOf: route => route.slides.map(name => SLIDES.find(item => item.getAttribute('data-name') === name)), secondsOf: () => 60 };
  const editorTalkView = { active: active || '', sizeText: () => '', route() { const route = this.active ? routes.find(one => one.id === this.active) || null : null; if (!route) this.active = ''; return route; } };
  const exportScope = { scenesFor(choice, backups) {
    const route = choice === '' ? null : routes[Number(choice)];
    const talk = route ? route.slides.map(name => SLIDES.find(item => item.getAttribute('data-name') === name)) : SLIDES.filter(item => !item.hasAttribute('data-backup'));
    return talk.concat(backups ? SLIDES.filter(item => item.hasAttribute('data-backup')) : []);
  } };
  const context = load(['fileStem', 'outputStem', 'exportStem', 'outputScope'], { editorRoutes, editorTalkView, exportScope, editor: { modelScenes: () => SLIDES }, deckStem: () => 'Quarter-report', showToast: options.showToast, ui: key => key, escapeHtml: text => text, formatMinutesSeconds: String });
  context.outputScope.view = editorTalkView;   // (the test's handle on the stub: switch the version the editor works in)
  return context.outputScope;
}

test('outputScope: without editorTalkView.active (or with All slides) every output holds All slides with the backup slides: the file as it is', () => {
  for (const active of [undefined, '', null]) {
    const scope = scopeWith(active), picked = scope.current();
    assert.deepEqual(plain(scope.choice()), { choice: '', backups: true });
    assert.equal(picked.route, null);
    assert.equal(picked.whole, true);
    assert.deepEqual(plain(picked.names), ['a', 'b', 'c', 'x']);
    assert.equal(scope.serializeScope(picked), null, 'the whole file is never narrowed');
    assert.deepEqual(plain(scope.previewOptions(picked)), { scope: null, stem: 'Quarter-report' });
  }
});

test('outputScope: the version the editor works in is the default: its slides in its order, no backup slides, its times and its name in the file names', () => {
  const scope = scopeWith('v-short'), picked = scope.current();
  assert.deepEqual(plain(scope.choice()), { choice: '0', backups: false });
  assert.equal(picked.route.id, 'v-short');
  assert.deepEqual(plain(picked.names), ['c', 'a']);
  assert.deepEqual(plain(scope.serializeScope(picked)), { names: ['c', 'a'], version: true, label: 'five-minutes', times: { a: 40 } });
  assert.equal(scope.previewOptions(picked).stem, 'Quarter-report-five-minutes', 'a print, a video or a take names its files and PDF title after the version');
  scope.view.active = 'v-long';
  assert.equal(scope.current().route.id, 'v-long', 'a switch in the editor\'s version switcher moves the default with it');
  assert.equal(scopeWith('v-gone').current().route, null, 'a version that is gone: All slides');
});

test('outputScope: Share and export\'s bar wins while the editor stays in the same version; a card runs with its choice; All slides without backups is narrowed', () => {
  const scope = scopeWith('v-short');
  scope.bar = { choice: '', backups: false, active: 'v-short' };
  const picked = scope.current();
  assert.equal(picked.route, null);
  assert.equal(picked.whole, false);
  assert.deepEqual(plain(scope.serializeScope(picked)), { names: ['a', 'b', 'c'], version: false, label: '', times: null });
  scope.bar.active = 'v-long';
  assert.equal(scope.current().route.id, 'v-short', 'the bar of another version of the editor is forgotten');
  let seen = null;
  scope.run({ choice: '1', backups: true }, () => { seen = scope.current(); });
  assert.equal(seen.route.id, 'v-long');
  assert.deepEqual(plain(seen.names), ['a', 'b', 'c', 'x']);
  assert.equal(scope.forced, null, 'the card\'s choice lasts only while its command starts');
  assert.equal(scope.hasVersions(), true);
  assert.equal(scopeWith(undefined, { routes: [] }).barHtml(), '', 'no versions: no bar');
});

test('outputScope: a deleted output version falls back to All slides and keeps the backup choice', () => {
  const routes = [...ROUTES], toasts = [];
  const scope = scopeWith('', { routes, showToast: text => toasts.push(text) });
  scope.bar = { choice: 'v-short', backups: false, active: '' };
  assert.deepEqual(plain(scope.current().names), ['c', 'a']);
  routes.shift();
  assert.deepEqual(plain(scope.current().names), ['a', 'b', 'c']);
  assert.equal(scope.current().whole, false);
  assert.deepEqual(toasts, ['output.gone']);
});

test('outputScope: deleting the last version keeps the backup slides left out, and the bar stays to include them', () => {
  const routes = [ROUTES[0]];
  const scope = scopeWith('', { routes, showToast() {} });
  scope.bar = { choice: 'v-short', backups: false, active: '' };
  routes.shift();
  const picked = scope.current();
  assert.equal(picked.whole, false);
  assert.deepEqual(plain(scope.serializeScope(picked).names), ['a', 'b', 'c']);
  assert.match(scope.barHtml(), /class="share-scope-backups-box">/);
});

test('outputScope: a version the bar only showed as the default keeps the backup slides left out after it is deleted', () => {
  const routes = [ROUTES[0]];
  const scope = scopeWith('v-short', { routes, showToast() {} });
  assert.match(scope.barHtml(), /class="share-scope-backups-box">/);
  routes.pop();
  assert.match(scope.barHtml(), /class="share-scope-backups-box">/);
  assert.deepEqual(plain(scope.serializeScope(scope.current()).names), ['a', 'b', 'c']);
});

test('B196: outputScope.fieldPicked keeps the backup checkbox choice while the version matches, and uses the default when switched', () => {
  const box = value => ({ querySelector: query => (query === '.output-version' ? { value } : null) });
  const scope = scopeWith('');

  scope.bar = { choice: '', backups: false, active: '' };
  const allNoBackups = scope.fieldPicked(box(''));
  assert.equal(allNoBackups.backups, false);
  assert.deepEqual(plain(allNoBackups.names), ['a', 'b', 'c']);
  assert.equal(allNoBackups.whole, false);
  assert.equal(scope.fieldPicked(box('0')).backups, false, 'switching from All slides to a version drops backups');
  assert.deepEqual(plain(scope.fieldPicked(box('0')).names), ['c', 'a']);

  scope.bar = { choice: 'v-short', backups: true, active: '' };
  const versionWithBackups = scope.fieldPicked(box('0'));
  assert.equal(versionWithBackups.backups, true);
  assert.deepEqual(plain(versionWithBackups.names), ['c', 'a', 'x']);
  assert.equal(scope.fieldPicked(box('')).backups, true, 'switching from a version to All slides includes backups');
  assert.deepEqual(plain(scope.fieldPicked(box('')).names), ['a', 'b', 'c', 'x']);

  scope.bar = { choice: '', backups: false, active: '' };
  assert.deepEqual(plain(scope.fieldPicked({ querySelector: () => null }).names), ['a', 'b', 'c'], 'no version field: uses current()');
});

test('output names: exportStem adds the version\'s name, and nothing for All slides', () => {
  const context = load(['fileSlug', 'fileStem', 'outputStem', 'exportStem'], { deckStem: () => 'Talk' });
  assert.equal(context.exportStem(null), 'Talk');
  assert.equal(context.exportStem({ name: '10 minute version' }), 'Talk-10-minute-version');
  assert.equal(context.exportStem(null) + '-with-notes.html', 'Talk-with-notes.html');
  assert.equal(context.exportStem({ name: 'Q&A' }) + '-narrated.html', 'Talk-q-a-narrated.html');
});

const FIXTURE = `
<div id="deck" data-routes='[{"id":"v-short","name":"Short","slides":["c","a"],"times":{"a":40}}]'>
  <div id="stage">
    <section class="scene" data-name="a" data-estimate="90"><h1>A</h1><aside class="speaker-notes"><p>One</p></aside></section>
    <section class="scene" data-name="b" data-estimate="60"><h1>B</h1></section>
    <section class="scene" data-name="c" data-estimate="30"><h1>C</h1></section>
  </div>
</div>`;
const copyPieces = load(['parseJsonOr', 'slideBannerOf', 'placeSlide', 'speakers', 'keepSpeakers', 'narrowToSlides'], { Node: { TEXT_NODE: 3, COMMENT_NODE: 8 }, remapSlideRefs: () => [] });
const policy = load([...DATA_BLOCK_PIECES, 'COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'isEmptyData', 'applyCopyPolicy'], { parseJsonOr: copyPieces.parseJsonOr, rehearsalAudio: { keptNamesOf: () => [] } });
const estimates = doc => Object.fromEntries(doc.querySelectorAll('section.scene').map(item => [item.getAttribute('data-name'), item.getAttribute('data-estimate')]));

test('a scoped editable copy keeps inherited roles and omits other speakers', () => {
  const { narrowToSlides } = copyPieces;
  const doc = parseDocument(FIXTURE), deck = doc.getElementById('deck');
  deck.setAttribute('data-speaker-roles', JSON.stringify({ Alex: 'Host', Pat: 'Private adviser' }));
  doc.querySelector('[data-name="a"]').setAttribute('data-speaker', 'Alex');
  doc.querySelector('[data-name="c"]').setAttribute('data-speaker', 'Pat');
  const backup = doc.cloneNode(true);
  backup.querySelector('[data-name="b"]').setAttribute('data-backup', '');
  narrowToSlides(backup, ['b'], false);
  assert.equal(backup.getElementById('deck').hasAttribute('data-speaker-roles'), false);
  narrowToSlides(doc, ['b'], true);
  assert.equal(doc.querySelector('[data-name="b"]').getAttribute('data-speaker'), 'Alex');
  assert.deepEqual(JSON.parse(deck.getAttribute('data-speaker-roles')), { Alex: 'Host' });
  assert.doesNotMatch(doc.outerHTML, /Pat|Private adviser/);
});

test('narrowToSlides: a version\'s own times go into its slides\' data-estimate, in its order, and its list of versions goes', () => {
  const doc = parseDocument(FIXTURE);
  copyPieces.narrowToSlides(doc, ['c', 'a'], true, { a: 40, b: 5 });
  assert.deepEqual(doc.querySelectorAll('section.scene').map(item => item.getAttribute('data-name')), ['c', 'a'], 'the version\'s order');
  assert.deepEqual(estimates(doc), { c: '30', a: '40' }, 'a slide without its own time in the version keeps the slide\'s');
  assert.equal(doc.getElementById('deck').getAttribute('data-routes'), null);
  const plainCopy = parseDocument(FIXTURE);
  copyPieces.narrowToSlides(plainCopy, ['a', 'b'], false);
  assert.deepEqual(estimates(plainCopy), { a: '90', b: '60' }, 'no times: the slides keep theirs');
});

test('narrowToSlides then COPY_POLICY: the times stay private where they were (no audience or review copy has them; a narrated or show pack copy plans with them)', () => {
  const made = options => { const doc = parseDocument(FIXTURE); copyPieces.narrowToSlides(doc, ['c', 'a'], true, { a: 40 }); policy.applyCopyPolicy(doc, policy.copyDestinations(options)); return estimates(doc); };
  assert.deepEqual(made({ withoutEditor: true, withoutPresenter: true, withoutNotes: true }), { c: null, a: null }, 'slides only');
  assert.deepEqual(made({ review: true }), { c: null, a: null }, 'review');
  assert.deepEqual(made({ narrated: true }), { c: '30', a: '40' }, 'narrated');
  assert.deepEqual(made({ withoutEditor: true, showPack: true }), { c: '30', a: '40' }, 'show pack talk copy');
});

test('round 336: a copy of some slides keeps no transcript, recording, time or optional chapter of the slides that leave', () => {
  const page = () => parseDocument('<div id="deck" data-transcripts="[1]" data-rehearsal-audio="[2]" data-optional-chapters=\'["a","b"]\' data-routes=\'[{"id":"x","name":"X","slides":["a","b"],"times":{"a":5,"b":9}}]\'><div id="stage"><section class="scene" data-name="a"></section><section class="scene" data-name="b"></section></div></div>');
  const some = page(), all = page();
  copyPieces.narrowToSlides(some, ['a'], false);
  const deck = some.getElementById('deck');
  assert.deepEqual([deck.hasAttribute('data-transcripts'), deck.hasAttribute('data-rehearsal-audio'), deck.getAttribute('data-optional-chapters')], [false, false, '["a"]']);
  assert.deepEqual(JSON.parse(deck.getAttribute('data-routes'))[0], { id: 'x', name: 'X', slides: ['a'], times: { a: 5 } });
  copyPieces.narrowToSlides(all, ['b', 'a'], false);
  assert.equal(all.getElementById('deck').getAttribute('data-transcripts'), '[1]', 'every slide stays: so does what was said');
});

test('narrowToSlides: a damaged version entry in the file does not stop the copy, and is left out', () => {
  const doc = parseDocument(FIXTURE);
  doc.getElementById('deck').setAttribute('data-routes', JSON.stringify([null, { id: 'bad' }, { id: 'v-ok', name: 'Ok', slides: ['a', 'x'] }]));
  copyPieces.narrowToSlides(doc, ['a', 'b'], false);
  assert.deepEqual(JSON.parse(doc.getElementById('deck').getAttribute('data-routes')), [{ id: 'v-ok', name: 'Ok', slides: ['a'] }]);
});

test('the pictures behind "+N more" are scaled when they show', () => {
  const scaled = [], rows = Array.from({ length: 8 }, () => ({ hidden: false }));
  const make = () => ({ style: {}, listeners: {}, appendChild() {}, setAttribute() {}, addEventListener(type, run) { this.listeners[type] = run; } });
  const made = [];
  const { collapseList } = load(['collapseList'], { document: { createElement: () => { const node = make(); made.push(node); return node; } }, ui: key => key, scaleThumbnailsNow: list => scaled.push(list.length) });
  collapseList({ children: rows, dataset: {}, classList: { toggle() {} }, appendChild() {} }, 6, 8);
  assert.deepEqual([scaled.length, rows.filter(row => row.hidden).length], [0, 2]);
  made[1].listeners.click();
  assert.deepEqual([scaled, rows.filter(row => row.hidden).length], [[8], 0]);
});
