// Cycle 14: CSS and drawings of a file from another person ask the internet for nothing, and words about url( stay words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const editorCode = { safeInStyle: text => text };
const { foreignCss } = load(['noTags', 'foreignCss'], { editorCode });
const { cleanForeign } = load([['cleanForeign', '17-editor-panel.js']], { editorCode, foreignCss, editorLanguages: {}, assetRefsOf: () => [] });

const element = (localName, attributes) => ({
  localName, textContent: '', matches: () => false, querySelectorAll: () => [], remove() {},
  get attributes() { return Object.entries(attributes).map(([name, value]) => ({ name, value })); },
  getAttribute: name => attributes[name] ?? null, hasAttribute: name => name in attributes,
  setAttribute: (name, value) => { attributes[name] = value; }, removeAttribute: name => { delete attributes[name]; },
});

test('an animated drawing attribute asks the internet for nothing', () => {
  for (const [localName, name, value] of [['set', 'to', 'url(https://example.test/f.svg#x)'], ['animate', 'values', 'url(#a);url(https://example.test/f.svg#x)'],
    ['animate', 'from', 'url("https://example.test/c.cur"), auto'], ['animateTransform', 'by', 'url(//example.test/m.svg#x)']]) {
    const node = element(localName, { attributeName: 'filter', [name]: value });
    cleanForeign(node);
    assert.doesNotMatch(node.getAttribute(name), /example/, name);
  }
  const own = element('animate', { attributeName: 'fill', values: 'red;url(#g);red', dur: '2s' }), path = element('animate', { attributeName: 'd', to: 'M0 0 L10 10' });
  cleanForeign(own);
  cleanForeign(path);
  assert.deepEqual([own.getAttribute('values'), path.getAttribute('to')], ['red;url(#g);red', 'M0 0 L10 10']);
});

test('url( written in a text or a comment leaves the rules as they are', () => {
  for (const css of ['a::after { content: "url(" } b { color: red }', 'a { content: \'src(\' } b { content: "@import url(x);" }', '/* url( */ b { color: red }',
    'a[href^="url("] { color: red }']) assert.equal(foreignCss(css), css);
  assert.equal(foreignCss('a { content: "url(" } b { background: url(https://evil/t.png) }'), 'a { content: "url(" } b { background: none }');
});

test('very many spaces after url( stay quick', () => {
  const at = Date.now(), space = ' '.repeat(200000);
  assert.equal(foreignCss('a:url(' + space + 'data:x)'), 'a:url(' + space + 'data:x)');
  foreignCss('a:url(' + space + '"https://evil/t.png")');
  foreignCss('a:src(' + space);
  foreignCss('url('.repeat(30000));
  foreignCss('@import '.repeat(30000));
  assert.ok(Date.now() - at < 2000, String(Date.now() - at));
});

