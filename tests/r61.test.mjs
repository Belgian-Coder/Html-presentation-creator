// F11: YouTube mode — the layout leaves a band for subtitles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { obsBandLayout } = load([['obsBandLayout', '12c-obs-window.js'], ['obsLayout', '07-fx-live-camera.js']]);
const cam = place => ({ place, size: 'm', shape: 'circle' });

test('the slide and a corner camera stay above the subtitle band; a camera of half or all the screen keeps its height', () => {
  const corner = obsBandLayout(cam('bottom-right'), 1600, 900, 126);
  assert.equal(corner.pane.height, 774);
  assert.ok(corner.box.y + corner.box.height <= 774);
  const half = obsBandLayout(cam('half'), 1600, 900, 126);
  assert.deepEqual([half.pane.height, half.box.height], [774, 900]);
  assert.equal(obsBandLayout(cam('full'), 1600, 900, 126).box.height, 900);
  assert.equal(obsBandLayout(cam('half'), 1600, 900, 0).pane.height, 900);
});
