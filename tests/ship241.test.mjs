// Round 241 (ship): the full-screen slide's end zones and sideways swipe, the parts of the file (editor apart), the fonts by family,
// a copy with only its theme, and the interface texts packed again in a copy for others.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const { slideViewSide, slideViewSwipeSide, editorOnlyParts, fontSizesOf } = load(['slideViewSide', 'slideViewSwipeSide', 'editorOnlyParts', 'fontSizesOf']);

test('slideViewSide: a quarter of the slide at each end (at least 64 px), through the margin, never the outer guard', () => {
  // a phone upright, the slide turned: 693 px of slide on an 844 px line, 75.5 px margin at each end, zones of 173 px
  assert.equal(slideViewSide(100, 75.5, 768.5, 844, 24), -1);
  assert.equal(slideViewSide(248, 75.5, 768.5, 844, 24), -1);
  assert.equal(slideViewSide(250, 75.5, 768.5, 844, 24), 0);
  assert.equal(slideViewSide(422, 75.5, 768.5, 844, 24), 0);
  assert.equal(slideViewSide(600, 75.5, 768.5, 844, 24), 1);
  assert.equal(slideViewSide(50, 75.5, 768.5, 844, 24), -1);    // (the margin before the slide)
  assert.equal(slideViewSide(800, 75.5, 768.5, 844, 24), 1);    // (the margin after it)
  assert.equal(slideViewSide(10, 75.5, 768.5, 844, 24), 0);     // (the system's strip)
  assert.equal(slideViewSide(835, 75.5, 768.5, 844, 24), 0);
  // a small slide: the zone is 64 px however small a quarter is
  assert.equal(slideViewSide(160, 100, 300, 400, 24), -1);
  assert.equal(slideViewSide(170, 100, 300, 400, 24), 0);
  assert.equal(slideViewSide(240, 100, 300, 400, 24), 1);
});

test('slideViewSwipeSide: to the left goes on, to the right back; short, mostly vertical or zoomed swipes do nothing', () => {
  assert.equal(slideViewSwipeSide(-120, 10, 1), 1);
  assert.equal(slideViewSwipeSide(120, -10, 1), -1);
  assert.equal(slideViewSwipeSide(-50, 0, 1), 0);
  assert.equal(slideViewSwipeSide(-100, 90, 1), 0);
  assert.equal(slideViewSwipeSide(-200, 0, 2), 0);
});

test('editorOnlyParts: the elements between the EDITOR-ONLY marks, nothing before or after', () => {
  const el = (localName, childNodes = []) => ({ nodeType: 1, localName, childNodes });
  const comment = data => ({ nodeType: 8, data });
  const before = el('script'), inside = el('script'), nested = el('style'), box = el('div', [nested]), after = el('script');
  const model = { childNodes: [el('html', [el('body', [before, comment(' EDITOR-ONLY-START '), inside, box, comment(' EDITOR-ONLY-END '), after])])] };
  const found = editorOnlyParts(model);
  assert.ok(found.has(inside) && found.has(box) && found.has(nested));
  assert.ok(!found.has(before) && !found.has(after));
});

test('fontSizesOf: the characters of each family', () => {
  const css = "@font-face { font-family: 'Inter'; src: url(a); }\n@font-face { font-family: 'Inter'; src: url(bb); }\n@font-face { font-family: 'Mono'; src: url(c); }";
  const sizes = fontSizesOf(css);
  assert.deepEqual(Object.keys(sizes), ['Inter', 'Mono']);
  assert.equal(sizes.Inter, 2 * "@font-face { font-family: 'Inter'; src: url(a); }".length + 1);
});

test('fileShrink.partsOf: the editor\'s blocks and layouts are their own part, not the program or the rest', () => {
  const { fileShrink } = load(['fileShrink', 'editorOnlyParts', 'EDITOR_BLOCKS'], { mediaInventory: {}, CSS: { escape: text => text } });
  const model = parseDocument('<html><script>' + 'j'.repeat(50) + '</script><script id="deckIconLibrary">' + 'i'.repeat(30) + '</script><script id="deckAiSkill">' + 's'.repeat(20) + '</script>' +
    '<template id="slideTemplates"><section>' + 'x'.repeat(10) + '</section></template><script id="deckUiTexts">' + 't'.repeat(40) + '</script></html>');
  Object.defineProperty(model.querySelectorAll('template')[0], 'innerHTML', { value: '<section>' + 'x'.repeat(10) + '</section>' });   // (the tiny DOM has no innerHTML: the browser's, as the layouts are counted)
  const parts = fileShrink.partsOf(model, {});
  assert.equal(parts.code, 50);
  assert.equal(parts.editor, 30 + 20 + '<section>xxxxxxxxxx</section>'.length);
  assert.equal(parts.texts, 40);
});

