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

// ---- round 236 final review: 4K backgrounds, sharp screenshots, wide colours, animated AVIF, unreadable block masters ----

test('longSideLimit: a background or a picture that fills the slide is kept up to 3840 (a 4K screen)', () => {
  assert.equal(p.longSideLimit(1920, true), 3840);
  assert.equal(p.longSideLimit(0, true), 3840);
  assert.equal(p.longSideLimit(5000, true), 3840);
  assert.equal(p.longSideLimit(400, true), 800);
  assert.equal(p.longSideLimit(1920, false), 2560);
});

test('flatSize: a Retina screenshot (2880x1800) keeps its size; a bigger flat picture is divided by a whole number', () => {
  assert.deepEqual(plain(p.flatSize(2880, 1800, 2560)), { w: 2880, h: 1800, resized: false });
  assert.deepEqual(plain(p.flatSize(5120, 2880, 2560)), { w: 5120, h: 2880, resized: false });   // (exactly twice: kept)
  assert.deepEqual(plain(p.flatSize(6000, 3000, 2560)), { w: 2000, h: 1000, resized: true });   // (a third, not 0.43)
  assert.deepEqual(plain(p.flatSize(2000, 1000, 800)), { w: 667, h: 333, resized: true });   // (a logo shown small: a third)
  assert.deepEqual(plain(p.keptSize(2880, 1800, 2560, true)), { w: 2880, h: 1800, resized: false });
  assert.deepEqual(plain(p.keptSize(2880, 1800, 2560, false)), { w: 2560, h: 1600, resized: true });   // (a photo: the limit, as before)
});

test('plan: a wide-colour picture is left alone where this browser cannot draw Display P3', () => {
  const big = 500000;
  assert.equal(p.plan({ mime: 'image/jpeg', bytes: big, wide: true, p3: false }).action, 'skip');
  assert.equal(p.plan({ mime: 'image/jpeg', bytes: big, wide: true, p3: true }).action, 'encode');
  assert.equal(p.plan({ mime: 'image/jpeg', bytes: big, wide: false, p3: false }).action, 'encode');
});

/** An ICC profile's bytes: 128 header bytes (colour space at 16) and a description. */
const icc = (description, space = 'RGB ') => { const bytes = new Uint8Array(160); bytes.set(Buffer.from(space, 'latin1'), 16); bytes.set(Buffer.from(description, 'latin1'), 132); return bytes; };
const utf16 = text => Buffer.from(text, 'utf16le').swap16();
const be = (value, length = 4) => { const bytes = []; for (let k = length - 1; k >= 0; k--) bytes.push((value >>> (8 * k)) & 255); return bytes; };
const le32 = value => [value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255];
const ascii = text => [...Buffer.from(text, 'latin1')];

test('profileKind: sRGB (also in UTF-16) and grey profiles are sRGB; Display P3 and Adobe RGB are wide', () => {
  assert.equal(p.profileKind(icc('sRGB IEC61966-2.1')), 'srgb');
  assert.equal(p.profileKind(Uint8Array.from([...icc('x'), ...utf16('sRGB built-in')])), 'srgb');
  assert.equal(p.profileKind(icc('Display P3')), 'wide');
  assert.equal(p.profileKind(icc('Adobe RGB (1998)')), 'wide');
  assert.equal(p.profileKind(icc('Dot Gain 20%', 'GRAY')), 'srgb');
});

