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

test('B181: a literal closing tag cannot end an xmp block when the slide is saved', () => {
  const document = { createElement: () => ({ content: { textContent: '</XmP ><b>outside' } }) };
  const { writeUnit } = load([['writeUnit', '04b-languages.js']], { document });
  const block = element('xmp', {});
  block.matches = selector => selector.split(', ').includes('xmp');
  block.textContent = 'Original';
  writeUnit(block, '&lt;/XmP &gt;&lt;b&gt;outside');
  assert.equal(block.textContent, 'Original');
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

