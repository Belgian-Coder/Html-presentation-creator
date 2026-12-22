// Round 336, third canvas batch: copied animations, joined points, units, series, table to chart, paste fields, clicks, video and take.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';

test('the eighth copy of an animation gets a new name', () => {
  const animationName = text => String(text).toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 40);
  const definitions = { pulse: {} };
  let name = 'pulse';
  const element = { getAttribute: () => name, setAttribute: (key, value) => { name = value; } };
  for (let n = 0; n < 9; n++) {
    let calls = 0;
    const guard = new Proxy(definitions, { getOwnPropertyDescriptor(target, key) { assert.ok(++calls < 100, 'endless'); return Reflect.getOwnPropertyDescriptor(target, key); } });
    const { copyAnimation: copy } = load([['copyAnimation', '18-canvas-buttons.js']], { animationName, hasOwn: (o, k) => Object.hasOwn(o, k), editor: { animations: () => guard, saveAnimations() {} } });
    copy.call({ change: work => work() }, element);
  }
  assert.equal(Object.keys(definitions).length, 10);
});

test('joined points keep their translations', () => {
  const node = (words, attributes) => ({ innerHTML: words, attributes: Object.keys(attributes).map(name => ({ name })), getAttribute: name => attributes[name] || null,
    setAttribute: (name, value) => { attributes[name] = value; }, data: attributes });
  const above = node('One', { 'data-tr-nl': 'Een' }), point = node('two', { 'data-tr-nl': 'twee', 'data-tr-fr': 'deux' });
  const source = sourceOf('backspaceAtStart', '18-editor-canvas-4.js');
  const from = source.indexOf('const joined'), to = source.indexOf('editorLanguages.joinNotes');
  assert.ok(from > 0);
  new Function('aboveText', 'point', 'texts', source.slice(from, to))(above, point, []);
  assert.deepEqual(plain(above.data), { 'data-tr-nl': 'Een twee', 'data-tr-fr': 'One deux' });
});

test('2M beside 500k is put on one scale', () => {
  const { dataSameScale, dataNumber } = load(['dataSameScale', 'dataNumber'], { hasOwn: (o, k) => Object.hasOwn(o, k) });
  const scale = dataSameScale(['2M', '€500k'].map(cell => cell.replace('€', '')), false);
  assert.equal(dataNumber(scale('2M'), false).value, 2000);
  assert.equal(scale('500k'), '500 k');
  assert.equal(dataSameScale(['2M', '3M'], false), null);
  assert.equal(dataSameScale(['2 s', '40%'], false), null);
});

test('the chart grid holds eight series', () => {
  const { columnsOf } = load([['columnsOf', '19c-grid.js']], {});
  assert.equal(columnsOf.call({}, { mode: 'pipes' }, [9]), 9);
});

test('a table with year columns keeps them as names', () => {
  const source = sourceOf('tableAsChart', '19-tools-clipboard.js');
  const from = source.indexOf('const headed'), to = source.indexOf('let head = hasHeader');
  assert.ok(from > 0);
  const names = new Function('table', 'rows', 'numeric', 'parseWrittenNumber', source.slice(from, to) + 'return hasHeader;');
  const table = { rows: [{ cells: [{ tagName: 'TD' }] }] };
  assert.equal(names(table, [['Region', '2025', '2026']], () => true, text => ({ ok: /^\d+$/.test(text) })), true);
});

test('a paste in the unit field stays there', () => {
  let pasted, replaced = 0;
  const { listenClipboard } = load([['listenClipboard', '19c-grid-keys.js']], {});
  listenClipboard.call({ clip: () => ({ text: '10\t20' }), replaceAll: () => replaced++ }, { box: { addEventListener: (type, action) => { if (type === 'paste') pasted = action; } } });
  pasted({ target: { closest: selector => (selector === 'input, textarea' ? {} : null) }, preventDefault() {} });
  assert.equal(replaced, 0);
});

test('a slide with a chart that takes clicks is not renumbered', () => {
  const { closeClickGaps } = load([['closeClickGaps', '19-tools-groups.js']], { ownStepsOf: () => 0 });
  const scene = { querySelectorAll: selector => { assert.ok(selector.startsWith('.chart'), 'renumbered'); return [{ closest: () => ({}) }]; } };
  assert.equal(closeClickGaps.call({}, scene), false);
});

test('a second video recording forgets the first plan, and another tab is refused', async () => {
  const source = sourceOf('record', '20e-editor-video-export.js');
  assert.match(source, /this\.plan = null;/);
  assert.match(source, /this\.mode === 'other'/);
  const { narrow } = load([['narrow', '20e-editor-video-export.js']], { window: { CropTarget: { fromElement: async () => ({}) } }, stage: {}, deck: { classList: { add() {}, remove() {} } } });
  assert.equal(await narrow.call({}, { cropTo: async () => { throw new Error('not this tab'); } }), 'other');
  assert.equal(await narrow.call({}, {}), 'tab');
});

test('a retake of the slide on show starts before its first click', () => {
  assert.match(sourceOf('record', '20e-editor-take.js'), /goToSlide\(index\); if \(state\.step\) goToStep\(0\);/);
});

test('a modifier key leaves an open list open', () => {
  let closed = 0;
  const { onHistoryKey } = load([['onHistoryKey', '20-extras-logo-history.js']], { document: {} });
  const self = { historyList: { querySelectorAll: () => [] }, typeIntoInsertSearch: () => false, focusBackTo: () => null, closeHistory: () => closed++ };
  assert.equal(onHistoryKey.call(self, { key: 'Shift', preventDefault() {} }), true);
  assert.equal(closed, 0);
});

test('a replaced video loses the old trim', () => {
  assert.match(sourceOf('applyReplacement', '18-canvas-files.js'), /'data-trim-start', 'data-trim-end'/);
});
