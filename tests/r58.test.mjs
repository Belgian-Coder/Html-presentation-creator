// F4: Add me later — the key colour warning and the cutout list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { obsKeyClash, obsCutoutCsv } = load([['obsKeyClash', '12c-obs-window.js'], ['obsCutoutCsv', '12c-obs-window.js']], {
  hexToRgb: hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16)),
});

test('the key colour clashes with a slide colour close to it, not with black, white or a dark navy', () => {
  assert.equal(obsKeyClash([[10, 160, 70]], '#00b140'), true);
  assert.equal(obsKeyClash([[0, 0, 0], [255, 255, 255], [11, 16, 32]], '#00b140'), false);
});

test('the cutout list gives recording pixels and fractions, and a row without a cutout', () => {
  const lines = obsCutoutCsv([{ take: 1, time: 0, slide: '1', box: { x: 100, y: 50, width: 200, height: 100, radius: '50%' } }, { take: 1, time: 2.5, slide: '2', box: null }], 800, 450, 2).trim().split('\n');
  assert.match(lines[0], /^# window 1600x900 px/);
  assert.equal(lines[2], '1,0.00,1,200,100,400,200,0.1250,0.1111,0.2500,0.2222,circle');
  assert.equal(lines[3], '1,2.50,2,0,0,0,0,0,0,0,0,none');
});
