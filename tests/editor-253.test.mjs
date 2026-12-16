// Round 253 editor: the docks of a laptop window (a thin slide list from 1100 px), what smart placement counts as a solid box (paintsBox, cssAlpha),
// the notes row's first height, the + between slides (its gaps, the gap near the pointer, its name, the layout of the slide above), and the undo words.
// node --test tests/editor-253.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const { defaultDocks } = load(['defaultDocks']);
const { cssAlpha, paintsBox } = load(['cssAlpha', 'paintsBox']);
const { notesPaneDefaultHeight } = load(['notesPaneDefaultHeight'], { clamp });
const { slideGapsOf, slideGapNear, slideGapLabel, layoutNameFor } = load(['slideGapsOf', 'slideGapNear', 'slideGapLabel', 'layoutNameFor']);
const { stepMessageText } = load(['stepMessageText']);

test('E1: the slide list is pinned from 1100 px; the settings from 1100 px (round 254: thin or wide is chosen by the slide it leaves, tests/editor-254.test.mjs)', () => {
  assert.deepEqual(plain(defaultDocks(1099)), { left: false, right: false });
  assert.deepEqual(plain(defaultDocks(1100)), { left: true, right: true });
  assert.deepEqual(plain(defaultDocks(1366)), { left: true, right: true });
  assert.deepEqual(plain(defaultDocks(1600)), { left: true, right: true });
});

test('E2: cssAlpha reads the opacity of computed colours', () => {
  assert.equal(cssAlpha('transparent'), 0);
  assert.equal(cssAlpha('rgba(0, 0, 0, 0)'), 0);
  assert.equal(cssAlpha('rgba(10, 20, 30, 0.5)'), 0.5);
  assert.equal(cssAlpha('rgb(10, 20, 30)'), 1);
  assert.equal(cssAlpha('color(srgb 1 0.5 0 / 0.08)'), 0.08);
  assert.equal(cssAlpha('oklab(0.5 0.1 0.1 / 40%)'), 0.4);
  assert.equal(cssAlpha(''), 0);
});

test('E2: a card with a background, a shadow or a frame is a solid box; a rule line, an inline mark or nothing painted is not', () => {
  const none = { display: 'block', visibility: 'visible', backgroundImage: 'none', backgroundColor: 'rgba(0, 0, 0, 0)', boxShadow: 'none',
    borderTopWidth: '0px', borderRightWidth: '0px', borderBottomWidth: '0px', borderLeftWidth: '0px', borderTopStyle: 'none', borderRightStyle: 'none', borderBottomStyle: 'none', borderLeftStyle: 'none',
    borderTopColor: 'rgb(0, 0, 0)', borderRightColor: 'rgb(0, 0, 0)', borderBottomColor: 'rgb(0, 0, 0)', borderLeftColor: 'rgb(0, 0, 0)' };
  const frame = sides => Object.fromEntries(sides.flatMap(side => [['border' + side + 'Width', '1px'], ['border' + side + 'Style', 'solid'], ['border' + side + 'Color', 'rgb(200, 200, 200)']]));
  assert.equal(paintsBox(none), false);
  assert.equal(paintsBox({ ...none, backgroundColor: 'color(srgb 1 1 1 / 0.06)' }), true);
  assert.equal(paintsBox({ ...none, backgroundColor: 'color(srgb 1 1 1 / 0.03)' }), false, 'a faint tint is no box');
  assert.equal(paintsBox({ ...none, boxShadow: 'rgba(0, 0, 0, 0.3) 0px 4px 12px 0px' }), true);
  assert.equal(paintsBox({ ...none, backgroundImage: 'linear-gradient(red, blue)' }), true);
  assert.equal(paintsBox({ ...none, ...frame(['Top', 'Right', 'Bottom', 'Left']) }), true);
  assert.equal(paintsBox({ ...none, ...frame(['Top', 'Right', 'Bottom']) }), true);
  assert.equal(paintsBox({ ...none, ...frame(['Bottom']) }), false, 'one rule line is no box');
  assert.equal(paintsBox({ ...none, display: 'inline', backgroundColor: 'rgb(255, 255, 0)' }), false, 'an inline mark is no box');
  assert.equal(paintsBox(null), false);
});

test('E6: the notes row starts at 18% of the window, from 120 to 240 px', () => {
  assert.equal(notesPaneDefaultHeight(600), 120);
  assert.equal(notesPaneDefaultHeight(720), 130);
  assert.equal(notesPaneDefaultHeight(1080), 194);
  assert.equal(notesPaneDefaultHeight(1600), 240);
});

