// Unit tests of the brand kit (src/js/20h-brand-kit.js): the main colours of a logo, three readable themes from a brand,
// an Office theme read from theme1.xml, font fallbacks and the small zip reader.
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { load, plain } from './helpers.mjs';

const COLOR_SETTINGS = [
  { token: '--color-background' }, { token: '--color-surface', against: '--color-text', min: 4.5 }, { token: '--color-line' },
  { token: '--color-text', against: '--color-background', min: 4.5 }, { token: '--color-text-muted', against: '--color-background', min: 4.5 },
  { token: '--color-accent', against: '--color-background', min: 3 }, { token: '--color-teal', against: '--color-background', min: 4.5 },
  { token: '--color-rose', against: '--color-background', min: 4.5 }, { token: '--color-violet', against: '--color-background', min: 4.5 },
  { token: '--color-presenter-background', against: '--color-text', min: 4.5 },
];
const kit = load(['clamp', 'isHexColor', 'hexToRgb', 'rgbToHex', 'hexToHsv', 'hsvToHex', 'wcagContrast', 'hexContrast', 'readableOn', 'readableHex', 'readableFixes', 'paletteFrom', 'HARMONIES', 'isDarkColor',
  'brandColours', 'brandLookOf', 'brandNameOf', 'BRAND_NAME_SKIP', 'brandOfColours', 'brandThemes', 'officeThemeOf', 'brandOfOffice', 'brandFontFallback', 'brandFontStack', 'ZIP_TEXT_LIMIT', 'zipEntriesOf', 'zipEntryBytes', 'zipEntryText', 'officeThemePath'],
{ COLOR_SETTINGS, TextDecoder, TextEncoder, DataView, Uint8Array, Blob, Response, DecompressionStream });

/** RGBA pixels: `parts` [[r, g, b, a], count]. */
function pixels(parts) {
  const out = [];
  parts.forEach(([rgba, count]) => { for (let n = 0; n < count; n++) out.push(...rgba); });
  return new Uint8Array(out);
}

