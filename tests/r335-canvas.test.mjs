// Round 335: the canvas: paste places, turned groups, table selections, typed units, table as chart, Ctrl+Space, lost releases, the Layers list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const proto = Object.getPrototypeOf(parseDocument('<p></p>').querySelector('p')).constructor.prototype;
const matches = proto.matches;
// (the small DOM has no :is(), rows, cells or classList: added here)
Object.defineProperties(proto, {
  matches: { value(selector) { return matches.call(this, selector.replace(/([^,]*?):is\(([^)]*)\)/g, (whole, before, list) => list.split(',').map(one => before + one.trim()).join(','))); } },
  rows: { get() { return this.all().filter(node => node.tag === 'tr'); } },
  cells: { get() { return this.children.filter(node => node.tag === 'td' || node.tag === 'th'); } },
  classList: { get() { const own = () => (this.getAttribute('class') || '').split(' ').filter(Boolean); return { contains: name => own().includes(name), add: name => this.setAttribute('class', own().concat(name).join(' ')), remove: name => this.setAttribute('class', own().filter(one => one !== name).join(' ')) }; } },
});
const parsed = html => parseDocument(html).children[0];
Object.defineProperty(Object.getPrototypeOf(parsed('<p>a</p>').firstChild), 'textContent', { get() { return this.text; }, set(value) { this.text = value; } });   // (a text node takes new words)
const ui = key => key;
const listeners = () => { const on = {}; return { on, window: { addEventListener: (type, run) => { on[type] = run; }, removeEventListener: (type, run) => { if (on[type] === run) delete on[type]; } } }; };

test('paste: after a picture frame, a group and a list, never inside them; points join their list', () => {
  const scene = parsed('<section><div class="content"><div class="image-frame"><img></div><ul><li></li></ul><div class="is-free" data-group=""><p></p></div></div></section>');
  const canvas = load(['layoutAnchorOf', 'insertAnchor'].map(name => [name, '18-canvas-buttons-2.js']));
  const editorCanvas = { scene, selected: null, isFree: element => element.classList.contains('is-free'), layoutAnchorOf: canvas.layoutAnchorOf, insertAnchor: canvas.insertAnchor };
  const { pasteAnchor } = load([['pasteAnchor', '19-tools-clipboard.js']], { editorCanvas });
  const after = (selector, points) => { editorCanvas.selected = scene.querySelector(selector); return pasteAnchor.call({ group: [] }, points); };
  assert.equal(after('img', false), scene.querySelector('.image-frame'));
  assert.equal(after('p', false), null);
  assert.equal(after('li', false), scene.querySelector('ul'));
  assert.equal(after('li', true), scene.querySelector('li'));
});

test('copying an element out of a turned group keeps its place and angle', () => {
  const group = { style: { rotate: '90deg' }, offsetWidth: 200, offsetHeight: 100, hasAttribute: name => name === 'data-group' };
  const scene = { clientLeft: 0, clientTop: 0, hasAttribute: () => false };
  group.parentElement = scene;
  const values = new Map([[group, { '--x': 100, '--y': 100 }]]);
  const doc = parseDocument('<p class="is-free"></p>'), element = doc.children[0];
  Object.defineProperties(element, { parentElement: { value: group }, offsetWidth: { value: 20 }, offsetHeight: { value: 10 }, style: { value: { rotate: '' } } });
  values.set(element, { '--x': 0, '--y': 0 });
  const written = {};
  element.cloneNode = () => { const copy = parsed('<p class="is-free"></p>'); copy.style = { setProperty: (name, value) => { written[name] = value; } }; Object.defineProperty(copy, 'outerHTML', { get: () => JSON.stringify({ ...written, rotate: copy.style.rotate }) }); return copy; };
  const outline = load(['outOfGroup', 'angleSum'].map(name => [name, '18-canvas-outline.js']));
  const editorCanvas = { scene, isFree: () => true, freeValue: (node, name) => values.get(node)[name], boxInStage: () => ({ left: 0, top: 0 }), freeOrigin: () => ({ left: 0, top: 0 }), outOfGroup: outline.outOfGroup, angleSum: outline.angleSum };
  editorCanvas.outOfGroup = editorCanvas.outOfGroup.bind(editorCanvas);
  const { copyHtml } = load(['copyHtml'], { editorCanvas, editorLanguages: { restoreFromCanvas() {} }, editorCode: { carryRules() {} }, assetRefsOf: () => [], hasOwn: () => false });
  // the member's middle (10, 5) is (-90, -45) from the group's middle (200, 150); turned 90 degrees: (245, 60)
  assert.deepEqual(JSON.parse(copyHtml.call({}, element, {}, {})), { '--x': '235px', '--y': '55px', rotate: '90deg' });
});

