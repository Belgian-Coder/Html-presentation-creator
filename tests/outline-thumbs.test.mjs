// Unit test of the notes window's slide pictures (round 257): the picture key and the talk length offered for the notes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const ctx = load([['outlineThumbKey', '17-editor-outline-thumbs.js'], ['outlineDefaultMinutes', '17-editor-outline-notes.js']]);
const slide = (extra = {}) => Object.assign({ kind: 'points', title: 'Why', subtitle: '', chapter: 'Start', quote: '', points: ['a', 'b'], numbers: [], table: null, line: 3, notes: [] }, extra);

test('the same words give the same picture key, whatever line they come from', () => {
  assert.equal(ctx.outlineThumbKey(slide()), ctx.outlineThumbKey(slide({ line: 9, notes: ['say this'] })));
});

test('a changed title, point, layout or number gives another key', () => {
  const base = ctx.outlineThumbKey(slide());
  for (const change of [{ title: 'Why now' }, { points: ['a'] }, { kind: 'cards' }, { numbers: [{ text: '4', label: 'x' }] }]) assert.notEqual(ctx.outlineThumbKey(slide(change)), base);
});

test('the talk length offered is a minute a slide, from 1 to 600; 10 with no slide', () => {
  assert.equal(ctx.outlineDefaultMinutes(0), 10);
  assert.equal(ctx.outlineDefaultMinutes(3), 3);
  assert.equal(ctx.outlineDefaultMinutes(10), 10);
  assert.equal(ctx.outlineDefaultMinutes(9999), 600);
});
