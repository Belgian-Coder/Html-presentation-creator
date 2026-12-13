// The translated window title is found where the <title> is, also in a file saved before round 237 (title in the body), and never an SVG's <title>.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';

test('titleElement: the page title in the head or the body, asked for by its place (not the first <title>, which may be a drawing\'s)', () => {
  const asked = [];
  const pageTitle = { tagName: 'TITLE' };
  const find = answer => load([['titleElement', '04b-languages.js']], { document: { querySelector: selector => { asked.push(selector); return answer; } } }).titleElement();
  assert.equal(find(pageTitle), pageTitle);
  assert.equal(find(null), null);
  assert.ok(asked.every(selector => selector === 'head > title, body > title'), asked.join(' | '));
});

test('init shows the translation in the title only, never in the whole body again', () => {
  const text = readFileSync(new URL('../src/js/04b-languages.js', import.meta.url), 'utf8');
  assert.ok(/this\.showIn\(title, code\)/.test(text) && !/titleHost/.test(text));
});
