// Unit tests of the carousel export's page geometry (carouselLayout) and its PDF writer (carouselPdf), 17-editor-carousel.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['carouselLayout', 'carouselPdf']);

test('carouselLayout: a 16:9 slide fitted and centred on a square page, inside a 5% margin', () => {
  const layout = plain(ctx.carouselLayout(1080, 1080, false));
  assert.deepEqual(layout.slide, { x: 54, y: 267, width: 972, height: 547 });
  assert.equal(layout.number, null);
});

test('carouselLayout: on a 4:5 page the width limits the slide too; the number sits centred at the bottom margin', () => {
  const layout = plain(ctx.carouselLayout(1080, 1350, true));
  assert.deepEqual(layout.slide, { x: 54, y: 402, width: 972, height: 547 });
  assert.deepEqual(layout.number, { x: 540, y: 1296, size: 32 });
  assert.ok(layout.slide.y + layout.slide.height < layout.number.y - layout.number.size);
});

test('carouselLayout: a wide page is limited by its height, leaving room for the number', () => {
  const layout = plain(ctx.carouselLayout(1600, 600, true));
  assert.equal(layout.slide.height, 600 - 2 * 80 - 4 * 48);
  assert.equal(layout.slide.x, Math.round((1600 - layout.slide.width) / 2));
});

test('carouselPdf: pages, picture lengths and the cross-reference offsets are right', () => {
  const jpeg = new Uint8Array([0xFF, 0xD8, 1, 2, 3, 0xFF, 0xD9]);
  const pieces = ctx.carouselPdf([{ width: 810, height: 810, pixelWidth: 2160, pixelHeight: 2160, data: jpeg }, { width: 810, height: 810, pixelWidth: 2160, pixelHeight: 2160, data: jpeg }], 'Café');
  const bytes = Buffer.concat(pieces.map(piece => (typeof piece === 'string' ? Buffer.from(piece, 'latin1') : Buffer.from(piece))));
  const text = bytes.toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4\n') && text.endsWith('%%EOF\n'));
  assert.match(text, /\/Count 2 /);
  assert.match(text, /\/MediaBox \[0 0 810 810\]/);
  assert.match(text, /\/Length 7 >>\nstream\n/);
  assert.match(text, /\/Title <FEFF00430061006600E9>/);
  const start = Number(/startxref\n(\d+)\n/.exec(text)[1]);
  assert.equal(text.slice(start, start + 4), 'xref');
  const rows = text.slice(start).split('\n').slice(3, 3 + 9);
  rows.forEach((row, at) => assert.equal(text.slice(Number(row.slice(0, 10)), Number(row.slice(0, 10)) + String(at + 1).length + 6), (at + 1) + ' 0 obj'));
});
