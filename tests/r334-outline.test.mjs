// Unit tests of the round 18 outline and import fixes: CSV language column, ">" in Office XML attributes, data-level sub-points in the Outline view,
// XLIFF control characters, stale twin groups, and outlines with more than MAX slides.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const LANGUAGE_NAMES = { nl: 'Nederlands', id: 'Indonesia', de: 'Deutsch', pt: 'Português', 'pt-br': 'Português (Brasil)' };
const PATTERN = /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/;

/** readFile on a deck with these languages: [code, the first entry's text]. */
function readCsv(codes, csv) {
  const c = load([['readFile', '17-editor-languages-3.js'], ['parseCsv', '17-editor-languages-3.js']], { LANGUAGE_NAMES, deckLanguages: { PATTERN } });
  const found = c.readFile.call({ parseCsv: c.parseCsv, list: () => codes.map(code => ({ code })) }, csv);
  return [found.code, found.entries[0].text];
}

test('CSV import takes the language column, wherever it stands', () => {
  assert.deepEqual(readCsv(['nl'], 'id,original,nl,comments\na,Hello,Hallo,note'), ['nl', 'Hallo']);
  assert.deepEqual(readCsv(['nl'], 'id,nl,original\na,Hallo,Hello'), ['nl', 'Hallo']);
  assert.deepEqual(readCsv(['pt-br'], 'slide,id,kind,original,pt_BR,comments\ns,a,text,Hello,Olá,note'), ['pt-br', 'Olá']);
  assert.deepEqual(readCsv(['nl'], 'id,original,de,comments\na,Hello,Hallo,note'), ['de', 'Hallo'], 'a language the deck lacks is named, not the comments');
  assert.deepEqual(readCsv(['id'], 'id,original,comments\na,Hello,note'), ['', 'note'], 'the column of ids is not Indonesian');
  assert.deepEqual(readCsv(['id'], 'slide,id,kind,original,id\ns,a,text,Hello,Halo'), ['id', 'Halo']);
  assert.deepEqual(readCsv(['nl'], 'slide,id,kind,original,id\ns,a,text,Hello,Halo'), ['id', 'Halo']);
});

test('Office XML: ">" inside an attribute value does not split the tag', () => {
  const { xmlTree } = load(['xmlTree']);
  const tree = xmlTree.parse('<p:tree><p:pic><p:cNvPr descr="Score > 90%" title=\'A -> B\'/></p:pic><p:sp a="1"/><p:sp>x</p:sp></p:tree>');
  const [root] = xmlTree.kids(tree);
  assert.deepEqual(plain(xmlTree.kids(root).map(node => node.name)), ['p:pic', 'p:sp', 'p:sp']);
  const info = xmlTree.first(root, 'cNvPr');
  assert.deepEqual(plain(info.attrs), { descr: 'Score > 90%', title: 'A -> B' });
  assert.equal(info.children.length, 0);
  // a long broken file (quotes never closed, tags never ended) stays quick
  const started = Date.now();
  xmlTree.parse('<a x="' + 'y '.repeat(200000));
  xmlTree.parse('<a b '.repeat(40000) + '"');
  xmlTree.parse('<' + 'a'.repeat(30000) + ' <b x="1>' + '"<c '.repeat(20000));
  assert.ok(Date.now() - started < 20000);
  assert.equal(xmlTree.kids(xmlTree.parse('<a x="1>t</a>'))[0].name, 'a', 'an unclosed quote still gives the element');
});

test('XLIFF: characters XML cannot hold are not written, and the original still matches', () => {
  const c = load([['xmlText', '17-editor-languages-3.js'], ['sameWords', '17-editor-languages.js']]);
  const original = 'one\u000Btwo\u000Cthree\u0001!';
  const written = c.xmlText(original);
  assert.equal(written, 'one two three!');
  assert.equal(c.xmlText('a & <b> 😀\n'), 'a &amp; &lt;b&gt; 😀\n');
  assert.equal(c.sameWords(original, written), true);
});

