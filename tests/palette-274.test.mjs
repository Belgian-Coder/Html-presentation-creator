// Every theme's four chart colours stay apart for deuteranopia (closest pair at least 16 in CIE76 on simulated colours).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { closestPair } from './palette-274.lib.mjs';

const html = fs.readFileSync(new URL('../src/data/themes.html', import.meta.url), 'utf8');
const themes = JSON.parse(html.match(/id="deckThemes">([\s\S]*?)<\/script>/)[1]).themes;

for (const [name, theme] of Object.entries(themes)) {
  test('chart colours of ' + name + ' differ under deuteranopia', () => {
    const p = closestPair(theme);
    assert.ok(p.d >= 16, name + ': ' + p.a + ' and ' + p.b + ' differ by only ' + p.d.toFixed(1));
  });
}
