// The built Presentation.html: every inline script parses. A comment pasted in the middle of a line can swallow a closing
// bracket (rounds 64, 117, 133); the browser steps would only show it as "the presentation did not start". Fast: parse only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('every inline script of Presentation.html parses', () => {
  const html = readFileSync(new URL('../Presentation.html', import.meta.url), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  assert.ok(scripts.length > 0);
  scripts.forEach((code, index) => assert.doesNotThrow(() => new vm.Script(code, { filename: 'script-' + index + '.js' }), 'script ' + index));
});
