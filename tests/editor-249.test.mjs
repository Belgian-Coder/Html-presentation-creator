// Round 249 editor: smart placement on Insert (freeSpot: the biggest free part of the slide, its shape kept, Make room when there is none), the untranslated mark left off
// years and short codes, the short status words, Check again under the summary, one tip at a time, plain menu names, Ctrl+B, 24 px targets, one subheading style.
// node --test tests/editor-249.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf, readRepo as read } from './helpers.mjs';

const { freeSpot } = load([['freeSpot', '20e-editor-smart-place.js']]);
const SLIDE = { width: 1600, height: 900 };
const ROOM = { share: 0.12, minScale: 0.35 };
/** True when the boxes a and b overlap. */
const meets = (a, b) => a.x < b.left + b.width && a.x + a.width > b.left && a.y < b.top + b.height && a.y + a.height > b.top;
/** True when the spot lies inside the safe zone (40 px in from the slide's edges). */
const safe = spot => spot.x >= 40 && spot.y >= 40 && spot.x + spot.width <= SLIDE.width - 40 && spot.y + spot.height <= SLIDE.height - 40;

test('freeSpot: an empty slide takes the block at its own size, in the middle', () => {
  const spot = freeSpot(SLIDE, [], { width: 280, height: 200 }, ROOM);
  assert.equal(spot.room, true);
  assert.equal(spot.width, 280);
  assert.equal(spot.height, 200);
  assert.ok(Math.abs(spot.x + spot.width / 2 - 800) <= 10 && Math.abs(spot.y + spot.height / 2 - 450) <= 10, JSON.stringify(spot));
});

test('freeSpot: a title and a short list leave room: the block lies on none of them, inside the safe zone', () => {
  const boxes = [{ left: 120, top: 120, width: 900, height: 90 }, { left: 120, top: 260, width: 380, height: 60 }, { left: 120, top: 340, width: 420, height: 60 }];
  const spot = freeSpot(SLIDE, boxes, { width: 280, height: 200 }, ROOM);
  assert.equal(spot.room, true);
  assert.ok(boxes.every(box => !meets(spot, box)), JSON.stringify(spot));
  assert.ok(safe(spot), JSON.stringify(spot));
  assert.equal(spot.width, 280, 'room enough: never made smaller');
});

test('freeSpot: a free part smaller than the block makes it smaller with its shape kept, never below the least size', () => {
  const boxes = [{ left: 0, top: 0, width: 1600, height: 560 }];   // (words over the top 560 px: a strip of 900 - 560 - 16 - 40 = 284 px is free)
  const spot = freeSpot(SLIDE, boxes, { width: 600, height: 400 }, ROOM);
  assert.equal(spot.room, true);
  assert.ok(spot.height < 400 && spot.height <= 300, JSON.stringify(spot));
  assert.ok(Math.abs(spot.width / spot.height - 1.5) < 0.02, 'the shape is kept ' + JSON.stringify(spot));
  assert.ok(!boxes.some(box => meets(spot, box)) && safe(spot), JSON.stringify(spot));
});

test('freeSpot: the free part that holds the block largest wins over a wider strip', () => {
  const boxes = [{ left: 40, top: 40, width: 1000, height: 820 }, { left: 1080, top: 40, width: 480, height: 300 }];   // (a tall free column at the right, under a box)
  const spot = freeSpot(SLIDE, boxes, { width: 300, height: 300 }, ROOM);
  assert.equal(spot.room, true);
  assert.ok(spot.x >= 1056 && spot.y >= 356, JSON.stringify(spot));
});

test('freeSpot: no free part of 12 % of the safe zone: the block keeps its size in the middle and room is false', () => {
  const boxes = [{ left: 60, top: 60, width: 1480, height: 780 }];
  const spot = freeSpot(SLIDE, boxes, { width: 280, height: 200 }, ROOM);
  assert.equal(spot.room, false);
  assert.deepEqual([spot.width, spot.height], [280, 200]);
  assert.ok(Math.abs(spot.x + 140 - 800) <= 1 && Math.abs(spot.y + 100 - 450) <= 1, JSON.stringify(spot));
});

test('freeSpot: a block that would be smaller than the least size is no room either', () => {
  const boxes = [{ left: 0, top: 0, width: 1600, height: 700 }];   // (a strip about 130 px high: a 600 x 600 block would be 22 % of its size)
  assert.equal(freeSpot(SLIDE, boxes, { width: 600, height: 600 }, ROOM).room, false);
});

