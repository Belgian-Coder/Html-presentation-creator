// Unit test of the data tables' row names: a chart written again from its table keeps each name's translations (data-tr-<code>).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

/** A row name node stub: its text and attributes (what dataLabelWriter reads and writes). */
function nameNode(text, attributes = {}) {
  const attrs = new Map(Object.entries(attributes));
  return { text, attrs, classList: { remove() {} },
    get attributes() { return [...attrs].map(([name, value]) => ({ name, value })); },
    getAttribute: name => (attrs.has(name) ? attrs.get(name) : null), hasAttribute: name => attrs.has(name),
    setAttribute: (name, value) => attrs.set(name, String(value)), removeAttribute: name => attrs.delete(name) };
}
const ctx = load(['dataLabelSources', 'dataLabelWriter'], { chartText: node => node.text, fxSetText: (node, text) => { node.text = text; } });

test('row names keep their translations by their words, else by their place', () => {
  assert.deepEqual(plain(ctx.dataLabelSources(['North', 'South', 'East'], ['East', 'North', 'South'])), [2, 0, 1]);   // reordered
  assert.deepEqual(plain(ctx.dataLabelSources(['North', 'South'], ['North', 'Southwest'])), [0, 1]);   // renamed: by its place
  assert.deepEqual(plain(ctx.dataLabelSources(['North', 'South'], ['West', 'North', 'South'])), [-1, 0, 1]);   // a new first row has none
  assert.deepEqual(plain(ctx.dataLabelSources(['North', 'South', 'East'], ['North', 'East'])), [0, 2]);   // a row taken out
  assert.deepEqual(plain(ctx.dataLabelSources(['North'], ['North', 'West'])), [0, -1]);   // a new last row has none
});
test('a chart written again moves the translations with their rows', () => {
  const nodes = [nameNode('North', { 'data-tr-nl': 'Noord', 'data-tr-fr': 'Nord' }), nameNode('South', { 'data-tr-nl': 'Zuid' })];
  const write = ctx.dataLabelWriter(nodes, ['South', 'North']);
  write(nodes[0], 0);
  write(nodes[1], 1);
  assert.equal(nodes[0].text, 'South');
  assert.deepEqual(plain(Object.fromEntries(nodes[0].attrs)), { 'data-tr-nl': 'Zuid' });
  assert.deepEqual(plain(Object.fromEntries(nodes[1].attrs)), { 'data-tr-nl': 'Noord', 'data-tr-fr': 'Nord' });
});
test('on a canvas showing a translation the stored form comes back', () => {
  const node = nameNode('Noord', { 'data-tr-orig': 'North', 'data-tr-nl': 'Noord', 'data-tr-marked': '', lang: 'nl' });
  ctx.dataLabelWriter([node], ['North'])(node, 0);
  assert.equal(node.text, 'North');
  assert.deepEqual(plain(Object.fromEntries(node.attrs)), { 'data-tr-nl': 'Noord' });
});
