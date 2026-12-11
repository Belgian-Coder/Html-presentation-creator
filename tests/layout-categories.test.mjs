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

test('layout sample words: every English word of a new layout has a French and a Dutch line (names, loanwords and code are listed)', () => {
  const starters = read('src/data/starters.html'), start = starters.indexOf('id="deckSampleWords"');
  const data = JSON.parse(starters.slice(starters.indexOf('>', start) + 1, starters.indexOf('</script>', start)));
  assert.deepEqual(data.languages.slice().sort(), ['fr', 'nl']);
  const SAME = new Set(['Anna Peeters', 'Atlas', 'Backend', 'Beacon', 'Benelux', 'Budget', 'Cache', 'Code', 'Compass', 'DACH', 'Drift', 'Ember', 'Focus', 'Frontend', 'Impact', 'JR', 'Lena Martens', 'MK', 'Mail', 'Mara', 'Nairobi', 'New York', 'Omar Haddad', 'Premium', 'Sofie Claes', 'Sydney', 'São Paulo', 'Timing', 'Tom Peeters', 'UK', 'VS', 'first']);   // (names, loanwords and the same word in all three languages)
  const missing = new Set();
  for (const name of readdirSync(TEMPLATES).filter(file => file.endsWith('.html'))) {
    const html = read('src/templates/' + name).replace(/<(style|script|svg|code|pre)\b[\s\S]*?<\/\1>/g, '').replace(/<aside class="speaker-notes"[\s\S]*?<\/aside>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    const notes = [...html.matchAll(/ data-note="([^"]+)"/g)].map(match => match[1]);   // (a chart's callouts are sample words too)
    notes.forEach(note => { if (!data.words[note]) missing.add(note); });
    for (const match of html.matchAll(/ (?:data-label|data-hint|data-target-label|aria-label|alt)="([^"]+)"/g)) {   // (a label, a hint, a spoken text and a picture description are sample words too)
      const word = match[1];
      if (!SAME.has(word) && !data.words[word]) missing.add(word);
    }
    let before = '';
    for (const match of html.matchAll(/>([^<>]+)</g)) {
      const word = match[1].split(/\s+/).filter(Boolean).join(' ');
      const context = before; if (word) before = word;   // (a word that depends on the text before it in its line is listed as "before|word")
      if (!/[A-Za-z]{2}/.test(word) || SAME.has(word) || data.words[word] || data.words[context + '|' + word]) continue;
      if (/[{}();=@]|npm |\.com|\.js$|@@|tests passed|failed|Compiled|bash/.test(word)) continue;   // (code and addresses)
      missing.add(word);
    }
  }
  assert.deepEqual([...missing], [], 'sample words with no French and Dutch line');
});

test('layout sample words: every layout name has a French and a Dutch line (the title of a new slide)', () => {
  const starters = read('src/data/starters.html'), start = starters.indexOf('id="deckSampleWords"');
  const data = JSON.parse(starters.slice(starters.indexOf('>', start) + 1, starters.indexOf('</script>', start)));
  const SAME_NAME = new Set([]);
  const missing = [];
  for (const name of readdirSync(TEMPLATES).filter(file => file.endsWith('.html')))
    for (const match of read('src/templates/' + name).matchAll(/data-title="Template: ([^"]+)"/g)) { const title = match[1][0].toUpperCase() + match[1].slice(1); if (!data.words[title] && !SAME_NAME.has(title)) missing.push(title); }
  assert.deepEqual(missing, [], 'layout names with no French and Dutch line');
});
