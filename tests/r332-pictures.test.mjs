// Round 332: pictures, tables as charts, reusable blocks, copy and the insert gallery.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, uiText, pageStub } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

// (the small DOM has no table rows, cells or classList: added for the chart's table)
const Element = Object.getPrototypeOf(parseDocument('<p></p>').querySelector('p')).constructor.prototype;
Object.defineProperties(Element, {
  rows: { get() { return this.all().filter(node => node.tag === 'tr'); } },
  cells: { get() { return this.children.filter(node => node.tag === 'td' || node.tag === 'th'); } },
  classList: { get() { const own = () => (this.getAttribute('class') || '').split(' ').filter(Boolean); return { contains: name => own().includes(name), add: name => this.setAttribute('class', own().concat(name).join(' ')), remove: name => this.setAttribute('class', own().filter(one => one !== name).join(' ')) }; } },
});

const locks = locked => ({ refuses: list => list.some(item => locked.includes(item)) });

test('replaceEverywhere: a picture gone while the new file was read changes nothing and makes no undo step', () => {
  const { mediaInventory } = load(['mediaInventory'], { ui: key => key, showToast() {}, writeAssetsOf() {} });
  let steps = 0;
  Object.assign(mediaInventory, { scan: () => ({ assets: {}, uses: new Map() }), change: (label, work) => { steps++; return work(); } });
  mediaInventory.replaceEverywhere('img/gone.png', 'data:image/png;base64,AAAA');
  assert.equal(steps, 0);
});

/** tableAsChart run on a table of `rows` (with `attributes` on it); gives the chart made (null: none). */
function asChart(rows, { attributes = '', locked = false } = {}) {
  const doc = parseDocument('<section><table ' + attributes + '>' + rows.map(row => '<tr>' + row.map(() => '<td></td>').join('') + '</tr>').join('') + '</table></section>');
  const scene = doc.querySelector('section'), table = doc.querySelector('table');
  table.rows.forEach((row, r) => row.cells.forEach((cell, c) => { cell.textContent = rows[r][c]; }));
  const editorCanvas = { scene, selected: null, offerRoom() {}, change: work => work(), blockHtml: () => '<figure class="chart"><table></table></figure>' };
  const context = load(['writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'chartNoteSplit', 'tableAsChart', 'writeChartRows', 'chartLineSplit'], {
    editorCanvas, editor: {}, ui: key => key, showToast() {}, CONFIG: { editor: { chartTableRows: 8 } }, editorLanguages: { restoreFromCanvas() {} }, editorLayers: locks(locked ? [table] : []),
    chartSeriesOf: () => [], chartRowsOf: () => [], requestAnimationFrame() {}, ...pageStub(), document: doc,
  });
  editorCanvas.writeChartRows = context.writeChartRows;
  editorCanvas.chartLineSplit = context.chartLineSplit;
  context.tableAsChart.call({ pastedTotals: new WeakMap(), group: [] }, table);
  return scene.querySelector('figure');
}
const words = figure => figure.querySelector('table').rows.map(row => row.cells.map(cell => cell.textContent));

test('a table as a chart: labels with a *, | or [..] show as typed, one series', () => {
  const figure = asChart([['Item', 'Cost'], ['*Total', '120'], ['Cost [EUR]', '80']]);
  assert.deepEqual(plain(words(figure)), [['*Total', '120'], ['Cost [EUR]', '80']]);
  assert.equal(figure.querySelector('table').rows[0].getAttribute('class'), null);
});

test('a table as a chart: several series keep their columns, and a number keeps its callout', () => {
  const figure = asChart([['Item', 'A|B', '*C [x]'], ['x|y', '1', '34 [launch @2]'], ['z', '5', '6']]);
  assert.deepEqual(plain(words(figure)), [['', 'A|B', '*C [x]'], ['x|y', '1', '34'], ['z', '5', '6']]);
  assert.equal(figure.querySelector('[data-note]').getAttribute('data-note'), 'launch');
});

test('a table as a chart: a locked table stays, and a click and animation go along', () => {
  const rows = [['Item', 'Cost'], ['a', '1'], ['b', '2']];
  assert.equal(asChart(rows, { locked: true }), null);
  const figure = asChart(rows, { attributes: 'data-reveal-step="2" data-reveal-effect="fade" data-animation="pop"' });
  assert.deepEqual(['data-reveal-step', 'data-reveal-effect', 'data-animation'].map(name => figure.getAttribute(name)), ['2', 'fade', 'pop']);
});

test('a locked picture keeps its shape and is not cleared', () => {
  let changes = 0;
  const image = { matches: () => true };
  const { pictureTools } = load(['pictureTools'], { PICTURE_MASKS: [['circle', 'x']], editorLayers: locks([image]), editorCanvas: { change: () => { changes++; } }, editor: { renderPanel() {} }, cutoutTolerance: () => 0 });
  assert.equal(pictureTools.changeField('pictureMask', { value: 'circle' }, image), true);
  let applied = 0;
  pictureTools.keyNow = () => 'k';
  pictureTools.apply = () => { applied++; };
  const actions = pictureTools.actions(image);
  actions['cutout-open']();
  assert.equal(pictureTools.cutout || null, null);
  pictureTools.cutout = {};
  actions['cutout-apply']();
  const frame = { matches: () => false, querySelector: () => image };   // (the frame around it selected, the picture itself locked)
  pictureTools.actions(frame)['cutout-apply']();
  assert.deepEqual([changes, applied], [0, 0]);
});

