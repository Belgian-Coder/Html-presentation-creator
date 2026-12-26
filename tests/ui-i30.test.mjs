// I30-I33: operator GO card room, PowerPoint in the card title, checkbox after the cards, no idle Translate everything.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('I30: an active cue shrinks the slide picture of the operator window', () => {
  assert.match(read('src/css/presenter-cues.css'), /\.op-now:has\(\.op-card\) \.op-now-pic \.op-pic-frame \{ width: min\(100%, 28vw, 36vmin\); \}/);
});
test('I31: PowerPoint is in the card title', () => {
  assert.match(read('src/data/ui-texts.html'), /"share\.images\.name": "Pictures and PowerPoint",/);
});
test('I32: the themes checkbox comes after the cards', () => {
  const js = read('src/js/20e-editor-share.js');
  assert.ok(js.indexOf('class="share-theme-only"') > js.indexOf('share-later-title'), 'after the cards');
});
test('I33: Translate everything is hidden when nothing is left', () => {
  assert.match(read('src/js/17-editor-translate-review.js'), /button\.hidden = !machineTranslation\.job && !need && !this\.openRows\(\)\.length;/);
});
test('I30: the picture is fitted again when the cue cards change', () => {
  assert.match(read('src/js/12c-operator-desk.js'), /this\.card\(cue\)\)\);\r?\n\s+this\.scalePictures\(\);/);
});
