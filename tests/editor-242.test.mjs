// Unit tests of round 242's editor fixes: a drop of several pictures laid out as a tidy gallery (galleryPlan), and the arrow keys' nudge stopping at the slide's edge (nudgeWithin).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { freeSpotFor, galleryPlan, nudgeWithin } = load([['freeSpotFor', '18-editor-canvas-2.js'], ['galleryPlan', '18-editor-canvas-2.js'], ['nudgeWithin', '18-canvas-element.js']]);
const SLIDE = { width: 1600, height: 900 };
const overlaps = (a, b) => a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
const boxesOf = plan => plan.cells.map(cell => ({ left: cell.x, top: cell.y, width: plan.cellWidth, height: plan.cellHeight }));

test('galleryPlan: 2 to 6 pictures in tidy rows (2, 3 in a row; 4 two by two; 5 and 6 in rows of three), same cells, none overlapping, all inside the slide\'s margin', () => {
  const rowsOf = { 2: 1, 3: 1, 4: 2, 5: 2, 6: 2 };
  for (let count = 2; count <= 6; count++) {
    const plan = plain(galleryPlan(count, SLIDE, [], null, null, freeSpotFor));
    assert.equal(plan.cells.length, count);
    assert.equal(new Set(plan.cells.map(cell => cell.y)).size, rowsOf[count], 'rows of ' + count);
    assert.ok(Math.abs(plan.cellHeight - plan.cellWidth * 3 / 4) <= 1, '4:3 cells');
    const boxes = boxesOf(plan);
    boxes.forEach((box, index) => {
      assert.ok(box.left >= 40 && box.top >= 40 && box.left + box.width <= SLIDE.width - 40 && box.top + box.height <= SLIDE.height - 40, 'inside the margin');
      boxes.slice(index + 1).forEach(other => assert.ok(!overlaps(box, other), 'no two overlap'));
    });
  }
});

test('galleryPlan: a short last row is centred under the first', () => {
  const plan = plain(galleryPlan(5, SLIDE, [], null, null, freeSpotFor));
  const top = plan.cells.slice(0, 3), bottom = plan.cells.slice(3);
  const middle = cells => (cells[0].x + cells[cells.length - 1].x + plan.cellWidth) / 2;
  assert.ok(Math.abs(middle(top) - middle(bottom)) <= 1);
});

test('galleryPlan: the gallery keeps off the title and the words (the empty part of the slide)', () => {
  const title = { left: 100, top: 60, width: 1400, height: 140 }, words = { left: 100, top: 240, width: 620, height: 560 };
  const plan = plain(galleryPlan(4, SLIDE, [title, words], title.top + title.height, null, freeSpotFor));
  boxesOf(plan).forEach(box => {
    assert.ok(!overlaps(box, title), 'not over the title');
    assert.ok(!overlaps(box, words), 'not over the words');
  });
});

test('galleryPlan: crowded only when no grid finds room off the words (then the pasting says so)', () => {
  assert.equal(plain(galleryPlan(4, SLIDE, [], null, null, freeSpotFor)).crowded, false);
  const full = { left: 40, top: 40, width: SLIDE.width - 80, height: SLIDE.height - 80 };
  assert.equal(plain(galleryPlan(4, SLIDE, [full], null, null, freeSpotFor)).crowded, true);
});

test('nudgeWithin: a step stops at the slide edge, and a box already beyond it does not go further out (it can come back)', () => {
  assert.equal(nudgeWithin(100, 300, 16, 1600), 16);
  assert.equal(nudgeWithin(1500, 1590, 80, 1600), 10);
  assert.equal(nudgeWithin(1500, 1600, 80, 1600), 0);
  assert.equal(nudgeWithin(10, 200, -80, 1600), -10);
  assert.equal(nudgeWithin(0, 200, -16, 1600), 0);
  assert.equal(nudgeWithin(1550, 1700, 16, 1600), 0, 'already off: no further');
  assert.equal(nudgeWithin(1550, 1700, -16, 1600), -16, 'back onto the slide');
  assert.equal(nudgeWithin(-50, 100, 16, 1600), 16);
});

test('nudgeWithin: a box as wide as the slide or wider (a full-bleed picture) moves either way', () => {
  assert.equal(nudgeWithin(0, 1600, 16, 1600), 16);
  assert.equal(nudgeWithin(0, 1600, -16, 1600), -16);
  assert.equal(nudgeWithin(-100, 1700, 16, 1600), 16);
  assert.equal(nudgeWithin(-100, 1700, -80, 1600), -80);
});
