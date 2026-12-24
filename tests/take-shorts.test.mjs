// Unit tests of the vertical take (20e-editor-take-shorts.js): boxes, crops, camera cover, slide range and the crops in the address.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['SHORTS', 'carouselCrop', 'carouselFit', 'shortsCrop', 'shortsCover', 'shortsRange', 'shortsChapters', 'shortsEncode', 'shortsDecode']);
const shorts = plain(ctx.SHORTS);

test('every box stays left of x 960 (the camera apart) and above y 1440, where YouTube puts nothing of its own', () => {
  for (const box of [shorts.slide, shorts.middle]) {
    assert.ok(box.x >= 0 && box.x + box.width <= 960);
    assert.ok(box.y + box.height <= 1440);
  }
  assert.ok(shorts.camera.y + shorts.camera.height <= shorts.slide.y);
});

test('the crop holds the words, is never smaller than 40% of the slide, and fits its box', () => {
  for (const bounds of [{ x: 0.4, y: 0.45, width: 0.05, height: 0.03 }, { x: 0.05, y: 0.1, width: 0.6, height: 0.7 }, { x: 0.9, y: 0.9, width: 0.1, height: 0.1 }, { x: 0, y: 0, width: 1, height: 1 }]) {
    const crop = plain(ctx.shortsCrop(bounds, ctx.SHORTS.slide)), place = plain(ctx.carouselFit(crop, ctx.SHORTS.slide));
    assert.ok(crop.width >= 0.4 - 1e-9 && crop.height >= 0.4 - 1e-9, 'at least 40%');
    assert.ok(crop.x <= bounds.x + 1e-9 && crop.x + crop.width >= bounds.x + bounds.width - 1e-9, 'words inside, across');
    assert.ok(crop.y <= bounds.y + 1e-9 && crop.y + crop.height >= bounds.y + bounds.height - 1e-9, 'words inside, down');
    assert.ok(place.width <= shorts.slide.width && place.height <= shorts.slide.height);
  }
});

test('the camera fills its box without stretching', () => {
  const part = plain(ctx.shortsCover(1280, 720, ctx.SHORTS.camera));
  assert.ok(Math.abs(part.width / part.height - 1080 / 740) < 1e-9);
  assert.ok(part.x >= -1e-9 && part.y >= -1e-9 && part.x + part.width <= 1280.001 && part.y + part.height <= 720.001);
});

test('a range keeps both ends in either order; chapters are slides in a row with one title', () => {
  assert.deepEqual(plain(ctx.shortsRange(['a', 'b', 'c', 'd'], 2, 1)), ['b', 'c']);
  assert.deepEqual(plain(ctx.shortsChapters(['x', 'x', 'y', 'x'], item => item)), [{ title: 'x', from: 0, to: 1 }, { title: 'y', from: 2, to: 2 }, { title: 'x', from: 3, to: 3 }]);
});

test('crops travel in the address and come back; rubbish gives none', () => {
  const sent = ctx.shortsEncode([['title', { x: 0.1, y: 0.2, width: 0.5, height: 0.6 }], ['a,b;c', { x: 0, y: 0, width: 1, height: 1 }]]);
  assert.ok(!/[&#]/.test(sent));
  const back = ctx.shortsDecode(sent);
  assert.deepEqual(plain(back.get('title')), { x: 0.1, y: 0.2, width: 0.5, height: 0.6 });
  assert.deepEqual(plain(back.get('a,b;c')), { x: 0, y: 0, width: 1, height: 1 });
  assert.equal(ctx.shortsDecode('%3Cx').size, 0);
});
