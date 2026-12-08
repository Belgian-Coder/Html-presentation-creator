// Small editor helpers: currentFileStem and canvasToBlob (src/js/17-editor-core.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const stemOf = name => load([['currentFileStem', '17-editor-core.js']], { currentFileName: () => name }).currentFileStem();
const blobOf = canvas => load([['canvasToBlob', '17-editor-core.js']], { ui: key => key }).canvasToBlob(canvas, 'image/png', 0.9);

test('the file stem drops .html and .htm in any case', () => {
  assert.equal(stemOf('my-talk.html'), 'my-talk');
  assert.equal(stemOf('Talk.HTM'), 'Talk');
  assert.equal(stemOf('a.b.html'), 'a.b');
});

test('canvasToBlob gives the blob the canvas makes, with type and quality', async () => {
  const seen = [];
  const blob = await blobOf({ toBlob: (done, type, quality) => { seen.push(type, quality); done('BLOB'); } });
  assert.equal(blob, 'BLOB');
  assert.deepEqual(seen, ['image/png', 0.9]);
});

test('canvasToBlob fails with the not-drawn message when the canvas makes nothing', async () => {
  await assert.rejects(blobOf({ toBlob: done => done(null) }), /pictures\.notDrawn/);
});
