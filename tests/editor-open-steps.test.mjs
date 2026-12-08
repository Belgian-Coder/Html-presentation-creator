// Opening the editor in short tasks (src/js/17-editor-core.js, 17-editor-versions.js): a text hashed or packed in parts gives the same result as at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const h = load(['FNV_START', 'fnvHash', 'textFingerprint', 'PACK_PART', 'textPartEnd', 'gunzipText', ['pack', '17-editor-versions.js'], ['unpack', '17-editor-versions.js']], {
  pauseTask: () => Promise.resolve(), CompressionStream, DecompressionStream, TextEncoder, Response, Blob,
});
const sample = ('Slide ✓ één — 😀 emoji ' + 'x'.repeat(97)).repeat(30000);   // (about 3.6 million characters, emoji across part edges)

test('fnvHash in parts gives the fingerprint of the whole text', () => {
  let hash = h.FNV_START;
  for (let at = 0; at < sample.length; at += 1 << 20) hash = h.fnvHash(hash, sample, at, Math.min(sample.length, at + (1 << 20)));
  assert.equal(sample.length + ':' + (hash >>> 0).toString(36), h.textFingerprint(sample));
});

test('textPartEnd never ends a part between the two halves of an emoji', () => {
  const text = 'ab😀cd';   // (the emoji is characters 2 and 3)
  assert.equal(h.textPartEnd(text, 0, 3), 2);
  assert.equal(h.textPartEnd(text, 0, 4), 4);
  assert.equal(h.textPartEnd(text, 4, 10), 6);
});

test('pack in parts unpacks to the same text, emoji included', async () => {
  const packed = await h.pack(sample);
  assert.equal(packed.gzip, true);
  assert.equal(await h.unpack({ gzip: true }, packed.bytes), sample);
});
