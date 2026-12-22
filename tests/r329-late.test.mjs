// Round 14 review: a correction of the line still being heard stays; an empty number cell keeps its place in Edit data; a rename of a second row of the same name moves no link.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub, until } from './helpers.mjs';

/** The transcript keeper with a store in memory, listening, with translators into `codes`. */
function keeper(codes = []) {
  const translator = code => ({ translator: { translate: async words => code + ':' + words } });
  const { transcriptKeeper } = load(['transcriptKeeper'], { captionTranslation: { ready: () => codes, item: translator }, liveCaptions: { hidesFillers: () => false, language: () => 'en' }, withoutFillers: text => text });
  const rows = new Map();
  Object.assign(transcriptKeeper, {
    amending: Promise.resolve(), line: null, render() {}, tick() {}, place: () => ({ name: 'one', step: 0 }),
    session: { id: 'tx', at: Date.now(), lang: 'en', title: '', seq: 0, ms: 0, marks: [], writes: Promise.resolve(), ready: true },
    async ask(mode, make, store) {
      let value;
      make({ get: ([id, seq]) => { value = rows.get(seq); }, put: row => { if (store === 'lines') rows.set(row.seq, JSON.parse(JSON.stringify(row))); } });
      return { value: value && JSON.parse(JSON.stringify(value)) };
    },
  });
  const item = { id: 'tx', lang: 'en', browser: true };
  const settle = async () => { await transcriptKeeper.session.writes; await transcriptKeeper.amending; };
  const window = () => [...rows.values()].map(row => JSON.parse(JSON.stringify(row)));
  return { transcriptKeeper, rows, item, settle, window };
}

test('transcript: a correction of the line still being heard stays when the line ends, and later words make a new line', async () => {
  const { transcriptKeeper, rows, item, settle, window } = keeper();
  transcriptKeeper.heard('we sell boats', '');
  await settle();
  const shown = window();
  transcriptKeeper.heard('every day', 'and');
  await transcriptKeeper.editLine(item, shown, 0, 'en', 'we sell goats');
  transcriptKeeper.heard('and night', '');
  await transcriptKeeper.cut();
  await settle();
  assert.deepEqual([...rows.values()].map(row => row.text), ['we sell goats', 'every day and night']);
});

test('transcript: a corrected translation of the line still being heard stays, the other languages are still made', async () => {
  const { transcriptKeeper, rows, item, settle, window } = keeper(['nl', 'fr']);
  transcriptKeeper.heard('good morning', '');
  await settle();
  await transcriptKeeper.editLine(item, window(), 0, 'nl', 'goedemorgen');
  await transcriptKeeper.cut();
  await until(() => rows.get(0).tr.fr);
  await settle();
  assert.deepEqual(plain([rows.get(0).text, rows.get(0).tr, rows.size]), ['good morning', { nl: 'goedemorgen', fr: 'fr:good morning' }, 1]);
});

const { commaPieces } = load([['commaPieces', '07-fx-analysis.js']]);
/** editorGrid's reading and writing of one row of a chart list. */
function grid() {
  const stubs = { commaPieces, chartRowParse: load(['chartRowParse']).chartRowParse, dataRealMinus: text => text, ...pageStub() };
  const context = load([['split', '19c-grid.js'], ['join', '19c-grid.js']], stubs);
  return { split: context.split, join: context.join };
}

test('Edit data: an empty number between two marks keeps its place, as the slide reads it', () => {
  const editor = grid(), spec = { mode: 'values', flag: '*' };
  const round = line => editor.join(editor.split(line, spec), spec);
  assert.deepEqual(plain(editor.split('A: 5; ; 8', spec).cells), ['A', '5', '', '8']);
  assert.deepEqual(plain(editor.split('A: , 8, 3', spec).cells), ['A', '', '8', '3']);
  assert.equal(round('A: 5; ; 8'), 'A: 5, , 8');
  assert.equal(round('A: 5, , 8'), 'A: 5, , 8');
  assert.equal(round('A: 30 · 28 · 31'), 'A: 30, 28, 31');
  assert.equal(round('*A: 5, 7, 8'), '*A: 5, 7, 8');
  assert.equal(round('A: 5 7;'), 'A: 5 7');
});

test('data tables: renaming the second row of a name moves no link; renaming the first does', () => {
  const { diffRenames } = load([['diffRenames', '19c-tables-changes.js']]);
  const old = { columns: ['Region', 'Q1'], rows: [['North', '1'], ['North', '2']] };
  assert.deepEqual(plain(diffRenames(old, { columns: old.columns, rows: [['North', '1'], ['South', '2']] })), {});
  assert.deepEqual(plain(diffRenames(old, { columns: old.columns, rows: [['East', '1'], ['North', '2']] })), { rowRenames: { North: 'East' } });
});
