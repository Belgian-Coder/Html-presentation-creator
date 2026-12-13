// Round 241, presenting: the board of a black or white screen (ink lines with board), the thanks fireworks (bursts between 10 and 90 %
// of the width, trails and bursts clear of the words), the rehearsal sheet's singular texts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const ink = load(['INK_KINDS', 'INK_MAX_POINTS', 'inkLines', 'inkShown'], { clamp, CONFIG: { stage: { width: 1600, height: 900 } } });

test('a line of the board keeps its mark; others get none', () => {
  const lines = plain(ink.inkLines([{ kind: 'pen', step: 0, points: [[1, 2]], board: true }, { kind: 'pen', step: 1, points: [[3, 4]], board: 'yes' }]));
  assert.deepEqual(lines, [{ kind: 'pen', step: 0, points: [[1, 2]], board: true }, { kind: 'pen', step: 1, points: [[3, 4]] }]);
});

test('the board shows its own lines at every click; the slide shows its lines up to the click', () => {
  const lines = [{ kind: 'pen', step: 0, points: [] }, { kind: 'pen', step: 3, points: [] }, { kind: 'highlighter', step: 5, points: [], board: true }];
  assert.deepEqual(plain(ink.inkShown(lines, true, 0)).map(line => line.kind), ['highlighter']);
  assert.deepEqual(plain(ink.inkShown(lines, false, 2)).map(line => line.step), [0]);
  assert.deepEqual(plain(ink.inkShown(lines, false, 9)).map(line => line.step), [0, 3]);
  assert.deepEqual(plain(ink.inkShown(undefined, true, 0)), []);
});

const fw = load(['ROCKET_GRAVITY', 'FIREWORKS_CLEAR', 'fireworksClearance', 'fireworksPathClearance', 'fireworksLaunch']);

test('thanks slide: every burst lies between 10 and 90 % of the width, clear of the words, and its trail misses them', () => {
  const avoid = [{ left: 160, right: 876, top: 276, bottom: 604 }, { left: 940, right: 1360, top: 205, bottom: 675 }];   // (the text block and the QR code of the thanks slide)
  const fx = { cssWidth: 1600, cssHeight: 900, avoid, rockets: [] };
  for (let run = 0; run < 300; run++) fw.fireworksLaunch(fx);
  fx.rockets.forEach(rocket => {
    assert.ok(rocket.aimX >= 160 && rocket.aimX <= 1440, 'burst at ' + rocket.aimX);
    assert.ok(fw.fireworksClearance(fx, rocket.aimX, rocket.aimY) > 0, 'burst on the words at ' + rocket.aimX + ',' + rocket.aimY);
    assert.ok(fw.fireworksPathClearance(fx, rocket.x, 900, rocket.aimX, rocket.aimY) >= 0, 'trail through the words to ' + rocket.aimX + ',' + rocket.aimY);
  });
});

test('a trail is as clear as its nearest point', () => {
  const fx = { avoid: [{ left: 100, right: 200, top: 100, bottom: 200 }] };
  assert.equal(fw.fireworksPathClearance(fx, 150, 900, 150, 0), -50);   // (straight through the box)
  assert.equal(fw.fireworksPathClearance(fx, 300, 900, 300, 0), 100);
});