test('dragging along: a selected element in a turned group moves the same way on the slide', () => {
  const style = () => { const values = {}; return { values, setProperty: (name, value) => { values[name] = value; } }; };
  const other = { style: style() };
  const { dragMoveBy } = load([['dragMoveBy', '18-canvas-drag.js']], { CONFIG: { stage: { width: 1000, height: 1000 } } });
  const drag = { element: { style: style() }, start: { left: 0, top: 0 }, sceneBox: {}, followers: [{ other, x: 50, y: 50, turn: Math.PI / 2 }] };
  dragMoveBy.call({ showGuides() {}, keepOnSlide: x => x }, drag, {}, 10, 0, true);
  assert.deepEqual(plain(other.style.values), { '--x': '50px', '--y': '40px' });
});

test('dragging and nudging an element inside a turned group: it follows the pointer and the arrow keys on the slide', () => {
  const style = () => { const values = { '--x': '50px', '--y': '50px' }; return { values, setProperty: (name, value) => { values[name] = value; } }; };
  const scene = {}, group = { style: { rotate: '90deg' }, parentElement: scene }, inside = { style: style(), parentElement: group, offsetWidth: 10, offsetHeight: 10 }, other = { style: style(), parentElement: scene };
  const outline = load(['turnAbove', 'alongGroup'].map(name => [name, '18-canvas-outline.js']));
  const { dragMoveBy, movedInTurnedGroup, keepOnSlide } = load(['dragMoveBy', 'movedInTurnedGroup', 'keepOnSlide'].map(name => [name, '18-canvas-drag.js']), { CONFIG: { stage: { width: 1000, height: 1000 }, editor: { keepOnSlidePx: 5 } } });
  const editorCanvas = { scene, ...outline, movedInTurnedGroup, keepOnSlide, showGuides() {}, freeValue: (node, name) => parseFloat(node.style.values[name]) };
  dragMoveBy.call(editorCanvas, { element: inside, start: { left: 50, top: 50 }, turnedBox: { left: 400, top: 400, width: 10, height: 10 }, followers: [{ other, x: 50, y: 50, turn: -Math.PI / 2 }] }, {}, 20, 0, false);
  assert.deepEqual([inside.style.values, other.style.values].map(plain), [{ '--x': '50px', '--y': '30px' }, { '--x': '70px', '--y': '50px' }]);
  const { shift } = load([['shift', '19-tools-clipboard-2.js']], { editorCanvas });
  shift(inside, 5, 0); shift(other, 5, 0);
  assert.deepEqual([inside.style.values, other.style.values].map(plain), [{ '--x': '50px', '--y': '25px' }, { '--x': '75px', '--y': '50px' }]);
});

const table = () => parsed('<table class="data-table"><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr><tr><td>2</td></tr></tbody></table>');

test('Delete with several table parts: cells are emptied, the header and the last body row stay', () => {
  const grid = table(), [head, first, second] = grid.rows;
  let steps = 0;
  const editorCanvas = { selected: null, leaving: () => () => {}, change: run => { steps++; run(); }, selectElement() {} };
  const { deleteGroup } = load([['deleteGroup', '19-tools-arrange.js']], { editorCanvas, editorLayers: { refusesRemoval: () => false }, editor: { withCommandLabel: (label, run) => run() }, ui, showToast() {} });
  deleteGroup.call({ group: [head, first, second, grid.querySelector('thead'), head.cells[0]] });
  assert.deepEqual(grid.rows.map(row => row.textContent), ['', '2']);
  assert.equal(steps, 1);
  assert.ok(grid.querySelector('thead'));
});

test('Duplicate with several table parts says to use the table buttons and adds nothing', () => {
  const grid = table(), said = [];
  let steps = 0;
  const { duplicateGroup } = load([['duplicateGroup', '19-tools-arrange.js']], { editorCanvas: { change: () => { steps++; } }, editorLayers: { refusesInto: () => false }, ui, showToast: text => said.push(text) });
  duplicateGroup.call({ group: [...grid.querySelectorAll('td')], inDocumentOrder: list => list });
  assert.equal(steps, 0);
  assert.deepEqual(said, ['editor.tableUseButtons']);
});

