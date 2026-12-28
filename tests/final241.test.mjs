// Round 241 final fixes: a lean copy keeps Easy reading working and offers only the font pairings it can show.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

test('keepActiveThemeOnly: High contrast (Easy reading) stays beside the active theme', () => {
  const { hasOwn } = load(['hasOwn']);
  const block = { textContent: JSON.stringify({ active: 'Dark', themes: { Dark: { a: 1 }, Light: { b: 2 }, 'High contrast': { c: 3 } } }) };
  const dataBlocks = { readable: () => true, read: () => JSON.parse(block.textContent) };
  load(['keepActiveThemeOnly', 'copyThemeNames', 'isDarkColor'], { dataBlocks, hasOwn }).keepActiveThemeOnly({ getElementById: () => block });
  assert.deepEqual(JSON.parse(block.textContent), { active: 'Dark', themes: { Dark: { a: 1 }, Light: { b: 2 }, 'High contrast': { c: 3 } } }, 'round 255: one theme of the other kind stays too, so Light, Dark and Auto work in the copy');
});

test('usedFontFaces: Easy reading\'s Red Hat fonts always stay; other unused families go', () => {
  const css = ['Red Hat Text', 'Red Hat Display', 'Red Hat Mono', 'Fraunces', 'Archivo'].map(name => "@font-face { font-family: '" + name + "'; src: url(x); }\n").join('');
  const root = {}, getComputedStyle = () => ({ getPropertyValue: token => (token === '--font-body' ? '"Archivo", sans-serif' : '') });
  const { usedFontFaces } = load(['usedFontFaces', 'fontNamesIn'], { root, getComputedStyle });
  const kept = usedFontFaces(css, { getElementById: () => null });
  assert.deepEqual(kept.match(/'[^']+'/g), ["'Red Hat Text'", "'Red Hat Display'", "'Red Hat Mono'", "'Archivo'"]);
});

test('fontPairingAvailable: a pairing shows only when its display, text and code fonts are declared', () => {
  const { fontPairingAvailable } = load(['fontPairingAvailable']);
  const families = new Set(['Fraunces', 'Hanken Grotesk', 'Spline Sans Mono']);
  assert.equal(fontPairingAvailable(['*Fraunces', 'Hanken Grotesk', 'Spline Sans Mono', '-.01em', '100%', '1'], families), true);
  assert.equal(fontPairingAvailable(['*Fraunces', 'Instrument Sans', 'JetBrains Mono', '-.02em', '100%', '1'], families), false);
});

test('writeNewFile tells its caller of the file only once it is written', async () => {
  const { writeNewFile } = load([['writeNewFile', '17-editor-save-pick.js']], { packedTextsOf: async html => html, ui: key => key, showToast() {}, downloadFile: () => 5 });
  const told = [];
  assert.equal(await writeNewFile.call({ canWriteFiles: () => false }, 'copy.html', 'hello', false, (size, download) => told.push([size, download])).catch(() => true), true);
  assert.deepEqual(told, [[5, true]]);
});

test('writeNewFile: "a file was made" (with its size) only once the new file is written; a failed write says nothing', async () => {
  const made = [], order = [], told = [];
  const stubs = { PICKER_FAILED: {}, Blob, ui: key => key, showToast: () => {}, packedTextsOf: async html => html, fileSizeText: bytes => bytes + ' B',
    document: { dispatchEvent: event => made.push(event) }, CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } } };
  const editor = { canWriteFiles: () => true, pickFile: async () => ({ name: 'copy.html' }), isOpenFile: async () => false, previewSaved() {}, sayWriteFailed: async (handle, html, error) => told.push([handle.name, html, error.message]) };
  const ok = load([['writeNewFile', '17-editor-save-pick.js']], { ...stubs, saveTransaction: async work => { await work({ write: async () => { order.push(made.length); } }); } });
  assert.equal(await ok.writeNewFile.call(editor, 'copy.html', 'hello', true), true);
  assert.deepEqual(order, [0]);
  assert.deepEqual(made.map(event => [event.type, event.detail.size]), [['deck-file-made', 5]]);
  const failing = load([['writeNewFile', '17-editor-save-pick.js']], { ...stubs, saveTransaction: async () => { throw new Error('disk full'); } });
  assert.equal(await failing.writeNewFile.call(editor, 'copy.html', 'hello', true), false);
  assert.equal(made.length, 1);
  assert.deepEqual(told, [['copy.html', 'hello', 'disk full']]);   // (the chosen file may be empty now: the same rescue as for Save)
});

test('pickFile: a cancelled save window forgets what Share and export was about to make', async () => {
  const editorShare = { pending: { id: 'audience' } };
  const window = { showSaveFilePicker: async () => { throw Object.assign(new Error('cancel'), { name: 'AbortError' }); } };
  const { pickFile } = load([['pickFile', '17-editor-save.js']], { window, editorShare, ui: key => key, PICKER_FAILED: 'failed' });
  assert.equal(await pickFile('a.html'), null);
  assert.equal(editorShare.pending, null);
  window.showSaveFilePicker = async () => { throw new Error('blocked'); };
  editorShare.pending = { id: 'x' };
  assert.equal(await pickFile('a.html'), 'failed');
  assert.deepEqual(editorShare.pending, { id: 'x' });
});

test('ink: Keep drawings in the file takes only the slides\' own lines (the boards stay); the PDF is offered only for those', () => {
  const sent = [];
  const pieces = [['anyOnSlides', '09-controls-ink.js'], ['slideLines', '09-controls-ink.js'], ['forgetSlideLines', '09-controls-ink.js']];
  const ctx = load(pieces, { sendToPeer: (type, data) => sent.push([data.slideIndex, data.strokes.length]) });
  const ink = { strokes: new Map([[0, [{ board: true }]], [2, [{ board: true }, {}]], [3, [{}]]]), kept: [], keep(index) { this.kept.push(index); }, render() {} };
  Object.assign(ink, { anyOnSlides: ctx.anyOnSlides, slideLines: ctx.slideLines, forgetSlideLines: ctx.forgetSlideLines });
  assert.equal(ink.anyOnSlides(), true);
  ink.forgetSlideLines();
  assert.deepEqual(Array.from(ink.strokes.keys()), [0, 2]);
  assert.deepEqual(sent, [[0, 1], [2, 1], [3, 0]]);
  assert.deepEqual(ink.kept, [0, 2, 3]);
  assert.equal(ink.anyOnSlides(), false);   // (only boards' lines left: no PDF to offer)
});
