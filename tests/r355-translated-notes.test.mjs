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

test('capitals only, a / or a quote before the comment: it goes, and words in another value stay', () => {
  const clean = html => {
    const copy = parseDocument('<html><body><section class="scene"><h2>Hi</h2></section></body></html>');
    const heading = copy.querySelector('h2');
    heading.setAttribute('data-tr-nl', html);
    const { applyCopyPolicy } = load(['applyCopyPolicy'], { COPY_POLICY: [['view', 'attr', 'data-editor-note']] });
    applyCopyPolicy(copy, new Set(['view']));
    return heading.getAttribute('data-tr-nl');
  };
  assert.equal(clean('<b DATA-EDITOR-NOTE="geheim">c</b>'), '<b>c</b>');
  assert.equal(clean('<b/data-editor-note="geheim">a</b>'), '<b>a</b>');
  assert.equal(clean('<b title="x"data-editor-note="geheim">a</b>'), '<b title="x">a</b>');
  assert.equal(clean('<b title="x"data-editor-note="geheim"class="y">a</b>'), '<b title="x" class="y">a</b>');
  assert.equal(clean('<b title="see data-editor-note=foo">a</b>'), '<b title="see data-editor-note=foo">a</b>');
  assert.equal(clean('<b data-editor-note=call?id=secret>a</b>'), '<b>a</b>');
  assert.equal(clean("<b data-editor-note=it's-secret>a</b>"), '<b>a</b>');
  assert.equal(clean('<a href=/x/data-editor-note>a</a>'), '<a href=/x/data-editor-note>a</a>');
  assert.equal(clean('<b title=x<y data-editor-note="geheim">a</b>'), '<b title=x<y>a</b>');   // (B129: a < in an unquoted value)
  assert.equal(clean('<b title=10\u00a0" data-editor-note="geheim">a</b>'), '<b title=10\u00a0">a</b>');   // (a no-break space is part of the value)
  assert.equal(clean('<b data-editor-note=geheim<x>a</b>'), '<b>a</b>');
  assert.equal(clean('<b data-editor-note=een\u00a0geheim>a</b>'), '<b>a</b>');
  assert.equal(clean('<b " data-editor-note="geheim">a</b>'), '<b ">a</b>');   // (a stray quote)
  assert.equal(clean('<b title="x"" data-editor-note="geheim">a</b>'), '<b title="x"">a</b>');
  assert.equal(clean('<b = data-editor-note="geheim">a</b>'), '<b =>a</b>');   // (a bare =)
  const open = '<b ' + 'a= '.repeat(5000);   // (a tag that never closes is given up quickly)
  assert.equal(clean(open + 'data-x'), open + 'data-x');
});

test('a tag written in a comment of a translation keeps no private comment after it', () => {
  const copy = parseDocument('<html><body><section class="scene"><h2>Hi</h2></section></body></html>');
  const heading = copy.querySelector('h2');
  heading.setAttribute('data-tr-nl', '<!-- <a href=" --><b data-editor-note="secret">x</b>');
  const { applyCopyPolicy } = load(['applyCopyPolicy'], { COPY_POLICY: [['view', 'attr', 'data-editor-note']] });
  applyCopyPolicy(copy, new Set(['view']));
  assert.equal(heading.getAttribute('data-tr-nl'), '<!-- <a href=" --><b>x</b>');
});
