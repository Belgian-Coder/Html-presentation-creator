// Round 307 A, the presenter view on the day: the Run of show's band says the pace line's words (runShowPaceGap), H is Hold and Shift+D the highlighter (KEYS),
// and the GUIDE's key table says so. node --test tests/r307a.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, sourceOf } from './helpers.mjs';

const { runShowPaceGap } = load(['runShowPaceGap']);

test('runShowPaceGap: the band stays between the needles, its words only when the pace line says the same', () => {
  assert.deepEqual({ ...runShowPaceGap({ kind: '', label: '' }, 'behind', '≈ 2 min behind') }, { kind: '', label: '' }, 'no band: nothing');
  assert.deepEqual({ ...runShowPaceGap({ kind: 'ahead', label: '+4:02' }, 'on-time', '≈ 4 min ahead') }, { kind: 'ahead', label: '' }, 'On schedule (the first 30 s): no number beside it');
  assert.deepEqual({ ...runShowPaceGap({ kind: 'ahead', label: '+4:02' }, 'ahead', '≈ 4 min ahead') }, { kind: 'ahead', label: '≈ 4 min ahead' });
  assert.deepEqual({ ...runShowPaceGap({ kind: 'behind', label: '−24:37' }, 'well-behind', '≈ 25 min behind') }, { kind: 'behind', label: '≈ 25 min behind' });
  assert.deepEqual({ ...runShowPaceGap({ kind: 'behind', label: '−0:20' }, 'ahead', '≈ 1 min ahead') }, { kind: 'behind', label: '' }, 'the needles and the pace disagree: no words');
});

test('keys: H (and Shift+H) hold the audience, Shift+D is the highlighter, D stays the pen', () => {
  const keys = sourceOf('KEYS');
  assert.match(keys, /hold: \['h', 'H'\]/);
  assert.match(keys, /highlighter: \['Shift\+D'\]/);
  assert.match(keys, /pen: \['d', 'D'\]/);
  const guide = readFileSync(new URL('../docs/GUIDE.md', import.meta.url), 'utf8');
  assert.match(guide, /\| H or Shift\+H \| Hold screen for the audience/);
  assert.match(guide, /\| Shift\+D \| Highlighter/);
  assert.doesNotMatch(guide, /\*\*H\*\* highlights/);
});
