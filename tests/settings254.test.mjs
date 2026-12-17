// Unit tests of round 254's settings, phone and a11y work: the Quick tiles in reading order (quickTilesOrdered, P4), Live captions for a viewer (P5), the new state words
// (P3, P7), "Go on where you left off" (viewerPlaceRead, viewerPlaceAfter, chaptersSeen) and the part sizes. The browser: tests/touch_flows.mjs settings254 and place254.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { load, readRepo, uiText } from './helpers.mjs';

/** Equal as JSON (the helpers run in another realm: their arrays are not this realm's). */
const same = (actual, expected, message) => assert.equal(JSON.stringify(actual), JSON.stringify(expected), message);
const pure = load(['QUICK_TILES', 'quickTilesFor', 'quickTilesOrdered', 'viewerPlaceRead', 'viewerPlaceAfter', 'chaptersSeen']);
const ids = tiles => tiles.map(tile => tile[0]);
const span = tile => (tile[4] === 'theme' ? 2 : 1);
/** The holes a grid of `columns` columns leaves without dense packing: a tile too wide for the rest of its row starts the next one. */
const holesOf = (tiles, columns) => { let column = 0, holes = 0; tiles.forEach(tile => { const width = Math.min(span(tile), columns); if (column + width > columns) { holes++; column = 0; } column = (column + width) % columns; }); return holes; };

test('P4 quickTilesOrdered: a two-column tile never leaves a hole, so the screen reads in the page\'s order (2, 3 and 4 columns)', () => {
  for (const presenter of [true, false]) for (const missing of [[], ['language'], ['language', 'captions'], ['size'], ['reading']]) for (const columns of [1, 2, 3, 4]) {
    const tiles = pure.quickTilesFor(pure.QUICK_TILES, presenter, missing), ordered = pure.quickTilesOrdered(tiles, columns, span);
    same(ids(ordered).slice().sort(), ids(tiles).slice().sort(), 'every tile once');
    assert.equal(holesOf(ordered, columns), 0, `${presenter ? 'presenter' : 'viewer'} [${missing}] ${columns} columns: ${ids(ordered)} leaves a hole`);
  }
  same(ids(pure.quickTilesOrdered(pure.quickTilesFor(pure.QUICK_TILES, true, ['language']), 2, span)), ['captions', 'easy', 'theme', 'calm', 'length', 'rehearse', 'tech', 'print'], 'no languages: Easy reading moves up beside Live captions, Theme starts a row');
  same(ids(pure.quickTilesOrdered(pure.quickTilesFor(pure.QUICK_TILES, true), 2, span)), ['language', 'captions', 'theme', 'easy', 'calm', 'length', 'rehearse', 'tech', 'print'], 'the table\'s order when it fits');
});

test('P5: a copy for viewing has the Live captions tile; the phone leaves out Reading view instead', () => {
  assert.ok(ids(pure.quickTilesFor(pure.QUICK_TILES, false)).includes('captions'));
  assert.match(readRepo('src/js/13-settings-quick.js'), /is-phone-view[^\n]*missing\.push\('reading'\)/);
});

test('P3, P6, P7: Easy reading names its colours, a viewer never reads "not saved", All settings\' arrow is not read, Calm motion held by the device says so', () => {
  assert.equal(uiText('settings.quickThemeEasy'), '{theme} \\u00b7 Easy reading');
  assert.equal(uiText('theme.custom'), 'Custom');
  assert.match(readRepo('src/js/13-settings-panel.js'), /hasEditor\(\) \? 'theme\.customNotSaved' : 'theme\.custom'/);
  assert.match(readRepo('src/css/settings-quick.css'), /\.quick-all::after \{ content: "\\203A" \/ ""/);
  assert.ok(uiText('settings.stateOnDevice').startsWith('On'));
  assert.doesNotMatch(readRepo('src/css/settings-quick.css'), /grid-auto-flow: row dense/, 'P4: no dense packing');
});

test('viewerPlaceRead: a kept place is used only when its slide is in the file; unknown seen names and doubles go', () => {
  const names = ['title', 'intro', 'numbers'];
  same(pure.viewerPlaceRead({ name: 'intro', step: 2.4, seen: ['title', 'gone', 'title', 'intro', 3], at: 'x' }, names), { name: 'intro', step: 2, seen: ['title', 'intro'], at: 'x' });
  assert.equal(pure.viewerPlaceRead({ name: 'gone', step: 1 }, names), null, 'a slide that was deleted');
  assert.equal(pure.viewerPlaceRead(null, names), null);
  assert.equal(pure.viewerPlaceRead('intro', names), null, 'not an object');
  same(pure.viewerPlaceRead({ name: 'numbers', step: -3, seen: 'title' }, names), { name: 'numbers', step: 0, seen: [], at: '' });
});

test('viewerPlaceAfter: the new slide and click, each slide seen once, the place before left as it was', () => {
  const before = { name: 'title', step: 0, seen: ['title'], at: 'a' };
  same(pure.viewerPlaceAfter(before, 'intro', 3, 'b'), { name: 'intro', step: 3, seen: ['title', 'intro'], at: 'b' });
  same(before.seen, ['title'], 'not changed in place');
  same(pure.viewerPlaceAfter(before, 'title', 1, 'c'), { name: 'title', step: 1, seen: ['title'], at: 'c' });
  same(pure.viewerPlaceAfter(null, 'intro', 0, 'd'), { name: 'intro', step: 0, seen: ['intro'], at: 'd' });
});

test('chaptersSeen: the slides seen of each chapter, from one flag per slide in order', () => {
  same(pure.chaptersSeen([3, 4, 1], [true, true, true, false, true, false, false, false]), [3, 1, 0]);
  same(pure.chaptersSeen([2], []), [0]);
});

test('Go on where you left off: interface texts, a key of its own, only in a copy for viewing, nothing in the file', () => {
  for (const key of ['place.goOnShort', 'place.goOnLabel', 'place.welcomeBack', 'place.forget', 'place.forgotten', 'phone.chapterSeenAll', 'phone.chapterSeenSome']) assert.ok(uiText(key), key);
  assert.equal(uiText('place.goOnLabel'), 'Go on at {number} · {title} (slide {number} of {total})');
  const code = readRepo('src/js/16c-viewer-place.js');
  assert.match(code, /applies\(\) \{ return !hasEditor\(\) && !hasPresenterView\(\)/);
  assert.match(code, /storage\.write\(this\.KEY/, 'kept through storage (memory when it is blocked)');
  assert.match(readRepo('src/js/01-config.js'), /viewerPlace: 'viewerPlace'/);
  assert.ok(readRepo('docs/GUIDE.md').includes('Go on at'), 'docs/GUIDE.md tells about it');
});

test('round 254 parts stay under 38 KB', () => {
  for (const part of ['src/js/13-settings-quick.js', 'src/js/13-settings-panel.js', 'src/js/13-settings-panel-open.js', 'src/js/16c-phone-view.js', 'src/js/16c-phone-view-words.js', 'src/js/16c-phone-menu.js', 'src/js/16c-viewer-place.js', 'src/css/settings-quick.css', 'src/css/phone-view-2.css'])
    assert.ok(statSync(new URL('../' + part, import.meta.url)).size < 38 * 1024, part + ' is under 38 KB');
});
