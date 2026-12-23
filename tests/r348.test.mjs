// Unit tests of round 348 (release review): an untouched example chart gives way, a number keeps its unit in the notes, and has-bleed and an unready poll are handled.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

const source = name => readFileSync(new URL('../src/js/' + name, import.meta.url), 'utf8');
const leaf = (text, sample, was, translated) => ({ childNodes: [{ nodeType: 3, textContent: text }], textContent: text, translated, matches: () => false, closest: () => (sample ? {} : null), getAttribute: () => (was === undefined ? null : was) });
const EXAMPLES = new Set(['What the numbers show', 'North']);

test('a chart is an example only when every part of it is still the layout\'s', () => {
  const { isLayoutExample } = load([['isLayoutExample', '17-editor-slides.js']], { editorTools: { isSampleText: text => EXAMPLES.has(text) }, editorLanguages: { hasTranslations: each => !!each.translated } });
  const chart = parts => ({ querySelectorAll: () => parts });
  assert.equal(isLayoutExample(chart([leaf('What the numbers show', true), leaf('2023', false, '2023'), leaf('34', false, '34')])), true);
  assert.equal(isLayoutExample(chart([leaf('What the numbers show', true), leaf('39', false, '34')])), false, 'one typed number');
  assert.equal(isLayoutExample(chart([leaf('Noord', true)])), false, 'a word put in by Replace or paste keeps the mark');
  assert.equal(isLayoutExample(chart([leaf('North', true, undefined, true)])), false, 'a translated example is the user\'s');
  assert.equal(isLayoutExample(chart([leaf('NorthEurope', false)])), false, 'a cell with a line break is looked at');
  assert.equal(isLayoutExample(chart([])), false);
});

test('a number and its unit make one line, the unit\'s translation too', () => {
  const made = { attributes: {}, setAttribute(name, value) { this.attributes[name] = value; } };
  const { numberWithUnit } = load([['numberWithUnit', '17-editor-slides.js']]);
  const unit = { innerHTML: 'weeks', attributes: [{ name: 'data-tr-nl', value: 'weken' }, { name: 'data-tr-orig', value: 'x' }] };
  const both = numberWithUnit.call({ model: { createElement: () => made } }, { textContent: '3' }, unit);
  assert.equal(both.innerHTML, '3 weeks');
  assert.deepEqual(plain(both.attributes), { 'data-tr-nl': '3 weken' });
});

test('Change layout drops has-bleed, and a tap on a poll that has not grown goes on', () => {
  assert.match(source('17-editor-slides.js'), /name !== 'has-bleed'/);
  assert.match(source('09-controls-touch.js'), /closest\?\.\('\.fx-poll:not\(\.is-grown\)'\)\) && this\.tappedOwn/);
});
