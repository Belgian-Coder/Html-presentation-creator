// Unit tests of the PowerPoint package's parts (pptxParts, 17-editor-pptx.js) and the carousel's zoom (carouselCrop, carouselFit, 17-editor-carousel.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['pptxThemeXml', 'pptxParts', 'pptxLinesOf', 'pptxAltText', 'carouselCrop', 'carouselFit']);
const partsOf = slides => Object.fromEntries(Array.from(ctx.pptxParts('Talk & <more>', slides), part => [part.name, part.text]));

test('pptxParts: every slide has its slide and relations, a slide with notes its notes part (round 303: none for a slide without notes), and the content types list them', () => {
  const parts = partsOf([{ title: 'One', notes: ['Say hi'] }, { title: 'Two', notes: [], picture: 'jpeg' }]);
  for (const n of [1, 2]) {
    for (const name of ['ppt/slides/slide' + n + '.xml', 'ppt/slides/_rels/slide' + n + '.xml.rels']) assert.ok(name in parts, name);
    assert.match(parts['[Content_Types].xml'], new RegExp('/ppt/slides/slide' + n + '\\.xml'));
  }
  for (const name of ['ppt/notesSlides/notesSlide1.xml', 'ppt/notesSlides/_rels/notesSlide1.xml.rels']) assert.ok(name in parts, name);
  for (const name of ['ppt/notesSlides/notesSlide2.xml', 'ppt/notesSlides/_rels/notesSlide2.xml.rels']) assert.ok(!(name in parts), name);
  assert.doesNotMatch(parts['[Content_Types].xml'], /notesSlide2/);
  assert.doesNotMatch(parts['ppt/slides/_rels/slide2.xml.rels'], /notesSlide/);
  assert.match(parts['ppt/slides/_rels/slide1.xml.rels'], /notesSlides\/notesSlide1\.xml/);
  assert.match(parts['docProps/app.xml'], /<Slides>2<\/Slides><Notes>1<\/Notes>/);
  assert.match(parts['_rels/.rels'], /extended-properties" Target="docProps\/app\.xml"/);
  assert.match(parts['[Content_Types].xml'], /PartName="\/docProps\/app\.xml"/);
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

test('pptxParts (round 303): the words of a slide are a text box behind the picture, and the description of the picture is its words', () => {
  const parts = partsOf([{ title: 'The numbers', body: ['87% open it offline', 'Q1 · 12', 'A & B'], alt: 'The numbers. 87% open it offline', notes: [] }, { title: 'Plain', notes: [] }]);
  const one = parts['ppt/slides/slide1.xml'];
  assert.match(one, /<p:cNvSpPr txBox="1"\/>/);
  assert.match(one, /<a:t>87% open it offline<\/a:t><\/a:r><\/a:p><a:p><a:r><a:rPr dirty="0"\/><a:t>Q1 · 12<\/a:t>/);
  assert.match(one, /<a:t>A &amp; B<\/a:t>/);
  assert.ok(one.indexOf('txBox') < one.indexOf('<p:pic>'), 'the words are behind the picture');
  assert.match(one, /descr="The numbers\. 87% open it offline"/);
  assert.doesNotMatch(parts['ppt/slides/slide2.xml'], /txBox/);
  assert.match(parts['ppt/slides/slide2.xml'], /descr="Plain"/);
});

test('pptxLinesOf (round 303): reading HTML becomes lines: blocks and breaks split, table cells joined, entities decoded, tags and drawings dropped', () => {
  const html = '<h3>Title</h3>\n<p>One <b>bold</b> line<br>and a break</p><ul><li>First &amp; best</li><li>Second&nbsp;one</li></ul>' +
    '<table><tr><th>Year</th><th>Sales</th></tr><tr><td>2025</td><td>&#x20AC;12</td></tr></table><svg><text>x</text></svg><figure><img alt="A cat"><figcaption>A cat</figcaption></figure><p>  </p>';
  assert.deepEqual(plain(ctx.pptxLinesOf(html)), ['Title', 'One bold line', 'and a break', 'First & best', 'Second one', 'Year · Sales', '2025 · €12', 'A cat']);
  assert.deepEqual(plain(ctx.pptxLinesOf('')), []);
  assert.equal(ctx.pptxLinesOf('<p>a</p>'.repeat(60)).length, 40);
});

test('pptxAltText (round 303): the title and words as sentences, cut at a word near 250 characters', () => {
  assert.equal(ctx.pptxAltText('The numbers', ['87% offline', 'Done.']), 'The numbers. 87% offline. Done.');
  assert.equal(ctx.pptxAltText('Ask:', ['Why?']), 'Ask: Why?');
  const long = ctx.pptxAltText('Title', Array.from({ length: 60 }, (x, at) => 'word' + at));
  assert.ok(long.length <= 250 && long.endsWith('…') && !/ …$/.test(long), long);
  assert.equal(ctx.pptxAltText('Only', []), 'Only');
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
