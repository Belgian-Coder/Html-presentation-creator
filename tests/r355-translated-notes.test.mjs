// B121: the app takes comments out of a translation, also when their value has no quotes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('a comment inside a translation leaves the copy, quoted or not', () => {
  const copy = parseDocument('<html><body><section class="scene"><h2>Hi</h2></section></body></html>');
  const heading = copy.querySelector('h2');
  heading.setAttribute('data-tr-nl', '<b data-editor-note="geheim een">a</b><b data-editor-note=geheim-twee title="A > B">b</b><b DATA-EDITOR-NOTE = geheim-drie>c</b>');
  const { applyCopyPolicy } = load(['applyCopyPolicy'], { COPY_POLICY: [['view', 'attr', 'data-editor-note']] });
  applyCopyPolicy(copy, new Set(['view']));
  assert.equal(heading.getAttribute('data-tr-nl'), '<b>a</b><b title="A > B">b</b><b>c</b>');
});
