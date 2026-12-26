// Round 336, second canvas batch: Cut, a saved take, Backspace, series highlights, data tables, layers, copies and layouts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('Cut copies what Delete takes away', () => {
  const card = { name: 'card' }, title = { name: 'title' }, copied = [];
  const { copy } = load([['copy', '19-tools-clipboard.js']], { editorCanvas: { selected: title, repeatUnitOf: () => card, runAction() {} }, editor: { modelAssets: () => ({}) }, editorLayers: { refusesRemoval: () => false },
    sessionStorage: { setItem() {} }, DECK_ID: 'd', ui: key => key, showToast() {} });
  copy.call({ group: [], copyCount: 0, clipboardLabel: () => 'x', copiedCells: () => null, copyHtml: member => { copied.push(member.name); return ''; } }, true);
  assert.deepEqual(copied, ['card']);
});

test('a saved take stays stored until New take or Close tab', async () => {
  const forgotten = [], cards = [];
  const context = load([['saved', '20e-editor-take.js'], 'takeLetGo', 'takeForget', 'takeRetakenElsewhere', 'takeLockName', 'takeHold'], { exportFileName: () => 'take.webm', exportStem: () => '', formatMinutesSeconds: () => '1:00', takeJoinPlan: () => ({ total: 1000 }), downloadFile() {}, transcriptKeeper: { offerForTake() {} }, ui: key => key, window: { close() {} } });
  const recorder = { segments: [{ id: 'a' }], leftInStore: [], owner: () => 'x', release() {}, ask: async () => null, forget: async ids => forgotten.push(...ids), showStart: () => cards.push('start'), showCard: (title, words, part, buttons) => cards.push(buttons) };
  await context.saved.call(recorder, { type: 'video/webm', size: 10 }, 'video/webm');
  assert.deepEqual(forgotten, []);
  cards[0].find(button => button[0] === 'take.newTake')[1]();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual([forgotten, recorder.segments.length, cards[1]], [['a'], 0, 'start']);
});

test('Backspace at the start of a point moves all of it up, and not while a translation is shown', () => {
  assert.match(sourceOf('backspaceAtStart', '18-editor-canvas-4.js'), /editorLanguages\.code\(\)[\s\S]*Array\.from\(point\.childNodes\)/);
});

test('a new point drops the old counting number and its sign', () => {
  const { dropPointExtras } = load([['dropPointExtras', '18-editor-canvas-4.js']], { Node: { ELEMENT_NODE: 1 } });
  const removed = [], node = (name, element, count) => ({ name, nodeType: element ? 1 : 3, contains: () => false, matches: selector => (count ? selector.includes('count-up') : false), remove: () => removed.push(name) });
  const words = node('words', true), number = node('number', true, true), sign = node('sign', false);
  dropPointExtras({ querySelector: () => number, childNodes: [words, number, sign] }, words);
  assert.deepEqual(removed, ['number', 'sign']);
});

test('fewer chart series keep the story highlights', () => {
  let written = '';
  const value = text => ({ valueText: text, value: Number(text) });
  const series = [{ name: 'Ours', highlight: false, focus: 2 }, { name: 'B' }, { name: 'C' }];
  const { setChartSeries } = load([['setChartSeries', '18-canvas-element-place.js']], { chartRowsOf: () => [{ label: 'x', values: ['1', '2', '3'].map(value) }], chartSeriesOf: () => series,
    chartRowsText: () => '| Ours [Ahead @2] | B | C\nx | 1 | 2 | 3', chartCellText: item => item.valueText, chartHeaderRow: () => true, ui: key => key, editor: {}, setTimeout() {} });
  setChartSeries.call({ writeChartRows: (figure, text) => { written = text; } }, { querySelectorAll: () => [] }, 2);
  assert.equal(written.split('\n')[0].trim(), '| Ours [Ahead @2] | B');
});

test('Edit data keeps a series highlight without words and one at click 0', () => {
  const { split, join } = load([['split', '19c-grid.js'], ['join', '19c-grid.js'], 'chartNoteSplit', 'chartCellText', 'fxParts'], {});
  const spec = { mode: 'pipes', notes: true, chart: true };
  for (const line of ['| Ours [ @2] | B', '| Ours [Ahead @0] | B']) assert.equal(join(split.call({}, line, spec), spec).trim(), line);
});

test('a series column moved right keeps its callout with it', () => {
  const { moveColumn } = load([['moveColumn', '19c-grid-tools.js']], { ui: key => key });
  const state = { columns: 3, spec: { colours: ['red'] }, rows: [{ cells: ['l', '1', '2'], notes: [null, 'note'] }] };
  moveColumn.call({ snap() {}, render() {}, say() {}, later() {} }, state, 1, 1, 0);
  assert.deepEqual([state.rows[0].notes, state.spec.colours], [[null, null, 'note'], ['', 'red']]);
});

test('a chart with several series is not written by a data table', () => {
  const { read } = load([['read', '19c-tables.js']], { ui: key => key, chartSeriesOf: () => [{}, {}], chartRowsOf: () => [] });
  const host = { getAttribute: name => (name === 'data-from-table' ? 't' : null) };
  assert.equal(read.call({}, host, { id: 'chart' }, [{ name: 't', columns: ['a', 'b'], rows: [['x', '1']] }]).problem, 'data.chartSeries');
});

