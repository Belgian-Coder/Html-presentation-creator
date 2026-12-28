// Unit test of File › Import › Slides from a PowerPoint or Word file: the zip reader, the XML reader and the mapping to slides
// (zipReader, xmlTree, officeOutline in 17-editor-office-read.js). The fixtures are made by tests/fixtures/make_office.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, plain, pageStub } from './helpers.mjs';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const ctx = load(['zipReader', 'xmlTree', 'officeOutline', ['decide', '17-editor-outline-pictures.js'], ['numberOf', '17-editor-outline-pictures.js'], 'documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber',
  'outlineWhenOf', 'outlineLooseFigure', 'OUTLINE_COMPARE_WORDS', 'OUTLINE_COLUMN_HEADS', 'outlineAutoKind'], { ...pageStub('en'), TextDecoder, Blob, Response, DecompressionStream, Error, Uint8Array, DataView });   // (round 256: decide asks outlineAutoKind, which reads numbers)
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
test('Office XML and relationships have a per-part limit that leaves raw pictures alone', async () => {
  const reader = { ...ctx.zipReader, MAX_XML: 16 };
  const read = reader.open(bytesOf('office-sample.pptx'));
  assert.ok((await read('ppt/media/image1.png', true)).length > reader.MAX_XML);
  await assert.rejects(read('ppt/presentation.xml'), /zip-too-big/);
  await assert.rejects(read('ppt/_rels/presentation.xml.rels'), /zip-too-big/);
  assert.equal(ctx.zipReader.MAX_XML, 16 * 1048576);
});
for (const raw of [false, true]) test('concurrent reads share the unpacking budget, raw ' + raw, async () => {
  const bytes = bytesOf('office-sample.pptx'), path = 'ppt/presentation.xml';
  const entries = ctx.zipReader.entries(bytes), size = entries.get(path).size;
  const reader = { ...ctx.zipReader, entries: () => entries, [raw ? 'MAX_TOTAL' : 'MAX_XML_TOTAL']: size * 2 };
  const read = reader.open(bytes);
  const pending = [read(path, raw), read(path, raw)];
  await assert.rejects(read(path, raw), /zip-too-big/);
  await Promise.all(pending);
});

