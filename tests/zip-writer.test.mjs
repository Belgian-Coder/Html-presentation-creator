// Unit tests of the exports' store-only zip writer (zipWriter, numberedPictureName, 17-editor-zip.js): headers, checksums, the file stream and stopping.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const ctx = load(['zipWriter', 'numberedPictureName'], { ui: key => key, TextEncoder, Blob, Response, DataView, ArrayBuffer, Uint8Array, setTimeout });
const zipWriter = ctx.zipWriter;
const bytesOf = async blob => new Uint8Array(await blob.arrayBuffer());
const u32 = (bytes, at) => new DataView(bytes.buffer, bytes.byteOffset).getUint32(at, true);
const u16 = (bytes, at) => new DataView(bytes.buffer, bytes.byteOffset).getUint16(at, true);

/** Reads a stored zip: its entries [{ name, crc, data }] from the central directory, and the count of the closing record. */
function readZip(bytes) {
  const end = bytes.length - 22;
  assert.equal(u32(bytes, end), 0x06054B50);
  const count = u16(bytes, end + 10), entries = [];
  let at = u32(bytes, end + 16);
  for (let k = 0; k < count; k++) {
    assert.equal(u32(bytes, at), 0x02014B50);
    const crc = u32(bytes, at + 16), size = u32(bytes, at + 20), nameLength = u16(bytes, at + 28), local = u32(bytes, at + 42);
    const name = new TextDecoder().decode(bytes.slice(at + 46, at + 46 + nameLength));
    assert.equal(u32(bytes, local), 0x04034B50);
    assert.equal(u32(bytes, local + 14), crc);
    const start = local + 30 + u16(bytes, local + 26);
    entries.push({ name, crc, data: new TextDecoder().decode(bytes.slice(start, start + size)) });
    at += 46 + nameLength;
  }
  return { count, entries };
}

test('a zip of two files: both entries, their names (UTF-8), data and CRC-32', async () => {
  const zip = zipWriter.start();
  assert.equal(await zipWriter.add(zip, 'hello.txt', new Blob(['hello']), null), true);
  assert.equal(await zipWriter.add(zip, 'map/één.txt', new Blob(['tweede']), null), true);
  const { count, entries } = readZip(await bytesOf(zipWriter.finish(zip)));
  assert.equal(count, 2);
  assert.deepEqual(entries.map(entry => [entry.name, entry.data]), [['hello.txt', 'hello'], ['map/één.txt', 'tweede']]);
  assert.equal(entries[0].crc, 0x3610A686);   // (the CRC-32 of "hello")
});

test('an empty zip is only the closing record', async () => {
  const bytes = await bytesOf(zipWriter.finish(zipWriter.start()));
  assert.equal(bytes.length, 22);
  assert.equal(readZip(bytes).count, 0);
});

test('written to a file stream: the same bytes as in memory, and the stream is closed', async () => {
  const memory = zipWriter.start(), streamed = zipWriter.start(), written = [];
  streamed.sink = { write: async piece => written.push(piece), close: async () => { written.closed = true; } };
  for (const zip of [memory, streamed]) await zipWriter.add(zip, 'a.txt', new Blob(['abc']), null);
  assert.equal(await zipWriter.finishInto(streamed, null), true);
  assert.equal(written.closed, true);
  assert.equal(streamed.closed, true);
  const fromStream = await bytesOf(new Blob(written)), inMemory = await bytesOf(zipWriter.finish(memory));
  assert.deepEqual(readZip(fromStream).entries, readZip(inMemory).entries);
  assert.equal(fromStream.length, inMemory.length);
});

test('stopped: add answers false and adds nothing; finishInto does not close the stream', async () => {
  const zip = zipWriter.start();
  assert.equal(await zipWriter.add(zip, 'a.txt', new Blob(['abc']), () => true), false);
  assert.equal(zip.count, 0);
  zip.sink = { write: async () => {}, close: async () => { throw new Error('closed'); } };
  assert.equal(await zipWriter.finishInto(zip, () => true), false);
  assert.equal(zip.closed, false);
});

test('record: little-endian fields of 2 and 4 bytes', () => {
  assert.deepEqual(Array.from(zipWriter.record(6, [[0, 4, 0x04034B50], [4, 2, 0x0800]])), [0x50, 0x4B, 0x03, 0x04, 0x00, 0x08]);
});

test('numberedPictureName: two digits, three from 100 pictures on, "slide" without a name', () => {
  assert.equal(ctx.numberedPictureName(6, 12, 'results'), '07-results.png');
  assert.equal(ctx.numberedPictureName(6, 120, 'results'), '007-results.png');
  assert.equal(ctx.numberedPictureName(0, 3, ''), '01-slide.png');
});
