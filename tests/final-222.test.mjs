// Round 222 final: source-level guards for fixes a browser flow cannot see cheaply (Match the system in every place that lists the colour keys).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(root, path), 'utf8');

test('Match the system (themeAuto) travels to the other window, counts as a Look change and a browser value, and is part of the undo snapshot', () => {
  assert.match(read('src/js/13-projector-check.js'), /const colorKeys = \[[^\]]*CONFIG\.storageKeys\.themeAuto/);
  assert.match(read('src/js/13-settings-panel-reset.js'), /lookChanged\(\) \{[^\n]*colorSettings\.auto\(\)/);
  assert.match(read('src/js/13-settings-panel-2.js'), /browserValues\(\) \{[\s\S]*?colorSettings\.auto\(\)/);
  const undo = read('src/js/17-editor-undo.js');
  assert.match(undo, /themeState: JSON\.stringify\(\[[^\]]*CONFIG\.storageKeys\.themeAuto/);
  assert.match(undo, /storage\.write\(CONFIG\.storageKeys\.themeAuto/);
});

test('the Settings theme tiles are five a row only in a container wide enough for 100 px tiles, else two', () => {
  const css = read('src/css/settings-sheet.css');
  assert.match(css, /#themeSection \{ container-type: inline-size; \}/);
  assert.match(css, /#themePane \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
  assert.match(css, /@container \(min-width: 540px\) \{ #themePane \{ grid-template-columns: repeat\(5, minmax\(0, 1fr\)\); \} \}/);
});

test('a bold step title made of only the key and touch twins shows in the presenter view and the narrated copy', () => {
  assert.match(read('src/css/presenter-phone-qa.css'), /b > \.on-keys \{ display: inline; \}/);
  assert.match(read('src/css/review-narrated-play.css'), /#deck\[data-narrated\] #stage b > \.on-keys \{ display: inline; \}/);
});