test('a stored entry cannot return more bytes than its declared size', async () => {
  const bytes = bytesOf('office-sample.pptx'), entry = ctx.zipReader.entries(bytes).get('ppt/media/image1.png');
  await assert.rejects(ctx.zipReader.bytesOf(bytes, { ...entry, size: 1 }), /zip-too-big/);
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
test('PowerPoint reads slides and pictures named by relationships with backslashes', async () => {
  const read = ctx.zipReader.open(bytesOf('office-sample.pptx'));
  const result = await ctx.officeOutline.pptx(async path => {
    const xml = await read(path);
    if (path === 'ppt/_rels/presentation.xml.rels') return xml.replace('slides/slide3.xml', '\\ppt\\slides\\slide3.xml');
    if (path === 'ppt/slides/_rels/slide3.xml.rels') return xml.replace('../media/image1.png', '..\\media\\image1.png');
    return xml;
  });
  assert.equal(result.skipped, 0);
  assert.equal(result.slides[2].title, 'What we did');
  assert.deepEqual(plain(result.slides[2].pictures), [{ path: 'ppt/media/image1.png', alt: 'Team photo' }]);
});
test('PowerPoint counts missing slide parts and unresolved references, ignoring section metadata', async () => {
  const read = ctx.zipReader.open(bytesOf('office-sample.pptx'));
  const result = await ctx.officeOutline.pptx(async path => {
    if (path === 'ppt/slides/slide2.xml') return null;
    if (path !== 'ppt/presentation.xml') return read(path);
    return (await read(path)).replace('rId3', 'missing').replace('</p:presentation>', '<p14:sldIdLst><p14:sldId id="256"/></p14:sldIdLst></p:presentation>');
  });
  assert.equal(result.skipped, 2);
  assert.deepEqual(plain(result.slides.map(slide => slide.title)), ['Quarterly review', 'Backup']);
});
test('PowerPoint reads duplicate slides and shared layout and notes only once', async () => {
  const read = ctx.zipReader.open(bytesOf('office-sample.pptx')), counts = new Map();
  const result = await ctx.officeOutline.pptx(async path => {
    counts.set(path, (counts.get(path) || 0) + 1);
    if (path === 'ppt/presentation.xml') return (await read(path)).replace('</p:sldIdLst>', '<p:sldId r:id="rId1"/></p:sldIdLst>');
    if (path === 'ppt/slides/_rels/slide2.xml.rels') return read('ppt/slides/_rels/slide1.xml.rels');
    return read(path);
  });
  assert.equal(result.skipped, 1);
  assert.equal(result.slides.length, 4);
  assert.equal(result.slides[1].layout, 'title');
  assert.deepEqual(plain(result.slides[1].notes), ['Welcome everyone']);
  for (const [path, count] of counts) assert.equal(count, 1, path);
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
test('a Word or PowerPoint table keeps its cells and header row; a merged cell leaves an empty place; a one-row table stays points', () => {
  const xml = '<w:tbl xmlns:w="w"><w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr><w:p><w:r><w:t>Region</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>2026</w:t></w:r></w:p></w:tc></w:tr>' +
    '<w:tr><w:tc><w:p><w:r><w:t>North</w:t></w:r></w:p></w:tc><w:tc><w:p/></w:tc><w:tc><w:p><w:r><w:t>12.4</w:t></w:r></w:p></w:tc></w:tr><w:tr><w:tc><w:p/></w:tc></w:tr>' +
    '<w:tr><w:tc><w:p><w:r><w:t>South</w:t></w:r></w:p></w:tc></w:tr></w:tbl>';
  const table = ctx.xmlTree.first(ctx.xmlTree.parse(xml), 'tbl');
  assert.deepEqual(plain(ctx.officeOutline.tableOf(table)), { rows: [['Region', '', '2026'], ['North', '', '12.4'], ['South', '', '']] });
  const one = ctx.xmlTree.first(ctx.xmlTree.parse('<a:tbl xmlns:a="a"><a:tr><a:tc><a:txBody><a:p><a:r><a:t>Key</a:t></a:r></a:p></a:txBody></a:tc><a:tc hMerge="1"/><a:tc><a:txBody><a:p><a:r><a:t>Value</a:t></a:r></a:p></a:txBody></a:tc></a:tr></a:tbl>'), 'tbl');
  assert.equal(ctx.officeOutline.tableOf(one), null);
  assert.deepEqual(plain(ctx.officeOutline.tableRows(one)), ['Key · Value']);
});
test('Word table values stay under their headers when the row omits its first grid cell', () => {
  const cells = values => values.map(value => '<w:tc><w:p><w:r><w:t>' + value + '</w:t></w:r></w:p></w:tc>').join('');
  const xml = '<w:tbl><w:tr>' + cells(['Region', 'Q1', 'Q2']) + '</w:tr>' +
    '<w:tr><w:trPr><w:gridBefore w:val="1"/></w:trPr>' + cells(['12', '20']) + '</w:tr></w:tbl>';
  const table = ctx.xmlTree.first(ctx.xmlTree.parse(xml), 'tbl');
  assert.deepEqual(plain(ctx.officeOutline.tableOf(table)), { rows: [['Region', 'Q1', 'Q2'], ['', '12', '20']] });
});
test('Word table rows reserve skipped columns at both ends and the full width of a merged cell', () => {
  const xml = '<w:tbl><w:tr><w:trPr><w:gridBefore w:val="2"/><w:gridAfter w:val="1"/></w:trPr>' +
    '<w:tc><w:tcPr><w:gridSpan w:val="21"/></w:tcPr><w:p><w:r><w:t>Start</w:t></w:r></w:p></w:tc>' +
    '<w:tc><w:p><w:r><w:t>End</w:t></w:r></w:p></w:tc></w:tr></w:tbl>';
  const [row] = ctx.officeOutline.tableCells(ctx.xmlTree.first(ctx.xmlTree.parse(xml), 'tbl'));
  assert.equal(row[2], 'Start');
  assert.equal(row[23], 'End');
  assert.equal(row.length, 25);
});
test('a table becomes table slides: the header on each, rows cut at TABLE_ROWS, numbers told, the cut reported', () => {
  const rows = [['Region', 'Q1', 'Q2']].concat(Array.from({ length: 13 }, (row, k) => ['R' + k, String(k * 3), '1,2' + k + '%']));
  const blocks = [{ type: 'para', text: 'Report', level: 0, list: -1, pictures: [] }, { type: 'para', text: 'An intro line', level: -1, list: -1, pictures: [] },
    { type: 'table', rows: [], table: { rows } }, { type: 'para', text: 'After', level: 0, list: -1, pictures: [] }, { type: 'table', rows: [], table: { rows: [['Name', 'Role'], ['Ann', 'Lead']] } }];
  const records = plain(ctx.officeOutline.docxSlides(blocks));
  assert.deepEqual(records.map(record => record.title + ':' + record.points.length + ':' + (record.table ? record.table.rows.length : 0)), ['Report:1:0', 'Report:0:14', 'After:0:2']);
  const info = {}, slides = plain(ctx.officeOutline.plan(records, decide, info));
  assert.deepEqual(slides.map(slide => slide.title), ['Report', 'Report', 'Report (2)', 'After']);
  assert.deepEqual(slides.slice(1).map(slide => slide.kind), ['table', 'table', 'table']);
  const tables = slides.filter(slide => slide.kind === 'table');
  assert.deepEqual(tables.map(slide => slide.table.rows.length), [10, 3, 1]);
  assert.deepEqual(tables[1].table.header, ['Region', 'Q1', 'Q2']);
  assert.deepEqual(tables.map(slide => slide.table.numbers), [true, true, false]);
  assert.deepEqual(plain(info.split), [{ title: 'Report', parts: 2 }]);
  assert.equal(ctx.officeOutline.numericTable([['a', '€ 3.5', '−7'], ['b', '1 284', '4k']]), true);
  assert.equal(ctx.officeOutline.numericTable([['a', 'yes']]), false);
});
test('empty PowerPoint slides are counted as left out; a slide of many points is reported as split', () => {
  const empty = { title: '', subtitle: '', points: [], pictures: [], notes: [], hidden: false, layout: '' };
  const many = Object.assign({}, empty, { title: 'Long', points: Array.from({ length: 20 }, (item, k) => ({ text: 'A point that is long enough to never be a card ' + k, level: 0 })) });
  const info = {}, slides = plain(ctx.officeOutline.plan([Object.assign({}, empty, { title: 'Start', layout: 'title' }), empty, many, empty], decide, info));
  assert.equal(slides.length, 4);
  assert.equal(info.empty, 2);
  assert.deepEqual(plain(info.split), [{ title: 'Long', parts: 3 }]);
});
test('a Word file without headings is cut at empty lines and every few paragraphs, each part titled by its own first sentence', () => {
  const para = text => ({ type: 'para', text, level: -1, list: -1, pictures: [] });
  const blocks = Array.from({ length: 14 }, (item, k) => para('Plain paragraph number ' + k + ' with some words.'))
    .concat([para(''), para('Second part. It goes on here.'), para('More words.'), para('Long ' + 'word '.repeat(40) + 'end.')]);
  const records = plain(ctx.officeOutline.docxSlides(blocks));
  assert.deepEqual(records.map(record => record.title), ['Plain paragraph number 0 with some words', 'Plain paragraph number 6 with some words', 'Plain paragraph number 12 with some words', 'Second part']);
  assert.deepEqual(records.map(record => record.points.length), [5, 5, 1, 3]);
  assert.equal(records[3].points[0].text, 'It goes on here.');
  assert.equal(records[3].notes.length, 1);
  const slides = plain(ctx.officeOutline.plan(records, decide));
  assert.ok(slides.every(slide => !/\(\d\)$/.test(slide.title) && !/^Plain paragraph number \d+ with some words\.$/.test(slide.title)), slides.map(slide => slide.title).join(' | '));
  assert.equal(ctx.officeOutline.firstSentence('Dr. No'), 'Dr. No');
  assert.equal(ctx.officeOutline.firstSentence('One sentence here! Two.'), 'One sentence here!');
});

test('a Word picture that cannot be taken is counted, so the import window can say so', () => {
  const blocks = ctx.officeOutline.docxBlocks('<?xml version="1.0"?><w:document><w:body><w:p><w:r><w:drawing><wp:inline><a:blip r:embed="gone"/><a:blip r:embed="gone2"/></wp:inline></w:drawing></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:drawing><wp:inline><a:blip r:embed="x"/></wp:inline></w:drawing></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>', {}, new Map());
  assert.equal(blocks.lost, 3);   // (two pictures of one group and one in a table)
});

test('Word tracked changes keep the destination of a move and omit deleted pictures and table text', () => {
  const run = text => '<w:r><w:t>' + text + '</w:t></w:r>';
  const picture = '<w:r><w:drawing><wp:inline><a:blip r:embed="pic"/></wp:inline></w:drawing></w:r>';
  const xml = '<w:document><w:body><w:p><w:moveFrom>' + run('Moved') + '</w:moveFrom><w:del>' + picture + '</w:del></w:p>' +
    '<w:p><w:ins>' + run('Kept') + '</w:ins></w:p><w:p><w:moveTo>' + run('Moved') + picture + '</w:moveTo></w:p>' +
    '<w:tbl><w:tr><w:tc><w:p><w:moveFrom>' + run('Old') + picture + '</w:moveFrom>' + run('New') + '</w:p></w:tc></w:tr></w:tbl></w:body></w:document>';
  const blocks = ctx.officeOutline.docxBlocks(xml, {}, { pic: { target: 'word/media/team.png' } });
  assert.deepEqual(plain(blocks.map(block => block.text).filter(Boolean)), ['Kept', 'Moved']);
  assert.deepEqual(plain(blocks.filter(block => block.pictures?.length).map(block => block.text)), ['Moved']);
  assert.deepEqual(plain(blocks.at(-1).rows), ['New']);
  assert.equal(blocks.lost, 0);
});
test('Word omits a tracked deletion of an entire table row, including its pictures', () => {
  const xml = '<w:body><w:tbl><w:tr><w:trPr><w:del/></w:trPr><w:tc><w:p><w:r><w:t>Old</w:t><w:drawing><a:blip/></w:drawing></w:r></w:p></w:tc></w:tr>' +
    '<w:tr><w:tc><w:p><w:r><w:t>New</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body>';
  const blocks = ctx.officeOutline.docxBlocks(xml, {}, {});
  assert.deepEqual(plain(blocks[0].rows), ['New']);
  assert.equal(blocks.lost, 0);
});
test('Word removes tracked cell deletions and pictures but keeps historical property changes', () => {
  const cell = (text, props = '', drawing = '') => '<w:tc><w:tcPr>' + props + '</w:tcPr><w:p><w:r><w:t>' + text + '</w:t>' + drawing + '</w:r></w:p></w:tc>';
  const deleted = '<w:cellDel w:id="7"/>';
  const row = value => '<w:tr>' + cell('Keep', '<w:tcPrChange><w:tcPr>' + deleted + '</w:tcPr></w:tcPrChange>') +
    cell('Private', deleted, '<w:drawing><a:blip/></w:drawing>') + cell(value) + '</w:tr>';
  const blocks = ctx.officeOutline.docxBlocks('<w:body><w:tbl>' + row('Total') + row('12') + '</w:tbl></w:body>', {}, {});
  assert.deepEqual(plain(blocks[0].table.rows), [['Keep', 'Total'], ['Keep', '12']]);
  assert.equal(blocks.lost, 0);
});

for (const flag of ['1', 'true', '0', 'false']) test('PowerPoint keeps column positions with hMerge=' + flag, () => {
  const merged = flag === '1' || flag === 'true';
  const cell = (value, attr = '') => '<a:tc ' + attr + '><a:p><a:t>' + value + '</a:t></a:p></a:tc>';
  const xml = '<a:tbl><a:tr>' + cell('First', merged ? 'gridSpan="2"' : '') + cell('', 'hMerge="' + flag + '"') + cell('12') + '</a:tr></a:tbl>';
  assert.deepEqual(plain(ctx.officeOutline.tableCells(ctx.xmlTree.parse(xml))), [['First', '', '12']]);
});

test('pictures in a Word text box are taken once and none is counted as lost', () => {
  const frame = id => '<wp:inline><a:blip r:embed="' + id + '"/></wp:inline>';
  const rels = new Map([['one', 'word/media/1.png'], ['two', 'word/media/2.png']]);
  const real = ctx.officeOutline.picture;
  ctx.officeOutline.picture = (all, id) => (all.has(id) ? { path: all.get(id), alt: '' } : null);
  try {
    const blocks = ctx.officeOutline.docxBlocks('<?xml version="1.0"?><w:document><w:body><w:p><w:r><w:drawing><wp:anchor><wps:txbx><w:txbxContent><w:p><w:r><w:drawing>' + frame('one') + '</w:drawing></w:r></w:p><w:p><w:r><w:drawing>' + frame('two') +
      '</w:drawing></w:r></w:p></w:txbxContent></wps:txbx></wp:anchor></w:drawing></w:r></w:p></w:body></w:document>', {}, rels);
    assert.equal(blocks.lost, 0);
    assert.deepEqual(plain(blocks[0].pictures.map(picture => picture.path)), ['word/media/1.png', 'word/media/2.png']);
  } finally { ctx.officeOutline.picture = real; }
});

test('an oversized selected picture stops the Office import', async () => {
  const { officeImport } = load(['officeImport']);
  const bytes = bytesOf('office-sample.pptx');
  const path = 'ppt/media/image1.png';
  const entry = ctx.zipReader.entries(bytes).get(path);
  const slides = [{ picture: { path } }];
  const read = async () => ctx.zipReader.bytesOf(bytes, { ...entry, size: 1 });
  await assert.rejects(officeImport.loadPictures(slides, read), /zip-too-big/);
  const missing = await officeImport.loadPictures(slides, async () => null);
  assert.equal(missing.get(path), null);
});

test('a PowerPoint heading spanning 21 columns keeps Total above its values', () => {
  const cell = (text, attr = '') => '<a:tc ' + attr + '><a:p><a:t>' + text + '</a:t></a:p></a:tc>';
  const xml = '<a:tbl><a:tr>' + cell('Region', 'gridSpan="21"') +
    '<a:tc hMerge="1"/>'.repeat(20) + cell('Total') +
    '</a:tr><a:tr>' + cell('1').repeat(21) + cell('21') + '</a:tr></a:tbl>';
  const [header, values] = ctx.officeOutline.tableCells(ctx.xmlTree.parse(xml));
  assert.equal(header.length, 22);
  assert.equal(header[20], '');
  assert.equal(header[21], 'Total');
  assert.equal(values[21], '21');
});
