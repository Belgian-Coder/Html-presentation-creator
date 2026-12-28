// Round 322: unit tests of the data grid, the data tables, reusable blocks, Check my slides and the brand window.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('Merge duplicates: a picture with & in its name is renamed in a reusable block too', () => {
  const page = parseDocument('');
  const template = () => { const node = page.createElement('template'); return { set innerHTML(html) { node.innerHTML = html; }, get innerHTML() { return node.innerHTML; }, content: node.content }; };
  const { repointAssets } = load([['repointAssets', '19c-blocks.js']], { editor: { model: { createElement: template } }, assetRefsOf: content => content.querySelectorAll('img').map(element => ({ name: element.getAttribute('data-asset').replace('&amp;', '&'), attribute: 'data-asset', element })) });
  const list = [{ html: '<div><img data-asset="img/a&amp;b.png"></div>' }];
  const box = { list: () => list, save() {}, markupEdit: load([['markupEdit', '19c-blocks.js']], { editor: { model: { createElement: template } } }).markupEdit };
  assert.equal(repointAssets.call(box, 'img/a&b.png', 'img/c.png'), 1);
  assert.match(list[0].html, /img\/c\.png/);
});

test('Data table: the translations of a bar race follow their row and column', () => {
  const page = parseDocument('<div id="h"><table><tr><th>Year</th><th data-tr-nl="Eerste">Q1</th><th data-tr-nl="Tweede">Q2</th></tr><tr><th data-tr-nl="Noord">North</th><td>1</td><td>2</td></tr><tr><th data-tr-nl="Zuid">South</th><td>3</td><td>4</td></tr></table></div>');
  const host = page.getElementById('h');
  Object.defineProperty(Object.getPrototypeOf(host), 'tagName', { configurable: true, get() { return this.tag.toUpperCase(); } });
  const { DATA_KINDS } = load(['dataLabelSources', 'dataLabelWriter', 'fxWriteItems', 'DATA_KINDS'], { chartText: node => node.textContent, fxSetText: (node, text) => { node.textContent = text; }, Node: { TEXT_NODE: 3 } });
  DATA_KINDS.find(kind => kind.id === 'bar-race').write(host, { heading: 'Year', columns: ['Q2', 'Q1'], rows: [{ label: 'South', cells: ['4', '3'] }, { label: 'North', cells: ['2', '1'] }] });
  assert.deepEqual(host.querySelectorAll('th').map(cell => cell.getAttribute('data-tr-nl')), [null, 'Tweede', 'Eerste', 'Zuid', 'Noord']);
});

test('Data tables › Paste (replace): a renamed column is a rename; names that only moved are not', () => {
  const { pasteTable, diffRenames } = load([['pasteTable', '19c-tables-window.js'], ['diffRenames', '19c-tables-changes.js']], { editor: { element: { querySelector: () => ({ value: '' }) } }, showToast() {}, ui: key => key });
  const paste = made => {
    let info;
    pasteTable.call({ parseText: () => [], fromLines: () => made, render() {}, diffRenames, edit: (name, key, vars, change) => { info = change({ columns: ['R', 'Q1', 'Q2'], rows: [['North', '1', '2'], ['South', '3', '4']] }); } }, 'paste-replace', 'Sales');
    return plain(info);
  };
  assert.deepEqual(paste({ columns: ['R', 'Quarter 1', 'Q2'], rows: [['North', '1', '2'], ['South', '3', '4']] }), { columnRenames: { Q1: 'Quarter 1' } });
  assert.deepEqual(paste({ columns: ['R', 'Q1', 'Q2'], rows: [['South', '3', '4'], ['North', '1', '2']] }), {});
});

