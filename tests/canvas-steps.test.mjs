// Unit tests of pure steps of the editor's canvas and tools: where a dragged block goes in a layout (18-canvas-select-2.js), the edge scroll
// of the slide list (20f-editor-touch-slides.js), the pull of timeline marks (19-tools-groups.js), Record's keyframes (20b-motion-path.js) and the icon grid's window (19b-icon-library.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['reorderTarget', 'insertLineStyle', 'edgeScrollSpeed', 'nearestMark', 'KEYFRAME_DEFAULTS', 'keyValueAt', 'keyframesFromTimes', 'iconWindow'], { CELL_WIDTH: 88, CELL_HEIGHT: 88 });
const box = (left, top, width = 100, height = 50) => ({ left, top, width, height });

test('reorderTarget: blocks side by side go across, stacked ones up and down; before or after by the middle', () => {
  const row = [{ node: 'a', box: box(0, 0) }, { node: 'b', box: box(120, 0) }];
  assert.deepEqual(plain(ctx.reorderTarget(row, box(240, 0), { x: 130, y: 20 })), { node: 'b', box: box(120, 0), before: true, across: true });
  assert.deepEqual(plain(ctx.reorderTarget(row, box(240, 0), { x: 90, y: 20 })), { node: 'a', box: box(0, 0), before: false, across: true });
  const column = [{ node: 'a', box: box(0, 0) }, { node: 'b', box: box(0, 70) }];
  const below = ctx.reorderTarget(column, box(0, 140), { x: 50, y: 110 });
  assert.equal(below.node, 'b');
  assert.equal(below.across, false);
  assert.equal(below.before, false);
});

test('insertLineStyle: a line beside the block (across) or over and under it', () => {
  assert.deepEqual(plain(ctx.insertLineStyle({ box: box(100, 10), before: true, across: true }, 4)), { left: '92px', top: '10px', width: '4px', height: '50px' });
  assert.deepEqual(plain(ctx.insertLineStyle({ box: box(100, 10), before: false, across: false }, 4)), { left: '100px', top: '64px', width: '100px', height: '4px' });
});

test('edgeScrollSpeed: 0 in the middle, faster the closer to an end, minus at the start', () => {
  assert.equal(ctx.edgeScrollSpeed(300, 0, 600, 56), 0);
  assert.equal(ctx.edgeScrollSpeed(0, 0, 600, 56), -14);
  assert.equal(ctx.edgeScrollSpeed(50, 0, 600, 56), -2);
  assert.equal(ctx.edgeScrollSpeed(600, 0, 600, 56), 14);
});

test('nearestMark: the closest mark within reach, none beyond it', () => {
  const marks = [{ at: 0, text: 'a' }, { at: 500, text: 'b' }, { at: 560, text: 'c' }];
  assert.equal(ctx.nearestMark(marks, 540, 100).text, 'c');
  assert.equal(ctx.nearestMark(marks, 250, 100), undefined);
});

test('keyValueAt: in a straight line between keyframes, the nearest outside them, the default without any', () => {
  const keys = [{ time: 0, x: 0 }, { time: 1000, x: 100 }, { time: 2000 }];
  assert.equal(ctx.keyValueAt(keys, 'x', 250), 25);
  assert.equal(ctx.keyValueAt(keys, 'x', -5), 0);
  assert.equal(ctx.keyValueAt(keys, 'x', 3000), 100);
  assert.equal(ctx.keyValueAt(keys, 'opacity', 500), 1);
});

test('keyframesFromTimes: sorted, delay and duration from the first and last, at in %, the later of two at one moment kept', () => {
  const result = plain(ctx.keyframesFromTimes([{ time: 1500, x: 9 }, { time: 500, x: 1 }, { time: 500.01, x: 2 }]));
  assert.deepEqual(result, { delay: 500, duration: 1000, keyframes: [{ x: 2, at: 0 }, { x: 9, at: 100 }] });
});

test('iconWindow: the columns that fit, and the icons in view with a row more on each side', () => {
  assert.deepEqual(plain(ctx.iconWindow(440, 0, 264, 100)), { wide: 5, cell: 88, rows: 20, from: 0, to: 20 });
  assert.deepEqual(plain(ctx.iconWindow(440, 880, 264, 100)), { wide: 5, cell: 88, rows: 20, from: 45, to: 70 });
  assert.equal(ctx.iconWindow(50, 0, 100, 10).wide, 1);
});
