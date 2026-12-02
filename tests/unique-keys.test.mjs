// Tables written as one object literal at the top of a part (const NAME = { key: …, … };) must not name a key twice: the
// second silently wins in JavaScript, which is how parallel builders added an icon twice (round 49). Fast: text only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = new URL('../src/js/', import.meta.url);

test('no key twice in a top-level table', () => {
  const found = [];
  for (const file of readdirSync(dir).filter(name => name.endsWith('.js'))) {
    const lines = readFileSync(join(dir.pathname.replace(/^\/(\w:)/, '$1'), file), 'utf8').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const start = lines[i].match(/^ {2}const ([A-Z_][A-Z0-9_]*) = \{\s*$/);
      if (!start) continue;
      const keys = new Map();
      for (let j = i + 1; j < lines.length && !/^ {2}\};/.test(lines[j]); j++) {
        const key = lines[j].match(/^ {4}'?([\w-]+)'?:/);
        if (!key) continue;
        if (keys.has(key[1])) found.push(file + ' ' + start[1] + '.' + key[1] + ' (lines ' + (keys.get(key[1]) + 1) + ' and ' + (j + 1) + ')');
        else keys.set(key[1], j);
      }
    }
  }
  assert.deepEqual(found, []);
});
