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
  assert.equal(foreignCss('a { b: c } @import "x"; d { e: f }').replace(/\s+/g, ' '), 'a { b: c } d { e: f }');
  assert.equal(foreignCss('a { @import "x" } d { e: f }'), 'a { } d { e: f }');
  for (const own of ['a: url("data:image/png;base64,AA")', 'a: url(\'#g\')', 'a: url( data:x )', 'a: src("data:x")']) assert.equal(foreignCss(own), own);
});
