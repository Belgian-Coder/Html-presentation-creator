// Round 14 of the loop: the grid window in Form view and Slide view, Form view's chart rows and points, the notes lines, data tables and the stagger field.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

/** True when `name` is in `file` (a helper the old code did not have: the test then shows what went wrong). */
const has = (name, file) => { try { sourceOf(name, file); return true; } catch { return false; } };

/** Two cards of the form view and the panel, each with the same fields; every element gets its `dataset`. */
function formPage() {
  const card = name => '<article class="editor-form-card" data-form-slide="' + name + '"><section data-form-fx="0"><div class="editor-field"><span>Items</span><textarea data-fx-setting="items" id="fx-' + name + '"></textarea></div></section>' +
    '<div class="editor-field"><span>Rows</span><textarea data-form-chart="1" id="chart-' + name + '"></textarea></div></article>';
  const page = parseDocument('<div id="editor"><div class="editor-form">' + card('one') + card('two') + '</div><div class="editor-panel-body"><div class="editor-field"><span>Rows</span><textarea data-element-field="chartRows" id="panel"></textarea></div></div></div>');
  page.querySelectorAll('*').forEach(node => {
    node.dataset = Object.fromEntries(node.attributes.filter(one => one.name.startsWith('data-')).map(one => [one.name.slice(5).replace(/-(\w)/g, (x, letter) => letter.toUpperCase()), one.value]));
    node.value = '';
  });
  return page;
}

/** Opens the window for the field `id` of `page` and gives its state. */
function openOn(page, id, extra = {}) {
  let state;
  const field = page.getElementById(id), generic = () => ({ setAttribute() {}, addEventListener() {}, querySelector: () => ({}) });
  const names = [['open', '19c-grid-window.js'], ...(has('fieldPlace', '19c-grid-window.js') ? [['fieldPlace', '19c-grid-window.js']] : [])];
  const grid = load(names, {
    editor: { element: page.getElementById('editor'), openDialog: () => ({ querySelector: () => ({ replaceChildren() {} }) }) },
    document: { createElement: generic, querySelector: selector => page.querySelector(selector), activeElement: null }, ui: key => key, editorTouch: { on: false }, ...extra,
  });
  const self = { split: line => ({ cells: [line] }), columnsOf: () => 2, join: row => row.cells.join(), headOf: () => 'A', highest: () => 0, unitOf: () => null, render() {}, listen: made => { state = made; }, fieldPlace: grid.fieldPlace };
  grid.open.call(self, { closest: () => field.closest('.editor-field'), dataset: { grid: '{}' } });
  return { state, field };
}

test('Edit data in Form view writes into the card it was opened in, not the first slide with the same field', () => {
  const page = formPage();
  const effect = openOn(page, 'fx-two');
  assert.equal(effect.state.locate(), effect.field);
  const slide = openOn(page, 'panel');
  assert.equal(slide.state.locate(), slide.field);
  const chart = openOn(page, 'chart-two');
  chart.field.remove();   // (the card is drawn anew: its new textarea is found again in the same card)
  const drawn = parseDocument('<textarea data-form-chart="1" id="new"></textarea>').querySelector('textarea');
  page.querySelectorAll('article')[1].append(drawn);
  assert.equal(chart.state.locate(), drawn);
});

test('Edit data in Form view reads and changes its own chart, not the selected one', () => {
  const chart = attributes => ({ matches: () => true, getAttribute: key => attributes[key] ?? null });
  const own = chart({ 'data-unit': 'ms', 'data-compare': 'B' }), other = chart({ 'data-unit': '%', 'data-compare': 'A' });
  const editorCanvas = { dropPointExtras() {}, selected: other };
  const { state } = openOn(formPage(), 'chart-two', { editorCanvas, editorForm: { chartOf: field => (field.dataset.formChart === '1' ? own : null) } });
  state.spec = { chart: true };
  const { unitOf, comparedWith } = load([['unitOf', '19c-grid-window-cells.js'], ['comparedWith', '19c-grid-window-cells.js']], { editorCanvas });
  assert.equal(unitOf(state), 'ms');
  assert.equal(comparedWith(state), 'B');
});

test('Form view: the grid window keeps one undo step, its change is written at once', () => {
  let later = null, written = 0;
  const editor = { selected: 'one' };
  const { onEffectChange } = load([['onEffectChange', '20g-editor-form-2.js']], { editor, editorLayers: { refuses: () => false }, editorEffects: { apply: () => { written++; } }, historyLabel: text => text, setTimeout: run => { later = run; } });
  const form = { on: true, cards: [{ element: 'card' }], modelOf: () => 'one', activate() {}, atPath: () => ({}) };
  const closest = selector => (selector === '.editor-form-card' ? 'card' : null);
  onEffectChange.call(form, { closest, dataset: { gridWindow: '1' } });
  assert.equal(written, 1);
  onEffectChange.call(form, { closest, dataset: {} });
  assert.equal(written, 1, 'a typed field: once the keyboard has moved on');
  later();
  assert.equal(written, 2);
  const commit = sourceOf('commit', '19c-grid-window-cells.js');
  const marked = commit.indexOf("dataset.gridWindow = '1'");
  assert.ok(marked > 0 && marked < commit.indexOf('dispatchEvent'));
});

