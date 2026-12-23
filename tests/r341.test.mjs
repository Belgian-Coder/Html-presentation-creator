// Unit tests of round 341: the show pack's cue sheet in another language than the page shows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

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
