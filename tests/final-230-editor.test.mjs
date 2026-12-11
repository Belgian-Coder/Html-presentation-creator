// Round 230 editor fixes: each check fails on the code before the fix (the browser checks are in ui_flows.mjs, part editor230).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(ROOT, path), 'utf8');

test('the slide list button and the slide strip button of the editor bar have different names', () => {
  const texts = read('src/data/ui-texts.html'), text = key => (new RegExp('"' + key.replace('.', '\\.') + '": "([^"]*)"').exec(texts) || [])[1];
  assert.ok(text('editor.touchSlides') && text('editor.stripToggle'));
  assert.notEqual(text('editor.touchSlides'), text('editor.stripToggle'));
});

test('a copy for someone else opens in the language shown, the author\'s own file never does', () => {
  const save = read('src/js/17-editor-save.js');
  assert.ok(/copyMade[^\n]*view[^\n]*noPresenter[^\n]*review[^\n]*narrated/.test(save) && !/copyMade[^\n]*newFile/.test(save), 'copies without the editor are told apart from the own file (Save as is the own file)');
  assert.ok(/removeAttribute\('data-open-language'\)/.test(save), 'the copy starts without the mark');
  assert.ok(/copyMade[^\n]*!savedAt/.test(save), 'a save of the own file (savedAt) bakes no opening language');
});

test('Change layout leaves the example words of the old layout behind', () => {
  const slides = read('src/js/17-editor-slides.js');
  assert.ok(/pieces = scene => this\.layoutPieces\(scene\)\.filter\([^\n]*sample/.test(slides));
});
