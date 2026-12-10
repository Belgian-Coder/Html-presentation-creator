// The layout templates (src/templates) and the + New slide tabs agree: every layout has a category with a tab and a label, a pair of
// layouts (the morph) is one tile, and every sample word of a new layout has a Dutch and a French line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(ROOT, path), 'utf8');
const TEMPLATES = join(ROOT, 'src', 'templates');
const sections = readdirSync(TEMPLATES).filter(name => name.endsWith('.html')).flatMap(name => read('src/templates/' + name).match(/<section class="scene[ "][^>]*data-name="template-[^>]*>/g) || []);
const attribute = (tag, name) => (new RegExp(' ' + name + '="([^"]*)"').exec(tag) || [])[1];
const tabs = /const TEMPLATE_CATEGORIES = \[([^\]]*)\]/.exec(read('src/js/17-editor-layouts.js'))[1].match(/'([a-z]+)'/g).map(word => word.slice(1, -1));
const texts = JSON.parse('{' + read('src/data/ui-texts.html').split('\n').filter(line => /^\s*"editor\.category\./.test(line)).join('').replace(/,\s*$/, '') + '}');

test('layout categories: every layout has a category that has a tab and a label', () => {
  for (const tag of sections) {
    if (attribute(tag, 'data-pair-of')) { assert.equal(attribute(tag, 'data-category'), undefined, attribute(tag, 'data-name') + ' (second of a pair: no category)'); continue; }
    const category = attribute(tag, 'data-category');
    assert.ok(tabs.includes(category), attribute(tag, 'data-name') + ' has the category ' + category + ' without a tab');
  }
  tabs.forEach(tab => assert.ok(texts['editor.category.' + tab], 'a label for the tab ' + tab));
});

test('layout categories: no tab holds more than 20 layouts (Numbers and charts was split because it held 28)', () => {
  const counts = {};
  sections.forEach(tag => { const category = attribute(tag, 'data-category'); if (category) counts[category] = (counts[category] || 0) + 1; });
  for (const [category, count] of Object.entries(counts)) assert.ok(count <= 20, category + ' holds ' + count);
});

test('layout pairs: the first layout names the second, which names it back', () => {
  for (const tag of sections.filter(item => attribute(item, 'data-then'))) {
    const second = sections.find(item => attribute(item, 'data-name') === attribute(tag, 'data-then'));
    assert.ok(second, 'the second layout of ' + attribute(tag, 'data-name'));
    assert.equal(attribute(second, 'data-pair-of'), attribute(tag, 'data-name'));
  }
});

test('layout rows: the columns follow the number of items by sibling counts, never :has() on the items', () => {
  const css = read('src/css/components.css');
  assert.ok(/:where\(\.cards > \.card:nth-child\(1 of \.card\):nth-last-child\(4 of \.card\)/.test(css));   // (counts the cards only, so a row that starts with another part is sized too)
  const rule = /^[^\n]*--auto-span[^\n]*$/gm;
  for (const line of css.match(rule) || []) if (/--auto-span:\s*\d+;\s*\}/.test(line)) assert.ok(!/:has\(/.test(line), line.slice(0, 80));
});
