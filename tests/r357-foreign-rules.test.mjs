// Round 357: rules of another file are checked as they are kept (after foreignCss), not only as they came.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

// (node has no CSS parser: braces outside quoted text must balance)
const stays = text => {
  let depth = 0;
  for (const char of String(text).replace(/"(?:\\[^]|[^"\\\n])*"/g, '')) { depth += char === '{' ? 1 : char === '}' ? -1 : 0; if (depth < 0) return false; }
  return depth === 0;
};
const { isElementSheet } = load([['isElementSheet', '20e-editor-code-2.js']]);
const editorCode = { safeInStyle: text => text, staysOnElement: stays, staysInSlide: stays, isElementSheet };
const { foreignCss } = load(['noTags', 'foreignCss'], { editorCode });
const { cleanForeign } = load([['cleanForeign', '17-editor-panel.js']], { editorCode, foreignCss, editorLanguages: {}, assetRefsOf: () => [] });

const element = (localName, attributes, textContent = '') => {
  const node = {
    localName, textContent, removed: false, matches: () => false, querySelectorAll: () => [], remove() { node.removed = true; },
    get attributes() { return Object.entries(attributes).map(([name, value]) => ({ name, value })); },
    getAttribute: name => attributes[name] ?? null, hasAttribute: name => name in attributes,
    setAttribute: (name, value) => { attributes[name] = value; }, removeAttribute: name => { delete attributes[name]; },
  };
  return node;
};
// braces and @import inside a text are only words: the text stays, and the rules with it (B155)
const WORDS = '--a: "@import "; --b: "} } body { display: none } x { { "';
const LEAVES = '} } body { display: none } x { {';

test('rules that leave their element or slide are dropped, words about it stay', () => {
  const scoped = rules => '@scope {[data-css="a"] {' + rules + '\n}}';
  for (const [name, mark] of [['data-element-css', 'a'], ['data-carried-css', 'a'], ['data-slide-css', '']]) {
    const sheet = rules => (name === 'data-slide-css' ? '@scope {' + rules + '}' : scoped(rules));
    const out = element('style', { [name]: mark }, sheet(LEAVES)), words = element('style', { [name]: mark }, sheet(WORDS));
    cleanForeign(out);
    cleanForeign(words);
    assert.deepEqual([out.removed, words.removed, words.textContent], [true, false, sheet(WORDS)], name);
  }
  const holder = element('img', { 'data-carried-css': 'a', 'data-carried-rules': scoped(LEAVES) });
  cleanForeign(holder);
  assert.equal(holder.getAttribute('data-carried-rules'), null);
});

test('rules that stay are kept', () => {
  const own = '@scope {[data-css="a"] {background: url(https://a/b.png)\n}}';
  const style = element('style', { 'data-element-css': 'a' }, own), slide = element('style', { 'data-slide-css': '' }, '@scope {p { color: red }}');
  cleanForeign(style);
  cleanForeign(slide);
  assert.deepEqual([style.removed, style.textContent, slide.removed], [false, own.replace('url(https://a/b.png)', 'none'), false]);
});

test('an id that ends in a backslash would leave its scope: refused', () => {
  assert.equal(editorCode.isElementSheet('@scope {[data-css="a\\"] {color: red\n}}', 'a\\'), false);
});

test('rules directly inside a foreignObject or a formula text are read as HTML', () => {
  const { childKind } = load(['childKind']), svg = 'http://www.w3.org/2000/svg', html = 'http://www.w3.org/1999/xhtml';
  assert.equal(childKind({ localName: 'foreignObject', namespaceURI: svg }), html);
  assert.equal(childKind({ localName: 'mtext', namespaceURI: 'http://www.w3.org/1998/Math/MathML' }), html);
  assert.equal(childKind({ localName: 'g', namespaceURI: svg }), svg);
  assert.equal(childKind({ localName: 'title', namespaceURI: html }), html);
});

test('a picture list keeps no later address elsewhere', () => {
  const list = element('source', { srcset: 'data:image/png;base64,AA 1x, https://evil/t.png 2x' }), own = element('source', { srcset: 'data:image/png;base64,AA 1x, data:image/png;base64,BB 2x' });
  cleanForeign(list);
  cleanForeign(own);
  assert.deepEqual([list.getAttribute('srcset'), own.getAttribute('srcset')], [null, 'data:image/png;base64,AA 1x, data:image/png;base64,BB 2x']);
  for (const srcset of ['data:, 1x', 'data:image/png;base64,AA, 2x', '\u00a0data:x', 'data:x 1x,https://evil/t.png']) {
    const node = element('img', { srcset });
    cleanForeign(node);
    assert.equal(node.getAttribute('srcset'), null, srcset);
  }
});
