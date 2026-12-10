// Round 221 final: source-level guards for fixes a browser flow cannot see cheaply.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(root, path), 'utf8');

test('a rising part waits order x stagger, the same formula the split words, counters and drawings use', () => {
  const css = read('src/css/transitions.css');
  assert.match(css, /\.scene\.is-visible \.reveal \{[^}]*animation-delay: calc\(var\(--order, 0\) \* var\(--reveal-stagger\) \+ var\(--scene-enter-delay\)\)/);
  assert.doesNotMatch(css, /min\(var\(--order/);
});

test('the pen lines glide with the slide in a zoom, in both directions', () => {
  const css = read('src/css/controls.css');
  assert.match(css, /\.stage \.ink-layer \{[^}]*scale: var\(--zoom-level, 1\);[^}]*transition: scale \.35s/);
});

test('the state pills sit on the bottom edge of the Next picture', () => {
  assert.match(read('src/css/presenter.css'), /\.presenter-next-row > \.presenter-states \{[^}]*inset: auto 6px 6px 6px/);
});

test('the First steps pill hides under 1300 px and the form switch never shrinks', () => {
  assert.match(read('src/css/editor-core-2.css'), /@media \(max-width: 1299px\) \{ \.editor-firstrun \{ display: none; \} \}/);
  assert.match(read('src/css/editor-form.css'), /\.editor \.editor-form-switch \{ flex: none;/);
});

test('the palette tooltip and tip name / and Ctrl+K before Ctrl+Shift+P (Firefox opens a private window with it)', () => {
  const texts = read('src/data/ui-texts.html');
  const tooltip = texts.match(/"editor\.findButtonTooltip": "([^"]*)"/)[1];
  assert.ok(tooltip.indexOf('/') < tooltip.indexOf('Ctrl+Shift+P') && tooltip.indexOf('Ctrl+K') < tooltip.indexOf('Ctrl+Shift+P'), tooltip);
  assert.doesNotMatch(texts.match(/"cmd\.tipText": "([^"]*)"/)[1], /Ctrl\+Shift\+P/);
});

test('the one-screen warning has its Dutch and French button text', () => {
  const lang = read('src/data/ui-texts-lang.html');
  assert.equal((lang.match(/"checks\.oneScreenOk"/g) || []).length, 2);
  assert.match(read('src/data/ui-texts.html'), /"checks\.oneScreenOk": "I use one screen"/);
});

test('Show as chart does not keep the template caption and says how many rows it shows', () => {
  const js = read('src/js/19-tools-clipboard.js');
  assert.match(js, /querySelectorAll\('figcaption'\)\.forEach\(caption => caption\.remove\(\)\)/);
  assert.match(js, /editor\.tableAsChartCut/);
  assert.match(read('src/data/ui-texts.html'), /"editor\.tableAsChartCut": "[^"]*\{shown\}[^"]*\{total\}/);
});