test('a unit typed with a counted number replaces a unit, never a word', () => {
  const { placeCountUpWords } = load(['placeCountUpWords']);
  const after = text => { const holder = parsed('<p><span></span></p>'), number = holder.children[0]; number.after(holder.createTextNode(text)); number.after = typed => proto.after.call(number, holder.createTextNode(typed)); placeCountUpWords(number, { before: '', after: ' mln' }); return holder.children.slice(1).map(node => node.textContent).join('|'); };
  for (const word of [' users', ' NEW', ' jaar', ' jours', ' mois']) assert.equal(after(word), ' mln|' + word, word);
  for (const unit of ['M', '%', 'k', '€', 'Md€', 'bn', 'km/h', 'm²', 'kr', 'Mio.', 'mld.', 'TWh', 'ml', 'cl', 'l']) assert.equal(after(unit), ' mln', unit);
});

test('Show as chart keeps a freely placed table free, with its name, hidden state and rules', () => {
  const doc = parseDocument('<section><table class="is-free" style="--x:5px" data-editor-name="Sales" data-editor-hidden="" data-css="a"><tr><td>x</td><td>1</td></tr><tr><td>y</td><td>2</td></tr></table></section>');
  const scene = doc.querySelector('section'), marked = [];
  const editorCanvas = { scene, offerRoom() {}, change: run => run(), blockHtml: () => '<figure class="chart"><table></table></figure>', markFreeHolder: node => marked.push(node) };
  const context = load(['writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'chartNoteSplit', 'tableAsChart', 'writeChartRows', 'chartLineSplit'], {
    editorCanvas, editor: {}, ui, showToast() {}, CONFIG: { editor: { chartTableRows: 8 } }, editorLanguages: { restoreFromCanvas() {} }, editorLayers: { refuses: () => false },
    chartSeriesOf: () => [], chartRowsOf: () => [], requestAnimationFrame() {}, document: Object.assign(doc, { documentElement: { lang: 'en' }, getElementById: () => null }),
  });
  editorCanvas.writeChartRows = context.writeChartRows;
  editorCanvas.chartLineSplit = context.chartLineSplit;
  context.tableAsChart.call({ pastedTotals: new WeakMap(), group: [] }, doc.querySelector('table'));
  const chart = scene.querySelector('figure');
  assert.ok(chart.classList.contains('is-free'));
  assert.deepEqual(['data-editor-name', 'data-editor-hidden', 'data-css'].map(name => chart.getAttribute(name)), ['Sales', '', 'a']);
  assert.deepEqual(marked, [scene]);
});

test('Ctrl+Space taking the second element out redraws the Element tab', () => {
  const scene = { contains: () => true }, a = { contains: () => false }, b = { contains: () => false };
  let drawn = 0;
  const { keyPick } = load(['keyPick'], { editorCanvas: { scene, finishTyping() {}, selectElement() {} }, editor: { renderPanel: () => { drawn++; } }, ui, showToast() {} });
  const tools = { keyPicks: [a, b], group: [a, b], drawGroup() {} };
  keyPick.call(tools, b);
  assert.deepEqual([tools.group.length, drawn], [0, 1]);
});

test('table rows and sections are no blocks to drag, and only body rows change places in Layers', () => {
  const grid = table(), scene = parsed('<section></section>');
  scene.append(grid);
  const { canReorder } = load(['canReorder']);
  const canvas = { scene };
  for (const selector of ['tr', 'thead', 'tbody', 'th', 'td']) assert.equal(canReorder.call(canvas, grid.querySelector(selector)), false, selector);
  let moves = 0;
  const { moveRow } = load([['moveRow', '20-extras-layers.js']], { editor: {}, ui, editorCanvas: { change: () => { moves++; } } });
  const move = element => moveRow.call({ refuses: () => false }, element, null);
  [grid.querySelector('thead'), grid.querySelector('tbody'), grid.rows[0], grid.querySelector('td')].forEach(move);
  assert.equal(moves, 0);
  move(grid.rows[1]);
  assert.equal(moves, 1);
});

