// Unit tests of round 341: the show pack's cue sheet in another language than the page shows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const asideOf = html => parseDocument('<aside>' + html + '</aside>').querySelector('aside');

const languages = { code: '', originalCode: 'en', list: () => [{ code: 'nl' }, { code: 'fr' }] };

test('production cues of a file made in French take the French words and the French colon, though the page shows the original', () => {
  const { productionCues } = load(['productionCues'], { deckLanguages: languages, shownLanguage: { as: 'fr' } });
  const cue = productionCues.parse('Sound: soft music | fr = Son: musique')[0];
  assert.equal(productionCues.label(cue), 'Son\u202f: musique');
});

test('the cue sheet of the show pack is written in the language the editor shows, the click cues from the translated slide', () => {
  const made = [];
  let how;
  const { editorShowPack } = load(['editorShowPack'], {
    editorLanguages: { code: () => 'fr', originalCode: () => 'en', bakedScene: scene => scene + ' (fr)' },
    asLanguage: (code, work) => { made.push(code); return work(); },
    cueRowsOf: (talk, source) => { how = source; throw new Error('enough'); }, stepCues: scene => [scene], formatMinutesSeconds: String, ui: key => key, escapeHtml: text => text, slideWordsHtml: text => text
  });
  editorShowPack.slideLists = () => ({ talk: [], backups: [] });
  editorShowPack.titleIn = () => '';
  assert.throws(() => editorShowPack.cueSheet({}, 0), /enough/);
  assert.deepEqual(made, ['fr']);
  assert.deepEqual(plain(how.clicks('slide')), ['slide (fr)']);
});

test('a file made in French writes its computed numbers with a comma, though the page shows English', () => {
  const stubs = { document: { documentElement: { lang: 'en' }, getElementById: () => ({ getAttribute: () => null }) }, shownLanguage: { as: 'fr' } };
  const { numberLanguage, documentDecimalMark } = load(['documentDecimalMark', 'writtenDecimalSign', 'numberLanguage'], stubs);
  assert.equal(numberLanguage(), 'fr');
  assert.equal(documentDecimalMark(), ',');
});

test('print pages and the reading view keep the written language for words without a translation', () => {
  const print = readFileSync(new URL('../src/js/10-stills-print.js', import.meta.url), 'utf8');
  assert.match(print, /pages\.lang = stage\.getAttribute\('lang'\)/);
  assert.match(print, /notes\.lang = aside\.getAttribute\('lang'\)/);
  assert.match(readFileSync(new URL('../src/js/16c-reading-view.js', import.meta.url), 'utf8'), /page\.setAttribute\('lang', stage\.getAttribute\('lang'\) \|\|/);
});

test('numbers are read in the written language while a file is made in another one', () => {
  const stubs = { document: { documentElement: { lang: 'en' }, getElementById: () => ({ getAttribute: () => null }) }, shownLanguage: { as: 'fr' } };
  const { writtenLanguage, writtenDecimalSign } = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage'], stubs);
  assert.equal(writtenLanguage(), 'en');
  assert.equal(writtenDecimalSign('1,200'), '', 'a thousands mark, not a decimal one');
});

test('a copy saved in one language keeps a lower third a lower third, and a cue its kind', () => {
  const { productionCues } = load(['productionCues'], { deckLanguages: languages });
  assert.equal(productionCues.bake('Lower third: Anna / Lead | fr = Anna / Direction | at click 2', 'fr'), 'Lower third: Anna / Direction | at click 2');
  assert.equal(productionCues.bake('Overlay: Anna | fr = Bandeau: Anna', 'fr'), 'Overlay: Anna');
  assert.equal(productionCues.bake('Sound: soft | fr = Son: doux', 'fr'), 'Son: doux');
  assert.equal(productionCues.bake('Sound: soft | fr = doux', 'fr'), 'Sound: doux');
});

test('cue sheet notes without a translation are marked with the written language, and the print launcher opens the pack language', () => {
  let how;
  const { editorShowPack } = load(['editorShowPack', 'NOTE_LINE_TAGS', 'NOTE_BOX_TAGS', 'isNoteBlock', 'holdsNoteBlock', 'wrapLooseNoteWords', 'noteLineNodes', 'noteLinesOfNotes'], {
    editorLanguages: { code: () => 'fr', originalCode: () => 'en', bakedScene: scene => scene }, deckLanguages: { translationOf: () => null }, asLanguage: (code, work) => work(),
    cueRowsOf: (talk, source) => { how = source; throw new Error('enough'); }, ui: key => key, escapeHtml: text => text, slideWordsHtml: text => '<span lang="fr">' + text + '</span>', formatMinutesSeconds: String, editorTitle: () => 'Talk'
  });
  editorShowPack.slideLists = () => ({ talk: [], backups: [] });
  editorShowPack.titleIn = () => '';
  assert.throws(() => editorShowPack.cueSheet({}, 0), /enough/);
  editorShowPack.notesIn = () => asideOf('Say hello');
  const html = how.notes({ querySelector: () => ({}) });
  assert.match(html, /^<div lang="en"><p>Say hello<\/p><\/div>$/);
  assert.match(editorShowPack.printLauncher('talk-audience.html'), /talk-audience\.html\?lang=fr#print-pdf/);
});

test('the presenter cue sheet marks notes without a translation with the written language', () => {
  const { writtenNotes } = load(['writtenNotes'], { deckLanguages: { code: 'fr', originalCode: 'en' }, escapeHtml: text => text });
  assert.equal(writtenNotes({ querySelector: () => ({ getAttribute: () => null }) }, '<p>Hi</p>'), '<div lang="en"><p>Hi</p></div>');
  assert.equal(writtenNotes({ querySelector: () => ({ getAttribute: () => 'fr' }) }, '<p>Salut</p>'), '<p>Salut</p>');
});