test('a table bigger than the window allows says so', () => {
  const said = [], { sayCut } = load([['sayCut', '19c-tables-changes.js']], { ui: key => key, showToast: text => said.push(text) });
  sayCut.call({ MAX_ROWS: 200, MAX_COLUMNS: 20 }, 350, 3);
  assert.deepEqual(said, ['data.tooManyRows']);
});

test('To the back goes behind an element sent back before', () => {
  const item = z => ({ style: { zIndex: z }, contains: () => false, getBoundingClientRect: () => ({}) });
  const a = item('-1'), b = item('');
  const { layerExtreme } = load(['layerExtreme'], { editorLayers: { refuses: () => false }, editorCanvas: { change: work => work(), scene: { querySelectorAll: () => [a, b] } }, showToast() {}, ui: key => key });
  layerExtreme.call({ layerTargets: () => [b], highestLayer: () => 1 }, false);
  assert.ok(Number(b.style.zIndex) < -1);
});

test('Remove all on empty table cells keeps one row', () => {
  const body = { children: [], matches: () => false };
  const row = () => ({ parentElement: body, textContent: '', matches: () => true, contains: node => false, remove() { body.children.splice(body.children.indexOf(this), 1); } });
  body.children.push(row(), row());
  body.textContent = '';
  const { dropEmptyTexts } = load(['dropEmptyTexts'], { editorLayers: { refusesRemoval: () => false }, editor: {}, editorCanvas: { change: work => { try { work(); } catch (error) { /* parents */ } } } });
  const targets = body.children.slice();
  dropEmptyTexts.call({ emptyGoneOf: target => target }, targets);
  assert.equal(body.children.length >= 1, true);
});

test('Esc takes a drag back, and typed HTML may not be a frame', () => {
  assert.match(sourceOf('startDrag', '18-canvas-drag.js'), /keyEvent\.key === 'Escape'\) finish\(this\.dragCancel\)/);
  assert.match(sourceOf('parseHtml', '20e-editor-code-2.js'), /section, script, style, iframe, frame/);
});

test('a saved layout follows the slideCopy policy and copies to other slides lose canvas marks', () => {
  assert.match(sourceOf('saveAsTemplate', '19-tools-buttons.js'), /applyCopyPolicy\(copy, new Set\(\['slideCopy'\]\)\)/);
  assert.match(sourceOf('copyToSlides', '19-tools-style.js'), /stripRuntime\(holder\)/);
});

test('a cut-out of a cropped picture, a late preview and a turned-off code field', () => {
  assert.match(sourceOf('apply', '19d-picture-tools.js'), /drawImage\(source,/);
  assert.match(sourceOf('upgrade', '19d-picture-tools.js'), /this\.cutout !== cutout/);
  const element = { style: 'x', setAttribute(name, value) { this.style = value; }, removeAttribute() { this.style = null; } };
  const { onUnchanged } = load([['onUnchanged', '20e-editor-code-2.js']], { editorCanvas: {} });
  const code = { previewing: element, styleBefore: 'before' };
  onUnchanged.call(code, { dataset: { code: 'element' } });
  assert.deepEqual([element.style, code.styleBefore], ['before', undefined]);
});

test('a trim set with the keys is written before Save or Undo, and captions go off with a take', () => {
  assert.match(sourceOf('finishTyping', '18-editor-canvas-4.js'), /videoTrim\.commit\(videoTrim\.state\)/);
  const stopped = [], { takeRecorder } = load([['takeRecorder', '20e-editor-take.js']], { liveCaptions: { on: true, stop: () => stopped.push(1) } });
  takeRecorder.startedCaptions = true;
  takeRecorder.stopCaptions();
  assert.equal(stopped.length, 1);
});

test('B182: blocked New take and Close keep the Saved card and its download usable', async () => {
  for (const busy of [true, false]) {
    const downloads = [], words = [], blob = { type: 'video/webm', size: 10 };
    const { takeRecorder } = load(['takeRecorder', 'takeLetGo', 'takeForget', 'takeRetakenElsewhere', 'takeLockName', 'takeJoinPlan'], {
      takeHold: async () => busy ? null : () => {}, DECK_ID: 'd', ui: key => key, showToast: key => words.push(key),
      exportFileName: () => 'take.webm', exportStem: () => '', formatMinutesSeconds: () => '1:00',
      downloadFile: (name, data) => downloads.push(data), transcriptKeeper: { offerForTake() {} },
    });
    Object.assign(takeRecorder, { segments: [{ id: 'a', ms: 500 }], release() {}, showList() { this.card = 'list'; },
      showCard(title, words, part, buttons) { this.card = new Map(buttons.map(([name, press]) => [name, press])); },
      ask: async (mode, make) => ({ value: make({ getAll: () => [{ id: 'a', ms: 1000 }] }, { getAllKeys: () => ({ result: [['a', 0]] }) }) }) });
    await takeRecorder.saved(blob, blob.type);
    const saved = takeRecorder.card;
    for (const key of ['take.newTake', 'take.closeTab']) {
      await saved.get(key)();
      assert.equal(takeRecorder.card, saved);
      assert.equal(takeRecorder.phase, 'idle');
      saved.get('take.again')();
    }
    assert.deepEqual(words, Array(2).fill(busy ? 'take.recordingElsewhere' : 'take.changedElsewhere'));
    assert.deepEqual(downloads, [blob, blob, blob]);
  }
});
