// Unit tests of the packed JSON blocks (readPackedJson, packedJsonNow): build.py writes gzip in base64, the page unpacks it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { load, plain } from './helpers.mjs';

/** A page stub whose blocks are { id: text }. */
const pageOf = blocks => ({ getElementById: id => (id in blocks ? { textContent: blocks[id] } : null) });
const packed = value => gzipSync(Buffer.from('\n' + JSON.stringify(value) + '\n', 'utf8'), { level: 9 }).toString('base64');
const helpers = doc => load(['parseJsonOr', 'packedJsonCache', 'isPackedJsonText', 'gunzipText', 'unpackGzipBase64', 'readPackedJson', 'packedJsonNow'],
  { document: doc, atob, Blob, Response, DecompressionStream });

test('a packed block unpacks to its JSON, then reads at once', async () => {
  const value = { pitch: [{ layout: 'title', texts: [['é œ « »   €', 'x']] }] };
  const doc = pageOf({ deckStarters: packed(value) });
  const page = helpers(doc);
  assert.equal(page.packedJsonNow('deckStarters', doc, 'not yet'), 'not yet');
  assert.deepEqual(plain(await page.readPackedJson('deckStarters')), value);
  assert.deepEqual(plain(page.packedJsonNow('deckStarters', doc, null)), value);
});

test('plain JSON, a missing block and damaged data', async () => {
  const doc = pageOf({ deckStarters: '\n{"a": 1}\n', deckIconLibrary: 'H4sIbroken', deckSampleWords: '' });
  const page = helpers(doc);
  assert.deepEqual(plain(page.packedJsonNow('deckStarters', doc, null)), { a: 1 });
  assert.deepEqual(plain(await page.readPackedJson('deckStarters', doc)), { a: 1 });
  assert.equal(await page.readPackedJson('deckNone', doc, 'none'), 'none');
  assert.deepEqual(plain(await page.readPackedJson('deckIconLibrary', doc, {})), {});
  assert.equal(page.packedJsonNow('deckIconLibrary', doc, 'fallback'), 'fallback');
  assert.equal(await page.readPackedJson('deckSampleWords', doc, 'empty'), 'empty');
});

test('the same packed text is unpacked once', async () => {
  const text = packed({ x: [1, 2] });
  const doc = pageOf({ deckStarters: text, deckSampleWords: text });
  const page = helpers(doc);
  const [a, b] = await Promise.all([page.readPackedJson('deckStarters', doc), page.readPackedJson('deckSampleWords', doc)]);
  assert.equal(a, b);
  assert.equal(page.packedJsonCache.size, 1);
});
