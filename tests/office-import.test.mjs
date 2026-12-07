// Unit test of File › Import › Slides from a PowerPoint or Word file: the zip reader, the XML reader and the mapping to slides
// (zipReader, xmlTree, officeOutline in 17-editor-office-read.js). The fixtures are made by tests/fixtures/make_office.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, plain } from './helpers.mjs';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const ctx = load(['zipReader', 'xmlTree', 'officeOutline', ['decide', '17-editor-outline-pictures.js']], { TextDecoder, Blob, Response, DecompressionStream, Error, Uint8Array, DataView });
const bytesOf = name => new Uint8Array(readFileSync(join(FIXTURES, name)));
const decide = slide => ctx.decide(slide);

test('the zip reader finds the entries and unpacks stored and deflated ones', async () => {
  const bytes = bytesOf('office-sample.pptx');
  assert.equal(ctx.zipReader.kindOf(bytes), 'zip');
  const read = ctx.zipReader.open(bytes);
  assert.ok(read.has('ppt/presentation.xml'));
  assert.ok(read.has('PPT/Presentation.xml'));   // (names are found without case too)
  assert.match(await read('ppt/presentation.xml'), /sldIdLst/);   // deflated
  const picture = await read('ppt/media/image1.png', true);   // stored
  assert.deepEqual(Array.from(picture.slice(1, 4)), [80, 78, 71]);
  assert.equal(await read('ppt/missing.xml'), null);
});
test('an old or password-protected Office file and a broken zip are told apart', () => {
  const ole = new Uint8Array(600);
  ole.set([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]);
  assert.equal(ctx.zipReader.kindOf(ole), 'ole');
  assert.equal(ctx.zipReader.isEncrypted(ole), false);
  Array.from('EncryptionInfo').forEach((letter, k) => { ole[200 + k * 2] = letter.charCodeAt(0); });
  assert.equal(ctx.zipReader.isEncrypted(ole), true);
  assert.equal(ctx.zipReader.kindOf(new Uint8Array([1, 2, 3, 4])), 'unknown');
  const cut = bytesOf('office-sample.pptx').slice(0, 300);
  assert.throws(() => ctx.zipReader.entries(cut), /zip-broken/);
});
test('the XML reader keeps names, attributes, entities and text', () => {
  const tree = ctx.xmlTree.parse('<?xml version="1.0"?><!-- c --><a:p x="1 &amp; 2"><a:t>caf&#233; &lt;b&gt;</a:t><a:br/><a:t><![CDATA[<raw>]]></a:t></a:p>');
  const paragraph = ctx.xmlTree.first(tree, 'p');
  assert.equal(ctx.xmlTree.attr(paragraph, 'x'), '1 & 2');
  assert.equal(ctx.officeOutline.words(paragraph), 'café <b> <raw>');
  assert.equal(ctx.xmlTree.all(tree, 't').length, 2);
});
test('relationship targets resolve from the part that names them', () => {
  assert.equal(ctx.officeOutline.resolve('ppt/slides/slide1.xml', '../media/a%20b.png'), 'ppt/media/a b.png');
  assert.equal(ctx.officeOutline.resolve('word/document.xml', 'media/x.png'), 'word/media/x.png');
  assert.equal(ctx.officeOutline.resolve('word/document.xml', '/word/media/x.png'), 'word/media/x.png');
  assert.equal(ctx.officeOutline.relsPath('ppt/slides/slide1.xml'), 'ppt/slides/_rels/slide1.xml.rels');
});
test('a PowerPoint file: slide order, titles, levels, pictures with alt text, notes, hidden slides', async () => {
  const result = plain(await ctx.officeOutline.pptx(ctx.zipReader.open(bytesOf('office-sample.pptx'))));
  assert.deepEqual(result.slides.map(slide => slide.title), ['Quarterly review', 'Results', 'What we did', 'Backup']);
  const [cover, chapter, body, backup] = result.slides;
  assert.equal(cover.subtitle, 'Spring 2026');
  assert.equal(cover.layout, 'title');
  assert.deepEqual(cover.points, []);   // (the slide number placeholder is left out)
  assert.deepEqual(cover.notes, ['Welcome everyone']);
  assert.equal(chapter.layout, 'secHead');
  assert.deepEqual(body.points, [{ text: 'Shipped v2', level: 0 }, { text: 'Faster start', level: 1 }, { text: 'Fewer bugs', level: 0 }, { text: 'In a group', level: 0 }, { text: 'Q1 · 12 & up', level: 0 }]);
  assert.deepEqual(body.pictures, [{ path: 'ppt/media/image1.png', alt: 'Team photo' }]);
  assert.equal(body.dropped, 1);   // (the EMF picture)
  assert.deepEqual(body.notes, ['Mention the team']);
  assert.equal(backup.hidden, true);
});
test('PowerPoint slides become a title slide, a chapter, a picture slide with points and points', async () => {
  const result = await ctx.officeOutline.pptx(ctx.zipReader.open(bytesOf('office-sample.pptx')));
  const slides = plain(ctx.officeOutline.plan(result.slides, decide));
  assert.deepEqual(slides.map(slide => slide.kind + ':' + slide.title), ['title:Quarterly review', 'chapter:Results', 'picture:What we did', 'points:Backup']);
  assert.equal(slides[1].number, 1);
  assert.equal(slides[2].chapter, 'Results');
  assert.deepEqual(slides[2].levels, [0, 1, 0, 0, 0]);
  assert.equal(slides[2].picture.alt, 'Team photo');
  assert.equal(slides[3].hidden, true);
});
test('a Word file: the title, chapters from Heading 1, slides from Heading 2, lists, pictures, prose to notes', async () => {
  const result = plain(await ctx.officeOutline.docx(ctx.zipReader.open(bytesOf('office-sample.docx'))));
  assert.deepEqual(result.slides.map(slide => slide.title), ['Handbook', 'Getting started', 'Install', 'Use']);
  const install = result.slides[2];
  assert.deepEqual(install.points, [{ text: 'Download the file', level: 0 }, { text: 'Pick a folder', level: 1 }, { text: 'A detail', level: 0 }, { text: 'Key · Value', level: 0 }]);
  assert.deepEqual(install.pictures, [{ path: 'word/media/image1.png', alt: 'Setup screen' }]);
  assert.equal(install.notes.length, 1);
  assert.deepEqual(result.slides[3].points, [{ text: 'Open & go', level: 0 }]);
  const slides = plain(ctx.officeOutline.plan(result.slides, decide));
  assert.deepEqual(slides.map(slide => slide.kind), ['title', 'chapter', 'picture', 'points']);
});
test('a slide of many points goes on over more slides; one heading level makes slides', () => {
  const points = Array.from({ length: 11 }, (item, k) => ({ text: 'Point ' + (k + 1) + ' is a sentence long enough to never be a card at all', level: 0 }));
  const slides = plain(ctx.officeOutline.plan([{ title: 'Many', subtitle: '', points, pictures: [], notes: ['n'], hidden: false, layout: '' }], decide));
  assert.deepEqual(slides.map(slide => slide.title + ':' + slide.points.length), ['Many:8', 'Many (2):3']);
  assert.deepEqual(slides[1].notes, []);
  const one = plain(ctx.officeOutline.docxSlides([{ type: 'para', text: 'A', level: 0, list: -1, pictures: [] }, { type: 'para', text: 'x', level: -1, list: -1, pictures: [] }, { type: 'para', text: 'B', level: 0, list: -1, pictures: [] }]));
  assert.deepEqual(one.map(slide => slide.title + ':' + slide.layout), ['A:', 'B:']);
});
