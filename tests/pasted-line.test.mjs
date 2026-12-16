// Round 270 G5: pastedLine keeps joiners (emoji and script sequences) and drops zero-width spaces and soft hyphens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'js', '18-editor-canvas-3.js'), 'utf8') + readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'js', '18-editor-canvas-4.js'), 'utf8');
const body = /pastedLine\(raw\) \{\n([\s\S]*?)\n    \},/.exec(source)[1];
const pastedLine = new Function('raw', body);

test('a joiner inside an emoji sequence stays', () => {
  const family = '\u{1F469}\u200D\u{1F4BB}';
  assert.equal(pastedLine(family), family);
});
test('a zero-width joiner and non-joiner inside a script word stay', () => {
  assert.equal(pastedLine('\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645'), '\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645');
});
test('zero-width spaces, word joiners, BOMs and soft hyphens go', () => {
  assert.equal(pastedLine('a\u200Bb\u2060c\uFEFFd\u00ADe'), 'abcde');
});
test('a run of spaces and non-breaking spaces becomes one space', () => {
  assert.equal(pastedLine('a\u00A0 b'), 'a b');
});
