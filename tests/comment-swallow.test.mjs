// A `//` comment in the middle of a line silently hides the code after it on that line (a table entry, a comma). That
// happened three times (rounds 64, 117 and in FORMATS); --quick never noticed. Fast: text only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = new URL('../src/js/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');

test('no code hidden behind a line comment', () => {
  const found = [];
  for (const file of readdirSync(dir).filter(name => name.endsWith('.js'))) {
    readFileSync(join(dir, file), 'utf8').split('\n').forEach((line, i) => {
      const at = line.indexOf('   // ');
      if (at < 0) return;
      const comment = line.slice(at);
      // code-like text after the comment: another table entry, a function or an arrow body
      if (/\]\s*,\s*\[\s*'[\w-]+'\s*,|'\s*,\s*\(\)\s*=>\s*\{|\{\s*action:\s*'/.test(comment)) found.push(file + ':' + (i + 1));
    });
  }
  assert.deepEqual(found, []);
});
