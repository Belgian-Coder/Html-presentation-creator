// Unit tests of round 245's editor fixes: the floating parts never on each other (overlayRoom), the chooser's own words after a choice and on its ×,
// a long first tip sentence cut at ";", the middle handles of a hanging box on the slide, Ctrl+Z while typing keeps the keyboard on the slide,
// the chooser goes with the editor, the gallery slide's skip and backup marks kept on purpose, and Fill the row / Make a grid from the Ctrl+D ghost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, sourceOf, plain } from './helpers.mjs';

const CONFIG = { stage: { width: 1600, height: 900 }, editor: { fillMax: 40 } };
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('E1: one rule keeps the chooser, the layout tip, the bar and the messages off each other and off the selection', () => {
  const { overlayRoom } = load([['overlayRoom', '20e-editor-layout-chip.js']]);
  const box = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height, width, height });
  assert.equal(overlayRoom.hits(0, 100, 0, 20, [box(50, 10, 40, 40)]).length, 1);
  assert.equal(overlayRoom.hits(0, 100, 0, 20, [box(50, 20, 40, 40)]).length, 0);   // (touching edges do not cover)
  assert.match(sourceOf('quickbarSpot', '20c-commands-bar.js'), /overlayRoom\.floating\(bar\), others = this\.barObstacles\(ours\)\.concat\(floating\)/);   // (the bar never lies on a chip or a message)
  assert.match(sourceOf('quickbarSpot', '20c-commands-bar.js'), /\?\? clear\(area\.top \+ 4, false\) \?\? pastFloating\(\)/);   // (no room near the selection: the top of the slide area, under a chip)
  assert.match(read('src/js/03c-interface.js'), /if \(toastCentre\.room\) toastCentre\.room\(toast\);/);
  assert.match(read('src/js/20e-editor-layout-chip.js'), /toastCentre\.room = toast => runSafely\('message room', \(\) => overlayRoom\.placeToast\(toast\)\);/);
  assert.equal((read('src/js/20e-editor-layout-chip.js').match(/overlayRoom\.settle\(\)/g) || []).length, 3);   // (the layout tip, the chooser, and the chooser once the photos are in)
  assert.match(read('src/css/editor-help-versions.css'), /:is\(\.editor-drop-choice, \.editor-layout-chip\)\.is-low \{ top: auto; bottom: 12px; \}/);
});

test('E2: a gallery slide keeps the skip and backup marks of its slide on purpose, and the policy row says why', () => {
  const { COPY_POLICY } = load(['COPY_POLICY']);
  const named = COPY_POLICY.filter(row => row[0].split(' ').includes('slideCopy')).map(row => row[2]).join(' ');
  assert.doesNotMatch(named, /data-skip|data-backup/);
  assert.match(read('src/js/13-copy-policy.js'), /data-skip and data-backup stay on purpose/);
});

test('E3: New slide chosen by hand says where the photos went, never that the slide had no room', () => {
  assert.match(sourceOf('choose', '20e-editor-layout-chip.js'), /state\.chosen = true;/);
  assert.match(sourceOf('place', '20e-editor-layout-chip.js'), /placePhotos\(state\.pictures, state\.slide, state\.where, state\.at, plan, !!state\.chosen\)/);
  assert.match(sourceOf('placePhotos', '19-tools-clipboard.js'), /this\.gallerySlide\(pictures, slide, where === 'each', chosen\)/);
  assert.match(sourceOf('gallerySlide', '19-tools-clipboard.js'), /each \? 'editor\.galleryEachSlide' : chosen \? 'editor\.galleryOwnSlideChosen' : 'editor\.galleryOwnSlide'/);
  assert.match(read('src/data/ui-texts.html'), /"editor\.galleryOwnSlideChosen": "\{count\} photos on a new slide of their own, right after the slide\."/);
});

test('E4: a first tip sentence too long for one line on a small window ends at its first ";"', () => {
  const { shortTip } = load([['shortTip', '20c-commands-bar.js']]);
  const picture = 'Picture: drag a corner to size it; ✂ Crop, Look and Frame are in the panel; drop another picture on the slide to add it.';
  assert.equal(shortTip(picture, 683, 384), 'Picture: drag a corner to size it.');
  assert.equal(shortTip(picture, 768, 1024), 'Picture: drag a corner to size it.');
  assert.equal(shortTip(picture, 1366, 768), picture);
  const text = 'Text: click to type; select words for bold, colour or a link (Ctrl+K). Press / outside a text to find any setting in your own words.';
  assert.equal(shortTip(text, 683, 384), 'Text: click to type; select words for bold, colour or a link (Ctrl+K).');   // (fits one line: the whole first sentence, as before)
});

