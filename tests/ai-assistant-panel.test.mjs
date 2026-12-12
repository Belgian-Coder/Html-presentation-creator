// Unit tests of the AI assistant panel's pure helpers (17-editor-ai-assistant.js): scope choice, translation target, placeholder masking, rows of a scope, model line, change groups.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const a = load(['AI_LANGUAGE_WORDS', 'AI_LANGUAGE_ENGLISH', 'AI_MASK_PATTERN', 'aiLanguageIn', 'aiIsQuestion', 'aiTranslateTarget', 'aiChooseScope', 'aiMaskPlaceholders', 'aiRestorePlaceholders', 'aiPickRows', 'aiModelLine', 'aiStateOfAvailability', 'aiGroupBySlide', 'aiChangeStates'], {});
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
  const changes = [{}, { undoneAt: 6 }, { undoneAt: 7 }];
  const states = state => plain(a.aiChangeStates(changes, Object.assign({ appliedAt: 5, labelOk: true }, state)));
  assert.deepEqual(states({ length: 5 }), [false, false, false]);
  assert.deepEqual(states({ length: 6 }), [false, true, false]);
  assert.deepEqual(states({ length: 7 }), [false, true, true]);
  assert.deepEqual(states({ length: 6 - 2 }), [true, true, true], 'one Ctrl+Z too many: Apply itself is undone');
  assert.deepEqual(states({ length: 6 }).concat(states({ length: 5, labelOk: false })), [false, true, false, true, true, true], 'a new edit after Ctrl+Z is not the Apply step');
  assert.deepEqual(states({ length: 5 }), [false, false, false], 'Ctrl+Z of the last Undo step shows its change as done again');
});
