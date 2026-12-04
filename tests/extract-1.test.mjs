// build.py --extract (part 1 of 3; helpers in extract-helpers.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { built, roundTrip } from './extract-helpers.mjs';

test('extract: the built file changes nothing', () => {
  const w = roundTrip(built);
  assert.match(w.output, /extract: 0 part\(s\) changed/);
  rmSync(w.dir, { recursive: true, force: true });
});
