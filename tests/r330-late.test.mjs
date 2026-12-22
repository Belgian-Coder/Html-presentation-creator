// Round 15 review: emptied translations, a corrected live line, deleted transcripts, lists, cue times, table renames, lesson end, effect numbers, phone votes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub, until } from './helpers.mjs';

/** The transcript keeper with a store in memory, listening, with translators into `codes` that answer when release() is called. */
function keeper(codes = []) {
  let release;
  const gate = new Promise(done => { release = done; });
  const translator = code => ({ translator: { translate: words => gate.then(() => code + ':' + words) } });
  const { transcriptKeeper } = load(['transcriptKeeper'], { captionTranslation: { ready: () => codes, item: translator }, liveCaptions: { hidesFillers: () => false, language: () => 'en' }, withoutFillers: text => text, IDBKeyRange: { bound: () => ({ all: true }) } });
  const rows = new Map(), notes = new Map();
  Object.assign(transcriptKeeper, {
    amending: Promise.resolve(), line: null, render() {}, tick() {}, end() { this.session = null; }, place: () => ({ name: 'one', step: 0 }),
    session: { id: 'tx', at: Date.now(), lang: 'en', title: '', seq: 0, ms: 0, marks: [], writes: Promise.resolve(), ready: true },
    async ask(mode, make, store) {
      const table = store === 'lines' ? rows : notes;
      const value = make({
        get: key => table.get(Array.isArray(key) ? key[1] : key),
        put: row => { table.set(store === 'lines' ? row.seq : row.id, structuredClone(row)); },
        delete: () => table.clear(),
      });
      return { value: value && structuredClone(value) };
    },
  });
  const item = { id: 'tx', lang: 'en', browser: true };
  const settle = async () => { if (transcriptKeeper.session) await transcriptKeeper.session.writes; await transcriptKeeper.amending; };
  const shown = () => [...rows.values()].map(row => structuredClone(row));
  return { transcriptKeeper, rows, notes, item, settle, shown, release };
}

test('transcript: an emptied translation of the line being heard stays empty when the older translation arrives', async () => {
  const { transcriptKeeper, rows, item, settle, shown, release } = keeper(['nl', 'fr']);
  transcriptKeeper.heard('good morning', '');
  await settle();
  await transcriptKeeper.editLine(item, shown(), 0, 'nl', 'goedemorgen');
  await transcriptKeeper.editLine(item, shown(), 0, 'nl', '');
  release();
  await until(() => rows.get(0).tr.fr);
  await settle();
  assert.deepEqual(plain(rows.get(0).tr), { fr: 'fr:good morning' });
});

test('transcript: an emptied translation of a finished line stays empty, and one typed again is kept', async () => {
  const { transcriptKeeper, rows, item, settle, shown, release } = keeper(['nl']);
  transcriptKeeper.heard('good morning', '');
  const done = transcriptKeeper.cut();
  await settle();
  await transcriptKeeper.editLine(item, shown(), 0, 'nl', '');
  release();
  await done;
  assert.equal(rows.get(0).tr.nl, undefined);
  await transcriptKeeper.editLine(item, shown(), 0, 'nl', 'dag');
  assert.deepEqual(plain([rows.get(0).tr, rows.get(0).cleared || null]), [{ nl: 'dag' }, null]);
});

test('transcript: the words after a corrected live line start where that line ended', async () => {
  const { transcriptKeeper, rows, item, settle, shown } = keeper();
  transcriptKeeper.heard('we sell boats', '');
  await settle();
  const lines = shown();
  transcriptKeeper.line.end = lines[0].end + 60000;
  transcriptKeeper.session.at -= 60000;
  await transcriptKeeper.editLine(item, lines, 0, 'en', 'we sell goats');
  assert.equal(transcriptKeeper.line, null);
  transcriptKeeper.line = null;
  transcriptKeeper.session.seq = 0;
  transcriptKeeper.line = { text: 'we sell boats every day', interim: '', start: 0, end: lines[0].end + 60000, name: 'one', step: 0 };
  transcriptKeeper.closeCorrected(item, lines[0]);
  await settle();
  assert.equal(rows.get(1).start, lines[0].end);
});

test('transcript: an edit after Delete does not write the line back', async () => {
  const { transcriptKeeper, rows, item, settle, shown } = keeper();
  transcriptKeeper.heard('good morning', '');
  await transcriptKeeper.cut();
  transcriptKeeper.journal(transcriptKeeper.session);
  await settle();
  const lines = shown();
  await transcriptKeeper.forget(item);
  await transcriptKeeper.editLine(item, lines, 0, 'en', 'late');
  assert.equal(rows.size, 0);
});

test('a list with closing commas or a keyed gap keeps its places', () => {
  const { commaPieces } = load([['commaPieces', '07-fx-analysis.js']]);
  assert.deepEqual(plain(commaPieces('5, ,')), ['5']);
  assert.deepEqual(plain(commaPieces('Jan: 12, Feb: -, Mar: 18')), ['Jan: 12', 'Feb: -', 'Mar: 18']);
  assert.deepEqual(plain(commaPieces('Q1: 12, Q2: n/a')), ['Q1: 12', 'Q2: n/a']);
  assert.deepEqual(plain(commaPieces('12 15, 18')), ['12', '15', '18']);
  const { multiplesCells } = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'parseWrittenNumber', 'commaPieces', 'multiplesCells'], pageStub('en'));
  for (const labels of [[], ['Jan', 'Feb', 'Mar']]) assert.deepEqual(plain(multiplesCells('Jan: 12, Feb: -, Mar: 18', labels).values), [12, null, 18]);
  assert.deepEqual(plain(multiplesCells('Jan: 12; Feb: n/a; Mar: 18', []).values), [12, null, 18]);
  assert.deepEqual(plain(multiplesCells('Q1: 12; Q2: n/a; Q3: 18', ['Q1', 'Q2', 'Q3']).values), [12, null, 18]);
});

