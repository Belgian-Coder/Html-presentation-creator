// The presenter area's small helpers: words on colour fills (js/13-themes.js), the cue sheet's rows (js/10-speakers-cues.js),
// the next slide of a show that plays by itself (js/16-booth-captions.js) and the fonts a shared copy keeps (js/13-copy-policy.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { inkOnFills } = load(['clamp', 'hexToRgb', 'wcagContrast', 'hexContrast', 'inkOnFills']);

test('words on a fill: the text or the page colour that reads better, else black or white', () => {
  const dark = { '--color-text': '#f2f5f7', '--color-background': '#0b1a20', '--color-accent': '#f4b63f', '--color-teal': '#0b1a20', '--color-violet': '#808080', '--color-rose': '#ffffff' };
  const tokens = plain(inkOnFills(dark));
  assert.equal(tokens['--ink-on-accent'], '#0b1a20');   // the dark page colour reads on amber
  assert.equal(tokens['--paper-on-accent'], '#f2f5f7');
  assert.equal(tokens['--ink-on-teal'], '#f2f5f7');     // light text on a dark fill
  assert.equal(tokens['--ink-on-rose'], '#0b1a20');
  assert.equal(tokens['--ink-on-violet'], '#000000');   // mid grey: neither reaches 4.5:1, so black
  assert.equal(tokens['--paper-on-violet'], '#ffffff');
  assert.equal(Object.keys(tokens).length, 8);
});

test('cue rows: numbers, words and the running time per slide', () => {
  const { cueRowsOf } = load(['cueRowsOf'], { productionCues: { of: scene => ['cue ' + scene.name] } });
  const source = { number: (scene, at) => String(at + 1), title: scene => scene.name.toUpperCase(), speaker: () => '', seconds: scene => scene.seconds,
    clicks: () => [], notes: () => '', by: done => 'by ' + done };
  const rows = plain(cueRowsOf([{ name: 'a', seconds: 30 }, { name: 'b', seconds: 45 }], source));
  assert.deepEqual(rows.map(row => [row.number, row.title, row.doneAt, row.by, row.cues[0]]), [['1', 'A', 30, 'by 30', 'cue a'], ['2', 'B', 75, 'by 75', 'cue b']]);
});

test('step cues: one per click of the slide; round 303: read whole (the click item\'s words are not cut at 40 characters on a cue sheet), and cut again after', () => {
  const revealStepsBehaviour = { labelWhole: false };
  const { stepCues } = load(['stepCues'], { stepsOf: () => 3, revealStepsBehaviour });
  assert.deepEqual(plain(stepCues('s', (scene, step) => scene + step + (revealStepsBehaviour.labelWhole ? '' : ' cut'))), ['s1', 's2', 's3']);
  assert.equal(revealStepsBehaviour.labelWhole, false);
  assert.throws(() => stepCues('s', () => { throw new Error('broken'); }));
  assert.equal(revealStepsBehaviour.labelWhole, false, 'a failing cue leaves the live labels cut');
});

test('a show that plays by itself skips break slides and ends with -1', () => {
  const slide = isBreak => ({ querySelector: () => (isBreak ? {} : null) });
  const scenes = [slide(false), slide(true), slide(true), slide(false), slide(true)];
  const { nextPlayedIndex } = load(['isBreakSlide', 'nextPlayedIndex'], { scenes, nextSlideIndex: index => (index + 1 < scenes.length ? index + 1 : -1) });
  assert.equal(nextPlayedIndex(0), 3);
  assert.equal(nextPlayedIndex(3), -1);
});

