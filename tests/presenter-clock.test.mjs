// The presenter's clock words (js/10b-presenter-view.js) and the captions' answer to a recognition error (js/16-caption-helpers.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ui = (key, values) => key + ' ' + JSON.stringify(values || {});
const { countdownText, approximateDuration } = load(['formatDuration', 'countdownText', 'approximateDuration'], { Math, ui });
const { captionModeError } = load(['captionBlockedNotice', 'captionModeError']);

test('countdown: time left rounds up to the second; the first second past zero still reads 00:00', () => {
  assert.deepEqual(plain(countdownText(462000)), { text: '07:42', over: false });
  assert.deepEqual(plain(countdownText(461200)), { text: '07:42', over: false });
  assert.deepEqual(plain(countdownText(0)), { text: '00:00', over: false });
  assert.deepEqual(plain(countdownText(-999)), { text: '00:00', over: false });
  assert.deepEqual(plain(countdownText(-1000)), { text: '+00:01', over: true });
  assert.deepEqual(plain(countdownText(-72500)), { text: '+01:12', over: true });
});

test('approximate duration: tens of seconds (at least 10), then half minutes (English decimal point)', () => {
  assert.equal(approximateDuration(3000), ui('duration.aboutSeconds', { seconds: 10 }));
  assert.equal(approximateDuration(-44000), ui('duration.aboutSeconds', { seconds: 40 }));
  assert.equal(approximateDuration(60000), ui('duration.aboutMinutes', { minutes: '1' }));
  assert.equal(approximateDuration(210000), ui('duration.aboutMinutes', { minutes: '3.5' }));
});

/** captionModeError on a fresh state; gives the changed state and whether it left the server. */
function onError(state, code, listening = true) {
  const next = { mode: 'server', online: true, local: 'unsupported', serverFailed: false, notice: '', restart: false, ...state };
  let left = false;
  captionModeError(next, code, listening, () => { left = true; next.mode = next.local === 'available' ? 'on-device' : 'none'; });
  return { next, left };
}

test('caption errors: a refused microphone stops, also when not listening', () => {
  const { next } = onError({ mode: 'none' }, 'not-allowed', false);
  assert.equal(next.mode, 'off');
  assert.equal(next.notice, 'no-microphone');
});

test('caption errors: the server failing leaves it; a refused service marks it failed', () => {
  let { next, left } = onError({}, 'network');
  assert.ok(left);
  assert.equal(next.notice, 'server-blocked');
  assert.equal(next.serverFailed, false);
  ({ next, left } = onError({ local: 'available' }, 'service-not-allowed'));
  assert.ok(left);
  assert.equal(next.serverFailed, true);
  assert.equal(next.mode, 'on-device');
});

test('caption errors: on-device failing never goes to the server (online: Try again notice, else waits); other errors leave a quiet state alone', () => {
  assert.equal(onError({ mode: 'on-device', local: 'available' }, 'network').next.mode, 'none');
  assert.equal(onError({ mode: 'on-device', local: 'available' }, 'network').next.notice, 'local-failed');
  const offline = onError({ mode: 'on-device', local: 'available', online: false }, 'network').next;
  assert.equal(offline.mode, 'none');
  assert.equal(offline.local, 'unavailable');
  assert.equal(offline.notice, 'no-offline');
  assert.equal(onError({ mode: 'none' }, 'network', false).next.mode, 'none');
  assert.equal(onError({}, 'language-not-supported').next.notice, 'language');
});
