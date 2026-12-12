// Round 222 stability: source-level guards for fixes a browser flow cannot see cheaply.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(root, path), 'utf8');
const texts = read('src/data/ui-texts.html');

test('a pasted table with more rows than it keeps says so, and Show as chart passes the real total', () => {
  const js = read('src/js/19-tools-clipboard.js') + read('src/js/19-tools-paste.js');
  assert.match(js, /pastedTotals\.set\(pasted, rows\.length - 1\)/);
  assert.match(js, /editor\.pastedTableCut/);
  assert.match(js, /pastedTotals\.get\(table\)/);
  assert.match(texts, /"editor\.pastedTableCut": "[^"]*\{shown\}[^"]*\{total\}/);
  assert.match(texts, /"editor\.pastedRowsCut": "[^"]*\{shown\}[^"]*\{total\}/);
});

test('Show as chart asks for a slide of its own when the layout squeezed the chart, and charts the first number column when units differ', () => {
  const js = read('src/js/19-tools-clipboard.js') + read('src/js/19-tools-paste.js');
  assert.match(js, /editorCanvas\.offerRoom\(made, notes\.join\(' '\), true\)/);
  assert.match(js, /new Set\(units\)\.size > 1/);
  assert.match(texts, /"editor\.tableAsChartUnits": "[^"]*\{name\}/);
  assert.match(read('src/js/18-editor-canvas-2.js'), /offerRoom\(block, note, quiet\)/);
});

test('the status bar names a selected table or chart by its size, never by its cells', () => {
  const js = read('src/js/20c-commands-spelling.js');
  assert.match(js, /statusKindOf\(element\)/);
  for (const key of ['statusTable', 'statusChart', 'statusRows', 'statusRowOne', 'statusBars', 'statusBarOne', 'statusValues', 'statusValueOne']) assert.match(texts, new RegExp('"editor\\.' + key + '": "'));
});

test('the editor copy of the file is made when the Edit button is approached, not at every start', () => {
  const start = read('src/js/23-startup.js');
  assert.match(start, /prepareEditorOnApproach\(\)/);
  assert.doesNotMatch(start, /prepareEditorWhenStill/);
  assert.doesNotMatch(read('src/js/01-config.js'), /prepareStillMs/);
});

test('the presenter view fits the slide once and fills its chapter list in slices after the first frame', () => {
  const more = read('src/js/10b-presenter-more.js');
  assert.match(more, /this\.applyPreview\(panel, true\)/);
  const view = read('src/js/10b-presenter-view-2.js') + read('src/js/10b-presenter-view-3.js');
  assert.match(view, /fillChapterList\(panel, \(\) => \{ reorderChapterList\(\); updatePresenterView\(\); \}\)/);
  assert.match(view, /CONFIG\.presenter\.chapterSlice/);
  assert.match(read('src/js/10b-presenter-view.js'), /if \(row\) \{/);
});

test('Earlier versions makes each version picture once', () => {
  const js = read('src/js/17-editor-versions.js');
  assert.match(js, /thumbCache/);
  assert.match(js, /entries\[index\]\.id \+ '@' \+ entries\[index\]\.at/);
});
