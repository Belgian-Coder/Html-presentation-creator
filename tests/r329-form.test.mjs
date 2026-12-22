// Round 15 of the loop: Edit data in Form view, and an undo list that is full.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('Form view: Edit data of an effect opens (nothing is selected there, so the form opens the window itself)', () => {
  const button = load([['buttonHtml', '19c-grid.js']], { escapeHtml: text => text, uiIcon: () => '', ui: key => key }).buttonHtml.call({}, { min: 2 });
  assert.match(button, /data-action="edit-grid"/);
  const card = { id: 'card' }, stubs = { escapeHtml: text => text, ui: key => key, editorLayers: { isLocked: () => false }, editorTouch: {}, editorGrid: {} };
  const { bodyHtml } = load([['bodyHtml', '20g-editor-form-fields.js']], stubs);
  const html = bodyHtml.call({ langAttribute: () => '' }, { groups: [{ type: 'effect', path: '1', node: {}, html: button + button }] }, card);
  assert.equal(html.match(/data-form="grid"/g).length, 2);
  assert.doesNotMatch(html, /data-action="edit-grid"/);
});

test('Form view: the chart of the grid window stays on the slide of its card when another slide opens meanwhile', () => {
  const page = parseDocument('<html><body><article class="editor-form-card"><textarea data-form-chart="0"></textarea></article></body></html>');
  const slide = target => parseDocument('<html><body><section><figure data-target="' + target + '"></figure></section></body></html>').querySelector('section');
  page.querySelector('textarea').dataset = { formChart: '0' };
  const own = slide(80), open = slide(20);
  const { chartOf, atPath } = load([['chartOf', '20g-editor-form-2.js'], ['atPath', '20g-editor-form-fields.js']], { editorCanvas: { scene: open } });
  const form = { atPath, cards: [{ element: page.querySelector('article'), scene: own }] };
  assert.equal(chartOf.call(form, page.querySelector('textarea')).getAttribute('data-target'), '80');
  assert.match(sourceOf('open', '19c-grid-window.js'), /editorForm\.chartOf\(state\.locate\(\)\)/);
});

test('Edit data: the compared series is written with the rows', () => {
  const kept = {}, figure = { setAttribute: (key, value) => { kept[key] = value; }, removeAttribute: key => { delete kept[key]; } };
  const { writeChartGrid } = load([['writeChartGrid', '18-canvas-element-2.js']], {});
  const canvas = { writeChartRows() {} };
  writeChartGrid.call(canvas, figure, { dataset: { gridCompare: 'C' } }, '');
  assert.equal(kept['data-compare'], 'C');
  writeChartGrid.call(canvas, figure, { dataset: { gridCompare: '' } }, '');
  assert.equal('data-compare' in kept, false);
});

test('a stopped drag on a full undo list keeps the oldest step', () => {
  const { pushStep, takeStepBack } = load([['pushStep', '17-editor-undo.js'], ['takeStepBack', '17-editor-undo.js']], { CONFIG: { editor: { undoSteps: 3 } }, editorLayers: {}, fadeOut() {} });
  const editor = { history: [], future: [], pushStep, takeStepBack }, names = () => plain(editor.history.map(step => step.name));
  ['a', 'b', 'c'].forEach(name => editor.pushStep({ name }));
  editor.pushStep({ name: 'drag' });
  assert.deepEqual(names(), ['b', 'c', 'drag']);
  editor.takeStepBack();
  assert.deepEqual(names(), ['a', 'b', 'c']);
  editor.takeStepBack();   // (only the step that pushed one out brings it back)
  assert.deepEqual(names(), ['a', 'b']);
});