test('a shared copy keeps only the fonts the theme or its slides name', () => {
  const css = "@font-face { font-family: 'Inter'; src: url(a); }\n@font-face { font-family: 'Lora'; src: url(b); }\n@font-face { font-family: 'Unused'; src: url(c); }\n@font-face { src: url(d); }\n.x { color: red; }";
  const theme = { getPropertyValue: token => (token === '--font-body' ? "'Inter', sans-serif" : '') };
  const copy = { getElementById: id => (id === 'deck' ? { outerHTML: '<div id="deck"><p style="font-family: \'Lora\'">x</p></div>' } : null) };
  const { usedFontFaces } = load(['usedFontFaces', 'fontNamesIn'], { getComputedStyle: () => theme, root: {} });
  const kept = usedFontFaces(css, copy);
  assert.match(kept, /'Inter'/);
  assert.match(kept, /'Lora'/);
  assert.doesNotMatch(kept, /Unused/);
  assert.match(kept, /url\(d\)/);   // a rule without a family stays
  // the numbers font and the fonts of a kept theme stay too (Settings can switch to that theme)
  const css2 = "@font-face { font-family: 'Newsreader'; src: url(n); }\n@font-face { font-family: 'Fraunces'; src: url(f); }\n@font-face { font-family: 'Unused'; src: url(u); }";
  const themed = { getPropertyValue: token => (token === '--font-numbers' ? '"Newsreader", serif' : '') };
  const copy2 = { getElementById: id => (id === 'deckThemes' ? { outerHTML: '<script id="deckThemes">{"A":{"--font-display":"\\"Fraunces\\", serif"}}</script>' } : null) };
  const kept2 = load(['usedFontFaces', 'fontNamesIn'], { getComputedStyle: () => themed, root: {} }).usedFontFaces(css2, copy2);
  assert.match(kept2, /Newsreader/);
  assert.match(kept2, /Fraunces/);
  assert.doesNotMatch(kept2, /Unused/);
  // custom CSS fonts stay too, both from copy and when passed as the held original CSS
  const css3 = "@font-face { font-family: 'Literata'; src: url(l); }\n@font-face { font-family: 'Unused'; src: url(u); }";
  const copy3 = { getElementById: id => (id === 'deckCustomCss' ? { outerHTML: '<style id="deckCustomCss">.x { font-family: "Literata", serif; }</style>' } : null) };
  const kept3 = load(['usedFontFaces', 'fontNamesIn'], { getComputedStyle: () => ({ getPropertyValue: () => '' }), root: {} }).usedFontFaces(css3, copy3);
  assert.match(kept3, /Literata/);
  assert.doesNotMatch(kept3, /Unused/);
  const copy4 = { getElementById: id => (id === 'deckCustomCss' ? { outerHTML: '<style id="deckCustomCss">@@deck-part&marker@@</style>' } : null) };
  const kept4 = load(['usedFontFaces', 'fontNamesIn'], { getComputedStyle: () => ({ getPropertyValue: () => '' }), root: {} }).usedFontFaces(css3, copy4, '.x { font-family: "Literata", serif; }');
  assert.match(kept4, /Literata/);
  assert.doesNotMatch(kept4, /Unused/);
  assert.match(kept, /\.x \{ color: red; \}/);
});

test('clicks badge: the click steps still to come, "Next slide" when none, nothing on the last slide', () => {
  const { stepsLeft, clicksBadgeOf } = load(['stepsLeft', 'clicksBadgeOf'], { stepsOf: scene => scene.steps, currentScene: () => ({ steps: 1 }), state: { step: 0 } });
  assert.equal(stepsLeft(), 1);   // a slide with one click, before it: 1 click left (not 2)
  assert.deepEqual(plain(clicksBadgeOf(1, false)), { hidden: false, key: 'presenter.clicksLeftOne' });
  assert.deepEqual(plain(clicksBadgeOf(3, true)), { hidden: false, key: 'presenter.clicksLeftMany' });
  assert.deepEqual(plain(clicksBadgeOf(0, false)), { hidden: false, key: 'presenter.clicksNextSlide' });
  assert.deepEqual(plain(clicksBadgeOf(0, true)), { hidden: true, key: 'presenter.clicksNextSlide' });
});
