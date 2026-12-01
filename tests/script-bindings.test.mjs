// The parts of src/js are ONE script scope: a second top-level function or const with a name an earlier part has silently replaces it
// (the chart parser and formatter once shared a name). Checked over the parts in manifest order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

test('no top-level name is declared twice across the script parts', () => {
  const seen = new Map(), twice = [];
  readFileSync(join(SRC, 'manifest.txt'), 'utf8').split(/\r?\n/).filter(line => /(^|\/)js\/[^/]+\.js$/.test(line)).forEach(part => {
    const text = readFileSync(join(SRC, part.replace(/^src\//, '')), 'utf8');
    for (const [, name] of text.matchAll(/^ {2}(?:async )?(?:function\*? |const |let |class )([A-Za-z_$][\w$]*)/gm)) {
      if (seen.has(name)) twice.push(name + ' (' + seen.get(name) + ', ' + part + ')'); else seen.set(name, part);
    }
  });
  assert.ok(seen.size > 100, 'the parts were read');
  assert.deepEqual(twice, []);
});
