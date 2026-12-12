// The built Presentation.html: every inline script parses. A comment pasted in the middle of a line can swallow a closing
// bracket (rounds 64, 117, 133); the browser steps would only show it as "the presentation did not start". Fast: parse only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { builtPage, plainPage } from './page.mjs';
import vm from 'node:vm';

test('every inline script of Presentation.html parses', () => {
  const html = plainPage(builtPage);   // (the main script unpacked, as the unpack script runs it; tests/packed-page.test.mjs parses the unpack script)
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  assert.ok(scripts.length > 0);
  scripts.forEach((code, index) => assert.doesNotThrow(() => new vm.Script(code, { filename: 'script-' + index + '.js' }), 'script ' + index));
});
