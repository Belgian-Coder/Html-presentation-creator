// Unit tests of round 348 (release review): a number keeps its unit in the notes, and has-bleed and an unready poll are handled.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

const source = name => readFileSync(new URL('../src/js/' + name, import.meta.url), 'utf8');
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
