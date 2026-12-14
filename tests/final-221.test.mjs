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
  const css = read('src/css/controls.css') + read('src/css/controls-touch.css');
  assert.match(css, /\.stage \.ink-layer \{[^}]*scale: var\(--zoom-level, 1\);[^}]*transition: scale \.35s/);
});

test('the state pills sit in the status strip above the slide (round 245: never over the Next picture)', () => {
  const css = read('src/css/presenter.css');
  assert.match(css, /grid-template-rows: var\(--pv-strip-row\) var\(--pv-slide-h\) minmax\(0, 1fr\); grid-template-areas: "room side" "slide side" "notes side";/);
  assert.match(css, /\.presenter-room \{ grid-area: room; align-self: start;[^}]*height: var\(--pv-strip\);[^}]*overflow: hidden;/);
  assert.doesNotMatch(css, /\.presenter-next-row > \.presenter-states/);
});

test('the First steps pill hides under 1300 px and the form switch never shrinks', () => {
  assert.match(read('src/css/editor-help-versions.css'), /@media \(max-width: 1299px\) \{ \.editor-firstrun \{ display: none; \} \}/);
  assert.match(read('src/css/editor-form.css'), /\.editor \.editor-form-switch \{ flex: none;/);
});

test('the palette tooltip and tip name / and Ctrl+K before Ctrl+Shift+P (Firefox opens a private window with it)', () => {
  const texts = read('src/data/ui-texts.html');
  const tooltip = texts.match(/"editor\.findButtonTooltip": "([^"]*)"/)[1];
  assert.ok(tooltip.indexOf('/') < tooltip.indexOf('Ctrl+Shift+P') && tooltip.indexOf('Ctrl+K') < tooltip.indexOf('Ctrl+Shift+P'), tooltip);
  assert.doesNotMatch(texts.match(/"cmd\.tipText": "([^"]*)"/)[1], /Ctrl\+Shift\+P/);
});

test('the one-screen warning has its English button text', () => {
  assert.match(read('src/data/ui-texts.html'), /"checks\.oneScreenOk": "I use one screen"/);
});

test('Show as chart does not keep the template caption and says how many rows it shows', () => {
  const js = read('src/js/19-tools-clipboard.js');
  assert.match(js, /querySelectorAll\('figcaption'\)\.forEach\(caption => caption\.remove\(\)\)/);
  assert.match(js, /editor\.tableAsChartCut/);
  assert.match(read('src/data/ui-texts.html'), /"editor\.tableAsChartCut": "[^"]*\{shown\}[^"]*\{total\}/);
});
