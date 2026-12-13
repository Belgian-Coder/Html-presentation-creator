// The one place rule of a new free block (editorCanvas.freeSpotFor, src/js/18-editor-canvas-2.js): pure, on boxes in slide pixels.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { freeSpotFor } = load([['freeSpotFor', '18-editor-canvas-2.js']]);
const SLIDE = { width: 1920, height: 1080 };
const overlaps = (a, b) => a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
const boxAt = (spot, size) => ({ left: spot.x, top: spot.y, width: size.width, height: size.height });
const inside = (spot, size) => spot.x >= 0 && spot.y >= 0 && spot.x + size.width <= SLIDE.width && spot.y + size.height <= SLIDE.height;

test('an empty slide: the middle', () => {
  const size = { width: 720, height: 160 };
  assert.deepEqual(plain(freeSpotFor(size, SLIDE, [])), { x: 600, y: 460 });
});

test('a title slide: never over the title or the subtitle, below the title', () => {
  const size = { width: 720, height: 160 };
  const title = { left: 160, top: 380, width: 1600, height: 200 }, subtitle = { left: 360, top: 600, width: 1200, height: 80 };
  const spot = freeSpotFor(size, SLIDE, [title, subtitle]);
  assert.ok(inside(spot, size));
  assert.ok(!overlaps(boxAt(spot, size), title) && !overlaps(boxAt(spot, size), subtitle));
  assert.ok(spot.y >= title.top + title.height, 'below the heading');
});

test('a full slide: below the last text, else at the bottom, always inside', () => {
  const size = { width: 576, height: 576 };
  const full = [{ left: 0, top: 0, width: 1920, height: 300 }, { left: 0, top: 320, width: 1920, height: 400 }];
  const spot = freeSpotFor(size, SLIDE, full);
  assert.ok(inside(spot, size));
  assert.equal(spot.y, SLIDE.height - size.height);
  const below = freeSpotFor({ width: 400, height: 200 }, SLIDE, [{ left: 0, top: 0, width: 1920, height: 830 }]);
  assert.ok(below.y >= 846 && inside(below, { width: 400, height: 200 }), 'no room inside the margin: just below the text');
});

test('a short title line leaves room beside it; a second block goes beside the first', () => {
  const size = { width: 600, height: 300 };
  const lines = [{ left: 160, top: 200, width: 1500, height: 220 }, { left: 160, top: 420, width: 1500, height: 220 }, { left: 160, top: 680, width: 500, height: 80 }];
  const first = freeSpotFor(size, SLIDE, lines);
  assert.ok(!lines.some(line => overlaps(boxAt(first, size), line)) && inside(first, size));
  const second = freeSpotFor(size, SLIDE, [...lines, boxAt(first, size)]);
  assert.ok(!overlaps(boxAt(second, size), boxAt(first, size)) && inside(second, size));
});

test('larger than the slide: at the top left corner', () => {
  assert.deepEqual(plain(freeSpotFor({ width: 2400, height: 1400 }, SLIDE, [])), { x: 0, y: 0 });
});

test('a kicker above the heading: the heading given counts, not the first block', () => {
  const kicker = { left: 160, top: 100, width: 200, height: 30 }, heading = { left: 160, top: 150, width: 600, height: 110 }, steps = { left: 160, top: 400, width: 1600, height: 300 };
  const spot = freeSpotFor({ width: 560, height: 160 }, SLIDE, [kicker, heading, steps], 40, heading.top + heading.height);
  assert.ok(spot.y >= heading.top + heading.height, 'below the heading, not beside it: ' + JSON.stringify(spot));
});

test('round 239: a dropped block goes nearest its drop point (`near`), still off the words and inside the slide', () => {
  const size = { width: 480, height: 360 };
  const words = [{ left: 160, top: 120, width: 700, height: 100 }, { left: 160, top: 260, width: 700, height: 600 }];
  const high = freeSpotFor(size, SLIDE, words, 40, 220, { x: 1300, y: 160 }), low = freeSpotFor(size, SLIDE, words, 40, 220, { x: 1300, y: 700 });
  for (const spot of [high, low]) { assert.ok(inside(spot, size)); assert.ok(words.every(box => !overlaps(boxAt(spot, size), box))); }
  assert.ok(high.y < low.y, 'a drop lower on the slide lands lower ' + JSON.stringify([high, low]));
  assert.ok(Math.abs(low.x - 1300) <= 20 && Math.abs(low.y - 700) <= 20, 'a free drop point is taken as it is ' + JSON.stringify(low));
  const off = freeSpotFor(size, SLIDE, [], 40, null, { x: 5000, y: -300 });
  assert.ok(inside(off, size) && off.x >= SLIDE.width - size.width - 40 && off.y <= 40, 'a point off the slide: the nearest corner inside the margin ' + JSON.stringify(off));
  assert.deepEqual(plain(freeSpotFor(size, SLIDE, [])), plain(freeSpotFor(size, SLIDE, [], 40, null, null)), 'without a point: the middle, as before');
});
