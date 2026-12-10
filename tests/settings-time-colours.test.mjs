// Settings (round 172): the total line of the time plan against the talk length (js/10-timer.js), the Fix of colours that are hard to read and the panel's own readable colours (js/13-themes.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

const { planTotalText } = load(['formatMinutesSeconds', 'planTotalText']);
const colourMaths = ['clamp', 'isDarkColor', 'hexToRgb', 'rgbToHex', 'hexToHsv', 'hsvToHex', 'wcagContrast', 'hexContrast', 'readableOn', 'isHexColor', 'COLOR_SETTINGS', 'readableHex', 'readableFixes', 'tintHex', 'panelColors'];
const { hexContrast, readableFixes, tintHex, panelColors, COLOR_SETTINGS } = load(colourMaths);

test('the total: alone, over, to spare and exactly the talk length', () => {
  assert.deepEqual(plain(planTotalText(1435, 0)), ['settings.total', { time: '23:55' }]);
  assert.deepEqual(plain(planTotalText(1435, 20)), ['settings.totalOver', { time: '23:55', talk: '20:00', diff: '3:55' }]);
  assert.deepEqual(plain(planTotalText(1100, 20)), ['settings.totalLeft', { time: '18:20', talk: '20:00', diff: '1:40' }]);
  assert.equal(planTotalText(1200, 20)[0], 'settings.totalOf');
});

const good = { '--color-background': '#0b1a20', '--color-surface': '#14262e', '--color-line': '#2a4048', '--color-text': '#f2f5f7', '--color-text-muted': '#a8b8c0',
  '--color-accent': '#f4b63f', '--color-teal': '#4fd1c5', '--color-rose': '#ff8fa3', '--color-violet': '#b9a7ff', '--color-presenter-background': '#050d10' };

test('Fix changes nothing in readable colours', () => assert.deepEqual(plain(readableFixes(good)), {}));

test('Fix makes every colour readable against what it is read on, and only the bad ones change', () => {
  const bad = Object.assign({}, good, { '--color-text': '#1a2a30', '--color-text-muted': '#20323a', '--color-rose': '#3a1a20' });
  const fixes = readableFixes(bad), fixed = Object.assign({}, bad, fixes);
  assert.deepEqual(Object.keys(fixes).sort(), ['--color-rose', '--color-text', '--color-text-muted']);
  COLOR_SETTINGS.filter(row => row.against).forEach(({ token, against, min }) => assert.ok(hexContrast(fixed[token], fixed[against]) >= min, token));
});

test('the panel keeps readable theme colours and moves unreadable ones until they read on its cards', () => {
  assert.equal(panelColors(good, good['--color-accent'])['--panel-text'], good['--color-text']);
  const bad = Object.assign({}, good, { '--color-text': '#18282e', '--color-text-muted': '#14262e', '--color-accent': '#1a2a30' });
  const panel = panelColors(bad, bad['--color-accent']);
  assert.ok(hexContrast(panel['--panel-text'], bad['--color-surface']) >= 4.5);
  assert.ok(hexContrast(panel['--panel-text-muted'], bad['--color-surface']) >= 4.5);
  assert.ok(hexContrast(panel['--panel-accent'], bad['--color-surface']) >= 3);
  assert.ok(hexContrast(panel['--panel-accent-text'], bad['--color-surface']) >= 4.5);
});

test('every built-in theme: the panel text reads 4.5:1 on its cards AND on the tints the panel draws (a state pill, a hover, the current tab)', () => {
  const html = readFileSync(new URL('../src/data/themes.html', import.meta.url), 'utf8');
  const themes = JSON.parse(/<script type="application\/json" id="deckThemes">([\s\S]*?)<\/script>/.exec(html)[1]).themes;
  assert.equal(Object.keys(themes).length, 10);
  Object.entries(themes).forEach(([name, colours]) => {
    const panel = panelColors(colours, colours['--color-accent-text'] || colours['--color-accent']), surface = colours['--color-surface'];
    [0, .03, .07, .11].forEach(share => assert.ok(hexContrast(panel['--panel-text-muted'], tintHex(surface, colours['--color-text'], share)) >= 4.5, name + ' muted on ' + share));
    assert.ok(hexContrast(panel['--panel-accent-text'], tintHex(surface, colours['--color-accent'], .14)) >= 4.5, name + ' accent text on the current tab');
  });
});
