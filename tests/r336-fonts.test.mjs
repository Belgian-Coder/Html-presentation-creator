// Round 336: a copy for others keeps the fonts of every theme it keeps, also of a theme that names none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

const BASE_FONTS = ['Bricolage Grotesque', 'Instrument Sans', 'JetBrains Mono', 'KeyArrows'];
const { usedFontFaces } = load(['fontNamesIn', 'usedFontFaces'], { root: {}, getComputedStyle: () => ({ getPropertyValue: () => '"Fraunces", serif' }) });
const faces = ['Fraunces', 'Literata'].concat(BASE_FONTS).map(name => "@font-face { font-family: '" + name + "'; }").join('\n');
const copyWith = themes => ({ getElementById: id => (id === 'deckThemes' ? { outerHTML: JSON.stringify({ themes }), textContent: JSON.stringify({ themes }) } : null) });
const own = { '--font-display': '"Fraunces"', '--font-body': '"Fraunces"', '--font-mono': '"Fraunces"' };
const kept = themes => plain(usedFontFaces(faces, copyWith(themes)).match(/'[^']+'/g)).map(name => name.slice(1, -1));

test('a kept theme without fonts of its own keeps the style sheet\'s fonts in the copy', () => {
  assert.deepEqual(kept({ editorial: own, dark: { '--color-background': '#000000' } }), ['Fraunces'].concat(BASE_FONTS));
  assert.deepEqual(kept({ editorial: own }), ['Fraunces']);
});

test('the fonts kept are the ones of css/base.css', () => {
  const css = readFileSync(new URL('../src/css/base.css', import.meta.url), 'utf8');
  const first = [...css.matchAll(/--font-(?:display|body|mono): ([^;]+);/g)].slice(0, 3).flatMap(match => [...match[1].matchAll(/"([^"]+)"/g)].map(name => name[1])).filter(name => name !== 'Segoe UI');
  assert.deepEqual(first.sort(), BASE_FONTS.slice().sort());
});
