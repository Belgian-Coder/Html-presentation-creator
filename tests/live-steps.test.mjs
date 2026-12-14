// The small steps of captionMode (js/16-caption-helpers.js) and the shared gunzipText (js/03-helpers-data.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { load, plain } from './helpers.mjs';

const h = load(['captionBlockedNotice', 'captionOfflineNotice', 'captionModeStart', 'captionModeEnd', 'gunzipText'], { Blob, Response, DecompressionStream });
const fresh = extra => ({ mode: 'off', online: true, local: 'unsupported', serverFailed: false, quickEnds: 0, retries: 0, awayRetries: 0, restart: false, later: false, notice: '', ...extra });

test('captionOfflineNotice: a model still to install says so, otherwise there is no offline captioning', () => {
  assert.equal(h.captionOfflineNotice('downloadable'), 'not-installed');
  assert.equal(h.captionOfflineNotice('downloading'), 'not-installed');
  assert.equal(h.captionOfflineNotice('unsupported'), 'no-offline');
});

test('captionModeStart: on-device first, the server when online, nothing when offline', () => {
  const local = fresh(); h.captionModeStart(local, { local: 'available' });
  assert.deepEqual(plain([local.mode, local.restart]), ['on-device', true]);
  const server = fresh(); h.captionModeStart(server, { local: 'downloadable' });
  assert.deepEqual(plain([server.mode, server.notice]), ['server', 'can-download']);
  const none = fresh(); h.captionModeStart(none, { online: false });
  assert.deepEqual(plain([none.mode, none.notice, none.restart]), ['none', 'no-offline', false]);
});

test('captionModeEnd: an end while away waits, quick ends add up and stop an on-device run at the limit', () => {
  const away = fresh({ mode: 'server' }); h.captionModeEnd(away, { away: true }, 5, () => {});
  assert.deepEqual(plain([away.later, away.awayRetries, away.restart]), [true, 1, false]);
  const quick = fresh({ mode: 'on-device', quickEnds: 4 }); h.captionModeEnd(quick, { quick: true }, 5, () => {});
  assert.deepEqual(plain([quick.mode, quick.restart, quick.notice]), ['off', false, 'stopped']);
  const slow = fresh({ mode: 'server', quickEnds: 3 }); h.captionModeEnd(slow, { quick: false }, 5, () => {});
  assert.deepEqual(plain([slow.quickEnds, slow.restart]), [0, true]);
});

test('gunzipText: gzip bytes of any kind come back as the text', async () => {
  const bytes = gzipSync(Buffer.from('caf\u00e9 \u{1F600}'));
  assert.equal(await h.gunzipText(bytes), 'caf\u00e9 \u{1F600}');
  assert.equal(await h.gunzipText(new Blob([bytes])), 'caf\u00e9 \u{1F600}');
});