test('E5: the chooser\'s × is "Close the photo choices", not the tip\'s "Hide this tip"', () => {
  const show = read('src/js/20e-editor-layout-chip.js');
  assert.match(show, /data-place-close title="' \+ escapeHtml\(ui\('editor\.dropChoiceClose'\)\) \+ '" aria-label="' \+ escapeHtml\(ui\('editor\.dropChoiceClose'\)\)/);
  assert.match(read('src/data/ui-texts.html'), /"editor\.dropChoiceClose": "Close the photo choices"/);
});

test('E6: Ctrl+Z or Ctrl+Y while typing on the slide keeps the keyboard on the slide area (round 246: in the restored text)', () => {
  assert.match(read('src/js/17-editor-keys.js'), /const onSlide = typing && !!active\.closest\('\.editor-canvas'\)[^\n]*\n[^\n]*\n\s*if \(key === 'y' \|\| event\.shiftKey\) this\.redo\(\); else this\.undo\(\);\s*if \(onSlide\) this\.keepFocusAfterUndo\(place\);/);
  assert.match(sourceOf('keepFocusAfterUndo', '17-editor-undo.js'), /active !== document\.body[\s\S]*this\.focusRegion\(0, true\)/);
});

test('E7: the middle handles of a box hanging past an edge sit at the middle of the part on the slide', () => {
  const { visibleMiddle } = load([['visibleMiddle', '18-canvas-outline.js']], { CONFIG });
  assert.deepEqual(plain(visibleMiddle({ left: 600, top: 760, width: 500, height: 300 }, 0)), { x: 250, y: 70 });   // (past the bottom: e and w at the middle of the 140 px on the slide)
  assert.deepEqual(plain(visibleMiddle({ left: 1400, top: 100, width: 400, height: 200 }, 0)), { x: 100, y: 100 });   // (past the right edge: n and s on the slide)
  assert.deepEqual(plain(visibleMiddle({ left: 100, top: 100, width: 400, height: 200 }, 0)), { x: 200, y: 100 });   // (on the slide: the middle)
  assert.deepEqual(plain(visibleMiddle({ left: -100, top: -60, width: 1800, height: 1020 }, 0)), { x: 900, y: 510 });   // (past every edge: the middle of the slide)
  assert.deepEqual(plain(visibleMiddle({ left: 600, top: 760, width: 500, height: 300 }, 15)), { x: 250, y: 150 });   // (turned: its own middle)
  assert.match(read('src/css/editor-canvas.css'), /\.editor-handle:is\(\[data-dir="e"\], \[data-dir="w"\]\) \{ top: var\(--mid-y, 50%\); \}/);
});

test('E8: the chooser, the layout tip and the fill chip go when the editor closes', () => {
  assert.match(read('src/js/20e-editor-layout-chip.js'), /document\.addEventListener\('editor-closed', \(\) => \{ galleryChoice\.hide\(\); editorLayoutChip\.hide\(\); dupFill\.hide\(\); \}\);/);
  assert.match(sourceOf('close', '17-editor-core-editor.js'), /dispatchEvent\(new CustomEvent\('editor-closed'\)\)/);
});

test('E-feature: Fill the row goes on at the same step while it fits; a grid repeats the whole row at the same spacing; nothing off the slide', () => {
  const { duplicateFillPlan } = load([['duplicateFillPlan', '18-canvas-outline.js']], { CONFIG });
  const box = { left: 400, top: 100, width: 150, height: 80 }, step = { dx: 200, dy: 0, gap: 50 };
  const row = plain(duplicateFillPlan(box, step, 2, false));   // (two copies before it, at 0 and 200)
  assert.deepEqual(row.places.map(place => place.dx), [200, 400, 600, 800, 1000]);   // (600 … 1400, which ends at 1550; 1600 + 150 would pass the edge)
  assert.equal(row.columns, 8);
  const grid = plain(duplicateFillPlan(box, step, 2, true));
  assert.equal(grid.columns, 8);
  assert.equal(grid.rows, 5);   // (rows 130 px apart: room for six, but 5 + 8 x 5 would pass the 40 copies of fillMax)
  assert.equal(grid.places.length, 5 + 8 * 4);
  assert.equal(duplicateFillPlan({ left: 0, top: 0, width: 20, height: 20 }, { dx: 30, dy: 0, gap: 10 }, 0, false).places.length, 40);   // (at most fillMax copies at once)
  assert.equal(duplicateFillPlan({ left: 0, top: 0, width: 50, height: 50 }, { dx: 60, dy: 0, gap: 10 }, 0, true).places.length, 0);   // (a grid past fillMax: not offered)
  const all = grid.places.every(({ dx, dy }) => box.left + dx >= 0 && box.top + dy >= 0 && box.left + dx + box.width <= 1600 && box.top + dy + box.height <= 900);
  assert.ok(all);
  assert.deepEqual(grid.places.slice(5, 13).map(place => [place.dx, place.dy, place.column]), [[-400, 130, -2], [-200, 130, -1], [0, 130, 0], [200, 130, 0], [400, 130, 0], [600, 130, 0], [800, 130, 0], [1000, 130, 0]]);   // (each column repeats its own copy)
  // a small grid: 3 x 2 when the row ends at the slide and one more row fits
  const small = plain(duplicateFillPlan({ left: 600, top: 500, width: 400, height: 300 }, { dx: 450, dy: 0, gap: 50 }, 1, true));
  assert.deepEqual([small.columns, small.rows, small.places.length], [3, 2, 4]);   // (one more on the row at 1050; a row above (no room under): 3 more)
  assert.ok(small.places.slice(1).every(place => place.dy === -350));
  // a column (vertical step): the grid goes beside it
  const column = plain(duplicateFillPlan({ left: 100, top: 100, width: 300, height: 150 }, { dx: 0, dy: 200, gap: 50 }, 0, true));
  assert.ok(column.columns >= 2 && column.rows >= 2 && column.places.some(place => place.dx === 350));
  // a slanted step or copies over each other: a row, no grid; no room at all: nothing
  assert.equal(duplicateFillPlan(box, { dx: 200, dy: 50, gap: 50 }, 0, true).places.length, 0);
  assert.ok(duplicateFillPlan(box, { dx: 200, dy: 50, gap: 50 }, 0, false).places.length > 0);
  assert.equal(duplicateFillPlan(box, { dx: 100, dy: 0, gap: -50 }, 0, true).places.length, 0);
  assert.equal(duplicateFillPlan({ left: 1400, top: 100, width: 150, height: 80 }, step, 0, false).places.length, 0);
});

test('E-feature: the fill chip is one undo step, reached by Alt+T, never saved, and says what it makes', () => {
  const run = sourceOf('run', '20e-editor-layout-chip.js');
  assert.match(run, /editorCanvas\.change\(\(\) => \{[\s\S]*plan\.places\.forEach[\s\S]*\}, \{ rerender: true, appear: true \}\);/);   // (all copies in one change: one undo step)
  assert.equal((run.match(/editorCanvas\.change\(/g) || []).length, 1);
  assert.match(sourceOf('reach', '20e-editor-layout-chip.js'), /event\.key\.toLowerCase\(\) !== 't'[\s\S]*galleryChoice\.chip[\s\S]*focus\(/);
  assert.match(sourceOf('drawDuplicateGhost', '18-canvas-outline.js'), /dupFill\.draw\(step && \{ element, box, step \}\)/);
  const texts = read('src/data/ui-texts.html');
  ['"editor.fillRow": "Fill the row +{count}"', '"editor.fillGrid": "Grid {columns} × {rows}"', '"editor.fillGroup": "Fill from this copy"'].forEach(line => assert.ok(texts.includes(line), line));
  const css = read('src/css/editor-canvas.css');
  assert.match(css, /\.editor \.editor-dup-fill button \{ flex: none; min-height: 28px;/);   // (a 28 px target at any zoom: WCAG 2.5.8)
  assert.match(css, /\.editor \.editor-dup-fill button:focus-visible \{ outline-width: 2px;/);
});
