// Unit tests of round 172's live tools: the break control's new end time, the audience flag, and the key lists' rows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, sourceOf } from './helpers.mjs';

/** breakTimers.shift with a fake slide of one running timer; returns the timer after the shift. */
function shifted(endsAt, ms) {
  const timer = { breakEndsAt: endsAt }, started = [];
  const { shift } = load([['shift', '07-components-media.js']], { startBreakTimer: (item, scene, keep) => started.push(keep) });
  shift({ querySelectorAll: () => [timer] }, ms);
  assert.deepEqual(started, [true]);
  return timer.breakEndsAt;
}

test('the break control moves the end, never before now, and ends it now', () => {
  const now = Date.now(), later = now + 600000;
  assert.equal(shifted(later, 60000), later + 60000);
  assert.equal(shifted(later, -60000), later - 60000);
  assert.ok(shifted(now + 30000, -60000) <= Date.now());   // (less than a minute left: −1 min ends it)
  assert.ok(shifted(now - 5000, 60000) >= now + 59000);    // (a break that is over starts again from now)
  assert.ok(shifted(later, null) <= Date.now());
});

test('the audience flag: hold first, then white, then black', () => {
  const flag = (held, blank, white) => load([['state', '12c-confidence-prompter.js']], { isBlank: () => blank, isWhite: () => white }).state(held);
  assert.equal(flag(true, true, true), 'held');
  assert.equal(flag(false, true, true), 'white');
  assert.equal(flag(false, true, false), 'blank');
  assert.equal(flag(false, false, false), '');
});

test('every row of the viewer and presenter key lists is a key with a text', () => {
  const keys = sourceOf('KEYS'), texts = readFileSync(new URL('../src/data/ui-texts.html', import.meta.url), 'utf8');
  const rows = [sourceOf('viewerKeys'), sourceOf('KEY_HELP')].join('\n').match(/'[a-zA-Z]+'/g).map(word => word.slice(1, -1));
  for (const action of ['white', 'laser', 'stop', 'wipeInk', 'bigger', 'smaller']) {
    assert.ok(rows.includes(action), action + ' is listed');
    assert.ok(new RegExp('\\n    ' + action + ': \\[').test(keys), action + ' is in KEYS');
    assert.ok(texts.includes('"keys.' + action + '"'), action + ' has a text');
  }
});
