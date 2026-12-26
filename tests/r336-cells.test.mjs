// Round 336: copied table cells and rows, locked texts with the keyboard, no-break spaces in numbers, a section header's second text, resizing in a turned group.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';

test('typing, pasting and Backspace in a locked text reached with Tab change nothing; Tab goes on', () => {
  const asked = [], tabs = [], done = [];
  const { onTypingKey } = load([['onTypingKey', '18-editor-canvas-fx.js']], { editorLayers: { isLocked: () => true, refuses: list => { asked.push(list.length); return true; } }, editorTools: { onKey: event => tabs.push(event.key) }, editorGrid: { onTableKey: () => done.push('grid') } });
  const canvas = { codeKey: () => done.push('code'), indentPoint: () => done.push('indent'), enterInText: () => done.push('enter'), backspaceAtStart: () => done.push('back'), formatSelection: () => done.push('format') };
  const press = (key, more) => { let stopped = false; onTypingKey.call(canvas, { key, target: { isContentEditable: true, closest: () => null }, preventDefault: () => { stopped = true; }, ...more }); return stopped; };
  assert.deepEqual([press('Backspace'), press('Delete'), press('Enter'), press('b', { ctrlKey: true })], [true, true, true, true]);
  assert.equal(press('Tab'), false);
  press('x');
  assert.deepEqual([asked.length, tabs, done], [4, ['Tab'], []]);
});

test('a no-break space that holds a number together stays in the file; the one Chrome types at the end of a word goes', () => {
  const rule = /nodeValue\.replace\((\/.*?\/g), (\(space, at, text\) => .*?)\);\n/.exec(sourceOf('cleanCopy'));
  assert.ok(rule, 'the rule is in cleanCopy');
  const clean = new Function('text', 'return text.replace(' + rule[1] + ', ' + rule[2] + ')');
  const _ = '\u00a0';
  assert.equal(clean('10' + _ + '000 et 5' + _ + '%, 3' + _ + 'km'), '10' + _ + '000 et 5' + _ + '%, 3' + _ + 'km');
  assert.equal(clean('a' + _ + 'word' + _ + ' and 5' + _), 'a word  and 5 ');
  assert.equal(clean('Vraiment' + _ + '? «' + _ + 'oui' + _ + '»'), 'Vraiment' + _ + '? «' + _ + 'oui' + _ + '»');
});

test('a resize in a turned group follows the pointer along the sides of the element', () => {
  const scene = {}, group = { style: { rotate: '90deg' }, parentElement: scene }, element = { parentElement: group, offsetWidth: 100, offsetHeight: 50, style: { setProperty() {} } };
  const { turnAbove, alongGroup } = load(['turnAbove', 'alongGroup'].map(name => [name, '18-canvas-outline.js']));
  const { dragResize } = load([['dragResize', '18-canvas-drag.js']], { getComputedStyle: () => ({}) });
  let local = null;
  dragResize.call({ scene, freeValue: () => 0, turnAbove, alongGroup, showDragReadout() {}, dragResizeBox: (drag, step) => { local = step.local; } }, { element, start: { left: 0, top: 0, outerWidth: 100, outerHeight: 50 }, turn: { cos: 1, sin: 0 }, dir: 'e' }, {}, 0, 30, false);
  assert.deepEqual(plain(local), { x: 30, y: 0 });
});

test('Stop after the share ended waits for the last data; a recorder error still ends the take', () => {
  const run = (state, failed) => {
    const timers = [], ended = [], current = { segment: {}, started: 0, recorder: { state, stop() {} } };
    const { stop } = load([['stop', '20e-editor-take.js']], { performance: { now: () => 5 }, clearInterval() {}, setTimeout: (work, ms) => timers.push({ work, ms }), runSafely: (name, work) => work() });
    stop.call({ phase: 'recording', current, mark() {}, passed: () => 5, finish: () => ended.push(1) }, failed);
    return { ended, timers };
  };
  const late = run('inactive', false);
  assert.equal(late.ended.length, 0);
  late.timers[0].work();
  assert.equal(late.ended.length, 1);
  assert.equal(run('inactive', true).timers[0].ms, 2500);
});
