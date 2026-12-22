// Round 328: narrated play paused and stepped back, the kept transcript (edits, export name, quick switching), Go to… behind windows, extra help at the end, polls and the review name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, slideStub } from './helpers.mjs';

const KEEPER = '16-transcript-keeper.js';

test('Back while paused starts a spoken narration again', () => {
  const { restartSlide } = load([['restartSlide', '16-narrated-play.js']], { state: { step: 1 } });
  const spoken = [], play = { paused: true, tts: ['one'], audio: null, showStatus() {}, speakFrom: from => spoken.push(from) };
  restartSlide.call(play);
  assert.deepEqual(spoken, [0]);
  assert.equal(play.paused, false);
});

/** transcriptKeeper with its store in memory; `translate` answers when release() is called. */
function keeperWith(lines) {
  const rows = new Map(lines.map(line => [line.id + '/' + line.seq, structuredClone(line)]));
  let release;
  const gate = new Promise(done => { release = done; });
  const { transcriptKeeper: keeper } = load([['transcriptKeeper', KEEPER]], {
    captionTranslation: { ready: () => ['nl'], item: () => ({ translator: { translate: () => gate.then(() => 'vertaald') } }) },
    IDBKeyRange: { bound: (from, to) => ({ from, to }) },
  });
  const store = {
    get: key => structuredClone(rows.get(key.join('/'))),
    getAll: () => structuredClone([...rows.values()]),
    put: row => { if (row.seq !== undefined) rows.set(row.id + '/' + row.seq, structuredClone(row)); },
    delete: key => { if (key.from) rows.clear(); },
  };
  keeper.ask = async (mode, make) => ({ value: make(store, store) });   // (one store for the notes and the lines)
  return { keeper, rows, release };
}
const line = () => ({ id: 't', seq: 0, text: 'heard', tr: {} });
const session = () => ({ id: 't', writes: Promise.resolve() });
const item = { id: 't', browser: true, lang: 'en' };

test('a late translation keeps the words edited meanwhile', async () => {
  const { keeper, rows, release } = keeperWith([line()]);
  const done = keeper.translate(session(), line());
  const edit = keeper.editLine(item, [line()], 0, '', 'corrected');
  release();
  await Promise.all([done, edit]);
  assert.deepEqual([rows.get('t/0').text, rows.get('t/0').tr.nl], ['corrected', 'vertaald']);
});

test('editing a line keeps the translation made after the window opened', async () => {
  const { keeper, rows } = keeperWith([Object.assign(line(), { tr: { nl: 'vertaald' } })]);
  await keeper.editLine(item, [line()], 0, '', 'corrected');
  assert.deepEqual([rows.get('t/0').text, rows.get('t/0').tr.nl], ['corrected', 'vertaald']);
});

test('a late translation does not bring a deleted line back', async () => {
  const { keeper, rows, release } = keeperWith([line()]);
  const done = keeper.translate(session(), line());
  await keeper.forget(item);
  release();
  await done;
  assert.equal(rows.size, 0);
});

test('an export right after an edit holds the edit', async () => {
  const { keeper } = keeperWith([line()]);
  const inFile = { id: 't', browser: false, lang: 'en', lines: [line()] };   // (kept in the file only: the edit copies it into this browser first)
  keeper.editLine(inFile, [line()], 0, '', 'corrected');
  assert.deepEqual(plain((await keeper.linesOf(inFile)).map(row => row.text)), ['corrected']);
});

test('subtitles can be saved from a file with a bare % in its name', () => {
  const { stem } = load([['stem', KEEPER]], { location: { pathname: '/100%.html' }, editorIsOpen: () => false, fileStem: text => text, shownTitle: () => 'Talk', outputStem: text => text });
  assert.equal(stem.call({}, { title: 'My talk' }), '100%');
});

test('a transcript that loads late does not replace the one chosen after it', async () => {
  const fields = new Map(), field = selector => { if (!fields.has(selector)) fields.set(selector, { replaceChildren() {} }); return fields.get(selector); };
  const { fill } = load([['fill', KEEPER]], { escapeHtml: text => text, ui: key => key, transcriptLanguages: () => ['en'], editorIsOpen: () => false, liveCaptions: { isSupported: () => true } });
  const waiting = {}, keeper = { filling: 0, view: { id: 'a', code: '' }, dialog: { querySelector: field, classList: { toggle() {} } }, session: null,
    all: async () => [{ id: 'a', lang: 'en' }, { id: 'b', lang: 'en' }], linesOf: entry => new Promise(done => { waiting[entry.id] = done; }),
    sessionText: () => '', nameOf: code => code, wanted: () => false, drawLines() {} };
  const turn = () => new Promise(done => setImmediate(done));
  const first = fill.call(keeper);
  await turn();
  keeper.view.id = 'b';
  const second = fill.call(keeper);
  await turn();
  waiting.b(['lines of b']);
  waiting.a(['lines of a']);
  await Promise.all([first, second]);
  assert.deepEqual([keeper.item.id, plain(keeper.lines)], ['b', ['lines of b']]);
});

