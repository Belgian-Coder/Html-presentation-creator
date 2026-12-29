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
  ['c', 'new row', 'row gone'].forEach(name => editor.pushStep({ name }));
  assert.deepEqual(names(), ['c', 'new row', 'row gone']);
  editor.takeStepBack();
  editor.takeStepBack();   // (an empty row that was made and went: two steps, both oldest ones come back)
  assert.deepEqual(names(), ['a', 'b', 'c']);
});

test('Form view: an effect card stays as it is when only the ids of its notes count on; a changed setting draws it anew', () => {
  const { groupKey, plainIds } = load([['groupKey', '20g-editor-form-fields.js'], ['plainIds', '20g-editor-form-fields.js']], {});
  const key = html => groupKey.call({ plainIds }, { type: 'effect', path: '1', html }, () => '');
  assert.equal(key('<input value="3" aria-describedby="fieldNote3"><small id="fieldNote3">'), key('<input value="3" aria-describedby="fieldNote40"><small id="fieldNote40">'));
  assert.notEqual(key('<input value="3">'), key('<input value="4">'));
  assert.match(sourceOf('fillCard', '20g-editor-form-2.js'), /const shape = this\.plainIds\(html\)/);
});

test('Form view: a button drawn anew under the press still gets its click, once', async () => {
  const page = parseDocument('<html><body><article class="editor-form-card"><button>A</button><button>Edit data</button></article></body></html>');
  const card = page.querySelector('article'), clicks = [];
  const fresh = () => { card.querySelectorAll('button').forEach(button => { button.isConnected = false; }); card.innerHTML = '<button>A</button><button>Edit data</button>'; card.querySelectorAll('button').forEach((button, at) => { button.isConnected = true; button.click = () => clicks.push(at); }); };
  fresh();
  const { pressOf, keepPress } = load([['pressOf', '20g-editor-form.js'], ['keepPress', '20g-editor-form.js']], { FORM_PRESS: 'button', CONFIG: { editor: { lostClickMs: 1 } }, setTimeout });
  const form = { pressOf, keepPress, pressed: null }, button = at => card.querySelectorAll('button')[at], wait = () => new Promise(done => setTimeout(done, 20));
  const press = (from, change, to, native) => { form.pressed = form.pressOf(button(from)); if (change) fresh(); form.keepPress(button(to)); if (native) form.pressed = null; return wait(); };
  await press(1, true, 1);
  assert.deepEqual(clicks, [1]);
  await press(1, false, 1);   // (not drawn anew: the browser's own click)
  await press(1, true, 0);    // (let go on another button)
  await press(1, true, 1, true);   // (the browser's click came after all)
  assert.deepEqual(clicks, [1]);
});

test('Form view: the speaker notes grow on a touch screen when the browser cannot do it itself', () => {
  for (const [native, touch, height] of [[false, true, '302px'], [true, true, ''], [false, false, '']]) {
    const { onInput, refreshValues, fitNotes } = load(['onInput', 'refreshValues', 'fitNotes'].map(name => [name, '20g-editor-form-2.js']), {
      CSS: { supports: () => native }, document: { activeElement: null },
      editor: { element: { classList: { contains: () => touch } }, textToNotes() {}, notesToText: () => 'words' },
      editorCanvas: { scene: { querySelector: () => null }, noteTyping() {} },
    });
    const field = () => ({ dataset: { formKey: 'notes' }, value: 'words', style: { height: '' }, scrollHeight: 300, clientHeight: 130, closest: () => true });
    const typed = field(), shown = field();
    onInput.call({ fitNotes }, typed);
    refreshValues.call({ fitNotes }, { element: { querySelectorAll: () => [shown] } }, true);
    assert.deepEqual([typed.style.height, shown.style.height], [height, height]);
  }
});

test('opening the keyboard keeps the line with the caret of a tall speaker note in view', () => {
  for (const [name, boxTop, expected] of [['caret in view: no scroll', -400, 600], ['caret under the keyboard', 100, 1088], ['caret above the form', -700, 532]]) {
    const input = { dataset: { formKey: 'notes' }, closest: () => null, getBoundingClientRect: () => ({ top: boxTop, bottom: boxTop + 680, height: 680 }) };
    const element = { scrollTop: 600, contains: () => true, getBoundingClientRect: () => ({ top: 0, bottom: 300 }) };
    const { keepInView } = load([['keepInView', '20g-editor-form-2.js']], { document: { activeElement: input } });
    keepInView.call({ on: true, element, caretDepth: () => 680 }, input);
    assert.equal(element.scrollTop, expected, name);
  }
});