test('every way to ask stays closed', () => {
  for (const css of ['a: url( "https://evil/t.png" )', 'a: url("https://evil/t.png" ) b', 'a: src("https://evil/t.png")', 'a: src(var(--x))', 'a: URL(https://evil/t.png)',
    'a: url("\\68ttps://evil/t.png")', '@import "https://evil/a.css";', '@IMPORT url(https://evil/a.css) screen;', '@\\69mport "https://evil/a.css"',
    '@import url("https://evil/a;b.css") layer(x);', 'a { b: url("https://evil/t.png" }', 'a: url(x" https://evil)', '--a: url("data:x" ; b: url(https://evil/t.png)']) {
    assert.doesNotMatch(foreignCss(css), /evil|var\(/, css + ' -> ' + foreignCss(css));
  }
  assert.equal(foreignCss('a { b: c } @import "x"; d { e: f }').replace(/\/\*\*\//g, '').replace(/\s+/g, ' '), 'a { b: c } d { e: f }');
  assert.equal(foreignCss('a { @import "x" } d { e: f }'), 'a { /**/} d { e: f }');
  for (const own of ['a: url("data:image/png;base64,AA")', 'a: url(\'#g\')', 'a: url( data:x )', 'a: src("data:x")']) assert.equal(foreignCss(own), own);
});

test('taking an @import out joins nothing into an address or a tag', () => {
  for (const css of ['a { b: u@import;rl(https://evil/t.png) }', 'a { b: u@import{}rl(https://evil/t.png) }', 'a { b: image-@import "x";set("https://evil/t.png") }',
    'a { b: s@import "x";rc("https://evil/t.png") }', 'a { b: u\\72@import;l(https://evil/t.png) }', 'a { b: u\\72 @import;l(https://evil/t.png) }']) {
    const out = foreignCss(css);
    assert.doesNotMatch(out.replace(/\\72 ?/g, 'r'), /(url|image-set|src)\(\s*["']?https/, css + ' -> ' + out);
  }
  for (const css of ['@scope { p{--x:<@import;/style><@import;img src=x onerror=alert(1)>} }', '@scope { --a: <@import{}/style><@import{}script>x<@import{}/script>; }', 'a{b:<@import{};url(https://evil/t) onload=x>}']) {
    const out = foreignCss(css);
    assert.doesNotMatch(out, /<[a-z!\/?]/i, css + ' -> ' + out);
  }
});

test('an unmatched ) in an @import, src( without quotes and each animation value are cleaned', () => {
  assert.match(foreignCss('a { @import "x" ); } b { color: red; }'), /b \{ color: red; \}/);
  assert.doesNotMatch(foreignCss('a { b: src(https://evil/t.png) }'), /evil/);
  assert.doesNotMatch(foreignCss('a { b: url(\u0000#g) }'), /\u0000/);
  for (const values of ['/*;url(https://evil/f.svg#x)', '";url(https://evil/f.svg#x)', 'url(data:x;url(https://evil/f.svg#x)']) {
    const node = { localName: 'animate', matches: () => false, attributes: [{ name: 'values', value: values }], written: values, setAttribute(name, value) { this.written = value; }, removeAttribute() {}, querySelectorAll: () => [], getAttribute: () => 'filter', remove() {} };
    cleanForeign(node);
    assert.doesNotMatch(node.written, /evil/, values + ' -> ' + node.written);
  }
});

test('a long run of escaped quotes stays quick', () => {
  const started = Date.now();
  for (const piece of ['\\"', "\\'"]) foreignCss('a{x:' + piece.repeat(100000));
  assert.ok(Date.now() - started < 5000);
});

test('a text or comment inside src( hides no later address, and an escaped < in a name stays one', () => {
  for (const css of ['a {b: src(#x ") "); c: url(https://evil/t.png)}', 'a {b: src(data:x ") "); c: url(https://evil/t.png)}', 'a {b: src(#x /*) " */); c: url(https://evil/t.png)}',
    'a { b: image-set(url(data:x) 1x, src(https://evil/t.png)) }', 'a { b: src( https://evil/t.png ) }']) assert.doesNotMatch(foreignCss(css), /evil/, css + ' -> ' + foreignCss(css));
  assert.equal(foreignCss('a { b: src("#g") }'), 'a { b: src("#g") }');
  assert.equal(foreignCss('.\\<md\\:hidden { a: b }'), '.\\3c md\\:hidden { a: b }');
});

test('a text continued over a Windows line end stays that text (review 24)', () => {
  const css = 'a::before { content: "one\\\r\n<word" }';
  assert.equal(foreignCss(css), 'a::before { content: "one\\\r\n\\3c word" }');
});

test('a translation on a style element is dropped on import and never written', () => {
  const node = element('style', { 'data-tr-fr': '<!--</style><script>alert(1)</script>-->' });
  node.matches = selector => selector.split(', ').includes('style');
  node.textContent = '@scope { p { color: red; } }';
  load([['cleanForeign', '17-editor-panel.js']], { editorCode: { safeInStyle: text => text, isElementSheet: () => true, staysInSlide: () => true }, foreignCss, editorLanguages: {}, assetRefsOf: () => [] }).cleanForeign(node);
  assert.equal(node.getAttribute('data-tr-fr'), null);
  const { deckLanguages } = load(['deckLanguages'], { root: { getAttribute: () => 'en' } });
  const style = { textContent: 'p {}', innerHTML: 'p {}', matches: selector => selector.split(', ').includes('style') };
  deckLanguages.writeUnit(style, '</style><script>alert(1)</script>');
  assert.equal(style.innerHTML, 'p {}');
});

/** Run the actual literal reader and writer, decoding the references used in these examples. */
function literalEditor() {
  const messages = [];
  const document = { createElement: () => ({
    content: { querySelectorAll: () => [] },
    get innerHTML() { return this.html; },
    set innerHTML(html) { this.html = html; this.value = html.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); },
  }) };
  const app = load(['escapeHtml', 'deckLanguages', 'editorLanguages', ['cleanForeign', '17-editor-panel.js']], {
    root: { getAttribute: () => 'en' }, document, queueMicrotask, assetRefsOf: () => [], ui: key => key, showToast: text => messages.push(text),
    editor: { edit: work => work(), changedNodes: new Set() }, translationMarks: { ATTRIBUTE: 'data-trans-state', note() {} }, unmarkTranslated() {},
  });
  app.editorLanguages.useLiteralFields();
  return { ...app, messages };
}

test('B181: a literal closing tag cannot end an xmp block when the slide is saved', () => {
  const { deckLanguages } = literalEditor();
  const block = element('xmp', {});
  block.matches = selector => selector.split(', ').includes('xmp');
  block.textContent = 'Original';
  deckLanguages.writeUnit(block, '&lt;/XmP &gt;&lt;b&gt;outside');
  assert.equal(block.textContent, 'Original');
});

test('B181: project import preserves literal translations and refuses a closing tag', () => {
  const { cleanForeign, deckLanguages, messages } = literalEditor();
  const block = element('xmp', { lang: 'de', 'data-tr-nl': 'Voorbeeld', 'data-tr-fr': '  <b>mot</b>\n', 'data-tr-es': '&lt;/XMP&gt;' });
  block.matches = selector => selector.split(', ').includes('xmp');
  cleanForeign(block);
  assert.equal(block.getAttribute('lang'), 'de');
  assert.equal(block.getAttribute('data-tr-nl'), 'Voorbeeld');
  assert.equal(block.getAttribute('data-tr-es'), null);
  assert.ok(messages.some(text => text.includes('</xmp')));
  deckLanguages.writeUnit(block, block.getAttribute('data-tr-fr'));
  assert.equal(block.textContent, '  <b>mot</b>\n');
});

test('B181: writing back a different edit never replaces or checks a rejected translation', () => {
  const { editorLanguages: languages, translationMarks } = literalEditor();
  languages.code = () => 'nl';
  translationMarks.note = () => assert.fail('marked the fallback checked');
  const bad = '&lt;/xmp&gt;old';
  const block = element('xmp', { 'data-tr-nl': bad, 'data-tr-orig': 'Original', 'data-editor-xmp': 'Original' });
  block.matches = selector => ['xmp', '[data-tr-orig]'].includes(selector);
  block.children = [];
  block.textContent = 'Original';
  languages.restoreFromCanvas(block);
  assert.equal(block.getAttribute('data-tr-nl'), bad);
  assert.equal(block.getAttribute('data-editor-xmp'), null);
  assert.equal(block.textContent, 'Original');
});

test('B164: Find sees literal tags and refuses replacements that assemble an end tag in either language', () => {
  const { deckLanguages, editorLanguages, messages } = literalEditor();
  const { editorFind } = load(['escapeHtml', 'editorFind'], {
    deckLanguages, editorLanguages, editorTools: { unmarkSample() {} }, editorLayers: { isLocked: () => false },
  });
  const block = element('xmp', { 'data-tr-nl': '  <b>woord</b>\n' });
  block.textContent = 'Text </b>';
  for (const code of ['', 'nl']) {
    const spot = editorFind.literalSpot({}, block, code);
    const before = spot.get();
    assert.ok(before.includes('</b>'));
    spot.replace(/b>/g, () => 'XmP>');
    assert.equal(spot.get(), before);
  }
  assert.equal(messages.length, 2);
  const translated = editorFind.literalSpot({}, block, 'nl');
  translated.replace(/b>/g, () => 'i>');
  assert.equal(translated.get(), '  <i>woord</i>\n');
  assert.equal(block.textContent, 'Text </b>');
});

test('B181: a translation field and CSV keep literal tags and exact whitespace', async () => {
  const { editorLanguages: languages, deckLanguages, messages } = literalEditor();
  const block = element('xmp', {});
  block.isConnected = true;
  const row = { element: block, kind: 'xmp', id: 's#1', scene: element('section', { 'data-name': 's' }) };
  Object.assign(languages, { rows: () => [row], target: 'nl', list: () => [{ code: 'nl' }] });
  const literal = '  Nieuw <b>vet</b>\n\t&amp;  ';
  const shown = () => languages.toText(row.kind, deckLanguages.translationOf(block, 'nl'));
  languages.commit(row, literal, false);
  assert.equal(shown(), literal);
  languages.importText('id,kind,nl\ns#1,xmp,"' + literal + '\n"', 'words.csv');
  assert.equal(shown(), literal + '\n');
  languages.importText('id,kind,nl\ns#1,text,"\t  \n"', 'old.csv');
  assert.equal(shown(), '\t  \n');
  languages.commit(row, 'bad </XmP', false);
  assert.equal(shown(), '\t  \n');
  assert.ok(messages.some(text => text.includes('</xmp')));
  languages.importText('id,kind,nl\ns#1,xmp,"bad </XMP>"', 'bad.csv');
  await Promise.resolve();
  assert.equal(shown(), '\t  \n');
  assert.match(messages.at(-1), /<\/xmp/);
  languages.target = 'fr';
  languages.commit(row, '  Test :  oui !\n', false);
  assert.equal(block.getAttribute('data-tr-fr'), '  Test :  oui !\n');
});

test('a translation keeps no element whose text is written out unescaped', () => {
  let removed = '';
  const content = { querySelectorAll: selector => { if (selector !== '*') removed = selector; return []; } };
  const { editorLanguages } = load([['editorLanguages', '17-editor-languages.js']], { document: { createElement: () => ({ content, innerHTML: '' }) } });
  editorLanguages.cleanHtml('<xmp><img src=x onerror=alert(1)></xmp>');
  for (const tag of ['script', 'style', 'noscript', 'iframe', 'xmp', 'noembed', 'noframes', 'plaintext']) assert.ok(removed.split(', ').includes(tag), tag);
});

test('B186: importing slides and block masters drops both canvas marks and keeps the author’s language', () => {
  const root = element('section', { 'data-tr-marked': '', lang: 'de' });
  const child = element('p', { 'data-tr-marked': '', 'data-tr-orig': 'Old', lang: 'fr', 'data-tr-nl': 'Nieuw' });
  root.querySelectorAll = selector => selector === '*' ? [child] : [];
  const app = load([['cleanForeign', '17-editor-panel.js']], { editorLanguages: { cleanHtml: html => html }, assetRefsOf: () => [] });
  app.cleanForeign(root);
  assert.deepEqual(root.attributes, [{ name: 'lang', value: 'de' }]);
  assert.deepEqual(child.attributes, [{ name: 'lang', value: 'fr' }, { name: 'data-tr-nl', value: 'Nieuw' }]);
});

test('a translation carries no translation mark inside it, and an imported slide no canvas mark', () => {
  const dropped = [];
  const inner = { attributes: ['data-tr-orig', 'data-tr-nl', 'class'].map(name => ({ name, value: '<img src=x onerror=alert(1)>' })), removeAttribute: name => dropped.push(name) };
  const content = { querySelectorAll: selector => selector === '*' ? [inner] : [] };
  const { editorLanguages } = load([['editorLanguages', '17-editor-languages.js']], { document: { createElement: () => ({ content, innerHTML: '' }) } });
  editorLanguages.cleanHtml('x');
  assert.deepEqual(dropped, ['data-tr-orig', 'data-tr-nl']);
  const node = element('p', { 'data-tr-orig': '<img src=x onerror=alert(1)>' });
  cleanForeign(node);
  assert.equal(node.getAttribute('data-tr-orig'), null);
});

