// Round 242 (phone): a copy keeps a font only when a family is named whole; the slide's swipe is read in the slide's own direction.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

test('usedFontFaces: "Inter" is not found in "Interactive"; a whole family name is', () => {
  const css = ['Inter', 'Interactive Sans', 'Red Hat Text'].map(name => "@font-face { font-family: '" + name + "'; src: url(x); }\n").join('');
  const root = {}, getComputedStyle = () => ({ getPropertyValue: () => '"Interactive Sans", sans-serif' });
  const { usedFontFaces } = load(['usedFontFaces', 'fontNamesIn'], { root, getComputedStyle });
  const kept = usedFontFaces(css, { getElementById: () => null }).match(/'[^']+'/g);
  assert.deepEqual(kept, ["'Interactive Sans'", "'Red Hat Text'"]);
  const slide = { getElementById: id => (id === 'deck' ? { outerHTML: '<div id="deck" style="font-family: &quot;Inter&quot;, serif">' } : null) };
  assert.deepEqual(usedFontFaces(css, slide).match(/'[^']+'/g), ["'Inter'", "'Interactive Sans'", "'Red Hat Text'"]);
});

test('fontNamesIn: names between quotes, commas, colons and brackets', () => {
  const { fontNamesIn } = load(['fontNamesIn']);
  assert.deepEqual([...fontNamesIn('font-family: "Space Grotesk", Inter Tight; {"x":"Fraunces"}')].sort(), ['Fraunces', 'Inter Tight', 'Space Grotesk', 'font-family', 'x']);
});
