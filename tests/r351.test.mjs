// Unit test of round 351: Make this file smaller shows its result and button before the explanations.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the result and the fonts button come before the file parts and the note', () => {
  const text = readFileSync(new URL('../src/js/17-editor-file-shrink.js', import.meta.url), 'utf8');
  const draw = text.slice(text.indexOf('    draw() {'), text.indexOf("this.sectionHtml('picture'"));
  const at = words => { assert.ok(draw.includes(words), words); return draw.indexOf(words); };
  assert.ok(at('media-shrink-total') < at('shrink-file-parts'));
  assert.ok(at('this.dropFontsHtml()') < at("ui('shrinkFile.note')"));
  assert.ok(at('+ apply :') < at('this.dropFontsHtml()'), 'with something to apply, its button follows the total');
});
