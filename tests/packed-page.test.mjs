// Presentation.html is built packed (build.py pack_code): the style sheet and the main script as gzip in base85 pieces, cut at the
// EDITOR-ONLY and PRESENTER-ONLY marks. The page's own decoder must read what Python writes, and a copy that cuts the marked parts
// out of the packed file (markedPart, as serialize does) must hold exactly the code a cut of the plain file holds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { builtPage, plainPage, unpackFunction, unpackPiece } from './page.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const markedPart = kind => new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g');   // (as js/03-helpers markedPart)

test('fromBase85 reads Python b85 (with "." for "<"), short last groups too', () => {
  const fromBase85 = unpackFunction('fromBase85');
  const vectors = { '': '', 61: 'VE', 6162: 'VPX', 616263: 'VPaz', 61626364: 'VPa!s', '68656c6c6f': 'Xk~0{Zv', fafbfcfdfeff: '`uqI-{{H', ffffffffff: '|NsC0{{' };
  for (const [hex, text] of Object.entries(vectors)) assert.equal(Buffer.from(fromBase85(text)).toString('hex'), hex, text);
});

test('the packed page has no "<" inside a piece and unpacks to one style sheet and one main script', () => {
  const pieces = [...builtPage.matchAll(/<script type="application\/x-gzip-base85" data-pack="(css|js)"(?: data-fx="[a-z0-9-]+")?>([^<]*)<\/script>/g)];
  assert.ok(pieces.some(m => m[1] === 'css') && pieces.some(m => m[1] === 'js'), 'the page is packed');
  const plain = plainPage(builtPage);
  assert.ok(!plain.includes('data-pack='), 'every piece is unpacked');
  assert.match(plain, /<!-- ==================== MAIN SCRIPT ==================== -->\n<script>\n\(function\(\)\{'use strict';/);
  assert.ok(plain.length > builtPage.length * 1.5);
});

test('a copy without the editor or the presenter view cuts the same code from the packed page as from the plain one', () => {
  const plain = plainPage(builtPage);
  for (const kinds of [['EDITOR'], ['PRESENTER'], ['EDITOR', 'PRESENTER']]) {
    const cut = html => kinds.reduce((text, kind) => text.replace(markedPart(kind), ''), html);
    const fromPacked = plainPage(cut(builtPage));   // (the pieces left, joined in order with the white space between them)
    const style = html => /<style>([\s\S]*?)<\/style>/.exec(html)[1];
    const script = html => /<!-- ==================== MAIN SCRIPT ==================== -->\n<script>([\s\S]*?)<\/script>/.exec(html)[1];
    assert.equal(style(fromPacked), style(cut(plain)), kinds + ': style sheet');
    assert.equal(script(fromPacked), script(cut(plain)), kinds + ': main script');
    assert.equal(fromPacked, cut(plain), kinds + ': the whole page');
  }
});

test('plainPage and build.py unpack_page agree: the data blocks are plain too (the interface texts show words, not keys)', () => {
  const python = spawnSync(process.env.PYTHON || 'python', ['-c', 'import sys, build; sys.stdout.buffer.write(build.unpack_page(open("Presentation.html", encoding="utf-8").read()).encode("utf-8"))'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  assert.equal(python.status, 0, python.stderr);
  const plain = plainPage(builtPage);
  assert.equal(plain, python.stdout);
  assert.match(plain, /<script type="application\/json" id="deckUiTexts">\s*\{/);
  assert.ok(!/application\/x-gzip-base64" id="deckUiTexts"/.test(plain));
});

test('a piece of white space only between two marked parts is not packed: no piece holds only white space', () => {
  const pieces = [...builtPage.matchAll(/<script type="application\/x-gzip-base85" data-pack="(css|js)"(?: data-fx="[a-z0-9-]+")?>([^<]*)<\/script>/g)];
  assert.deepEqual(pieces.filter(m => !unpackPiece(m[2]).trim()).map(m => m[1]), []);
});

test('the unpack script parses and sits right after the style sheet pieces', () => {
  const loader = /<script data-deck-unpack(?:="")?>([\s\S]*?)<\/script>/.exec(builtPage);
  assert.doesNotThrow(() => new Function(loader[1]));
  assert.match(builtPage.slice(0, loader.index), /data-pack="css"(?: data-fx="[a-z0-9-]+")?>[^<]*<\/script>(?:<!-- (?:EDITOR|PRESENTER)-ONLY-END -->)?\s*$/);
});