test('a closed Translations window keeps no groups of the same words for the counts', () => {
  const c = load([['countedRows', '17-editor-languages-3.js']]);
  const [a, b] = [{ element: {} }, { element: {} }];
  const self = { target: 'nl', box: null, twinFollowers: new Set([b.element]), twinsOf: () => new Map(), once: rows => rows.filter(row => !self.twinFollowers.has(row.element)) };
  assert.equal(c.countedRows.call(self, 'nl', [a, b]).length, 2);
  self.box = {};
  assert.equal(c.countedRows.call(self, 'nl', [a, b]).length, 1);
});

test('a translation run keeps the groups of the language it started in', () => {
  const element = {}, other = new Set();
  const c = load([['keptOf', '17-editor-translate-run.js']], { deckLanguages: { translationOf: () => 'x' },
    editorLanguages: { rows: () => [{ id: 'a', kind: 'text', element }], twinFollowers: other } });
  const job = { code: 'nl', followers: new Set([element]), stored: [['a|text', 'x']] };
  assert.equal(c.keptOf(job), 0);
});

/** An outline of MAX + 5 slides: its parse result, the textarea and the calls. */
function longOutline() {
  const text = Array.from({ length: 65 }, (_, at) => '## Slide ' + (at + 1) + '\n- point' + (at > 59 ? '\nlayout: cards' : '')).join('\n');
  const lines = text.split('\n'), starts = lines.flatMap((line, at) => line.startsWith('## ') ? [at] : []);
  return { text, result: { slides: starts.slice(0, 60).map(line => ({ line, titled: true })), end: starts[60] } };
}

test('more than 60 slides: parse says where the left out slides begin', () => {
  assert.match(sourceOf('parse', '17-editor-outline-pictures.js'), /end: slides\[this\.MAX\]\.line/);
});

test('more than 60 slides: moving slide 60 leaves the slides after it in place', () => {
  const { text, result } = longOutline();
  const { moveSlide } = load([['moveSlide', '17-editor-outline-pictures.js']]);
  let written = '';
  moveSlide.call({ write: (textarea, value) => { written = value; } }, { value: text }, result, 59, 58);
  const titles = written.split('\n').filter(line => line.startsWith('## ')).map(line => Number(line.slice(9)));
  assert.deepEqual(titles.slice(57), [58, 60, 59, 61, 62, 63, 64, 65]);
});

test('more than 60 slides: a layout picked for slide 60 is written under slide 60', () => {
  const { text, result } = longOutline();
  const { chooseLayout } = load([['chooseLayout', '17-editor-outline-notes.js']], { outlineSlides: { write: (textarea, value) => { textarea.value = value; } } });
  const textarea = { value: text };
  chooseLayout.call({}, textarea, result, 59, 'steps');
  const lines = textarea.value.split('\n'), at = lines.indexOf('## Slide 60');
  assert.equal(lines[at + 1], 'layout: steps');
  assert.equal(lines.filter(line => line === 'layout: cards').length, 5);
});

/* ---- Outline view: sub-points ---- */
/** minidom with the element properties the Outline view reads. */
function page(html) {
  const doc = parseDocument(html);
  const proto = Object.getPrototypeOf(doc);
  const elements = node => node.children.filter(child => child.tag);
  if (!('tagName' in proto)) Object.defineProperties(proto, {
    tagName: { get() { return this.tag.toUpperCase(); } },
    firstElementChild: { get() { return elements(this)[0] || null; } },
    lastElementChild: { get() { return elements(this).at(-1) || null; } },
    nextElementSibling: { get() { const list = elements(this.parent); return list[list.indexOf(this) + 1] || null; } },
  });
  proto.after = function (...nodes) { let next = this.parent.children[this.parent.children.indexOf(this) + 1] || null; nodes.forEach(node => this.parent.insertBefore(node, next)); };   // (several nodes, as in the browser)
  return doc;
}
const VIEW = '17-editor-outline-view.js', VIEW2 = '17-editor-outline-view-2.js';

