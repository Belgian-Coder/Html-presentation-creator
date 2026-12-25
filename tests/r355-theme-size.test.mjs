// B122: a made-up theme file that unpacks to far more than a theme is not read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { load } from './helpers.mjs';

/** A zip with one deflated entry `name`. */
function zip(name, text) {
  const data = deflateRawSync(Buffer.from(text)), title = Buffer.from(name), local = Buffer.alloc(30), entry = Buffer.alloc(46), end = Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt16LE(title.length, 26);
  entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(100, 24); entry.writeUInt16LE(title.length, 28);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10); end.writeUInt32LE(46 + title.length, 12); end.writeUInt32LE(30 + title.length + data.length, 16);
  return new Uint8Array(Buffer.concat([local, title, data, entry, title, end]));
}

test('a theme entry is read, a huge one is not', async () => {
  const limit = load([['ZIP_TEXT_LIMIT', '20h-brand-kit.js']], {}).ZIP_TEXT_LIMIT;
  const { zipEntryText } = load(['zipEntriesOf', 'zipEntryBytes', 'zipEntryText'], { TextDecoder, Blob, DecompressionStream, Response, ZIP_TEXT_LIMIT: limit ?? 4 * 1024 * 1024 });
  assert.equal(await zipEntryText(zip('theme.xml', '<a:theme/>'), 'theme.xml'), '<a:theme/>');
  assert.equal(await zipEntryText(zip('theme.xml', 'a'.repeat(20 * 1024 * 1024)), 'theme.xml'), null);
});