test('Form view: chart rows keep what the grid window left on them, and the open slide stays', () => {
  const done = [], cards = [{ element: 'card one', slide: 'one' }, { element: 'card two', slide: 'two' }];
  const editor = { selected: 'two' };
  const { onChartRows } = load([['onChartRows', '20g-editor-form-2.js']], {
    editor, editorLayers: { refuses: () => false }, historyLabel: text => text, ui: key => key,
    editorCanvas: { writeChartRows: () => done.push('rows only'), writeChartGrid: (figure, input, value) => done.push([editor.selected, input.dataset.gridUnit, value, editor.passing]) },
  });
  const form = { on: true, cards, modelOf: card => card.slide, activate: element => { editor.selected = cards.find(card => card.element === element).slide; }, atPath: () => ({ matches: () => true }), pointChange: (label, work) => work() };
  onChartRows.call(form, { closest: () => 'card one', dataset: { formChart: '0', gridUnit: 'ms' }, value: 'a: 1' });
  assert.deepEqual(plain(done), [['one', 'ms', 'a: 1', true]]);
  assert.equal(editor.selected, 'two');
  assert.equal(editor.passing, false);
});

test('Notes under the slide: redrawing the lines survives the focused line going', () => {
  let tries = 0, wrote = 0;
  const box = { children: [{ querySelector: () => ({}) }], set innerHTML(html) { if (!tries++) throw Object.assign(new Error('gone'), { name: 'NotFoundError' }); } };
  const { redraw } = load([['redraw', '20f-editor-notes-lines.js']], { placeTextCaret() {}, clamp: value => value });
  redraw.call({ element: { querySelector: () => box }, lineHtml: () => '', write: () => { wrote++; }, light() {} }, [{}], 0, 0);
  assert.equal(tries, 2);
  assert.equal(wrote, 1);
});

test('Form view: a point added after a locked one is not locked', () => {
  const list = parseDocument('<ul><li data-editor-locked=""><b data-editor-locked="">Old</b></li></ul>').querySelector('ul');
  const { addPoint } = load([['addPoint', '20g-editor-form-2.js']], {
    editorLayers: { refuses: () => false }, ui: key => key, document: list.doc, editorLanguages: { restoreFromCanvas() {} },
    editorCanvas: { dropPointExtras() {}, freshCopyWithRules: node => node.cloneNode() },
  });
  addPoint.call({ atPath: () => list, pointsOf: () => list.children.slice(), pointChange: (label, work) => work(), placesOf: () => [{ step: null, order: '' }], gapBefore: () => null, givePlaces() {} }, '0', null);
  const added = list.children[1];
  assert.equal(added.hasAttribute('data-editor-locked'), false);
  assert.equal(added.querySelector('b').hasAttribute('data-editor-locked'), false);
  assert.equal(list.children[0].hasAttribute('data-editor-locked'), true);
});

test('Data tables: deleting one of two rows with the same label keeps the number linked', () => {
  const run = rows => {
    let told;
    const { onClick } = load([['onClick', '19c-tables-window.js']]);
    const act = { dataset: { dtAct: 'delete-row', r: '0' } };
    onClick.call({ selected: 't', edit: (name, label, vars, change) => { told = change({ rows }); } }, { target: { closest: selector => (selector === '[data-dt-act]' ? act : null) } });
    return plain(told);
  };
  assert.deepEqual(run([['North', 1], ['North', 2]]), {});
  assert.deepEqual(run([['North', 1], ['South', 2]]), { removedRows: ['North'] });
});

test('Edit data: a pasted column of 1s on a chart is a series, not the highlight column', () => {
  const GRID_YES = /^(x|y|yes|true|1|\*|✓|✔|ja|oui)$/i;
  const { isFlagColumn } = load([['isFlagColumn', '19c-grid-window.js']], { GRID_YES, ui: () => 'Highlight' });
  const rows = [['Team', 'Errors', 'Servers'], ['A', '4', '1'], ['B', '2', '1']];
  assert.equal(isFlagColumn(rows, 2, true, true), false);
  assert.equal(isFlagColumn([['A', '4', 'x'], ['B', '2', '']], 2, false, true), true);
  assert.equal(isFlagColumn([['Team', 'Errors', 'Highlight'], ['A', '4', '1']], 2, true, true), true, 'named Highlight');
  assert.equal(isFlagColumn([['A', '4', '1']], 2, false, false), true, 'a list that is no chart has no series');
  assert.match(sourceOf('fill', '19c-grid-window.js'), /isFlagColumn\(matrix, 2 - column, header, spec\.chart\)/);
});

test('All slides: the stagger is kept within the range its field and message give', () => {
  let saved = '';
  const { onDeckFieldChange } = load([['onDeckFieldChange', '17-editor-panel-3.js']], { clamp: (value, low, high) => Math.min(high, Math.max(low, value)), showToast() {}, ui: key => key });
  const self = { edit: work => work(), model: { getElementById: () => ({ getAttribute: () => '', setAttribute: (name, value) => { saved = value; } }) }, renderPanel() {} };
  onDeckFieldChange.call(self, { dataset: { deckField: 'stagger' }, value: '2500' });
  assert.equal(saved, '--reveal-stagger: 2000ms');
});
