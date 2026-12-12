// Unit tests of pictureOptimiser (src/js/17-editor-picture-optimise.js): the size and format choice, the "keep the original unless the new file is smaller" rule, SVG cleaning; and fileShrink's list and totals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const stubs = { TextDecoder, TextEncoder, atob, btoa, Uint8Array, Set, mediaShrink: { mimeOf: u => ((/^data:(image\/[a-z0-9.+-]+)/i.exec(u) || [])[1] || '') }, mediaInventory: { kindOf: u => { const m = /^data:([a-z]+)\/([a-z0-9.+-]+)/i.exec(String(u)) || []; return { kind: m[1] || 'other', format: (m[2] || '').toUpperCase() }; }, isUnused: use => !!use.unused } };
const { pictureOptimiser: p } = load(['pictureOptimiser'], stubs);

test('longSideLimit: twice the display size, never over 2560, 2560 when unknown', () => {
  assert.equal(p.longSideLimit(400), 800);
  assert.equal(p.longSideLimit(1600), 2560);
  assert.equal(p.longSideLimit(3000), 2560);
  assert.equal(p.longSideLimit(0), 2560);
});

test('targetSize: shrinks to the limit on the long side, keeps the ratio, never enlarges', () => {
  assert.deepEqual(plain(p.targetSize(5120, 2880, 2560)), { w: 2560, h: 1440, resized: true });
  assert.deepEqual(plain(p.targetSize(3000, 4000, 2560)), { w: 1920, h: 2560, resized: true });
  assert.deepEqual(plain(p.targetSize(800, 600, 2560)), { w: 800, h: 600, resized: false });
  assert.deepEqual(plain(p.targetSize(2560, 100, 2560)), { w: 2560, h: 100, resized: false });
  assert.equal(p.targetSize(10000, 1, 100).h, 1);
});

/** RGBA bytes: `count` pixels, colour from `colour(i)`, alpha 255 unless `alpha(i)` says otherwise. */
const pixels = (count, colour, alpha = () => 255) => { const data = new Uint8ClampedArray(count * 4); for (let i = 0; i < count; i++) { const c = colour(i); data[i * 4] = c[0]; data[i * 4 + 1] = c[1]; data[i * 4 + 2] = c[2]; data[i * 4 + 3] = alpha(i); } return data; };

test('hasAlphaIn finds one see-through pixel', () => {
  assert.equal(p.hasAlphaIn(pixels(1000, () => [1, 2, 3])), false);
  assert.equal(p.hasAlphaIn(pixels(1000, () => [1, 2, 3], i => (i === 777 ? 254 : 255))), true);
});

test('isFlat: a logo or screenshot is flat, a photo (many colours) is not', () => {
  assert.equal(p.isFlat(pixels(40000, i => (i % 50 < 25 ? [255, 255, 255] : [20, 80, 160]))), true);
  assert.equal(p.isFlat(pixels(40000, i => [(i * 7) % 256, (i * 13 + i / 256) % 256, (i * 29 + i / 100) % 256])), false);
  assert.equal(p.isFlat(new Uint8ClampedArray(0)), true);
});

test('plan: a photo is WebP (and AVIF when written), see-through or flat stays PNG with a lossless WebP to compare, GIF and animated stay', () => {
  const big = 500000;
  assert.deepEqual(plain(p.plan({ mime: 'image/jpeg', bytes: big, avif: false }).candidates), [{ type: 'image/webp', quality: 0.85 }]);
  assert.deepEqual(plain(p.plan({ mime: 'image/jpeg', bytes: big, avif: true }).candidates.map(c => c.type)), ['image/webp', 'image/avif']);
  assert.deepEqual(plain(p.plan({ mime: 'image/png', bytes: big, alpha: true, avif: true }).candidates.map(c => c.type)), ['image/png', 'image/webp']);
  assert.deepEqual(plain(p.plan({ mime: 'image/png', bytes: big, flat: true }).candidates.map(c => c.type)), ['image/png', 'image/webp']);
  assert.equal(p.plan({ mime: 'image/gif', bytes: big }).action, 'skip');
  assert.equal(p.plan({ mime: 'image/png', bytes: big, animated: true }).action, 'skip');
  assert.equal(p.plan({ mime: 'image/png', bytes: 100 }).action, 'skip');
  assert.equal(p.plan({ mime: 'image/svg+xml', bytes: 100 }).action, 'svg');
});