test('Grid numbers: thousands with dots and a number in brackets; dates and one dot stay as they were', () => {
  const { dataPlainNumber, dataTotal } = load(['dataPlainText', 'dataPlainNumber', 'dataTotal']);
  assert.equal(dataPlainNumber('1.234.567'), 1234567);
  assert.equal(dataPlainNumber('€ 1.234.567'), 1234567);
  assert.equal(dataPlainNumber('(100)'), -100);
  assert.equal(dataPlainNumber('(€1,200)'), -1200);
  assert.equal(dataPlainNumber('1.234'), 1.234);
  assert.equal(dataPlainNumber('12.10.2024'), 12.1);
  assert.equal(dataTotal(['(100)', '1.000.000']), '999900');
});

test('CSV: a ; or tab inside quotes does not pick the separator; a quote with no end still reads', () => {
  const { dataParse, tableMarkOf } = load(['dataParse', 'dataFormula', 'tableMarkOf']);
  assert.deepEqual(plain(dataParse('"North; East",12\n"South; West",15')).rows, [['North; East', '12'], ['South; West', '15']]);
  assert.deepEqual(plain(dataParse('"a\tb",1')).rows, [['a\tb', '1']]);
  assert.equal(tableMarkOf('"North; East",12'), ',');
  assert.deepEqual(plain(dataParse('12" pipe;3\n5" pipe;4')).rows, [['12" pipe', '3'], ['5" pipe', '4']]);
  assert.deepEqual(plain(dataParse('"open;1')).rows, [['open;1']]);
});

/** A grid window on a chart, cut down to what undo, redo and writing back read. */
function gridBox(attributes) {
  const figure = { attributes, matches: () => true, getAttribute: key => (key in attributes ? attributes[key] : null), setAttribute: (key, value) => { attributes[key] = value; }, removeAttribute: key => { delete attributes[key]; } };
  const field = { dataset: {}, dispatchEvent() {} };
  const names = ['copyOf', 'comparedWith', 'apply', 'step', 'commit'].map(name => [name, '19c-grid-window-cells.js']);
  const methods = load([...names, ['keepSeriesMarks', '19c-grid-window.js']], { editorCanvas: { selected: figure }, editor: { history: [] }, document: { activeElement: null }, Event: class {}, showToast() {}, ui: key => key });
  const box = { unitOf: () => null, join: row => row.cells.join(), bare: text => text, render() {}, later() {}, drawPreview() {}, showNote() {}, highest: () => 0 };
  names.concat([['keepSeriesMarks']]).forEach(([name]) => { box[name] = methods[name]; });
  return { box, figure, field };
}

test('Edit data: a comparison moved by a paste reaches the chart only with the rows', () => {
  const { box, field } = gridBox({ 'data-compare': 'B' });
  const figure = { 'data-compare': 'B' };
  const state = { spec: { chart: true, series: true, min: 3 }, rows: [{ cells: ['', 'A', 'C'] }], undo: [], redo: [], last: '', locate: () => field };
  const chart = gridBox(figure);
  chart.box.keepSeriesMarks.call(chart.box, state, chart.figure, ['', 'A', 'B'], [false, false, false], 2);
  assert.equal(figure['data-compare'], 'B');
  chart.box.commit.call(chart.box, state, true);   // (too few rows: nothing is written)
  assert.equal(figure['data-compare'], 'B');
  state.spec.min = 1;
  chart.box.commit.call(chart.box, state, true);
  assert.equal(field.dataset.gridCompare, 'C');   // (the chart's own change writes it with the rows: r329-form)
});

test('Edit data: redoing a paste drops the target line again, and undo still brings it back', () => {
  const { box } = gridBox({});
  const state = { spec: { chart: true }, rows: [{ cells: ['a'] }], columns: 1, heads: ['x'], undo: [], redo: [], box: { contains: () => false } };
  const before = box.copyOf.call(box, state);
  before.targetWas = { undo: true, value: 50, label: '' };
  state.undo.push(before);
  box.step.call(box, state, true);
  assert.equal(state.restoreTarget.value, 50);
  box.step.call(box, state, false);
  assert.equal(state.dropTarget, true);
  box.step.call(box, state, true);
  assert.equal(state.restoreTarget.value, 50);
});