test('E4 and E10: the undo words name the slide after a comma, never in brackets', () => {
  assert.equal(stepMessageText({ label: 'Typing', where: 'slide 26', children: ['<a>'] }, ['<b>'], 'Change'), 'Typing, slide 26');
  const texts = read('src/data/ui-texts.html');
  assert.match(texts, /"editor\.undid": "Undone: \{what\}\. Ctrl\+Y redoes it\."/);
  assert.match(texts, /"editor\.historyDeleteSlides": "Delete \{count\} slides"/);
  assert.doesNotMatch(texts, /Key moment moment/);
  const slides = read('src/js/17-editor-slides-add.js');
  assert.match(slides, /ui\('editor\.historyDeleteSlides', \{ count: going\.length \}\)/);
  assert.match(slides, /ui\('editor\.historyDuplicateSlides', \{ count: sources\.length \}\)/);
});

test('E5: one name per slide action in the menus, the buttons, the tooltips and the slide\'s menu', () => {
  const texts = JSON.parse(read('src/data/ui-texts.html').match(/<script[^>]*id="deckUiTexts"[^>]*>([\s\S]*?)<\/script>/)[1]);
  assert.equal(texts['menu.rowAddSlide'], 'New slide');
  assert.equal(texts['cmd.addSlide'], 'New slide');
  assert.equal(texts['editor.addSlideNew'], 'New slide');
  assert.equal(texts['menu.rowLayout'], 'Change layout…');
  assert.equal(texts['cmd.changeLayout'], 'Change layout…');
  assert.equal(texts['editor.changeLayout'], 'Change layout…');
  for (const key of ['menu.rowSkip', 'editor.slideSkip', 'editor.menuSkipSlide', 'cmd.slideSkip']) assert.equal(texts[key], 'Hide slide', key);
  for (const key of ['menu.rowUp', 'editor.slideUp', 'cmd.slideUp']) assert.equal(texts[key], 'Move up', key);
  for (const key of ['menu.rowDown', 'editor.slideDown', 'cmd.slideDown']) assert.equal(texts[key], 'Move down', key);
});

test('feature: the gaps of a list one under the other, and of a grid that wraps', () => {
  const column = [{ left: 0, right: 100, top: 0, bottom: 50 }, { left: 0, right: 100, top: 58, bottom: 108 }];
  const gaps = slideGapsOf(column, 'y', 12);
  assert.deepEqual(plain(gaps.map(gap => [gap.index, gap.x, gap.y])), [[1, 50, 54], [2, 50, 114]]);
  assert.equal(slideGapNear(gaps, 30, 55).index, 1);
  assert.equal(slideGapNear(gaps, 30, 25), null, 'the middle of a slide is no gap');
  const grid = [{ left: 0, right: 100, top: 0, bottom: 60 }, { left: 120, right: 220, top: 0, bottom: 60 }, { left: 0, right: 100, top: 80, bottom: 140 }];
  const across = slideGapsOf(grid, 'x', 16);
  assert.deepEqual(plain(across.map(gap => [gap.index, gap.x, gap.y])), [[1, 110, 30], [2, 228, 30], [3, 108, 110]]);
  assert.equal(slideGapNear(across, 112, 40).index, 1);
  assert.equal(slideGapNear(across, 60, 40), null);
});

test('feature: the + names its gap', () => {
  assert.deepEqual(plain(slideGapLabel(4, 26)), { key: 'editor.gapBetween', params: { before: 4, after: 5 } });
  assert.deepEqual(plain(slideGapLabel(0, 26)), { key: 'editor.gapBefore', params: { number: 1 } });
  assert.deepEqual(plain(slideGapLabel(26, 26)), { key: 'editor.gapAfter', params: { number: 26 } });
  const texts = read('src/data/ui-texts.html');
  assert.match(texts, /"editor\.gapBetween": "New slide between \{before\} and \{after\}"/);
});

test('feature: Alt+click finds the layout a slide was made from by its name', () => {
  const layouts = ['template-title', 'template-title-bullets', 'template-cards', 'template-big-number'];
  assert.equal(layoutNameFor('title-bullets-3', layouts), 'template-title-bullets');
  assert.equal(layoutNameFor('title-bullets', layouts), 'template-title-bullets');
  assert.equal(layoutNameFor('cards-2', layouts), 'template-cards');
  assert.equal(layoutNameFor('big-number-why', layouts), 'template-big-number');
  assert.equal(layoutNameFor('numbers', layouts), '');
  assert.equal(layoutNameFor('', layouts), '');
});
