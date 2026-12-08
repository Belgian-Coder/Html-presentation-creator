// The number of layouts the demo, README and guide name must be what + Slide offers (editor.layoutCount: the layouts of src/templates and the blank slide).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(ROOT, path), 'utf8');
const TEMPLATES = join(ROOT, 'src', 'templates');
const layouts = readdirSync(TEMPLATES).filter(name => name.endsWith('.html'))
  .reduce((sum, name) => sum + (readFileSync(join(TEMPLATES, name), 'utf8').match(/<section class="scene[ "][^>]*data-name="template-/g) || []).length, 0) + 1;   // (+1: the blank slide)

test('layout count: the demo slide counts up to the number + Slide offers', () => {
  const figure = /<span class="count-up" data-to="(\d+)">(\d+)<\/span><\/div><div class="stat-label"[^>]*>layouts that move/.exec(read('src/slides/numbers.html'));
  assert.ok(figure, 'the "layouts that move" figure of src/slides/numbers.html');
  assert.equal(Number(figure[1]), layouts);
  assert.equal(Number(figure[2]), layouts);
});

test('layout count: the process slide, README and guide name the same number', () => {
  const sources = { 'src/slides/process.html': /(\d+) layouts|(\d+) mises en page/g, 'README.md': /\*\*(\d+) layouts/g, 'docs/GUIDE.md': /(\d+) layouts/g };
  for (const [path, pattern] of Object.entries(sources)) {
    const numbers = [...read(path).matchAll(pattern)].map(match => Number(match[1] || match[2]));
    assert.ok(numbers.length, 'a layout count in ' + path);
    numbers.forEach(number => assert.equal(number, layouts, path));
  }
});
