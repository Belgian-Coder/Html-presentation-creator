// B119: rules that a picture carries in an attribute never end their <style> element and start a script.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';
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
    const { unpackCarried } = load([['unpackCarried', '20e-editor-code-2.js']], { document, editorCode: { safeInStyle } });
    const { adoptRules } = load([['adoptRules', part]], { document, CSS: { escape: String }, editorCode: { unpackCarried, safeInStyle, newCssId: () => 'c2' } });
    adoptRules.call({ unpackCarried, safeInStyle, newCssId: () => 'c2' }, picture, scene, 'logo');
    const block = scene.querySelector('style');
    assert.match(block.textContent, /opacity/);
    assert.doesNotMatch(block.textContent, /<\/style/i);
  });
}

test('rules without any outside address are made safe too', () => {
  const { foreignCss } = load(['foreignCss'], { editorCode: { safeInStyle } });
  assert.doesNotMatch(foreignCss(EVIL), /<\/style/i);
  assert.equal(foreignCss('color: red'), 'color: red');
});
