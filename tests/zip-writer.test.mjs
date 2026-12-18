// Unit tests of the one zip writer (stored, round 303: text parts deflated) (zipWriter and zipTextFiles, 03d-zip.js; numberedPictureName, 17-editor-picture-name.js): headers, checksums, the file stream, stopping, and a round trip through Python's zipfile.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';
import { execFileSync } from 'node:child_process';
import { inflateRawSync } from 'node:zlib';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ctx = load(['zipWriter', 'zipTextFiles', 'numberedPictureName'], { ui: key => key, TextEncoder, Blob, Response, DataView, ArrayBuffer, Uint8Array, setTimeout, CompressionStream });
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

test('addBytes: the same entry as add with a blob of the same bytes', async () => {
  const fromBlob = zipWriter.start(), fromBytes = Object.assign(zipWriter.start(), { time: fromBlob.time, date: fromBlob.date });
  await zipWriter.add(fromBlob, 'a.txt', new Blob(['abc']), null);
  zipWriter.addBytes(fromBytes, 'a.txt', new TextEncoder().encode('abc'));
  assert.deepEqual(await bytesOf(zipWriter.finish(fromBytes)), await bytesOf(zipWriter.finish(fromBlob)));
});

test('zipTextFiles: stored entries with UTF-8 names, a central directory and the end record', async () => {
  const bytes = await bytesOf(ctx.zipTextFiles([{ name: 'a-en.vtt', text: 'WEBVTT\n' }, { name: 'é.srt', text: 'x' }]));
  assert.equal(u32(bytes, 0), 0x04034B50);
  assert.equal(u32(bytes, 14), 0xBD693FED);   // (the CRC-32 of the words)
  const { count, entries } = readZip(bytes);
  assert.equal(count, 2);
  assert.deepEqual(entries.map(entry => [entry.name, entry.data]), [['a-en.vtt', 'WEBVTT\n'], ['é.srt', 'x']]);
});

test('round trip: Python\'s zipfile reads every name and text back and finds no bad checksum', async () => {
  const files = [{ name: 'a-en.vtt', text: 'WEBVTT\n\n1\n00:00:00.000 --> 00:00:01.000\nHallo\n' }, { name: 'map/één-fr.srt', text: 'Ça va ?' }, { name: 'empty.txt', text: '' }];
  const folder = mkdtempSync(join(tmpdir(), 'zip-writer-')), file = join(folder, 'test.zip');
  try {
    writeFileSync(file, await bytesOf(ctx.zipTextFiles(files)));
    const script = 'import json, sys, zipfile\nz = zipfile.ZipFile(sys.argv[1])\nprint(json.dumps({"bad": z.testzip(), "files": [[i.filename, z.read(i).decode("utf-8"), i.compress_type] for i in z.infolist()]}))';
    let out;
    try { out = execFileSync('python', ['-c', script, file], { encoding: 'utf-8' }); }
    catch (error) { if (error.code === 'ENOENT') return; throw error; }   // (no Python here: the byte-level tests above still run)
    const read = JSON.parse(out);
    assert.equal(read.bad, null);
    assert.deepEqual(read.files, files.map(entry => [entry.name, entry.text, 0]));
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test('addPacked (round 303): a text part is deflated (method 8) where CompressionStream exists; zlib inflates it back, sizes and CRC-32 match; Python reads it', async () => {
  const text = '<p:sld>' + '<a:t>The same words again and again</a:t>'.repeat(200) + '</p:sld>';
  const zip = zipWriter.start();
  assert.equal(await zipWriter.addPacked(zip, 'ppt/slides/slide1.xml', new Blob([text]), null), true);
  assert.equal(await zipWriter.add(zip, 'ppt/media/image1.png', new Blob(['not deflated']), null), true);
  const bytes = await bytesOf(zipWriter.finish(zip));
  const end = bytes.length - 22, central = u32(bytes, end + 16);
  assert.equal(u16(bytes, central + 10), 8, 'method in the directory');
  assert.equal(u16(bytes, 8), 8, 'method in the local header');
  const packed = u32(bytes, central + 20), size = u32(bytes, central + 24), nameLength = u16(bytes, 26);
  assert.equal(size, new TextEncoder().encode(text).length);
  assert.ok(packed < size / 5, 'deflated: ' + packed + ' of ' + size);
  assert.equal(u32(bytes, 18), packed);
  assert.equal(u32(bytes, 22), size);
  const data = bytes.slice(30 + nameLength, 30 + nameLength + packed);
  assert.equal(inflateRawSync(data).toString('utf-8'), text);
  assert.equal(u32(bytes, 14), u32(bytes, central + 16));
  const second = central + 46 + u16(bytes, central + 28);
  assert.equal(u16(bytes, second + 10), 0, 'a picture stays stored');
  const folder = mkdtempSync(join(tmpdir(), 'zip-packed-')), file = join(folder, 'test.zip');
  try {
    writeFileSync(file, bytes);
    const script = 'import json, sys, zipfile\nz = zipfile.ZipFile(sys.argv[1])\nprint(json.dumps({"bad": z.testzip(), "files": [[i.filename, len(z.read(i)), i.compress_type] for i in z.infolist()]}))';
    let out;
    try { out = execFileSync('python', ['-c', script, file], { encoding: 'utf-8' }); }
    catch (error) { if (error.code === 'ENOENT') return; throw error; }
    const read = JSON.parse(out);
    assert.equal(read.bad, null);
    assert.deepEqual(read.files, [['ppt/slides/slide1.xml', size, 8], ['ppt/media/image1.png', 12, 0]]);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test('addPacked (round 303): stored when the browser has no CompressionStream, and when deflating would not make it smaller', async () => {
  const bare = load(['zipWriter'], { ui: key => key, TextEncoder, Blob, Response, DataView, ArrayBuffer, Uint8Array, setTimeout }).zipWriter;
  const text = 'x'.repeat(4000);
  const zip = bare.start();
  assert.equal(await bare.addPacked(zip, 'a.txt', new Blob([text]), null), true);
  const bytes = await bytesOf(bare.finish(zip));
  assert.equal(u16(bytes, 8), 0);
  assert.deepEqual(readZip(bytes).entries.map(entry => entry.data), [text]);
  const small = zipWriter.start();
  assert.equal(await zipWriter.addPacked(small, 'b.txt', new Blob(['short']), null), true);
  assert.equal(u16(await bytesOf(zipWriter.finish(small)), 8), 0, 'a tiny part stays stored');
});
