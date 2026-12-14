// Unit tests of the AI assistant panel's pure helpers (17-editor-ai-assistant.js): scope choice, translation target, placeholder masking, rows of a scope, model line, change groups.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const a = load(['AI_LANGUAGE_WORDS', 'AI_LANGUAGE_ENGLISH', 'AI_MASK_PATTERN', 'aiLanguageIn', 'aiIsQuestion', 'AI_REWRITE_WORDS', 'aiTranslateTarget', 'aiChooseScope', 'aiMaskPlaceholders', 'aiRestorePlaceholders', 'aiPickRows', 'aiModelInfoOf', 'aiModelLine', 'aiStateOfAvailability', 'aiGroupBySlide', 'aiChangeStates', 'aiStepIn', 'aiStepLive', 'aiChangedRange'], {});
const html = load(['aiFillHtml'], {
  ui: key => ({ look: 'Looked at: {what} on slide “{name}” ({count})' })[key],
  escapeHtml: text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
  slideWordsHtml: text => '<span lang="nl">' + String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>'
});

test('aiChooseScope: the selection by default, the chip wins, "all slides" in the words', () => {
  assert.equal(a.aiChooseScope(null, true, 'make this Dutch'), 'selection');
  assert.equal(a.aiChooseScope(null, false, 'make this Dutch'), 'slide');
  assert.equal(a.aiChooseScope('slide', true, 'x'), 'slide');
  assert.equal(a.aiChooseScope('deck', true, 'x'), 'deck');
  assert.equal(a.aiChooseScope('selection', false, 'x'), 'slide', 'a chosen selection that is gone falls back to the slide');
  assert.equal(a.aiChooseScope(null, true, 'translate all slides to French'), 'deck');
  assert.equal(a.aiChooseScope(null, false, 'shorten every slide'), 'deck');
});

test('aiTranslateTarget: translate and "make this Dutch" are translations, notes in Dutch are not', () => {
  assert.equal(a.aiTranslateTarget('Translate to Dutch'), 'nl');
  assert.equal(a.aiTranslateTarget('make this Dutch'), 'nl');
  assert.equal(a.aiTranslateTarget('please make this slide French'), 'fr');
  assert.equal(a.aiTranslateTarget('vertaal naar het Frans'), 'fr');
  assert.equal(a.aiTranslateTarget('traduis en anglais'), 'en');
  assert.equal(a.aiTranslateTarget('write speaker notes in Dutch'), '');
  assert.equal(a.aiTranslateTarget('make this shorter'), '');
});

test('aiMaskPlaceholders and aiRestorePlaceholders: {author}, file names and addresses come back as they were', () => {
  const masked = a.aiMaskPlaceholders('Hello {author}, see report-2026.pdf and https://example.com/a?b=1 or mail me@example.com, {{ name }}.');
  assert.deepEqual(plain(masked.tokens), ['{author}', 'report-2026.pdf', 'https://example.com/a?b=1', 'me@example.com', '{{ name }}']);
  assert.ok(!/author|report|example/.test(masked.text));
  const back = a.aiRestorePlaceholders('Hallo <x101/>, zie <x102/> en <x103/> of mail <x104/>, <x105/>.', masked.tokens);
  assert.equal(back.ok, true);
  assert.equal(back.text, 'Hallo {author}, zie report-2026.pdf en https://example.com/a?b=1 of mail me@example.com, {{ name }}.');
});

test('aiRestorePlaceholders: a mark lost, doubled or made up is not ok', () => {
  const tokens = ['{author}', 'a.pdf'];
  assert.equal(a.aiRestorePlaceholders('Hallo <x101/> en niets', tokens).ok, false);
  assert.equal(a.aiRestorePlaceholders('<x101/> <x101/> <x102/>', tokens).ok, false);
  assert.equal(a.aiRestorePlaceholders('<x101/> <x102/> <x105/>', tokens).ok, false);
  assert.equal(a.aiRestorePlaceholders('< x101 /> <x102 >', tokens).ok, true);
  assert.equal(a.aiMaskPlaceholders('plain words only').tokens.length, 0);
});

test('aiPickRows: the deck, the slide, or what is inside the picked elements', () => {
  const sceneA = { id: 'A' }, sceneB = { id: 'B' };
  const inside = { id: 'in', contains: () => false }, outside = { id: 'out' };
  const box = { contains: node => node === inside };
  const rows = [{ scene: sceneA, element: sceneA, kind: 'title' }, { scene: sceneA, element: inside, kind: 'text' }, { scene: sceneA, element: outside, kind: 'text' }, { scene: sceneB, element: { id: 'b' }, kind: 'text' }];
  assert.equal(a.aiPickRows(rows, 'deck', sceneA, null).length, 4);
  assert.equal(a.aiPickRows(rows, 'slide', sceneA, null).length, 3);
  assert.deepEqual(plain(a.aiPickRows(rows, 'selection', sceneA, [box]).map(row => row.element.id)), ['in']);
  assert.deepEqual(plain(a.aiPickRows(rows, 'selection', sceneA, [inside]).map(row => row.element.id)), ['in']);
});

test('aiModelLine: name, device, state and percent from modelInfo()', () => {
  assert.deepEqual(plain(a.aiModelLine({ provider: 'local', name: 'Gemma 4 E2B', device: 'gpu', state: 'downloading', progress: 0.426, reason: null })), { name: 'Gemma 4 E2B', device: 'GPU', state: 'downloading', percent: 43, reason: '' });
  assert.equal(a.aiModelLine({ state: 'warming', device: 'cpu' }).device, 'CPU');
  assert.equal(a.aiModelLine(null).state, 'unavailable');
  assert.equal(a.aiModelLine({ state: 'nonsense' }).state, 'unavailable');
  assert.equal(a.aiStateOfAvailability('available'), 'ready');
  assert.equal(a.aiStateOfAvailability('downloadable'), 'not-set-up');
});

