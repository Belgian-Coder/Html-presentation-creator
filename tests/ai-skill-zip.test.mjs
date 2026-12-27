// Unit tests of Help › Use with an AI assistant's zip (skillZipFiles, 20e-editor-skill.js, with zipWriter and zipTextFiles of 03d-zip.js): the CRC-32, one folder named like the skill, and the packed block of the built file zipped and read back by Python's zipfile, equal to the skill folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { fromBase85 } = load(['fromBase85']);
const SKILL = join(ROOT, '.claude', 'skills', 'animated-presentation');
const ctx = load(['SKILL_NAME', 'skillZipFiles', 'zipWriter', 'zipTextFiles'], { ui: key => key, TextEncoder, Blob, Response, DataView, ArrayBuffer, Uint8Array, setTimeout });
const crcOf = text => (ctx.zipWriter.crcStep(0xFFFFFFFF, new TextEncoder().encode(text)) ^ 0xFFFFFFFF) >>> 0;

/** The skill's files that git tracks as { path: text }, without evals/ and __pycache__/ (as build.py packs it). */
function folderFiles() {
  const found = {};
  for (const path of execFileSync('git', ['ls-files', '-z', '--', '.'], { cwd: SKILL, encoding: 'utf8' }).split('\0')) {
    if (!path || path.startsWith('evals/') || path.includes('__pycache__')) continue;
    found[path] = readFileSync(join(SKILL, path), 'utf8').replace(/\r\n/g, '\n');
  }
  return found;
}

test('skillZipFiles keeps a real root folder even when the supplied name is only dots', () => {
  for (const name of ['..', '.', '...', []]) {
    const files = ctx.skillZipFiles({ name, files: [['SKILL.md', 'text']] });
    assert.equal(files[0].name, 'animated-presentation/SKILL.md');
  }
  assert.equal(ctx.skillZipFiles({ name: 'my.skill', files: [['a', '']] })[0].name, 'my.skill/a');
});

test('CRC-32: the check values of the standard', () => {
  assert.equal(crcOf('123456789'), 0xCBF43926);
  assert.equal(crcOf(''), 0);
  assert.equal(crcOf('The quick brown fox jumps over the lazy dog'), 0x414FA339);
});

test('skillZipFiles: every file in one folder named like the skill; bad entries and climbing paths are left out', () => {
  const pack = { name: 'animated-presentation', files: [['SKILL.md', 'a'], ['scripts/deck.py', 'b'], ['../evil', 'c'], ['x/../../y', 'd'], [1, 'e'], 'junk'] };
  assert.deepEqual(plain(ctx.skillZipFiles(pack)), [{ name: 'animated-presentation/SKILL.md', text: 'a' }, { name: 'animated-presentation/scripts/deck.py', text: 'b' }]);
  assert.deepEqual(plain(ctx.skillZipFiles(null)), []);
  assert.deepEqual(plain(ctx.skillZipFiles({ files: [['SKILL.md', 'a']] })), [{ name: ctx.SKILL_NAME + '/SKILL.md', text: 'a' }]);
});

test('skillZipFiles: a leading \\ or / and a drive letter go, \\ becomes /, and a path that climbs or is empty is left out', () => {
  const pack = { name: 'animated-presentation', files: [['\\scripts\\deck.py', 'a'], ['C:\\Users\\x\\SKILL.md', 'b'], ['d:/abs.md', 'c'], ['C:notes.md', 'd'], ['/', 'e'], ['..\\up.md', 'f'], ['a\\..\\..\\b', 'g']] };
  assert.deepEqual(plain(ctx.skillZipFiles(pack)).map(file => file.name),
    ['animated-presentation/scripts/deck.py', 'animated-presentation/Users/x/SKILL.md', 'animated-presentation/abs.md', 'animated-presentation/notes.md']);
});

test('the built file\'s skill, zipped, is the skill folder (read back by Python\'s zipfile, CRCs checked)', async () => {
  const html = readFileSync(join(ROOT, 'Presentation.html'), 'utf8');
  const packed = html.match(/<script type="application\/x-gzip-base85" id="deckAiSkill">([^<]*)<\/script>/);
  assert.ok(packed, 'the deckAiSkill block is in Presentation.html, packed in base85 (round 251 L7)');
  const pack = JSON.parse(gunzipSync(Buffer.from(fromBase85(packed[1]))).toString('utf8'));   // (the page's own reader, readPackedJson's fromBase85)
  const blob = ctx.zipTextFiles(ctx.skillZipFiles(pack));
  const dir = mkdtempSync(join(tmpdir(), 'skill-zip-')), file = join(dir, 'animated-presentation-skill.zip');
  try {
    writeFileSync(file, Buffer.from(await blob.arrayBuffer()));
    const script = 'import json,sys,zipfile\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nprint(json.dumps({i.filename: z.read(i).decode("utf-8") for i in z.infolist()}))';
    let out;
    try { out = execFileSync(process.env.PYTHON || 'python', ['-c', script, file], { encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 }); }
    catch (error) { if (error.code === 'ENOENT') return; throw error; }   // (no Python here: the zip is checked by the other tests)
    const read = JSON.parse(out), expected = {};
    Object.entries(folderFiles()).forEach(([path, text]) => { expected['animated-presentation/' + path] = text; });
    assert.deepEqual(read, expected);
    assert.ok(read['animated-presentation/SKILL.md'].startsWith('---\nname: animated-presentation\n'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
