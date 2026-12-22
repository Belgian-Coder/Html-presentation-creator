// Round 223 final fixes B: the operator phone buzzes only for a stand by or go; the reading window scales its text without the presenter view.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readRepo as read } from './helpers.mjs';

test('operator desk: vibrate sits inside the stand by / go branch', () => {
  const text = read('src/js/12c-operator-desk.js'), at = text.indexOf('navigator.vibrate(');
  const branch = text.lastIndexOf("const event = ['go', 'standby'].find(", at);   // (round 329: the newest stand by or go of all new lines, not only the last line)
  assert.ok(at > 0 && branch > 0 && text.slice(branch, at).indexOf('if (event) {') > 0 && text.slice(branch, at).indexOf('this.heard = newest.n') < 0, 'vibrate outside the stand by / go branch');
});

test('reading window: its own class and a shared rule for the larger rem', () => {
  assert.ok(/html\.is-view-reading \{ font-size/.test(read('src/css/reading.css')));
  assert.ok(/root\.classList\.add\('is-view-reading'\)/.test(read('src/js/16c-reading-view.js')));
  assert.ok(!/is-view-reading/.test((read('src/css/presenter-speakers.css') + read('src/css/presenter-cues.css')).replace(/reading window's rule is in reading\.css/, '')));
});
