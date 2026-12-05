// Unit tests of the morph pairing and the smart default transition (08-navigation.js: pairMorphItems, smartTransitionOf).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['pairMorphItems', 'smartTransitionOf']);
const item = (fields = {}) => ({ name: '', asset: '', text: '', role: '', within: [], ...fields });

test('pairMorphItems: a data-morph name first, then a picture, a text, a heading level', () => {
  const from = [item({ role: 'h2', text: 'Old title' }), item({ asset: 'img/a.png' }), item({ name: 'box', text: 'Box' }), item({ text: 'Same line' })];
  const to = [item({ text: 'Same line' }), item({ name: 'box', text: 'Other' }), item({ role: 'h2', text: 'New title' }), item({ asset: 'img/a.png' })];
  assert.deepEqual(plain(ctx.pairMorphItems(from, to)), [[2, 1, 'name'], [1, 3, 'asset'], [3, 0, 'text'], [0, 2, 'role']]);
});

test('pairMorphItems: each item once, the first free match in order', () => {
  const from = [item({ text: 'A' }), item({ text: 'A' }), item({ text: 'A' })];
  const to = [item({ text: 'A' }), item({ text: 'A' })];
  assert.deepEqual(plain(ctx.pairMorphItems(from, to)), [[0, 0, 'text'], [1, 1, 'text']]);
});

test('pairMorphItems: never an item inside or around one already paired', () => {
  // a card named "card" holds a heading "Plan" on both slides: the card glides, its heading goes with it (no pair of its own)
  const from = [item({ name: 'card', text: 'Plan Step' }), item({ text: 'Plan', role: 'h3', within: [0] })];
  const to = [item({ name: 'card', text: 'Plan Step two' }), item({ text: 'Plan', role: 'h3', within: [0] })];
  assert.deepEqual(plain(ctx.pairMorphItems(from, to)), [[0, 0, 'name']]);
  // an outer item is not paired around an inner one already paired
  const outerFrom = [item({ text: 'Outer' }), item({ asset: 'img/x.png', within: [0] })];
  const outerTo = [item({ text: 'Outer' }), item({ asset: 'img/x.png', within: [0] })];
  assert.deepEqual(plain(ctx.pairMorphItems(outerFrom, outerTo)), [[1, 1, 'asset']]);
});

test('pairMorphItems: empty keys never match, nothing shared gives no pairs', () => {
  assert.deepEqual(plain(ctx.pairMorphItems([item()], [item()])), []);
  assert.deepEqual(plain(ctx.pairMorphItems([item({ text: 'a' })], [item({ text: 'b' })])), []);
  assert.deepEqual(plain(ctx.pairMorphItems([], [item({ text: 'b' })])), []);
});

test('smartTransitionOf: morph for a shared part, push into a new chapter of several slides, else the usual one', () => {
  assert.equal(ctx.smartTransitionOf([[0, 0, 'asset']], 'One', 'Two'), 'morph');
  assert.equal(ctx.smartTransitionOf([[0, 0, 'role']], 'One', 'One'), '');   // (a heading level alone is not enough)
  assert.equal(ctx.smartTransitionOf([[0, 0, 'role']], 'One', 'Two', 'Two'), 'push');
  assert.equal(ctx.smartTransitionOf([], 'One', 'Two', 'Three'), '');   // (a chapter of one slide: no push)
  assert.equal(ctx.smartTransitionOf([], 'One', 'One'), '');
  assert.equal(ctx.smartTransitionOf([], 'One', ''), '');
});
