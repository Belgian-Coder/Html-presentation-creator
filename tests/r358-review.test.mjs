// Round 358: the release review's findings about files from another person, private comments and Set up OBS.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { noTags, foreignCss, childKind } = load(['noTags', 'foreignCss', 'childKind'], { editorCode: { safeInStyle: text => text } });
const asks = css => /evil|track/.test(foreignCss(css));

test('no spelling of image-set or url asks the internet for something', () => {
  for (const css of ['a: image-set("data:image/png;base64,AA" 1x, "https://evil/t.png" 1x)', 'a: image-set("https://evil/a;b.png" 1x)', 'a: image-set("/track.png" 1x)',
    'a: -webkit-image-set("track.png" 1x)', 'a: image-set("https://evil/t.png" 1x', 'a: url("https://evil/t.png"', 'a: url(https://evil/t.png']) assert.equal(asks(css), false, css + ' -> ' + foreignCss(css));
  for (const css of ['a: image-set(linear-gradient(rgb(0 0 0), red) 9x, "https://evil/t.png" 1x)', 'a: image-set(/*)*/"https://evil/t.png" 1x)', 'a: image-set(/*\'data:*/"https://evil/t.png" 1x)',
    '--x: "https://evil/t.png"; b: image-set(var(--x) 1x)']) assert.doesNotMatch(foreignCss(css), /image-set/, css);
  for (const css of ['--x: éurl(#a")"); b: image-set("https://evil/t.png" 1x)', '--a: \\"; b: im\\61ge-set("https://evil/x.png" 1x)',
    '--a: \\/*; b: im\\61ge-set("https://evil/x.png" 1x)', 'b: image\\-set("https://evil/x.png" 1x)']) {
    assert.doesNotMatch(foreignCss(css), /set\("https/, css + ' -> ' + foreignCss(css));
  }
  const plain = 'a: image-set(linear-gradient(rgb(0 0 0), red) 1x); b: red';
  assert.equal(foreignCss(plain), plain);
  const own = 'a: image-set("data:image/png;base64,AA" type("image/png") 1x, url(data:image/png;base64,BB) 2x)';
  assert.equal(foreignCss(own), own);
});

test('an escaped < keeps its meaning, and unclosed openers stay quick', () => {
  assert.equal(noTags('a { content: "\\<b>" }'), 'a { content: "\\3c b>" }');
  assert.equal(noTags('a { content: "\\\\<b>" }'), 'a { content: "\\\\\\3c b>" }');
  assert.equal(noTags('a { content: "x\r@media (400px<width) {}'), 'a { content: "x\r@media (400px< width) {}');
  assert.equal(noTags('a { --x: url(a; } @media (400px<width) {}'), 'a { --x: url(a; } @media (400px< width) {}');
  const started = Date.now();
  noTags('/*'.repeat(100000));
  noTags('url(a'.repeat(60000));
  assert.ok(Date.now() - started < 2000);
});

test('only SVG and MathML places of their own hold HTML', () => {
  const kind = (localName, namespaceURI, encoding = null) => childKind({ localName, namespaceURI, getAttribute: () => encoding });
  const svg = 'http://www.w3.org/2000/svg', math = 'http://www.w3.org/1998/Math/MathML', html = 'http://www.w3.org/1999/xhtml';
  assert.deepEqual([kind('mi', svg), kind('title', math), kind('annotation-xml', math)], [svg, math, math]);
  assert.equal(kind('annotation-xml', math, 'Text/HTML'), html);
});

test('long escapes stay quick, a removed image-set joins nothing, and an escape before CRLF is read', () => {
  const at = Date.now();
  foreignCss('a:' + '\\aaaaaa'.repeat(40) + '\\61'.repeat(40));
  assert.ok(Date.now() - at < 1000);
  assert.doesNotMatch(foreignCss('a:image-set("//a")url(data:");x:");b:image-set(\'//evil.example/x.png\' 1x);y:"'), /noneurl/);   // (the word stays apart, so url( is read as an address and what follows stays one text)
  assert.equal(asks('b: u\\72\r\nl(https://evil/t.png)'), false);
});
