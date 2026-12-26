// B119: rules that a picture carries in an attribute never end their <style> element and start a script.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const EVIL = '[data-css="c1"] { opacity: .5 }</style><script>alert(1)</script>';
const page = () => {
  const document = parseDocument('<html><body><section></section><img data-css="c1" data-carried-css="c1"></body></html>');
  const scene = document.querySelector('section'), picture = document.querySelector('img');
  picture.setAttribute('data-carried-rules', EVIL);
  Object.defineProperty(scene, 'ownerDocument', { value: document });
  const queryAll = scene.querySelectorAll.bind(scene);
  scene.querySelectorAll = selector => queryAll(selector.replace(':scope > ', ''));
  return { document, scene, picture };
};
const { safeInStyle } = load([['safeInStyle', '20e-editor-code-2.js']]);

for (const part of ['20e-editor-code-2.js', '19c-blocks.js']) {
  test('a pasted picture cannot close the style element it gets (' + part + ')', () => {
    const { document, scene, picture } = page();
    const { unpackCarried } = load(['childKind', ['unpackCarried', '20e-editor-code-2.js']], { document, editorCode: { safeInStyle } });
    const { adoptRules } = load(['noTags', ['adoptRules', part]], { document, CSS: { escape: String }, editorCode: { unpackCarried, safeInStyle, newCssId: () => 'c2' } });
    adoptRules.call({ unpackCarried, safeInStyle, newCssId: () => 'c2' }, picture, scene, 'logo');
    const block = scene.querySelector('style');
    assert.match(block.textContent, /opacity/);
    assert.doesNotMatch(block.textContent, /<\/style/i);
  });
}

test('rules without any outside address are made safe too', () => {
  const { foreignCss } = load(['noTags', 'foreignCss'], { editorCode: { safeInStyle } });
  assert.doesNotMatch(foreignCss(EVIL), /<\/style/i);
  assert.equal(foreignCss('color: red'), 'color: red');
});

// B133: a block's HTML is read again, maybe inside a drawing or formula where a style's text is markup: nothing in CSS of another file may open a tag.
test('CSS of another file never holds the start of a tag, and a range or a text still means the same', () => {
  const { foreignCss } = load(['noTags', 'foreignCss'], { editorCode: { safeInStyle } });
  const made = foreignCss('p { --a: "<img src=x onerror=void(0)>"; content: \'</style>\' } @media (400px<width) { p { gap: 0 } } a::after { content: "<i>" }');
  assert.doesNotMatch(made, /<[a-z!\/?]/i);
  assert.match(made, /\(400px< width\)/);
  assert.match(made, /--a: "\\3c img/);
  assert.equal(foreignCss('@media (width <= 40em) { p { content: "1 < 2" } }'), '@media (width <= 40em) { p { content: "1 < 2" } }');
});

// B133: a later parse can decode entities into the carried text; written into a slide it still cannot end its style element.
for (const part of ['20e-editor-code-2.js', '19c-blocks.js']) {
  test('carried rules written into a slide cannot close the style element (' + part + ')', () => {
    const { document, scene, picture } = page();
    picture.setAttribute('data-carried-rules', '');
    const carried = document.createElement('style');
    carried.setAttribute('data-carried-css', 'c1');
    carried.textContent = EVIL;
    picture.appendChild(carried);
    const { adoptRules } = load(['noTags', ['adoptRules', part]], { document, CSS: { escape: String }, editorCode: { unpackCarried() {}, safeInStyle, newCssId: () => 'c2' } });
    adoptRules.call({ unpackCarried() {}, safeInStyle, newCssId: () => 'c2' }, picture, scene, 'logo');
    assert.doesNotMatch(scene.querySelector('style').textContent, /<[a-z!\/?]/i);
  });
}

test('a range query typed without a space still works in a duplicated or inserted element', () => {
  const { noTags } = load(['noTags']);
  const css = '@media (400px<width) { p { gap: 0 } } a::after { content: "<i>" }';
  assert.equal(noTags(css), '@media (400px< width) { p { gap: 0 } } a::after { content: "\\3c i>" }');
  assert.match(sourceOf('adoptRules', '20e-editor-code-2.js'), /noTags\(/);
  assert.match(sourceOf('adoptRules', '19c-blocks.js'), /noTags\(/);
});

test('a data address and a comment with an apostrophe keep working', () => {
  const { noTags } = load(['noTags']);
  assert.equal(noTags('a{background:url(data:image/svg+xml,<svg/>)}'), 'a{background:url(data:image/svg+xml,\\3c svg/>)}');
  assert.equal(noTags("/* don't */ @media (400px<width) {} /* ' */"), "/* don't */ @media (400px< width) {} /* ' */");
});
