// Round 290 B: the code window's language guess for pasted code (codeGuessLanguage) and the click steps kept around a paste (codeSpliceSteps), src/js/07-effect-settings-code.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const FILE = '07-effect-settings-code.js';
const code = load(['codeGuessLanguage', 'codeSpliceSteps'].map(name => [name, FILE]), {});

test('codeGuessLanguage: each language by a few telling marks', () => {
  const samples = {
    python: 'def area(r):\n    """Circle."""\n    return 3.14 * r ** 2\n',
    js: 'const total = items.reduce((sum, x) => sum + x, 0);\nconsole.log(total);',
    ts: 'interface User {\n  name: string;\n  age: number;\n}',
    csharp: 'using System;\nnamespace Demo {\n  public class Hello { }\n}',
    html: '<!doctype html>\n<p class="lead">Hello</p>',
    css: '.card {\n  color: red;\n  padding: 4px;\n}',
    json: '{"name": "deck", "slides": [1, 2]}',
    bash: '#!/bin/bash\necho "$HOME"\ncd /tmp',
  };
  for (const [language, sample] of Object.entries(samples)) assert.equal(code.codeGuessLanguage(sample), language, sample);
});

test('codeGuessLanguage: plain words or nothing give no language', () => {
  assert.equal(code.codeGuessLanguage(''), '');
  assert.equal(code.codeGuessLanguage('Just a sentence about the quarter.'), '');
  assert.equal(code.codeGuessLanguage('{ not json'), '');
});

test('codeSpliceSteps: the lines around a paste keep their clicks, the new lines get none', () => {
  assert.deepEqual(plain(code.codeSpliceSteps([0, 1, 2, 2, 3], 1, 1, 3)), [0, 1, 0, 1, 2, 2, 3]);
  assert.deepEqual(plain(code.codeSpliceSteps([0, 1, 2, 3], 1, 2, 1)), [0, 1, 3]);
  assert.deepEqual(plain(code.codeSpliceSteps([0, 1, 2, 3], 1, 3, 2)), [0, 1, 3]);
  assert.deepEqual(plain(code.codeSpliceSteps([], 0, 0, 2)), [0, 0]);
});
