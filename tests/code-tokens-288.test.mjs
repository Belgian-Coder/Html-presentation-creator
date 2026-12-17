// Round 288 B: the code window's offline tokenizer (codeTokens, src/js/07-effect-settings-code.js), its HTML lines and the "lines per click" text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const FILE = '07-effect-settings-code.js';
const escapeHtml = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const code = load(['CODE_LANGUAGES', 'codeInTag', 'codeTokens', 'codeLinesHtml', 'codeHighlightGroups', 'codeHighlightText'].map(name => [name, FILE]), { escapeHtml });
/** The pieces of one kind ('k', 's', 'c', 'n') in order. */
const kind = (tokens, which) => plain(tokens).filter(token => token[0] === which).map(token => token[1]);

test('codeTokens: the pieces always give the text back exactly, in every language', () => {
  const samples = ['const a = "x\\"y"; // done\n/* two\nlines */ let b = 0x1F + 2.5e3;', 'def f(x):\n    """doc\n    string"""\n    return x # note', '<p class="a">Hi 5 <!-- note --></p>', '@media (min-width: 10px) { a { color: #fff; } } /* c */', '{"a": [1, true, null]}', 'echo "$HOME" # home\nfor f in *; do done', '$x: 1px;', 'a { --$x: 1 }'];
  for (const language of Object.keys(code.CODE_LANGUAGES).concat(['', 'cobol']))
    for (const sample of samples) assert.equal(code.codeTokens(sample, language).map(token => token[1]).join(''), sample, language + ': ' + sample.slice(0, 20));
});

test('codeTokens: JavaScript keywords, strings, comments and numbers; a property named like a keyword stays plain', () => {
  const tokens = code.codeTokens('export async function load(x) { const s = "a b"; return x.return + 42; } // end', 'js');
  assert.deepEqual(kind(tokens, 'k'), ['export', 'async', 'function', 'const', 'return']);
  assert.deepEqual(kind(tokens, 's'), ['"a b"']);
  assert.deepEqual(kind(tokens, 'n'), ['42']);
  assert.deepEqual(kind(tokens, 'c'), ['// end']);
});

test('codeTokens: a block comment and a template string run over lines; an unknown language is plain text', () => {
  assert.deepEqual(kind(code.codeTokens('a /* one\ntwo */ b', 'ts'), 'c'), ['/* one\ntwo */']);
  assert.deepEqual(kind(code.codeTokens('x = `a\nb`;', 'js'), 's'), ['`a\nb`']);
  assert.deepEqual(plain(code.codeTokens('if (x) return 1;', 'cobol')), [['', 'if (x) return 1;']]);
});

test('codeTokens: Python triple strings, # comments and None/True', () => {
  const tokens = code.codeTokens('def f():\n    """Doc."""\n    return None  # nothing', 'python');
  assert.deepEqual(kind(tokens, 'k'), ['def', 'return', 'None']);
  assert.deepEqual(kind(tokens, 's'), ['"""Doc."""']);
  assert.deepEqual(kind(tokens, 'c'), ['# nothing']);
});

test('codeTokens: HTML tags as keywords, attribute values as strings, a quote in the text stays text', () => {
  const tokens = code.codeTokens('<a href="x">It\'s 5</a><!-- c -->', 'html');
  assert.deepEqual(kind(tokens, 'k'), ['<a', '</a']);
  assert.deepEqual(kind(tokens, 's'), ['"x"']);
  assert.deepEqual(kind(tokens, 'c'), ['<!-- c -->']);
  assert.deepEqual(kind(tokens, 'n'), []);
});

test('codeTokens: CSS at-rules and numbers with units; Bash $# is no comment; JSON true and numbers', () => {
  const css = code.codeTokens('@media (min-width: 10px) { a { margin: .5em } }', 'css');
  assert.deepEqual(kind(css, 'k'), ['@media']);
  assert.deepEqual(kind(css, 'n'), ['10px', '.5em']);
  assert.deepEqual(kind(code.codeTokens('echo $# # count', 'bash'), 'c'), ['# count']);
  const json = code.codeTokens('{"n": 12, "ok": true}', 'json');
  assert.deepEqual(kind(json, 's'), ['"n"', '"ok"']);
  assert.deepEqual(kind(json, 'n'), ['12']);
  assert.deepEqual(kind(json, 'k'), ['true']);
});

test('codeTokens: a word with a digit in it is no number (h1, x2)', () => {
  assert.deepEqual(kind(code.codeTokens('let x2 = h1;', 'js'), 'n'), []);
});

test('codeLinesHtml: one line of HTML per line, a comment over two lines cut at the line end, < escaped', () => {
  assert.deepEqual(plain(code.codeLinesHtml('/* a\nb */\nif (a < 2) {}', 'js')), ['<span class="tok-c">/* a</span>', '<span class="tok-c">b */</span>', '<span class="tok-k">if</span> (a &lt; <span class="tok-n">2</span>) {}']);
  assert.deepEqual(plain(code.codeLinesHtml('a\n\nb', '')), ['a', '', 'b']);
});

test('codeHighlightGroups and codeHighlightText: "2-3, 5+7" is two clicks and reads back the same', () => {
  assert.deepEqual(plain(code.codeHighlightGroups('2-3, 5+7', 9)), [[2, 3], [5, 7]]);
  assert.deepEqual(plain(code.codeHighlightGroups('4-2; 12, x, 0', 9)), [[2, 3, 4]]);   // (a range either way; past the last line, words and 0 go)
  assert.equal(code.codeHighlightText([0, 1, 1, 0, 2, 0, 2]), '2-3, 5+7');
  assert.deepEqual(plain(code.codeHighlightGroups(code.codeHighlightText([0, 1, 1, 0, 2, 0, 2]), 7)), [[2, 3], [5, 7]]);
  assert.equal(code.codeHighlightText([0, 0]), '');
});

test('codeTokens: a "$" in CSS (a Sass variable) does not crash and keeps the text', () => {
  for (const sample of ['$x: 1px;', 'a { --$x: 1 }', '$']) assert.equal(code.codeTokens(sample, 'css').map(token => token[1]).join(''), sample);
});