test('Make a colour transparent: a see-through spot picks nothing', () => {
  const said = [], picked = [], handlers = {};
  const pad = { dataset: { ratio: '1' }, getContext: () => ({ putImageData() {}, getImageData: () => ({ data: [] }) }), addEventListener: (type, run) => { handlers[type] = run; } };
  const range = { addEventListener() {}, nextElementSibling: {} };
  const image = { matches: () => true, addEventListener() {} };
  const { pictureTools } = load(['pictureTools'], { editorCanvas: { selected: image }, ui: key => key, showToast: text => said.push(text), clamp: (value, min, max) => Math.min(Math.max(value, min), max), cutoutTolerance: () => 0 });
  const data = new Uint8ClampedArray(220 * 220 * 4);
  pictureTools.cutout = { base: { width: 220, height: 220, data }, mode: 'colour', colour: null, level: 50, tolerance: 1, cursor: [3, 3] };
  pictureTools.choose = colour => picked.push(colour);
  pictureTools.clearPixels = () => 0;
  pictureTools.upgrade({ querySelector: selector => (selector === '.cutout-pad' ? pad : selector === '[data-cutout="tolerance"]' ? range : null) });
  handlers.keydown({ key: 'Enter', preventDefault() {}, stopPropagation() {} });
  assert.deepEqual([picked.length, said], [0, ['editor.cutoutClearSpot']]);
  assert.ok(uiText('editor.cutoutClearSpot'));
});

test('Update all from a locked use is refused', () => {
  const instance = { getAttribute: () => 'card' };
  let made = 0;
  const { updateAll } = load(['updateAll'], { editorCanvas: { finishTyping() {}, selected: instance }, editorLayers: locks([instance]), showToast() {}, ui: key => key });
  updateAll.call({ instanceOf: () => instance, list: () => [], masterOf: () => { made++; return null; } });
  assert.equal(made, 0);
});

test('renaming a block keeps its HTML open, with what was typed', () => {
  const area = { value: '<div data-block="old">new words</div>', defaultValue: '<div data-block="old">words</div>' };
  const input = { matches: () => true, value: 'new', closest: selector => (selector === '.block-box' ? { querySelector: () => area } : { getAttribute: () => 'old' }) };
  const { onChange } = load(['onChange'].map(name => [name, '19c-blocks.js']), { editorTables: { cleanName: text => text }, showToast() {}, ui: key => key, editor: { changedNodes: new Set() } });
  const tool = { opened: 'old', list: () => [{ name: 'old', html: '' }], usesOf: () => [], save() {}, edit: (label, vars, work) => work(),
    markupEdit: (html, work) => html.replace('data-block="old"', 'data-block="new"'), rowOf: () => ({ querySelector: () => ({ focus() {} }) }) };
  onChange.call(tool, { target: input });
  assert.equal(tool.opened, 'new');
  assert.equal(area.value, '<div data-block="new">new words</div>');
});

test('the blocks window drawn again keeps HTML typed and not applied', () => {
  const typed = { value: 'typed', defaultValue: 'saved' }, fresh = { value: 'saved' };
  const old = { querySelector: () => typed, querySelectorAll: () => [], contains: () => false };
  const box = { addEventListener() {}, querySelectorAll: () => [], querySelector: () => fresh };
  const { render } = load([['render', '19c-blocks.js']], { editor: { element: { querySelector: () => ({ querySelector: () => old, replaceChildren() {} }) } },
    document: { activeElement: null, createElement: () => box }, ui: key => key, escapeHtml: text => text, emptyState: () => '', editorInsert: { mountPreviews() {} } });
  render.call({ opened: 'card', list: () => [], rowOf: () => null });
  assert.equal(fresh.value, 'typed');
});

test('copying a QR code itself leaves no drawing in the copy', () => {
  const doc = parseDocument('<div class="qr-code"><svg></svg></div>');
  const code = doc.querySelector('.qr-code');
  const { copyHtml } = load(['copyHtml'], { editorLanguages: { restoreFromCanvas() {} }, editorCode: { carryRules() {} }, editorCanvas: { isFree: () => false }, assetRefsOf: () => [], hasOwn: () => false });
  assert.doesNotMatch(copyHtml.call({}, code, {}, {}), /svg/);
});

test('the insert gallery keeps one watcher per pane', () => {
  const live = new Set();
  class Watcher { constructor() { live.add(this); } observe() {} unobserve() {} disconnect() { live.delete(this); } }
  const { mountPreviews } = load(['mountPreviews'], { editor: { modelAssets: () => ({}) }, PLACEHOLDER_IMAGE: '', IntersectionObserver: Watcher });
  const pane = { querySelectorAll: () => [] };
  mountPreviews.call({}, pane);
  mountPreviews.call({}, pane);
  assert.equal(live.size, 1);
});