/** Every pair the theme check reads, at its minimum. */
function assertReadable(colors, label) {
  COLOR_SETTINGS.filter(row => row.against).forEach(({ token, against, min }) => {
    const ratio = kit.hexContrast(colors[token], colors[against]);
    assert.ok(ratio >= min - 0.01, label + ': ' + token + ' on ' + against + ' is ' + ratio.toFixed(2));
  });
  assert.ok(kit.hexContrast(colors['--color-accent-text'], colors['--color-surface']) >= 4.49, label + ': accent text on cards');
  Object.values(colors).forEach(value => assert.match(value, /^#[0-9a-f]{6}$/));
}

test('brandColours: a flat two-colour logo gives its two colours, biggest first; transparent pixels do not count', () => {
  const found = plain(kit.brandColours(pixels([[[230, 57, 70, 255], 300], [[29, 53, 87, 255], 100], [[0, 0, 0, 0], 500]]), 4));
  assert.deepEqual(found.map(colour => colour.hex), ['#e63946', '#1d3557']);
  assert.equal(found[0].share, 0.75);
});

test('brandColours: noise around a colour is joined into one, at most `count` colours', () => {
  const parts = [];
  for (let n = 0; n < 60; n++) parts.push([[200 + (n % 7), 40 + (n % 5), 60, 255], 3], [[20, 120 + (n % 9), 200, 255], 2], [[250, 250, 250, 255], 1], [[n * 4, 255 - n * 4, 100, 255], 1]);
  const found = plain(kit.brandColours(pixels(parts), 3));
  assert.equal(found.length, 3);
  assert.ok(kit.hexContrast(found[0].hex, '#cb2a3c') < 1.3, found[0].hex);
  assert.deepEqual(plain(kit.brandColours(pixels([[[0, 0, 0, 0], 10]]), 4)), []);
});

test('brandOfColours: the colourful colour leads; a very dark one is the ink, a near-white one the paper', () => {
  const brand = plain(kit.brandOfColours([{ hex: '#ffffff', share: .6 }, { hex: '#0a1f44', share: .25 }, { hex: '#f2a900', share: .15 }]));
  assert.equal(brand.accent, '#f2a900');
  assert.equal(brand.ink, '#0a1f44');
  assert.equal(brand.paper, '#ffffff');
  assert.equal(kit.brandOfColours([{ hex: '#222222', share: 1 }]).accent, '#222222');   // (a black logo: its black)
});

test('brandThemes: light, dark and bold pass every contrast rule, for bright, dark and grey brands', () => {
  [{ accent: '#e63946', others: ['#1d3557', '#a8dadc'] }, { accent: '#ffe600' }, { accent: '#0a1f44', ink: '#0a1f44' }, { accent: '#777777' }, { accent: '#00ff00', others: ['#ff00ff', '#00ffff', '#ffff00'], paper: '#fafaf0', night: '#101010' }]
    .forEach(brand => {
      const themes = plain(kit.brandThemes(brand));
      ['light', 'dark', 'bold'].forEach(kind => assertReadable(themes[kind], brand.accent + ' ' + kind));
      assert.ok(!kit.isDarkColor(themes.light['--color-background']) && kit.isDarkColor(themes.dark['--color-background']) && kit.isDarkColor(themes.bold['--color-background']));
    });
});

/** The eleven awkward logos of the round 191 review, and logos with a see-through background. */
const AWKWARD = {
  veryLight: [[[250, 250, 248, 255], 400], [[240, 244, 255, 255], 100]],
  veryDark: [[[5, 5, 8, 255], 400], [[20, 10, 30, 255], 100]],
  oneColour: [[[255, 221, 0, 255], 500]],
  oneWhite: [[[255, 255, 255, 255], 500]],
  oneBlack: [[[0, 0, 0, 255], 500]],
  transparentOnly: [[[0, 0, 0, 0], 500]],
  halfAlpha: [[[200, 0, 0, 100], 500], [[0, 0, 0, 0], 10]],
  grays: [[[128, 128, 128, 255], 300], [[200, 200, 200, 255], 200]],
  neonGreen: [[[57, 255, 20, 255], 300], [[255, 255, 255, 255], 300]],
  cyanMagenta: [[[0, 255, 255, 255], 200], [[255, 0, 255, 255], 200], [[255, 255, 0, 255], 200]],
  pastel: [[[255, 200, 220, 255], 300], [[200, 230, 255, 255], 300]],
  whiteOnClear: [[[255, 255, 255, 255], 120], [[255, 255, 255, 60], 40], [[0, 0, 0, 0], 340]],
  blackOnClear: [[[0, 0, 0, 255], 120], [[0, 0, 0, 0], 380]],
  yellowOnClear: [[[255, 221, 0, 255], 150], [[0, 0, 0, 0], 350]],
};
const AWKWARD_PICKS = { veryLight: 'light', veryDark: 'dark', oneColour: 'light', oneWhite: 'light', oneBlack: 'dark', transparentOnly: 'light', halfAlpha: 'light', grays: 'light', neonGreen: 'light', cyanMagenta: 'light', pastel: 'light',
  whiteOnClear: 'dark', blackOnClear: 'light', yellowOnClear: 'dark' };

test('awkward logos: the first theme, readable themes, and a neutral bold page for a grey, black or white logo', () => {
  Object.entries(AWKWARD).forEach(([label, parts]) => {
    const data = pixels(parts), colours = plain(kit.brandColours(data, 4));
    assert.equal(kit.brandLookOf(data, colours), AWKWARD_PICKS[label], label + ' first theme');
    const themes = plain(kit.brandThemes(kit.brandOfColours(colours)));
    ['light', 'dark', 'bold'].forEach(kind => assertReadable(themes[kind], label + ' ' + kind));
    const [, accentSaturation] = kit.hexToHsv(kit.brandOfColours(colours).accent), [, pageSaturation] = kit.hexToHsv(themes.bold['--color-background']);
    if (accentSaturation < .08) {
      assert.ok(pageSaturation < .08, label + ': a neutral bold page, not ' + themes.bold['--color-background']);
      assert.ok(kit.hexToHsv(themes.bold['--color-accent'])[1] >= .25, label + ': a colourful bold accent');
    }
  });
  assert.deepEqual(plain(kit.brandColours(pixels(AWKWARD.halfAlpha), 4)).map(colour => colour.hex), ['#c80000']);   // (a see-through logo still has its colour)
  assert.equal(kit.brandLookOf(new Uint8Array(0), []), 'light');
  const office = plain(kit.brandThemes({ accent: '#ffffff', others: ['#e97132'] }));
  assert.ok(kit.hexToHsv(office.bold['--color-background'])[1] < .08);
  assert.equal(kit.hexToHsv(office.bold['--color-accent'])[0] > 10 && kit.hexToHsv(office.bold['--color-accent'])[0] < 40, true);   // (the orange brand colour leads)
});

test('brandNameOf: words that describe the picture are no part of the name', () => {
  assert.equal(kit.brandNameOf('Text On'), '');
  assert.equal(kit.brandNameOf('Acme Text On Bg'), 'Acme');
  assert.equal(kit.brandNameOf('Datanova Horizontal Colour'), 'Datanova');
  assert.equal(kit.brandNameOf('Bank Of America'), 'Bank Of America');
  assert.equal(kit.brandNameOf(''), '');
});

const THEME_XML = `<?xml version="1.0"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office Theme"><a:themeElements><a:clrScheme name="Contoso">
<a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="0E2841"/></a:dk2><a:lt2><a:srgbClr val="E8E8E8"/></a:lt2>
<a:accent1><a:srgbClr val="156082"/></a:accent1><a:accent2><a:srgbClr val="E97132"/></a:accent2><a:accent3><a:srgbClr val="196B24"/></a:accent3><a:accent4><a:srgbClr val="0F9ED5"/></a:accent4>
<a:accent5><a:srgbClr val="A02B93"/></a:accent5><a:accent6><a:srgbClr val="4EA72E"/></a:accent6></a:clrScheme>
<a:fontScheme name="Office"><a:majorFont><a:latin typeface="Aptos Display" panose="020B0004020202020204"/><a:ea typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Aptos"/></a:minorFont></a:fontScheme></a:themeElements></a:theme>`;

test('officeThemeOf: the colour scheme (srgbClr and sysClr) and the heading and text fonts', () => {
  const theme = plain(kit.officeThemeOf(THEME_XML));
  assert.equal(theme.name, 'Contoso');
  assert.deepEqual(theme.colors, { dk1: '#000000', lt1: '#ffffff', dk2: '#0e2841', lt2: '#e8e8e8', accent1: '#156082', accent2: '#e97132', accent3: '#196b24', accent4: '#0f9ed5', accent5: '#a02b93', accent6: '#4ea72e' });
  assert.equal(theme.major, 'Aptos Display');
  assert.equal(theme.minor, 'Aptos');
  const brand = plain(kit.brandOfOffice(theme));
  assert.deepEqual(brand, { accent: '#156082', others: ['#e97132', '#196b24', '#0f9ed5'], ink: '#000000', paper: '#ffffff', night: '#0e2841' });
  assert.deepEqual(plain(kit.officeThemeOf('<x/>')), { name: '', colors: {}, major: '', minor: '' });
});

test('brandFontStack: the font itself when usable, else the closest built-in font, said by its name', () => {
  assert.deepEqual(plain(kit.brandFontStack('Calibri', true)), { stack: '"Calibri", "Instrument Sans", "Segoe UI", system-ui, sans-serif', fallback: '' });
  assert.deepEqual(plain(kit.brandFontStack('Cambria', false)), { stack: '"Newsreader", Georgia, "Times New Roman", serif', fallback: 'Newsreader' });
  assert.equal(kit.brandFontStack('Fraunces', true).stack.startsWith('"Fraunces"'), true);
  assert.equal(kit.brandFontFallback('Consolas')[0], 'JetBrains Mono');
  assert.equal(kit.brandFontFallback('Arial Narrow')[0], 'Archivo');
  assert.equal(kit.brandFontStack('Bad"Font', true).stack.includes('Bad'), false);
});

/** A zip of `files` ({ name: text }), the first stored, the others deflated. */
function makeZip(files) {
  const local = [], central = [];
  let offset = 0;
  Object.entries(files).forEach(([name, text], at) => {
    const raw = Buffer.from(text), data = at ? deflateRawSync(raw) : raw, nameBytes = Buffer.from(name);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(at ? 8 : 0, 8); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(raw.length, 22); head.writeUInt16LE(nameBytes.length, 26);
    local.push(head, nameBytes, data);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(at ? 8 : 0, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(raw.length, 24); entry.writeUInt16LE(nameBytes.length, 28); entry.writeUInt32LE(offset, 42);
    central.push(entry, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  });
  const directory = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10); end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...local, directory, end]));
}

test('zip reader: lists the files, reads a stored and a deflated one; not a zip gives nothing', async () => {
  const zip = makeZip({ '[Content_Types].xml': '<Types/>', 'ppt/theme/theme1.xml': THEME_XML });
  const names = kit.zipEntriesOf(zip).map(entry => entry.name);
  assert.deepEqual(plain(names), ['[Content_Types].xml', 'ppt/theme/theme1.xml']);
  assert.equal(await kit.zipEntryText(zip, '[Content_Types].xml'), '<Types/>');
  assert.equal(await kit.zipEntryText(zip, 'ppt/theme/theme1.xml'), THEME_XML);
  assert.equal(await kit.zipEntryText(zip, 'missing.xml'), null);
  assert.deepEqual(plain(kit.zipEntriesOf(new Uint8Array(40))), []);
  assert.equal(kit.officeThemePath(['theme/theme/theme1.xml', 'x']), 'theme/theme/theme1.xml');
  assert.equal(kit.officeThemePath(['ppt/theme/theme3.xml']), 'ppt/theme/theme3.xml');
  assert.equal(kit.officeThemePath(['a.xml']), '');
});
