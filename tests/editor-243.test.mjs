// Unit tests of round 243's editor fixes: a drop of any number of photos laid out as a tidy grid (galleryPlan).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { freeSpotFor, galleryPlan } = load([['freeSpotFor', '18-editor-canvas-2.js'], ['galleryPlan', '18-editor-canvas-2.js']]);
const SLIDE = { width: 1600, height: 900 };
const overlaps = (a, b) => a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
const boxesOf = plan => plan.cells.map(cell => ({ left: cell.x, top: cell.y, width: plan.cellWidth, height: plan.cellHeight }));

test('galleryPlan: 7 to 24 photos in tidy rows (7, 8, 10 to 12 in rows of four, 9 as three by three, more in rows of up to six), none overlapping, inside the margin', () => {
  const columnsOf = { 7: 4, 8: 4, 9: 3, 10: 4, 11: 4, 12: 4, 13: 5, 16: 5, 20: 6, 24: 6 };
  for (const [count, columns] of Object.entries(columnsOf).map(([n, c]) => [Number(n), c])) {
    const plan = plain(galleryPlan(count, SLIDE, [], null, null, freeSpotFor));
    assert.equal(plan.cells.length, count);
    assert.equal(new Set(plan.cells.map(cell => cell.y)).size, Math.ceil(count / columns), 'rows of ' + count);
    assert.equal(plan.crowded, false, count + ' on an empty slide');
    const boxes = boxesOf(plan);
    boxes.forEach((box, index) => {
      assert.ok(box.left >= 40 && box.top >= 40 && box.left + box.width <= SLIDE.width - 40 && box.top + box.height <= SLIDE.height - 40, 'inside the margin (' + count + ')');
      boxes.slice(index + 1).forEach(other => assert.ok(!overlaps(box, other), 'no two overlap (' + count + ')'));
    });
  }
});

test('galleryPlan: eight photos keep off the title and the words when there is room', () => {
  const title = { left: 100, top: 60, width: 1400, height: 120 }, words = { left: 100, top: 220, width: 420, height: 300 };
  const plan = plain(galleryPlan(8, SLIDE, [title, words], title.top + title.height, null, freeSpotFor));
  assert.equal(plan.crowded, false);
  boxesOf(plan).forEach(box => assert.ok(!overlaps(box, title) && !overlaps(box, words)));
});

test('galleryPlan: a full slide is crowded for many photos (the drop then gives them a slide of their own)', () => {
  const full = { left: 40, top: 40, width: SLIDE.width - 80, height: SLIDE.height - 80 };
  assert.equal(plain(galleryPlan(9, SLIDE, [full], null, null, freeSpotFor)).crowded, true);
});