test('Edit data: removing a cell note is an undo step', () => {
  const handlers = {};
  const { noteEvents } = load([['noteEvents', '19c-grid.js']]);
  let snapped = null;
  const state = { at: { r: 0, c: 1 }, rows: [{ notes: [null, { text: 'n' }] }], box: { addEventListener: (type, run) => { handlers[type] = run; }, querySelector: () => ({ closest: () => ({ classList: { remove() {} } }) }) } };
  noteEvents.call({ noteCell: () => true, noteShow() {}, later() {}, snap: s => { snapped = JSON.stringify(s.rows[0].notes); } }, state);
  handlers.click({ target: { closest: () => true } });
  assert.equal(snapped, '[null,{"text":"n"}]');
  assert.equal(state.rows[0].notes[1], null);
});

test('Check my slides: after a Fix, a row without a button leaves the keyboard on the summary', () => {
  let focused = 0;
  const editor = { renderPanel() {}, element: { querySelectorAll: () => [{ querySelector: () => null }], querySelector: () => ({ focus: () => { focused++; } }) } };
  const { backToCheck } = load([['backToCheck', '19-tools-check-go.js']], { editor });
  backToCheck(0);
  assert.equal(focused, 1);
});

test('Brand: the note of the used theme is shown also when the window was opened again', async () => {
  let toast = '', done;
  const { useTheme } = load([['useTheme', '20h-brand-kit-window.js']], {
    editor: { closeDialog() {}, changed() {}, renderPanel() {}, undoToast: text => { toast = text; } }, ui: key => key, glide: () => ({ then: run => { done = run; } }),
  });
  const box = { found: { picked: 'light', themes: {}, notes: ['font'] }, themeName: () => 'T' };
  useTheme.call(box);
  box.found = null;
  done();
  assert.equal(toast, 'brand.themeUsed font');
});

test('Data tables › Delete: the slides of an imported table lose their mark, so a new table of that name is not dropped with them', () => {
  const page = parseDocument('<div id="stage"><section class="scene" data-office-table="Pay"></section></div>');
  const changedNodes = new Set();
  const { editorTables } = load(['editorTables'], { editor: { modelStage: () => page.getElementById('stage'), changedNodes }, editorBlocks: { list: () => [], save() {} } });
  editorTables.follow.call({ usersOf: () => [] }, [], { was: 'Pay', table: 'Pay', deleted: true });
  assert.equal(page.getElementById('stage').querySelector('section.scene').hasAttribute('data-office-table'), false);
  assert.equal(changedNodes.size, 1);
});

test('Import slides: the mark of an Office table follows the name that table gets here', () => {
  const { bringAlong, freshName, cleanName } = load(['bringAlong', 'freshName', 'cleanName'].map(name => [name, '19c-tables-changes.js']), { editorBlocks: { list: () => [], save() {} }, ui: key => key });
  const table = value => ({ name: 'Pay', columns: ['Who', 'Sum'], rows: [['Ann', value]] });
  const marks = linked => {
    const page = parseDocument('<section class="scene" data-office-table="Pay">Rows</section>' + (linked ? '<section class="scene"><p data-from-table="Pay">1</p></section>' : ''));
    const slides = Array.from(page.querySelectorAll('section.scene'));
    const box = { bringAlong, freshName, cleanName, tables: other => [table(other ? 'theirs' : 'ours')], save() {} };
    let saved;
    box.save = tables => { saved = tables; };
    box.bringAlong(slides, page, null, new Set());
    return [slides[0].getAttribute('data-office-table'), linked ? slides[1].querySelector('p').getAttribute('data-from-table') : null, saved];
  };
  const [mark, link] = marks(true);
  assert.deepEqual([mark, link], ['Pay (data.imported)', 'Pay (data.imported)']);
  const [alone, , saved] = marks(false);
  assert.equal(alone, 'Pay (data.imported)', 'the table comes along also when no chart uses it');
  assert.deepEqual(saved.map(row => [row.name, row.rows[0][1]]), [['Pay', 'ours'], ['Pay (data.imported)', 'theirs']]);
});