test('a cue with a clock time after words is not split at the time', () => {
  const { productionCues } = load(['productionCues']);
  assert.equal(productionCues.kindAndText('Pauze om 14:30'), null);
  assert.equal(productionCues.kindAndText('Start at 9:00 sharp'), null);
  assert.equal(productionCues.kindAndText('Cam 1: 25 mm')[2], '25 mm');
  assert.equal(productionCues.kindAndText('Sound: intro')[1], 'Sound');
});

test('data tables: a column named like the row-name column is renamed, lost and read as a data column', () => {
  const { diffRenames, addLost } = load([['diffRenames', '19c-tables-changes.js'], ['addLost', '19c-tables-changes.js']], { hasOwn: (object, key) => Object.hasOwn(object, key) });
  const old = { columns: ['Score', 'Score'], rows: [['a', '1']] }, now = { columns: ['Score', 'Actual'], rows: [['a', '1']] };
  assert.deepEqual(plain(diffRenames(old, now)), { columnRenames: { Score: 'Actual' } });
  assert.deepEqual(plain(diffRenames(old, now, true)), { columnRenames: { Score: 'Actual' } });
  const info = {};
  addLost(info, old, now);
  assert.deepEqual(plain(info.removedColumns), ['Score']);
});

test('a skipped quiz on the last slide of a lesson shows how it went', () => {
  let shown = 0;
  const { goNext } = load([['goNext', '08-navigation-2.js']], {
    scenes: [{}], state: { currentIndex: 0 }, nextWaitsForSlide: () => false, picturePopout: { close() {} }, playsByItself: () => false,
    narratedLesson: { on: true, summary: null, blocksNext: () => 'skipped', routeNext: () => -1, showSummary: () => shown++ }, narratedPlay: { on: false, stop() {} },
    rehearsals: { beforeNext() {}, follow() {} }, nextSlideIndex: () => -1, goToSlide() {}, updatePresenterView() {},
  });
  goNext();
  assert.equal(shown, 1);
});

/** A stand-in DOM node: text written to an element's nodeValue is lost, as in a browser. */
const text = value => ({ nodeType: 3, nodeValue: value, get textContent() { return this.nodeValue; } });
const element = (...children) => ({
  nodeType: 1, children,
  get firstChild() { return this.children[0] || null; },
  get lastChild() { return this.children[this.children.length - 1] || null; },
  get textContent() { return this.children.map(child => child.textContent).join(''); },
  set textContent(value) { this.children = [text(value)]; },
});
const comment = () => ({ nodeType: 8, nodeValue: 'votes', textContent: '' });

test('an effect number inside <b> or after a comment is written where it shows', () => {
  const effects = [];
  const { write } = load([['write', '07-fx-audience-poll.js']], { pollVotes: value => Number(value) || 0, effects, writeNumberText: load(['writeNumberText']).writeNumberText });
  const put = node => { write({ querySelector: () => node }, 7); return node; };
  const bold = element(text('0')), outer = put(element(bold));
  assert.deepEqual([outer.textContent, outer.firstChild === bold], ['7', true]);
  assert.equal(put(element(comment(), text('0'))).textContent, '7');
  assert.equal(put(element(text('3'), element(text('%')))).textContent, '7%');
});

test('a phone\'s vote for an answer that is gone goes to no other answer in the same language', () => {
  const counts = [0, 0];
  const rows = ['Slides', 'Demo'].map((label, at) => ({ querySelector: selector => (selector === '.poll-label' ? label : selector.includes('"1"') ? { click: () => counts[at]++ } : null) }));
  const scene = { dataset: { name: 'q' }, querySelectorAll: () => rows };
  const phone = (kept, code) => {
    const context = load(['picks', 'keepPick', 'restoreVote', 'castVote'], { storage: { read: () => kept, write() {} }, CONFIG: { storageKeys: {} }, readingText: { text: node => node }, deckLanguages: { code, originalCode: 'en' } });
    context.restoreVote.call({ votes: new Map(), picks: context.picks, keepPick: context.keepPick, castVote: context.castVote }, scene);
  };
  phone({ poll: { q: 'Video' }, quiz: {}, row: { q: 1 }, lang: { q: 'en' } }, '');
  phone({ poll: { q: 'Video' }, quiz: {}, row: { q: 1 } }, 'nl');
  assert.deepEqual(counts, [0, 0]);
  phone({ poll: { q: 'Video' }, quiz: {}, row: { q: 1 }, lang: { q: 'en' }, of: { q: 3 } }, 'nl');   // (there were three answers then)
  assert.deepEqual(counts, [0, 0]);
  phone({ poll: { q: 'Video' }, quiz: {}, row: { q: 1 }, lang: { q: 'en' }, of: { q: 2 } }, 'nl');
  assert.deepEqual(counts, [0, 1]);
});

test('a story chart takes its unit from every column', () => {
  const sampled = [];
  const stop = new Error('sampled');
  const { chartStoryDraw } = load([['chartStoryDraw', '07-components-charts-3.js']], {
    chartStories: new Map(), chartTicks: () => ({ low: 0, high: 1, list: [] }), chartSampleText: texts => { sampled.push(...texts); return ''; }, chartGroupAdd: () => { throw stop; },
  });
  const rows = [{ valueText: '', values: [{ value: 0, valueText: '' }, { value: 12, valueText: '€12' }] }];
  assert.throws(() => chartStoryDraw({ getAttribute: () => null }, rows, [{ name: 'a' }, { name: 'b' }], '', 'bar'), stop);
  assert.ok(sampled.includes('€12'));
});