test('Ctrl+K does not open over the Start screen or another window of the page', () => {
  const closed = () => false;
  let opened = 0;
  const stubs = { narratedPlay: { startBox: null }, narratedLesson: { summary: null }, narratedTranscript: { inerted: [] }, audienceNotebook: { isOpen: closed }, projectorCheck: { isOpen: closed }, techCheckIsOpen: closed,
    document: { activeElement: null, querySelector: () => null } };
  const { goToBox } = load(['goToBox'], stubs);
  goToBox.available = () => true;
  goToBox.open = () => opened++;
  const press = () => goToBox.onGlobalKey({ ctrlKey: true, key: 'k', preventDefault() {}, stopPropagation() {} });
  assert.equal(press(), true);
  stubs.narratedPlay.startBox = {};
  assert.equal(press(), false);
  stubs.narratedPlay.startBox = null;
  stubs.narratedLesson.summary = {};
  assert.equal(press(), false);
  stubs.narratedLesson.summary = null;
  stubs.audienceNotebook.isOpen = () => true;
  assert.equal(press(), false);
  assert.equal(opened, 1);
});

test('Next on extra help after the last quiz opens the end of the lesson', () => {
  let shown = 0;
  const nothing = () => false, lesson = { on: true, summary: null, blocksNext: nothing, routeNext: () => -1, branchAt: () => ({ quiz: 0 }), showSummary: () => shown++ };
  const playing = { on: false, paused: false, stop() { this.on = false; } };
  const { goNext } = load(['goNext'], { scenes: [slideStub('q'), slideStub('help')], nextWaitsForSlide: nothing, picturePopout: { layer: null, close() {} }, narratedLesson: lesson, narratedPlay: playing,
    rehearsals: { beforeNext() {}, follow() {} }, state: { currentIndex: 1 }, nextSlideIndex: () => -1, advanceWithinScene: nothing, currentScene: () => null, agenda: { takeNext: nothing }, talkEnd: { takeNext: nothing }, updatePresenterView() {} });
  goNext();
  assert.equal(shown, 1);
  playing.on = true;   // (narratedPlay.advance shows it then)
  goNext();
  assert.equal(shown, 1);
  playing.paused = true;   // (paused: nothing would ever come)
  goNext();
  assert.equal(shown, 2);
  assert.equal(playing.on, false);
  lesson.branchAt = () => null;   // (an ordinary last slide, after the end card was closed)
  goNext();
  assert.equal(shown, 3);
  goNext(true);   // (a slide that runs on by itself opens nothing)
  assert.equal(shown, 3);
});

test('a poll without its votes part is still read', () => {
  const { pollHtml } = load([['pollHtml', '16c-reading-tables.js']], { pollVotes: Number, pollFigures: () => ({ winners: [], percents: [0] }), interfaceWords: text => text, ui: key => key, percentText: text => text, documentDecimalMark: () => '.' });
  const reader = { skipped: element => element.closest('x'), text: element => (element ? element.words : ''), dataTableHtml: (name, columns, rows) => rows };
  const poll = { querySelector: selector => (selector === '.poll-label' ? { words: 'Yes' } : null) };
  assert.equal(pollHtml.call(reader, null, [poll])[0][0], 'Yes');
});

test('a name being typed stays when the comment window is drawn again', () => {
  const { drawPanel } = load([['drawPanel', '22b-review-place.js']], { scenes: [], currentScene: () => null, ui: key => key, escapeHtml: text => text });
  let fields = {};
  const panel = { setAttribute() {}, querySelector: selector => fields[selector] || null, set innerHTML(html) { fields = { textarea: { value: '' }, '.review-name-field': { value: '' } }; } };
  const review = { panel, naming: true, placing: null, comments: [], sent: new Set(), reviewer: '', draft: '', touch: () => false };
  drawPanel.call(review, []);
  fields['.review-name-field'].value = 'Ann';
  drawPanel.call(review, []);
  assert.equal(fields['.review-name-field'].value, 'Ann');
});
