// Round 40, full review: what comes from another file, a renamed slide in kept transcripts and recordings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';

test('a renamed slide follows in kept transcripts and recordings', () => {
  const { renameInRecords } = load(['renameInRecords']);
  const values = {
    'data-transcripts': JSON.stringify([{ marks: [[0, 'a', 0], [5, 'b', 0]], lines: [{ name: 'a', text: 'a' }] }]),
    'data-rehearsal-audio': JSON.stringify([{ cues: [['a', 0, 0], ['b', 1, 9]] }]),
  };
  renameInRecords({ getAttribute: name => values[name], setAttribute: (name, value) => { values[name] = value; } }, 'a', 'z');
  assert.deepEqual(plain(JSON.parse(values['data-transcripts'])), [{ marks: [[0, 'z', 0], [5, 'b', 0]], lines: [{ name: 'z', text: 'a' }] }]);
  assert.deepEqual(plain(JSON.parse(values['data-rehearsal-audio']))[0].cues, [['z', 0, 0], ['b', 1, 9]]);
  assert.match(sourceOf('renameLinks', '17-editor-undo.js'), /renameInRecords\(/);
});

test("a drawing's <title> translation is read and written as text, never as HTML", () => {
  const unit = { readUnit: load([['readUnit', '04b-languages.js']]).readUnit, writeUnit: load([['writeUnit', '04b-languages.js']]).writeUnit };
  const title = { localName: 'title', tagName: 'title', textContent: '', matches: () => false, set innerHTML(value) { throw new Error('written as HTML'); } };
  unit.writeUnit(title, '<img src=x onerror=alert(1)>');
  assert.equal(unit.readUnit(title), '<img src=x onerror=alert(1)>');
});

test('another file brings no file names that are addresses, and no translation that loads a picture', () => {
  const removed = [];
  const element = name => ({ removeAttribute: attribute => removed.push([name, attribute]) });
  const refs = ['https://x/a.png', '//x/b.png', ' ht\ttps://x/c.png', 'img/ok.png', 'data:image/png;base64,A=='].map(name => ({ name, attribute: 'data-asset', element: element(name) }));
  const { cleanForeign } = load([['cleanForeign', '17-editor-panel.js']], { assetRefsOf: () => refs });
  cleanForeign.call({}, { querySelectorAll: () => [], matches: () => false, attributes: [] });
  assert.deepEqual(removed.map(item => item[0]), ['https://x/a.png', '//x/b.png', ' ht\ttps://x/c.png']);
  assert.match(sourceOf('cleanHtml', '17-editor-languages.js'), /image-set\\\(\|src\\\(/);
});

test('a long introduction before the first heading of a Word file stays, as notes of the next slide', () => {
  const { docxSlides } = load([['docxSlides', '17-editor-office-read.js']]);
  const long = 'x'.repeat(200);
  const slides = docxSlides.call({ LONG: 160 }, [{ type: 'para', level: -1, text: long, pictures: [], list: -1 }, { type: 'para', level: 0, text: 'One', pictures: [], list: -1 }]);
  assert.deepEqual(plain(slides.map(slide => [slide.title, slide.notes])), [['One', [long]]]);
});

test('a comment inside a translation does not reach an audience copy', () => {
  const { applyCopyPolicy } = load(['COPY_UNUSED_TEXTS', 'COPY_POLICY', 'isEmptyData', 'applyCopyPolicy']);
  const values = { 'data-tr-nl': '<var data-editor-note="Private" data-rid="e1">x</var> data-editor-note stays in words' };
  const element = { get attributes() { return Object.entries(values).map(([name, value]) => ({ name, value })); }, setAttribute: (name, value) => { values[name] = value; }, removeAttribute() {} };
  applyCopyPolicy({ querySelectorAll: selector => (selector === '*' ? [element] : []) }, new Set(['view', 'share']));
  assert.equal(values['data-tr-nl'], '<var>x</var> data-editor-note stays in words');
});

test('a talk version takes its own length, the take its own deck, the save only its last write', () => {
  assert.match(sourceOf('serializeScope', '20e-editor-output-scope.js'), /minutes: picked\.route\.minutes/);
  assert.match(sourceOf('start', '20e-editor-take-window.js'), /editor\.ownDeckId\(\)/);
});
