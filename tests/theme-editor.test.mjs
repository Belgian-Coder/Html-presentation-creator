// The theme editor's colour maths and palettes (js/13-settings.js), and the first-paint colour of the file (shell/stage-start.html).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const isDarkColor = hex => { const v = parseInt(hex.slice(1), 16); return (0.299 * ((v >> 16) & 255) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255 < 0.5; };
const { hexToHsv, hsvToHex, hexContrast, paletteFrom, HARMONIES, FONT_PAIRINGS, fontPairingTokens } =
  load(['hexToRgb', 'rgbToHex', 'hexToHsv', 'hsvToHex', 'wcagContrast', 'hexContrast', 'readableOn', 'paletteFrom', 'HARMONIES', 'FONT_PAIRINGS', 'fontPairingTokens'], { clamp, isDarkColor });

test('hex and HSV go both ways', () => {
  for (const hex of ['#0b1a20', '#f4b63f', '#ffffff', '#000000', '#a99cf4', '#e3120b']) assert.equal(hsvToHex(...hexToHsv(hex)), hex);
});

test('contrast: black on white is 21', () => assert.ok(Math.abs(hexContrast('#000000', '#ffffff') - 21) < 0.01));

test('every palette keeps the text readable, for any accent, dark and light', () => {
  for (const accent of ['#f4b63f', '#0000ff', '#ffff00', '#808080', '#ffffff', '#e3120b', '#00ff99']) {
    for (const dark of [true, false]) {
      for (const [, steps] of HARMONIES) {
        const colors = paletteFrom(accent, steps, dark), on = (token, back, ratio) => assert.ok(hexContrast(colors[token], colors[back]) >= ratio, `${accent} ${dark} ${token} on ${back}`);
        ['--color-text', '--color-text-muted', '--color-teal', '--color-rose', '--color-violet', '--color-accent-text'].forEach(token => { on(token, '--color-background', 4.5); on(token, '--color-surface', 4.5); });
        on('--color-accent', '--color-background', 3);
        assert.equal(isDarkColor(colors['--color-background']), dark);
      }
    }
  }
});

test('a font pairing sets every font and title token with safe values', () => {
  for (const pairing of FONT_PAIRINGS) {
    const tokens = fontPairingTokens(pairing);
    for (const token of Object.keys(tokens)) assert.ok(token.startsWith('--font-') ? /^[\w\s"',.-]+$/.test(tokens[token]) : /^-?\d*\.?\d+(em|%)?$/.test(tokens[token]), token + ' ' + tokens[token]);
  }
});

test('the first paint colour written in the file is the active theme background', () => {
  const themes = JSON.parse(/<script type="application\/json" id="deckThemes">([\s\S]*?)<\/script>/.exec(readFileSync('src/data/themes.html', 'utf8'))[1]);
  const backdrop = /data-backdrop="(#[0-9a-f]{6})"/.exec(readFileSync('src/shell/stage-start.html', 'utf8'))[1];
  assert.equal(backdrop, themes.themes[themes.active]['--color-background']);
});