test('aiGroupBySlide: changes under their slide in order', () => {
  const groups = a.aiGroupBySlide([{ slide: 'a', title: 'A', n: 1 }, { slide: 'b', title: 'B', n: 2 }, { slide: 'a', title: 'A', n: 3 }]);
  assert.deepEqual(plain(groups.map(group => [group.slide, group.items.map(item => item.n)])), [['a', [1, 3]], ['b', [2]]]);
});

test('aiFillHtml: only the slide words say their language, everything is escaped', () => {
  assert.equal(html.aiFillHtml('look', { what: 'R&D <b>', name: 'Kosten', count: 2 }, ['name']), 'Looked at: R&amp;D &lt;b&gt; on slide “<span lang="nl">Kosten</span>” (2)');
  assert.equal(html.aiFillHtml('look', { name: 'x' }, ['name']), 'Looked at: {what} on slide “<span lang="nl">x</span>” ({count})', 'a name without a value stays as it is');
});

test('aiChangeStates: Ctrl+Z past Apply undoes all, a per-change Undo stays while its step is there, Redo brings them back', () => {
  const live = new Set(), u1 = { time: 6, label: 'u1' }, u2 = { time: 7, label: 'u2' };
  const changes = [{}, { undoStep: u1 }, { undoStep: u2 }];
  const states = (applied, ...done) => { live.clear(); done.forEach(step => live.add(step)); return plain(a.aiChangeStates(changes, applied, step => live.has(step))); };
  assert.deepEqual(states(true), [false, false, false]);
  assert.deepEqual(states(true, u1), [false, true, false]);
  assert.deepEqual(states(true, u1, u2), [false, true, true]);
  assert.deepEqual(states(false, u1, u2), [true, true, true], 'one Ctrl+Z too many: Apply itself is undone');
  assert.deepEqual(states(true, u1).concat(states(false)), [false, true, false, true, true, true], 'a new edit after Ctrl+Z is not the Apply step');
  assert.deepEqual(states(true), [false, false, false], 'Ctrl+Z of the last Undo step shows its change as done again');
});

test('aiStepLive: a step is done while it is in the history (also as the copy Redo makes: the same id), not while Ctrl+Z holds it, and after a full history drops it', () => {
  const step = (time, label) => ({ time, label, id: time });   // (a copy made by Undo or Redo keeps the id)
  const older = step(1, 'a'), apply = step(5, 'AI'), undo = step(8, 'undo one');
  assert.ok(a.aiStepLive(apply, [older, apply], [], 200));
  assert.ok(!a.aiStepLive(apply, [older], [step(5, 'AI')], 200), 'Ctrl+Z: it waits in the redo list');
  assert.ok(a.aiStepLive(apply, [older, step(5, 'AI')], [], 200), 'Redo puts back a copy with the same id');
  assert.ok(!a.aiStepLive(apply, [older, step(9, 'typing')], [], 200), 'Ctrl+Z, then another edit: gone for good');
  const full = Array.from({ length: 200 }, (_, at) => step(10 + at, 'later'));
  assert.ok(a.aiStepLive(apply, full, [], 200), 'CONFIG.editor.undoSteps reached: the oldest steps fall off, Apply stays done');
  assert.ok(!a.aiStepLive(apply, [older].concat(full.slice(1)), [], 200), 'a full history that still holds an older step: Apply was undone');
  assert.ok(!a.aiStepLive(undo, [older, apply], [step(8, 'undo one')], 200) && a.aiStepLive(undo, [older, apply, undo], [], 200));
  assert.ok(!a.aiStepLive(null, [], [], 200));
});

test('aiChangedRange: only the words that differ are replaced (the formatting of the others stays)', () => {
  const apply = (before, after) => { const range = a.aiChangedRange(before, after); return range ? before.slice(0, range.start) + range.text + before.slice(range.end) : before; };
  const cases = [['Costs rise fast', 'Costs rise slowly'], ['Costs rise fast', 'Costs rise very fast'], ['Costs rise very fast', 'Costs rise fast'], ['Costs rise fast', 'Prices rise fast'],
    ['Costs rise fast', 'New: costs rise fast'], ['Costs rise fast', 'rise fast'], ['Costs rise fast', 'Costs rise fast today'], ['', 'New words'], ['  Old  ', 'New'], ['a b c', 'x y z']];
  cases.forEach(([before, after]) => assert.equal(apply(before, after).replace(/\s+/g, ' ').trim(), after, before + ' -> ' + after));
  assert.deepEqual(plain(a.aiChangedRange('Costs rise fast', 'Costs rise slowly')), { start: 11, end: 15, text: 'slowly' });
  assert.equal(a.aiChangedRange('Same words', 'Same words'), null);
  assert.deepEqual(plain(a.aiChangedRange('Costs **rise** fast', 'Costs **rise** now')), { start: 15, end: 19, text: 'now' }, 'the words in the bold are not touched');
});

test('aiStepIn: matches by object or by id, never by time and label alone', () => {
  const step = { id: 4, time: 9, label: 'AI' };
  assert.ok(a.aiStepIn([{ id: 3 }, step], step));
  assert.ok(a.aiStepIn([{ id: 4, time: 1, label: 'other' }], step), 'the copy Undo makes keeps the id');
  assert.ok(!a.aiStepIn([{ id: 5, time: 9, label: 'AI' }], step), 'another step of the same time and label is another step');
  assert.ok(!a.aiStepIn([], null));
});