test('a layout drag whose release was lost ends without moving the block', () => {
  const { on, window } = listeners();
  let dropped = 0;
  const { startReorder } = load([['startReorder', '18-canvas-select-2.js']], { window, editorLayers: { refuses: () => false, refusesInto: () => false }, editor: { element: { classList: { add() {}, remove() {} } } },
    editorCommands: { placeBar() {} }, requestAnimationFrame: run => run(), CONFIG: { editor: { detachPx: 24 }, stage: { width: 100, height: 100 } }, clamp: v => v });
  const element = { parentElement: { children: [] }, classList: { add() {}, remove() {} } };
  startReorder.call({ selected: element, scale: 1, isFree: () => false, canReorder: () => true, finishTyping() {}, stageElement: { querySelector: () => ({ querySelector: () => ({}) }) },
    boxInStage: () => ({ left: 0, top: 0, width: 1, height: 1 }), stagePoint: () => ({ x: 500, y: 500 }), copyBadge() {}, dropFreely: () => { dropped++; }, dropInLayout: () => { dropped++; } }, { preventDefault() {}, clientX: 0, clientY: 0 });
  on.pointermove({ pointerType: 'mouse', buttons: 0, clientX: 90, clientY: 90 });
  assert.equal(on.pointermove, undefined);
  assert.equal(dropped, 0);
});

test('a list row drag and a guide drag whose release was lost end and change nothing', () => {
  const rows = listeners();
  const { dragRow } = load([['dragRow', '19-tools-groups.js']], { window: rows.window });
  dragRow.call({}, { clientY: 0 }, { offsetParent: {}, getBoundingClientRect: () => ({}) }, () => null);
  rows.on.pointermove({ type: 'pointermove', pointerType: 'mouse', buttons: 0, clientY: 90 });
  assert.equal(rows.on.pointermove, undefined);
  const guides = listeners();
  let changes = 0;
  const { dragUserGuide } = load(['dragUserGuide'], { CONFIG: { stage: { width: 1920, height: 1080 }, editor: { snapPx: 8, gridPx: 40 } }, window: guides.window });
  dragUserGuide.call({ scale: 1, stageElement: { getBoundingClientRect: () => ({ left: 0, top: 0 }) }, userGuides: () => [{ axis: 'x', at: 500 }], setUserGuides: () => { changes++; } },
    { button: 0, preventDefault() {}, stopPropagation() {}, currentTarget: { style: {}, classList: { remove() {}, toggle() {} } } }, 0);
  guides.on.pointermove({ pointerType: 'mouse', buttons: 0, clientX: 90, clientY: 0 });
  assert.equal(guides.on.pointermove, undefined);
  assert.equal(changes, 0);
});

test('Alt+arrow in Layers leaves an element without a row where it is', () => {
  const parent = {}, listed = { parentElement: parent }, other = { parentElement: parent };
  let moves = 0;
  const { stepRow } = load([['stepRow', '20-extras-layers.js']]);
  stepRow.call({ listedLayers: () => [listed], moveRow: () => { moves++; }, focusRow() {} }, other, 1);
  assert.equal(moves, 0);
});

test('a Layers row dropped last goes before the notes, and the last one stays', () => {
  const run = dragged => {
    const scene = parsed('<section><p></p><p></p><aside class="speaker-notes"></aside></section>');
    const [first, second, notes] = scene.children;
    Object.defineProperties(first, { nextElementSibling: { value: second } });
    Object.defineProperties(second, { nextElementSibling: { value: notes } });
    let find = null, moved = 'nothing';
    const item = element => ({ element, offsetTop: 0, offsetHeight: 10, style: { getPropertyValue: () => '' }, getBoundingClientRect: () => ({ top: 0, height: 10 }), querySelector: () => element });
    const element = [first, second][dragged];
    const row = { querySelector: () => element, parentElement: { querySelectorAll: () => [item(first), item(second)] } };
    const { startRowDrag } = load([['startRowDrag', '20-extras-layers.js']], { editorCanvas: { scene }, editorTools: { dragRow: (event, dragRow, where) => { find = where; } } });
    startRowDrag.call({ elementOf: label => label, moveRow: (node, before) => { moved = before === notes ? 'before notes' : before; } }, { button: 0, pointerType: 'mouse', target: { closest: selector => (selector === '.layer-row' ? row : null) } });
    const spot = find(100);
    if (spot) spot.apply();
    return moved;
  };
  assert.equal(run(1), 'nothing');
  assert.equal(run(0), 'before notes');
});
