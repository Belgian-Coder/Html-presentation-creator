// The packed copy of the code holds no comments (build.py strip_js, strip_css): the main script must be the same program, token for
// token and node for node (checked with the acorn parser Node carries inside, run with --expose-internals), and the style sheet the
// same text without its comments and spare white space.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { builtPage, plainPage, sourcePage } from './page.mjs';

const BANNER = '<!-- ==================== MAIN SCRIPT ==================== -->\n<script>';
const script = html => html.slice(html.indexOf(BANNER) + BANNER.length, html.lastIndexOf('</script>'));
const style = html => /<style>([\s\S]*?)<\/style>/.exec(html)[1];
const source = sourcePage(), packed = plainPage(builtPage);

// (runs in a child node: acorn's tokenizer and parser; the tree without places and raw text, so only the program counts)
const CHECK = `const acorn = require('internal/deps/acorn/acorn/dist/acorn'), fs = require('fs');
const [a, b] = process.argv.slice(1).map(file => fs.readFileSync(file, 'utf8'));
const tokens = text => Array.from(acorn.tokenizer(text, { ecmaVersion: 'latest' }), t => t.type.label + ':' + (t.value && t.value.pattern !== undefined ? t.value.pattern + '/' + t.value.flags : String(t.value)));
const tree = text => JSON.stringify(acorn.parse(text, { ecmaVersion: 'latest' }), (k, v) => k === 'start' || k === 'end' || k === 'raw' ? undefined : v);
const [x, y] = [tokens(a), tokens(b)], at = x.findIndex((t, i) => t !== y[i]);
console.log(JSON.stringify({ tokens: [x.length, y.length], firstDifferent: at < 0 && x.length === y.length ? null : x.slice(at - 2, at + 2).join(' ') + ' | ' + y.slice(at - 2, at + 2).join(' '), sameTree: tree(a) === tree(b) }));`;

test('the packed main script is the same program as src/ holds it: the same tokens and the same syntax tree', () => {
  const folder = mkdtempSync(join(tmpdir(), 'strip-'));
  try {
    writeFileSync(join(folder, 'a.js'), script(source));
    writeFileSync(join(folder, 'b.js'), script(packed));
    const run = spawnSync(process.execPath, ['--expose-internals', '--stack-size=65500', '-e', CHECK, join(folder, 'a.js'), join(folder, 'b.js')], { encoding: 'utf8', maxBuffer: 1 << 26 });
    if (/Cannot find module 'internal\/deps\/acorn/.test(run.stderr)) assert.fail('this Node has no acorn inside (internal/deps/acorn): the check must run, run it with a Node that has it');
    assert.equal(run.status, 0, run.stderr);
    const result = JSON.parse(run.stdout);
    assert.equal(result.firstDifferent, null);
    assert.ok(result.tokens[0] > 100000, 'the whole script was read');
    assert.equal(result.sameTree, true);
  } finally { rmSync(folder, { recursive: true, force: true }); }
  assert.ok(script(packed).length < script(source).length * 0.75, 'the comments are gone');
});

test('the packed style sheet is the style sheet of src/ without comments and spare white space', () => {
  const bare = text => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, '');
  const marks = text => [...text.matchAll(/\/\* (EDITOR|PRESENTER)-ONLY-START|(EDITOR|PRESENTER)-ONLY-END \*\//g)].map(m => m[0]);   // (build.py CODE_MARK: where the pieces are cut)
  assert.equal(bare(style(packed)), bare(style(source)));
  assert.deepEqual(marks(style(packed)), marks(style(source)));   // (the marks stay, short)
  assert.ok(style(packed).length < style(source).length * 0.85);
});