test('colourProfileOf reads JPEG, PNG, WebP and AVIF headers', () => {
  const jpeg = profile => { const body = [...ascii('ICC_PROFILE\0'), 1, 1, ...profile]; return Uint8Array.from([0xFF, 0xD8, 0xFF, 0xE0, 0, 4, 0, 0, 0xFF, 0xE2, ...be(body.length + 2, 2), ...body, 0xFF, 0xDA, 0, 2]); };
  assert.equal(p.colourProfileOf(jpeg(icc('Display P3')), 'image/jpeg'), 'wide');
  assert.equal(p.colourProfileOf(jpeg(icc('sRGB IEC61966-2.1')), 'image/jpeg'), 'srgb');
  assert.equal(p.colourProfileOf(Uint8Array.from([0xFF, 0xD8, 0xFF, 0xE0, 0, 4, 0, 0, 0xFF, 0xDA, 0, 2]), 'image/jpeg'), 'none');
  const chunk = (type, data) => [...be(data.length), ...ascii(type), ...data, 0, 0, 0, 0];
  const png = (...chunks) => Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...chunk('IHDR', new Array(13).fill(0)), ...chunks.flat(), ...chunk('IDAT', [1, 2]), ...chunk('IEND', [])]);
  assert.equal(p.colourProfileOf(png(chunk('iCCP', [...ascii('Display P3'), 0, 0, 120, 156])), 'image/png'), 'wide');
  assert.equal(p.colourProfileOf(png(chunk('iCCP', [...ascii('sRGB IEC61966-2.1'), 0, 0, 120])), 'image/png'), 'srgb');
  assert.equal(p.colourProfileOf(png(chunk('sRGB', [0])), 'image/png'), 'srgb');
  assert.equal(p.colourProfileOf(png(), 'image/png'), 'none');
  const riff = (...chunks) => { const body = [...ascii('WEBP'), ...chunks.flat()]; return Uint8Array.from([...ascii('RIFF'), ...le32(body.length), ...body]); };
  const webpChunk = (type, data) => [...ascii(type), ...le32(data.length), ...data, ...(data.length % 2 ? [0] : [])];
  assert.equal(p.colourProfileOf(riff(webpChunk('VP8X', new Array(10).fill(0)), webpChunk('ICCP', [...icc('Display P3')]), webpChunk('VP8 ', [1, 2, 3])), 'image/webp'), 'wide');
  assert.equal(p.colourProfileOf(riff(webpChunk('VP8 ', [1, 2, 3])), 'image/webp'), 'none');
  const box = (type, data) => [...be(data.length + 8), ...ascii(type), ...data];
  const avif = colr => Uint8Array.from([...box('ftyp', [...ascii('avif'), 0, 0, 0, 0, ...ascii('mif1')]), ...box('meta', [0, 0, 0, 0, ...box('iprp', box('ipco', colr))])]);
  assert.equal(p.colourProfileOf(avif(box('colr', [...ascii('nclx'), 0, 12, 0, 13, 0, 1, 128])), 'image/avif'), 'wide');   // (primaries 12: Display P3)
  assert.equal(p.colourProfileOf(avif(box('colr', [...ascii('nclx'), 0, 1, 0, 13, 0, 1, 128])), 'image/avif'), 'srgb');
  assert.equal(p.colourProfileOf(avif(box('colr', [...ascii('prof'), ...icc('Display P3')])), 'image/avif'), 'wide');
  assert.equal(p.colourProfileOf(avif([]), 'image/avif'), 'none');
});

test('mediaShrink.isAnimated: an AVIF with the brand "avis" (major or compatible) is animated, a still AVIF is not', () => {
  const { mediaShrink } = load(['mediaShrink'], {});
  const ftyp = (major, ...compatible) => { const data = [...ascii(major), 0, 0, 0, 0, ...compatible.flatMap(ascii)]; return Uint8Array.from([...be(data.length + 8), ...ascii('ftyp'), ...data, 0, 0, 0, 8, ...ascii('meta')]); };
  assert.equal(mediaShrink.isAnimated(ftyp('avis', 'avif', 'mif1', 'msf1'), 'image/avif'), true);
  assert.equal(mediaShrink.isAnimated(ftyp('avif', 'avif', 'mif1', 'avis'), 'image/avif'), true);
  assert.equal(mediaShrink.isAnimated(ftyp('avif', 'avif', 'mif1', 'miaf'), 'image/avif'), false);
  assert.equal(mediaShrink.isAnimated(Uint8Array.from([0, 0, 0, 8]), 'image/avif'), false);
});

test('fileShrink.listOf: when the block masters cannot be read no file is listed as unused (Save keeps them all too)', () => {
  const pic = 'data:image/jpeg;base64,' + 'A'.repeat(30000);
  const assets = { 'img/a.jpg': pic, 'img/master-only.png': pic + 'B' };
  const uses = new Map([['img/a.jpg', { unused: false }], ['img/master-only.png', { unused: true }]]);
  assert.deepEqual(plain(f.listOf({ assets, uses }, true)).map(item => [item.name, item.kind]), [['img/master-only.png', 'unused'], ['img/a.jpg', 'picture']]);
  assert.deepEqual(plain(f.listOf({ assets, uses }, false)).map(item => [item.name, item.kind]), [['img/a.jpg', 'picture']]);
});

