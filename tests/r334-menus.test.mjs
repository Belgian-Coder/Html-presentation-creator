// Round 18: menus, Find and Find an action, and what a share card says stays private.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

/** Anything: every property is anything, every call answers anything. */
const anything = (own = {}) => new Proxy(function () {}, {
  get: (target, key) => (key in own ? own[key] : key === Symbol.toPrimitive ? () => '' : anything()), set: (target, key, value) => { own[key] = value; return true; }, apply: () => anything(),
});

test('Lock in the menus unlocks the locked container an element sits in, and never locks the element too', () => {
  const page = parseDocument('<div id="card" data-editor-locked=""><p id="line">x</p></div>'), card = page.getElementById('card'), line = page.getElementById('line');
  const editorLayers = { toggle: (element, name) => (element.hasAttribute(name) ? element.removeAttribute(name) : element.setAttribute(name, '')) };
  editorLayers.toggleLockKey = load(['toggleLockKey']).toggleLockKey;
  const { runMenu } = load([['runMenu', '19-tools-menu.js']], { editorLayers, editorCanvas: { selected: line }, runSafely: (what, run) => run() });
  runMenu.call({ closeMenu() {} }, 'lock');
  assert.deepEqual([card.hasAttribute('data-editor-locked'), line.hasAttribute('data-editor-locked')], [false, false]);
  runMenu.call({ closeMenu() {} }, 'lock');
  assert.deepEqual([card.hasAttribute('data-editor-locked'), line.hasAttribute('data-editor-locked')], [false, true], 'nothing locked around it: the element itself');
});

test('Find an action looks in every slide however the Find bar was left, and opens it on the words typed', () => {
  const seen = [], opened = [];
  const editorFind = { text: 'old', matches: [], current: -1, thisSlide: true, matchCase: true, wholeWord: true, open(words) { opened.push(words, this.thisSlide); },
    scan() { seen.push([this.text, this.thisSlide, this.matchCase, this.wholeWord]); this.matches = [1, 2]; } };
  const { showRows } = load([['showRows', '20c-commands-palette-rows.js']], { editorFind, ui: key => key, uiIcon: () => '', escapeHtml: text => text, COMMAND_ICONS: {}, PALETTE_GROUPS: { find: ['search', 'x'] }, editorCanvas: { selected: {} }, emptyState: () => '' });
  const palette = { input: { value: 'revenue' }, list: {}, all: [], rows: [] };
  showRows.call({ palette, matchRows: () => [], highlight() {} });
  assert.deepEqual(plain(seen), [['revenue', false, false, false]]);
  assert.deepEqual([editorFind.text, editorFind.thisSlide, editorFind.matchCase, editorFind.wholeWord], ['old', true, true, true], 'the bar keeps its own words and choices');
  palette.rows[0].run();
  assert.deepEqual(opened, ['revenue', false]);
});

test('The Find bar takes the words it is given over the words selected on the slide', () => {
  const stubs = { window: { getSelection: () => 'selected words' }, editorCanvas: { finishTyping() {} }, editorHelp: anything(), playAgain() {} };
  const { open } = load([['open', '20-editor-find.js']], stubs);
  const bar = () => ({ element: anything(), text: '', isOpen: () => true, drawOptions() {}, search() {} });
  const given = bar(), picked = bar();
  open.call(given, 'revenue');
  open.call(picked);
  assert.deepEqual([given.text, picked.text], ['revenue', 'selected words']);
});

test('Find leaves out what a chart draws at run time (the total in a donut)', () => {
  const { editorFind } = load(['editorFind'], { editorTables: { writtenBy: () => null }, editorLanguages: { code: () => '' } });
  const page = parseDocument('<div class="fx-donut"><div data-fx-runtime=""><div id="total">100</div></div><p id="own">100</p></div>');
  const looked = id => editorFind.isLookedIn({ parentElement: page.getElementById(id) });
  assert.deepEqual([looked('total'), looked('own')], [false, true]);
});

test('More… in a menu draws the panel again, so the tabs of the full menus come with it', () => {
  let drawn = 0;
  const { menuMode } = load(['menuMode'], { editor: { element: {}, renderPanel: () => drawn++ }, byId: () => null, localStorage: anything(), MENU_MODE_KEY: 'x', MENU_USED_BY: {} });
  menuMode.showAll();
  assert.equal(drawn, 1);
});

test('A deck whose last table or block went holds none: nothing is named as private', () => {
  const { isEmptyData } = load(['isEmptyData']);
  for (const text of ['', ' \n', '{}', '{"tables": []}', '\n{\n "blocks": [ ]\n}\n']) assert.equal(isEmptyData(text), true, text);
  for (const text of ['{"tables": [{"id": "a"}]}', '{"tables": [', '{"tables": [], "more": 1}', 'broken']) assert.equal(isEmptyData(text), false, text);
});
