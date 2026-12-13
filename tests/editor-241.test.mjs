// Unit tests of round 241's editor fixes: what a paste brings (a picture, only other files), the arrow keys' nudge (1 % and 5 % of the slide), a pasted picture kept inside the margin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { pasteKinds } = load([['pasteKinds', '19-tools-paste.js']]);
const file = (name, type) => ({ name, type });
const shot = file('image.png', 'image/png'), pdf = file('report.pdf', 'application/pdf');

test('pasteKinds: a screenshot alone, or with only its own name, a path or an address of a picture, is a picture', () => {
  for (const text of ['', '  ', 'image.png', 'architecture-diagram.png', 'C:\\Users\\me\\Pictures\\plan.jpg', 'file:///Users/me/plan.png', 'https://example.org/a/plan.webp?x=1']) {
    const kinds = pasteKinds([shot], text);
    assert.equal(kinds.image, shot, JSON.stringify(text));
    assert.equal(kinds.otherFiles, false);
  }
});

test('pasteKinds: a picture that comes with real words (Excel, PowerPoint) leaves the words to be pasted', () => {
  for (const text of ['Revenue\t2024\nTotal\t12', 'A sentence about the plan', 'notes.pdf']) assert.equal(pasteKinds([shot], text).image, null, text);
});

test('pasteKinds: only a PDF (no words, or only its name) is a file that cannot be pasted; words or nothing at all are not', () => {
  assert.equal(pasteKinds([pdf], '').otherFiles, true);
  assert.equal(pasteKinds([pdf], 'report.pdf').otherFiles, true);
  assert.equal(pasteKinds([pdf], 'Two lines\nof text').otherFiles, false);
  assert.deepEqual(plain(pasteKinds([], '')), { image: null, otherFiles: false });
  assert.deepEqual(plain(pasteKinds([], 'plan.png')), { image: null, otherFiles: false });
});

const { nudgeDelta } = load([['nudgeDelta', '17-editor-keys.js']], { CONFIG: { stage: { width: 1600, height: 900 } } });

test('nudgeDelta: an arrow moves 1 % of the slide, Shift 5 %, along its own side', () => {
  assert.deepEqual(plain(nudgeDelta('ArrowRight', false)), [16, 0]);
  assert.deepEqual(plain(nudgeDelta('ArrowLeft', false)), [-16, 0]);
  assert.deepEqual(plain(nudgeDelta('ArrowDown', false)), [0, 9]);
  assert.deepEqual(plain(nudgeDelta('ArrowUp', true)), [0, -45]);
  assert.deepEqual(plain(nudgeDelta('ArrowRight', true)), [80, 0]);
});

const { freeSpotFor } = load([['freeSpotFor', '18-editor-canvas-2.js']]);

test('freeSpotFor inMargin: a picture never sits flush at the slide edge, even where the edge covers fewer words', () => {
  const slide = { width: 1920, height: 1080 }, size = { width: 900, height: 560 };
  const cards = [{ left: 120, top: 300, width: 1680, height: 640 }, { left: 120, top: 120, width: 900, height: 120 }];
  const edge = freeSpotFor(size, slide, cards);
  const inside = freeSpotFor(size, slide, cards, 40, null, null, true);
  assert.ok(edge.x + size.width >= slide.width - 1 || edge.y + size.height >= slide.height - 1 || edge.x <= 0, 'without the option the edge wins ' + JSON.stringify(edge));
  assert.ok(inside.x >= 40 && inside.y >= 40 && inside.x + size.width <= slide.width - 40 && inside.y + size.height <= slide.height - 40, JSON.stringify(inside));
});