test('keepActiveThemeOnly: the THEMES block keeps the active theme; a block without it or unreadable stays', () => {
  const blocks = load(['parseJsonOr', 'hasOwn']);
  const block = { textContent: JSON.stringify({ active: 'Ocean', themes: { Ocean: { a: 1 }, Sand: { b: 2 } } }) };
  const copy = { getElementById: id => (id === 'deckThemes' ? block : null) };
  const dataBlocks = { readable: () => true, read: () => JSON.parse(block.textContent) };
  const { keepActiveThemeOnly } = load(['keepActiveThemeOnly', 'copyThemeNames', 'isDarkColor'], { dataBlocks, hasOwn: blocks.hasOwn });
  keepActiveThemeOnly(copy);
  assert.deepEqual(JSON.parse(block.textContent), { active: 'Ocean', themes: { Ocean: { a: 1 } } });
  const odd = { textContent: JSON.stringify({ active: 'Gone', themes: { Sand: {} } }) };
  load(['keepActiveThemeOnly', 'copyThemeNames', 'isDarkColor'], { dataBlocks: { readable: () => true, read: () => JSON.parse(odd.textContent) }, hasOwn: blocks.hasOwn }).keepActiveThemeOnly({ getElementById: () => odd });
  assert.deepEqual(Object.keys(JSON.parse(odd.textContent).themes), ['Sand']);
  const broken = { textContent: '{ not json' };
  load(['keepActiveThemeOnly', 'copyThemeNames', 'isDarkColor'], { dataBlocks: { readable: () => false, read: () => null }, hasOwn: blocks.hasOwn }).keepActiveThemeOnly({ getElementById: () => broken });
  assert.equal(broken.textContent, '{ not json');
});

test('packedTextsOf leaves interface script examples in slides alone', async () => {
  const { packedTextsOf } = load(['fileBlockAt', 'packedTextsOf'], { CompressionStream, Response, Blob, btoa });
  const fake = '<script id="deckUiTexts" type="application/json">{"a":1}</script>';
  const before = '<!-- read to END OF THE SLIDES --><xmp>' + fake + '</xmp><!-- ' + fake + ' --><!-- END OF THE SLIDES -->';
  const real = '<script type="application/json" id="deckUiTexts">{"real":true}</script>';
  const out = await packedTextsOf(before + real);
  assert.ok(out.startsWith(before));
  assert.match(out.slice(before.length), /^<script type="application\/x-gzip-base64"/);
  assert.equal(await packedTextsOf(out), out);
});

test('packedTextsOf: plain interface texts come back packed (gzip, base64) and unpack to the same text; packed or missing ones stay', async () => {
  const { packedTextsOf } = load(['fileBlockAt', 'packedTextsOf'], { CompressionStream, Response, Blob, btoa, Uint8Array, String });
  const text = '\n' + JSON.stringify({ 'a.b': 'Hello <there>'.replace(/</g, '\\u003c'), 'c': 'Één' }, null, 2) + '\n';
  const html = '<p>x</p><script type="application/json" id="deckUiTexts">' + text + '</script><p>y</p>';
  const packed = await packedTextsOf(html);
  const match = /<script type="application\/x-gzip-base64" id="deckUiTexts">([^<]*)<\/script>/.exec(packed);
  assert.ok(match && packed.startsWith('<p>x</p>') && packed.endsWith('<p>y</p>'));
  const bytes = Uint8Array.from(atob(match[1]), c => c.charCodeAt(0));
  assert.equal(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text(), text);
  assert.equal(await packedTextsOf(packed), packed);
  assert.equal(await packedTextsOf('<p>none</p>'), '<p>none</p>');
});