test('smart placement: insertBlock places shapes and icons with smartPlace, the ghost from the menu row, Make room as one undo step', () => {
  const insert = sourceOf('insertBlock', '18-canvas-buttons-2.js');
  assert.match(insert, /smart = smartPlace\.takes\(block\); if \(smart\) room = smartPlace\.place\(block\); else this\.placeFree\(block\);/);
  assert.match(insert, /if \(!at\) runSafely\('smart place', \(\) => smartPlace\.after\(made, room\)\);/);
  assert.match(insert, /if \(!smart && kind !== 'image'/, 'the chip replaces the "covers the text" message');
  const make = sourceOf('makeRoom', '20e-editor-smart-place.js');
  assert.match(make, /editorCanvas\.change\(\(\) => \{[\s\S]*content\.style\.setProperty\('width'[\s\S]*content\.style\.setProperty\('justify-self', 'start'\)[\s\S]*\}, \{ rerender: true \}\);/, 'one change: one undo step');
  assert.match(make, /editor\.nextLabel = ui\('editor\.roomMake'\)/);
  const fly = sourceOf('fly', '20e-editor-smart-place.js');
  assert.match(fly, /if \(motion\.reduced \|\| root\.classList\.contains\('calm-motion'\)/, 'no ghost with reduced motion');
  assert.match(fly, /duration: CONFIG\.editor\.insertFlyMs/);
  assert.match(read('src/js/01-config.js'), /insertFlyMs: 250,/);
  assert.match(read('src/js/20c-commands-menubar.js'), /if \(\/\^insert-\/\.test\(id\)\) smartPlace\.remember\(item\);/);
  assert.match(sourceOf('placeOf', '20-insert-gallery.js'), /smartPlace\.spotFor\(null,/, 'the + Insert gallery\'s ghost shows the same spot');
});

test('E4: no untranslated mark on a year, a number or a short code in capitals', () => {
  const { sameInEveryLanguage } = load([['sameInEveryLanguage', '17-editor-languages.js']]);
  for (const text of ['2021', '2025', '3.5 %', 'CC', 'EN', 'AI', 'Q3 2025', '', '—']) assert.equal(sameInEveryLanguage(text), true, text);
  for (const text of ['Go', 'Plain words', 'NASA', 'Hello 2025', '日本']) assert.equal(sameInEveryLanguage(text), false, text);
  assert.match(sourceOf('showOnCanvas', '17-editor-languages-canvas.js'), /else if \(!this\.sameInEveryLanguage\(/);
});

test('E1, E3, E5, E12: short status words below 800 px, Check again under the summary, one tip at a time, Ctrl+B', () => {
  assert.match((read('src/css/editor-core.css') + read('src/css/editor-core-docks.css')), /@media \(max-width: 799px\) \{ \.editor-statusbar \.editor-status \{ flex-shrink: 1; min-width: 0; \} \.editor-statusbar \.editor-status \.status-long \{ display: none; \}/);
  const status = sourceOf('renderStatus', '17-editor-slides-2.js');
  assert.match(status, /status\.title = statusText;/, 'the whole sentence stays in the tooltip');
  assert.match(status, /editor\.statusShortUnsaved/);
  const check = sourceOf('checkHtml', '19-tools-check-result.js');
  assert.match(check, /\(this\.checkSummary\(groups\)\) \+ again \+ '<div class="editor-check-list">'/);
  assert.match(check, /aiWriting\.checkHtml\(\);/, 'nothing after the AI proofreading block');
  assert.match(sourceOf('tipFor', '20c-commands-numbers.js'), /if \(smartPlace\.holdTip \|\| \(editor\.element && editor\.element\.querySelector\('\.editor-layout-chip'\)\)\) return;/);
  assert.match(read('src/js/20c-editor-commands.js'), /\['bold', 'cmd\.bold', 'Ctrl\+B', \{ action: 'bold' \}, 'text'\]/);
  assert.match(sourceOf('onAppKey', '20c-commands-menubar.js'), /event\.key\.toLowerCase\(\) === 'b' && editorCanvas\.selected && !this\.blockedReason\('text'\)\) \{ event\.preventDefault\(\); this\.runCommand\('bold'\);/);
});

test('E2, E7-E11: tabs that fit a narrow touch panel, one name per tab, Picture, plain shape names, 24 px targets, one subheading style', () => {
  assert.match(read('src/css/editor-touch.css') + read('src/css/editor-touch-sheets.css'), /@container \(max-width: 359px\) \{ \.editor\.is-touch \.editor-tabs button\[role="tab"\] \{ flex: 1 1 0; min-width: 40px;/);
  const texts = read('src/data/ui-texts.html');
  assert.match(texts, /"editor\.tabDeckTooltip": "All slides: /);
  assert.match(texts, /"editor\.tabCodeTooltip": "Code: /);
  assert.match(texts, /"menu\.rowImage": "Picture from this computer…",/);   // (round 296: beside Picture from the web… and Icon from the library…)
  assert.match(texts, /"menu\.rowShapeRect": "Rectangle",/);
  const table = read('src/js/20c-commands-menu-table.js');
  for (const shape of ['rect', 'circle', 'triangle', 'arrow', 'line', 'star', 'callout', 'diamond', 'hexagon', 'heart', 'chevron', 'check', 'cross', 'plus', 'pentagon', 'octagon', 'cloud', 'curve', 'twoway']) assert.match(table, new RegExp("'insert-" + shape + "': 'menu\\.rowShape"), shape);
  const canvas = read('src/css/editor-canvas.css');
  assert.match(canvas, /\.editor-rotate::after \{ content: ''; position: absolute;[^}]*width: calc\(24px \/ var\(--editor-scale, \.5\)\);/);
  assert.match(canvas, /\.editor-move::before \{ content: ''; position: absolute;[^}]*height: calc\(24px \/ var\(--editor-scale, \.5\)\);/);
  assert.match(read('src/css/editor-element.css'), /\.editor-panel-body \.editor-subhead \{[^}]*font-family: inherit;[^}]*text-transform: none;/);
});