// ---- round 237: the file's parts, slide-wide pictures kept up to 3840 px ----
const { parseDocument } = await import('./minidom.mjs');
const { fileShrink: g } = load(['fileShrink', 'editorOnlyParts', 'EDITOR_BLOCKS'], { ...stubs, pictureOptimiser: p, CSS: { escape: text => text }, CONFIG: { stage: { width: 1920 } },
  ui: (key, values) => key + ' ' + JSON.stringify(values), mediaInventory: { ...stubs.mediaInventory, megabytes: size => (size / 1000).toFixed(1) + ' kB' } });

test('fileShrink.partsOf: fonts, code (no data blocks), interface texts, pictures and video by their characters', () => {
  const model = parseDocument('<html><style>' + 'c'.repeat(100) + '</style><style id="deckFonts">' + 'f'.repeat(300) + '</style><script>' + 'j'.repeat(50) + '</script>' +
    '<script id="deckUiTexts">' + 't'.repeat(40) + '</script><script id="deckThemes">{}</script><script type="text/plain" id="deckCustomJs">' + 'u'.repeat(7) + '</script></html>');
  const assets = { 'img/a.png': 'data:image/png;base64,' + 'A'.repeat(78), 'img/v.mp4': 'data:video/mp4;base64,' + 'A'.repeat(178) };
  assert.deepEqual(plain(g.partsOf(model, assets)), { fonts: 300, code: 157, editor: 0, texts: 40, pictures: 100, media: 200 });
});

test('fileShrink.partsOf and droppedOf: a file nothing uses (Save leaves it out) is not part of the file, so the parts never add up to more than the total', () => {
  const model = parseDocument('<html><script id="deckUiTexts">' + 't'.repeat(40) + '</script></html>');
  const pic = 'data:image/png;base64,' + 'A'.repeat(78);
  const assets = { 'img/used.png': pic, 'img/old.png': pic, 'img/master.png': pic };
  const uses = new Map([['img/used.png', { unused: false }], ['img/old.png', { unused: true }]]);
  const dropped = g.droppedOf({ assets, uses }, true);
  assert.deepEqual([...dropped].sort(), ['img/master.png', 'img/old.png']);   // (no use at all counts as unused)
  assert.equal(g.partsOf(model, assets, dropped).pictures, 100);
  assert.equal(g.partsOf(model, assets).pictures, 300);
  assert.equal(g.droppedOf({ assets, uses }, false).size, 0);
});

test('fileShrink.partsText: the size when saved and the rest (never below 0); "…" while the size is worked out', () => {
  const parts = { fonts: 1000, code: 2000, editor: 0, texts: 500, pictures: 3000, media: 0 };
  const known = JSON.parse(g.partsText(parts, 9000).replace(/^shrinkFile\.parts /, ''));
  assert.deepEqual(known, { total: '9.0 kB', fonts: '1.0 kB', code: '2.0 kB', editor: '0.0 kB', texts: '0.5 kB', pictures: '3.0 kB', media: '0.0 kB', rest: '2.5 kB' });
  assert.equal(JSON.parse(g.partsText(parts, null).replace(/^shrinkFile\.parts /, '')).rest, '…');
  assert.equal(JSON.parse(g.partsText(parts, 100).replace(/^shrinkFile\.parts /, '')).rest, '0.0 kB');
});

test('fileShrink.fills: a background, a bleed or full frame and a picture 90% of the slide wide keep 3840 px; a half-wide picture does not', () => {
  const model = parseDocument('<div id="stage"><section class="scene" data-asset-background="img/bg.jpg"><div class="image-frame is-bleed"><img data-asset="img/bleed.jpg"></div>' +
    '<div class="image-frame" style="width: 95%"><img data-asset="img/wide.jpg"></div><div class="image-frame" style="width: 50%"><img data-asset="img/half.jpg"></div>' +
    '<img data-asset="img/px.jpg" style="width: 1800px"><img data-asset="img/small.jpg" style="width: 400px"></section></div>');
  assert.deepEqual(['img/bg.jpg', 'img/bleed.jpg', 'img/wide.jpg', 'img/half.jpg', 'img/px.jpg', 'img/small.jpg', 'img/none.jpg'].map(name => g.fills(model, name)), [true, true, true, false, true, false, false]);
});
