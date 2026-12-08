// Unit tests of the PowerPoint package's parts (pptxParts, 17-editor-pptx.js) and the carousel's zoom (carouselCrop, carouselFit, 17-editor-carousel.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['pptxThemeXml', 'pptxParts', 'carouselCrop', 'carouselFit']);
const partsOf = slides => Object.fromEntries(Array.from(ctx.pptxParts('Talk & <more>', slides), part => [part.name, part.text]));

test('pptxParts: every slide has its slide, notes and relations, and the content types list them', () => {
  const parts = partsOf([{ title: 'One', notes: ['Say hi'] }, { title: 'Two', notes: [], picture: 'jpeg' }]);
  for (const n of [1, 2]) {
    for (const name of ['ppt/slides/slide' + n + '.xml', 'ppt/slides/_rels/slide' + n + '.xml.rels', 'ppt/notesSlides/notesSlide' + n + '.xml', 'ppt/notesSlides/_rels/notesSlide' + n + '.xml.rels']) assert.ok(name in parts, name);
    assert.match(parts['[Content_Types].xml'], new RegExp('/ppt/slides/slide' + n + '\\.xml'));
  }
  assert.match(parts['ppt/slides/_rels/slide1.xml.rels'], /media\/image1\.png/);
  assert.match(parts['ppt/slides/_rels/slide2.xml.rels'], /media\/image2\.jpeg/);
  assert.match(parts['ppt/presentation.xml'], /<p:sldId id="256" r:id="rId4"\/><p:sldId id="257" r:id="rId5"\/>/);
  assert.match(parts['ppt/notesSlides/notesSlide1.xml'], /<a:t>Say hi<\/a:t>/);
});

test('pptxParts: the title and texts are escaped, and characters XML forbids are dropped', () => {
  const parts = partsOf([{ title: 'A "quote" & a\u0001 bell', notes: ['<b>'] }]);
  assert.match(parts['docProps/core.xml'], /<dc:title>Talk &amp; &lt;more&gt;<\/dc:title>/);
  assert.match(parts['ppt/slides/slide1.xml'], /descr="A &quot;quote&quot; &amp; a bell"/);
  assert.match(parts['ppt/notesSlides/notesSlide1.xml'], /<a:t>&lt;b&gt;<\/a:t>/);
});

test('carouselCrop: small words in a corner grow to the page shape and stay on the slide', () => {
  const crop = plain(ctx.carouselCrop({ x: 0.85, y: 0.85, width: 0.1, height: 0.1 }, { width: 1000, height: 1000 }));
  assert.ok(Math.abs(crop.width * 16 - crop.height * 9) < 1e-9, 'square in slide units');
  assert.ok(crop.x + crop.width <= 1 + 1e-9 && crop.y + crop.height <= 1 + 1e-9, 'inside the slide');
  assert.ok(crop.x >= 0 && crop.y >= 0);
});

test('carouselCrop: a full slide stays the full slide on a wide area', () => {
  assert.deepEqual(plain(ctx.carouselCrop({ x: 0, y: 0, width: 1, height: 1 }, { width: 1600, height: 900 })), { x: 0, y: 0, width: 1, height: 1 });
});

test('carouselFit: a crop is as large as fits in the area, centred, in whole pixels', () => {
  assert.deepEqual(plain(ctx.carouselFit({ x: 0, y: 0, width: 1, height: 1 }, { x: 54, y: 54, width: 972, height: 972 })), { x: 54, y: 267, width: 972, height: 547 });
  const square = plain(ctx.carouselFit({ x: 0, y: 0, width: 9 / 16, height: 1 }, { x: 0, y: 0, width: 1000, height: 500 }));
  assert.deepEqual(square, { x: 250, y: 0, width: 500, height: 500 });
});
