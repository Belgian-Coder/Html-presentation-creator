// I34: Go to shows no keycaps on settings for touch; slide numbers stay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('I34: only settings results lose their keycaps, only on a touch screen', () => {
  assert.match(read('src/js/21c-goto.js'), /if \(group\.kind !== 'slide'\) option\.classList\.add\('is-setting'\);/);
  assert.match(read('src/css/settings-goto.css'), /@media \(pointer: coarse\) \{ \.goto-option\.is-setting \.goto-keys \{ display: none; \} \}/);
});
test('I34: the guide and the release notes say what touch and the operator window show', () => {
  assert.ok(read('docs/GUIDE.md').includes('on a touch screen only the slide numbers)'));
  const notes = read('docs/release-notes.md').split('## 1.0.23')[1].split('## 1.0.22')[0];
  assert.match(notes, /Operator window: .*GO/);
  assert.doesNotMatch(notes, /presenter view/i);
});
