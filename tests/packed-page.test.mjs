// Presentation.html is built packed (build.py pack_code): the style sheet and the main script as gzip in base85 pieces, cut at the
// EDITOR-ONLY and PRESENTER-ONLY marks. The page's own decoder must read what Python writes, and a copy that cuts the marked parts
// out of the packed file (markedPart, as serialize does) must hold exactly the code a cut of the plain file holds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { builtPage, plainPage, unpackFunction, unpackPiece } from './page.mjs';

const markedPart = kind => new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g');   // (as js/03-helpers markedPart)

test('fromBase85 reads Python b85 (with "." for "<"), short last groups too', () => {
  const fromBase85 = unpackFunction('fromBase85');
  const vectors = { '': '', 61: 'VE', 6162: 'VPX', 616263: 'VPaz', 61626364: 'VPa!s', '68656c6c6f': 'Xk~0{Zv', fafbfcfdfeff: '`uqI-{{H', ffffffffff: '|NsC0{{' };
  for (const [hex, text] of Object.entries(vectors)) assert.equal(Buffer.from(fromBase85(text)).toString('hex'), hex, text);
});

test('the packed page has no "<" inside a piece and unpacks to one style sheet and one main script', () => {
  const pieces = [...builtPage.matchAll(/<script type="application\/x-gzip-base85" data-pack="(css|js)">([^<]*)<\/script>/g)];
  assert.ok(pieces.some(m => m[1] === 'css') && pieces.some(m => m[1] === 'js'), 'the page is packed');
  const plain = plainPage(builtPage);
  assert.ok(!plain.includes('data-pack='), 'every piece is unpacked');
  assert.match(plain, /<!-- ==================== MAIN SCRIPT ==================== -->\n<script>\n\(function \(\) \{/);
  assert.ok(plain.length > builtPage.length * 1.5);
});

test('a copy without the editor or the presenter view cuts the same code from the packed page as from the plain one', () => {
  const plain = plainPage(builtPage);
  for (const kinds of [['EDITOR'], ['PRESENTER'], ['EDITOR', 'PRESENTER']]) {
    const cut = html => kinds.reduce((text, kind) => text.replace(markedPart(kind), ''), html);
    const fromPacked = cut(builtPage).replace(/<script type="application\/x-gzip-base85" data-pack="(css|js)">([^<]*)<\/script>/g, (all, name, packed) => '\u0000' + name + unpackPiece(packed) + '\u0000');
    const code = name => [...fromPacked.matchAll(/\u0000(css|js)([^\u0000]*)\u0000/g)].filter(m => m[1] === name).map(m => m[2]).join('');
    const style = /<style>([\s\S]*?)<\/style>/.exec(cut(plain))[1];
    const script = /<!-- ==================== MAIN SCRIPT ==================== -->\n<script>([\s\S]*?)<\/script>/.exec(cut(plain))[1];
    assert.equal(code('css'), style, kinds + ': style sheet');
    assert.equal(code('js'), script, kinds + ': main script');
  }
});

test('the unpack script parses and sits right after the style sheet pieces', () => {
  const loader = /<script data-deck-unpack(?:="")?>([\s\S]*?)<\/script>/.exec(builtPage);
  assert.doesNotThrow(() => new Function(loader[1]));
  assert.match(builtPage.slice(0, loader.index), /data-pack="css">[^<]*<\/script>$/);
});
