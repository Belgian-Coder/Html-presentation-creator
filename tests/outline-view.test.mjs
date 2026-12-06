// Unit test of the editor's Outline view: how the outline's rows map back onto the slides (outlinePlan, 17-editor-outline-view.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { outlinePlan } = load(['outlinePlan']);
const plan = (before, rows) => plain(outlinePlan(before, rows));
const deck = () => [
  { ref: 'a', title: 'Why', points: [{ ref: 'a1', text: 'one', level: 1 }, { ref: 'a2', text: 'two', level: 1 }] },
  { ref: 'b', title: 'How', points: [{ ref: 'b1', text: 'first', level: 1 }, { ref: 'b2', text: 'detail', level: 2 }] },
];
const rowsOf = before => before.flatMap(slide => [{ level: 0, ref: slide.ref, text: slide.title }, ...slide.points.map(point => ({ level: point.level, ref: point.ref, text: point.text }))]);

test('the outline as read changes nothing', () => {
  const result = plan(deck(), rowsOf(deck()));
  assert.equal(result.changed, false);
  assert.equal(result.moved, false);
  assert.deepEqual(result.removed, []);
});
test('a retyped title or point is written, the rest is left alone', () => {
  const rows = rowsOf(deck());
  rows[0].text = 'Why now';
  rows[5].text = 'more detail';
  const result = plan(deck(), rows);
  assert.equal(result.changed, true);
  assert.deepEqual(result.slides.map(slide => [slide.titleChanged, slide.pointsChanged]), [[true, false], [false, true]]);
  assert.deepEqual(result.slides[1].points.map(point => point.changed), [false, true]);
});
test('slides swapped: the order moves, no words change', () => {
  const before = deck(), rows = [...rowsOf([before[1]]), ...rowsOf([before[0]])];
  const result = plan(before, rows);
  assert.equal(result.moved, true);
  assert.deepEqual(result.slides.map(slide => slide.ref), ['b', 'a']);
  assert.ok(result.slides.every(slide => !slide.titleChanged && !slide.pointsChanged));
});
test('a point moved to another slide keeps its ref; both slides change, nothing is removed', () => {
  const rows = rowsOf(deck());
  const [moved] = rows.splice(2, 1);   // "two" goes under "How"
  rows.push(moved);
  const result = plan(deck(), rows);
  assert.deepEqual(result.slides[0].points.map(point => point.ref), ['a1']);
  assert.deepEqual(result.slides[1].points.map(point => [point.ref, point.level, point.changed]), [['b1', 1, false], ['b2', 2, false], ['a2', 1, false]]);
  assert.deepEqual(result.removed, []);
});
test('a deleted point is removed; a new point and a new slide have no ref', () => {
  const rows = rowsOf(deck()).filter(row => row.ref !== 'a2');
  rows.splice(2, 0, { level: 1, ref: null, text: 'new point' });
  rows.push({ level: 0, ref: null, text: 'Next steps' }, { level: 1, ref: null, text: 'call Anna' });
  const result = plan(deck(), rows);
  assert.deepEqual(result.removed, ['a2']);
  assert.deepEqual(result.slides[0].points.map(point => [point.ref, point.text, point.changed]), [['a1', 'one', false], [null, 'new point', true]]);
  assert.deepEqual(result.slides[2], { ref: null, at: 6, title: 'Next steps', points: [{ ref: null, at: 7, text: 'call Anna', level: 1, changed: true }], titleChanged: true, pointsChanged: true, kept: false });
  assert.equal(result.moved, true);
});
test('a new title or point with no words yet waits', () => {
  const rows = rowsOf(deck());
  rows.push({ level: 1, ref: null, text: ' <br>' }, { level: 0, ref: null, text: '' });
  const result = plan(deck(), rows);
  assert.equal(result.changed, false);
  assert.equal(result.slides.length, 2);
});
test('a sub-point right under a title is a point; Shift+Tab on a point makes a new slide that takes the points under it', () => {
  const rows = rowsOf(deck());
  rows[4] = { level: 0, ref: null, text: 'first' };   // "first" became a title: "detail" goes with it
  const result = plan(deck(), rows);
  assert.deepEqual(result.slides.map(slide => slide.title), ['Why', 'How', 'first']);
  assert.deepEqual(result.slides[2].points.map(point => [point.ref, point.level]), [['b2', 1]]);
  assert.deepEqual(result.removed, ['b1']);
});
test('a slide no row names stays after the slide it followed; its points are not removed', () => {
  const before = [...deck(), { ref: 'c', title: 'End', points: [{ ref: 'c1', text: 'bye', level: 1 }] }];
  const rows = rowsOf([before[0], before[2]]);
  const result = plan(before, rows);
  assert.deepEqual(result.slides.map(slide => [slide.ref, slide.kept]), [['a', false], ['b', true], ['c', false]]);
  assert.deepEqual(result.removed, []);
  assert.equal(result.moved, false);
});
test('a ref used twice counts once; the second row is new', () => {
  const rows = rowsOf(deck());
  rows.splice(2, 0, { level: 1, ref: 'a1', text: 'one' });
  const result = plan(deck(), rows);
  assert.deepEqual(result.slides[0].points.map(point => point.ref), ['a1', null, 'a2']);
});

const { outlineNewStep, outlinePasteLines } = load(['outlineNewStep', 'outlinePasteLines']);
test('a new outline point comes one click after the point before it, else on its model\'s click', () => {
  assert.equal(outlineNewStep(2, 2), 3);
  assert.equal(outlineNewStep(1, 0), 1);
  assert.equal(outlineNewStep(0, 0), 0);
});
test('pasted Markdown: titles, points and indented sub-points (indent measured before trimming)', () => {
  const result = plain(outlinePasteLines('\n# Plan\n- one\n  - detail\n\t- tab detail\n2. two\nplain text'));
  assert.equal(result.fresh, true);
  assert.deepEqual(result.lines.map(line => [line.text, line.title, line.point, line.deeper]), [
    ['Plan', true, false, false], ['one', false, true, false], ['detail', false, true, true], ['tab detail', false, true, true], ['two', false, true, false], ['plain text', false, false, false]]);
  assert.equal(plain(outlinePasteLines('first\n- a')).fresh, false);
});
