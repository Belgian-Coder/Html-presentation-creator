// Unit tests of the picture tools' pixel helpers (19d-picture-tools.js): colour distance, Make a colour transparent, Remove background.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const NAMES = ['clamp', 'MAX_COLOUR_DISTANCE', 'colourDistance', 'keptAlpha', 'clearColour', 'clearFromCorners'];

/** RGBA pixels from rows of colour letters: W white, R red, B blue, w near-white. */
function pixels(rows) {
  const colours = { W: [255, 255, 255], R: [220, 30, 30], B: [20, 40, 200], w: [250, 248, 252] };
  return Uint8ClampedArray.from(rows.join('').split('').flatMap(letter => colours[letter].concat(255)));
}
const alphas = data => Array.from(data.filter((value, index) => index % 4 === 3));

test('colourDistance: 0 for the same colour, 100 for black and white, small for near colours', () => {
  const ctx = load(NAMES);
  assert.equal(ctx.colourDistance([10, 20, 30], [10, 20, 30]), 0);
  assert.ok(Math.abs(ctx.colourDistance([0, 0, 0], [255, 255, 255]) - 100) < 0.01);
  assert.ok(ctx.colourDistance([255, 255, 255], [250, 248, 252]) < 3);
  assert.ok(ctx.colourDistance([255, 0, 0], [0, 255, 0]) > 50);
});

test('clearColour: the colour and near ones go, others stay', () => {
  const ctx = load(NAMES);
  const data = pixels(['WwR', 'BWR']);
  assert.equal(ctx.clearColour(data, [255, 255, 255], 10), 3);
  assert.deepEqual(alphas(data), [0, 0, 255, 255, 0, 255]);
});

test('clearFromCorners: the background joined to the corners goes, the same colour inside the subject stays', () => {
  const ctx = load(NAMES);
  const data = pixels([
    'WWWWW',
    'WRRRW',
    'WRWRW',
    'WRRRW',
    'wWWWW',
  ]);
  const changed = ctx.clearFromCorners(data, 5, 5, 10);
  assert.equal(changed, 16);
  const kept = alphas(data);
  assert.equal(kept[12], 255);   // the white in the middle, inside the red ring
  assert.equal(kept[6], 255);    // the red ring
  assert.equal(kept[0], 0);
  assert.equal(kept[20], 0);     // the near-white corner
});

test('clearFromCorners: the background is the colour most corners share; a subject touching a corner stays', () => {
  const ctx = load(NAMES);
  const data = pixels(['RRW', 'RWW', 'WWW']);
  assert.equal(ctx.clearFromCorners(data, 3, 3, 0), 6);
  assert.deepEqual(alphas(data), [255, 255, 0, 255, 0, 0, 0, 0, 0]);
});
