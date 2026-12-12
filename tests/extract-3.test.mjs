// build.py --extract (part 3 of 3; helpers in extract-helpers.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { built, roundTrip } from './extract-helpers.mjs';
import { plainPage } from './page.mjs';

test('extract: a part whose second line was changed is still found by its banner', () => {
  const w = roundTrip(plainPage(built).replace('   5b. EFFECTS (.fx-*, section 7 of the script)', '   5b. EFFECTS (renamed in a copy)'));
  assert.match(w.output, /css\/effects[^ ]*\.css/);
  rmSync(w.dir, { recursive: true, force: true });
});