/** The points partsOf reads from a slide. */
function read(html) {
  const scene = page('<section class="scene">' + html + '</section>').querySelector('section');
  const c = load([['partsOf', VIEW], ['nestedOf', VIEW]]);
  const view = { lists: new Set(), nestedOf: c.nestedOf, headingOf: () => null, chipsOf: () => [], isPointList: () => true, pointOf: item => ({ item, unit: item }) };
  scene.querySelectorAll = () => scene.children.filter(child => child.tag === 'ul');
  return plain(c.partsOf.call(view, scene).points.map(point => point.level));
}

test('Outline view: data-level="2" reads as a sub-point (not as the first of its list)', () => {
  assert.deepEqual(read('<ul><li data-level="2">a</li><li>b</li><li data-level="2">c</li></ul>'), [1, 1, 2]);
});

/** Writes these points ([item index or null for a new one, level]) of a slide back; the list's HTML without the white space. */
function write(html, wanted) {
  const scene = page('<section class="scene">' + html + '</section>').querySelector('section');
  const items = scene.querySelectorAll('li');
  const c = load([['writePoints', VIEW2], ['newPoint', VIEW2], ['place', VIEW2], ['removeNode', VIEW2], ['nestedOf', VIEW], ['newList', VIEW2]],
    { revealStepOf: () => 0, outlineNewStep: () => 0, editorCanvas: {}, Node: { TEXT_NODE: 3 } });
  const view = { lists: new Set(scene.querySelectorAll('ul')), pointOf: item => ({ item, unit: item }), refs: new Map(), writePoint: (ref, text) => { ref.item.textContent = text; } };
  ['newPoint', 'place', 'removeNode', 'nestedOf', 'newList'].forEach(name => { view[name] = c[name]; });
  const nested = new Set();
  items.forEach(item => { if (c.nestedOf(item)) nested.add(item.parentElement); });
  const points = wanted.map(([index, level, text]) => ({ ref: index === null ? null : { item: items[index], unit: items[index] }, level, text, changed: index === null }));
  points.forEach((point, at) => { point.at = at; });
  c.writePoints.call(view, scene, points, points.map(() => ({ row: {} })), new Set(), new Set(), nested);
  return scene.innerHTML.replace(/\n\s*/g, '');
}

test('Outline view: a flat list keeps data-level, with translations and click steps', () => {
  const html = '<ul class="big-list"><li data-tr-nl="een" data-reveal-step="1">one</li><li>two</li></ul>';
  assert.equal(write(html, [[0, 1], [1, 2]]), '<ul class="big-list"><li data-tr-nl="een" data-reveal-step="1">one</li><li data-level="2">two</li></ul>');
  assert.equal(write('<ul class="big-list"><li>one</li><li data-level="2" data-tr-nl="twee">two</li></ul>', [[0, 1], [1, 1]]),
    '<ul class="big-list"><li>one</li><li data-tr-nl="twee">two</li></ul>', 'out again');
  assert.equal(write('<ul class="big-list"><li>one</li><li data-level="2">two</li></ul>', [[1, 1], [0, 1]]), '<ul class="big-list"><li>two</li><li>one</li></ul>');
});

test('Outline view: a new point after a flat sub-point has the level of its row', () => {
  const html = '<ul class="big-list"><li>one</li><li data-level="2">two</li></ul>';
  assert.equal(write(html, [[0, 1], [1, 2], [null, 1, 'new']]), '<ul class="big-list"><li>one</li><li data-level="2">two</li><li>new</li></ul>');
  assert.equal(write(html, [[0, 1], [1, 2], [null, 2, 'new']]), '<ul class="big-list"><li>one</li><li data-level="2">two</li><li data-level="2">new</li></ul>');
  // a list that has sub-lists keeps writing sub-lists
  assert.equal(write('<ul><li>one<ul><li>sub</li></ul></li><li>two</li></ul>', [[0, 1], [1, 2], [2, 2]]), '<ul><li>one<ul><li>sub</li><li>two</li></ul></li></ul>');
});