test('smallest: the new file only when it is smaller than the original; otherwise null (the original stays)', () => {
  assert.equal(p.smallest(1000, [{ type: 'image/webp', size: 1000 }]), null);
  assert.equal(p.smallest(1000, [{ type: 'image/webp', size: 1500 }, { type: 'image/png', size: 1200 }]), null);
  assert.equal(p.smallest(1000, []), null);
  assert.equal(p.smallest(1000, [{ type: 'image/webp', size: 0 }]), null);
  assert.equal(p.smallest(1000, [{ type: 'image/png', size: 900 }, { type: 'image/webp', size: 400 }, { type: 'image/avif', size: 600 }]).type, 'image/webp');
});

test('svgCleaned removes the XML line, comments, metadata and editor leftovers, and keeps the drawing', () => {
  const svg = '<?xml version="1.0"?>\n<!-- made by hand -->\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="x" inkscape:version="1.0" viewBox="0 0 10 10">' +
    '<sodipodi:namedview id="base" pagecolor="#fff"/><metadata><rdf:RDF>x</rdf:RDF></metadata><title>Logo</title><path d="M0 0h10v10z" inkscape:label="a"/></svg>\n';
  const out = p.svgCleaned(svg);
  assert.equal(out, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>Logo</title><path d="M0 0h10v10z"/></svg>');
  const withScript = '<svg><!-- c --><script>1</script></svg>';
  assert.equal(p.svgCleaned(withScript), withScript);
});

test('svgDataUrl cleans base64 and text SVGs, and returns the same string when nothing gets smaller', () => {
  const text = '<svg xmlns="http://www.w3.org/2000/svg"><!-- a long comment that goes away --><rect width="4" height="4"/></svg>';
  const b64 = 'data:image/svg+xml;base64,' + Buffer.from(text).toString('base64');
  const cleaned = p.svgDataUrl(b64);
  assert.ok(cleaned.length < b64.length);
  assert.equal(Buffer.from(cleaned.split(',')[1], 'base64').toString(), '<svg xmlns="http://www.w3.org/2000/svg"><rect width="4" height="4"/></svg>');
  const plainUrl = 'data:image/svg+xml,' + encodeURIComponent(text);
  assert.ok(p.svgDataUrl(plainUrl).length < plainUrl.length);
  const clean = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64');
  assert.equal(p.svgDataUrl(clean), clean);
  assert.equal(p.svgDataUrl('data:image/svg+xml;base64,%%%'), 'data:image/svg+xml;base64,%%%');
});

const { fileShrink: f } = load(['fileShrink'], { ...stubs, pictureOptimiser: p });

test('fileShrink.listOf: pictures in use, unused files and video are listed, tiny pictures and captions are not', () => {
  const pic = 'data:image/jpeg;base64,' + 'A'.repeat(30000), small = 'data:image/png;base64,' + 'A'.repeat(500);
  const assets = { 'img/a.jpg': pic, 'img/tiny.png': small, 'img/old.png': pic + 'B', 'img/clip.mp4': 'data:video/mp4;base64,' + 'A'.repeat(90000), 'img/c.vtt': 'data:text/vtt;base64,AAAA', 'img/gif.gif': 'data:image/gif;base64,' + 'A'.repeat(40000), 'img/logo.svg': 'data:image/svg+xml;base64,' + 'A'.repeat(5000) };
  const uses = new Map(Object.keys(assets).map(name => [name, { unused: name === 'img/old.png' }]));
  const list = plain(f.listOf({ assets, uses }));
  assert.deepEqual(list.map(item => [item.name, item.kind]), [['img/clip.mp4', 'media'], ['img/old.png', 'unused'], ['img/a.jpg', 'picture'], ['img/logo.svg', 'picture']]);   // (biggest first)
  assert.ok(!list.some(item => ['img/tiny.png', 'img/c.vtt', 'img/gif.gif'].includes(item.name)));
});

test('fileShrink.totals: unused files count in full, pictures by their new size, video not at all, waiting pictures counted', () => {
  const items = [{ name: 'a', kind: 'picture', size: 1000 }, { name: 'b', kind: 'picture', size: 800 }, { name: 'c', kind: 'picture', size: 500 }, { name: 'd', kind: 'unused', size: 300 }, { name: 'e', kind: 'media', size: 9000 }];
  const results = new Map([['a', { after: 'x'.repeat(400) }], ['b', { stays: true }]]);
  assert.deepEqual(plain(f.totals(items, results)), { before: 1300, after: 400, count: 2, waiting: 1 });
});
