// Unit tests of round 296 B (the editor's first ten minutes): a drag that finds no other place in the layout, the message's place in the notes,
// typing after Insert, one name for the theme sheet, the slide menu's groups, one wording for chart data, the picture sources in Insert.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf, readRepo, uiText } from './helpers.mjs';

/** Neighbours in a layout: each knows its place, as compareDocumentPosition does (FOLLOWING: the other comes after it). */
const nodes = count => Array.from({ length: count }, (_, at) => ({ at, compareDocumentPosition: other => (other.at > at ? 4 : 2) }));

test('D1: a drop that keeps the block where it is among its neighbours is known (then the drag places it freely)', () => {
  const { reorderKeepsPlace } = load([['reorderKeepsPlace', '18-canvas-select-2.js']], { Node: { DOCUMENT_POSITION_FOLLOWING: 4 } });
  const [eyebrow, heading, picture] = nodes(3), others = [eyebrow, heading];
  assert.equal(reorderKeepsPlace(others, picture, { node: heading, before: false }), true);   // (after the heading: where it is)
  assert.equal(reorderKeepsPlace(others, picture, { node: heading, before: true }), false);   // (before the heading: a new place)
  assert.equal(reorderKeepsPlace(others, picture, { node: eyebrow, before: true }), false);
  const [first, middle, last] = nodes(3);
  assert.equal(reorderKeepsPlace([first, last], middle, { node: first, before: false }), true);
  assert.equal(reorderKeepsPlace([first, last], middle, { node: last, before: true }), true);
  assert.equal(reorderKeepsPlace([first, last], middle, { node: last, before: false }), false);
});

test('D1: a block of the slide\'s own column moves by placing it freely first, in the same undo step, and says so at once', () => {
  const drag = sourceOf('startDrag', '18-canvas-drag.js');
  assert.match(drag, /mode === 'move' && !together\.length && this\.canFreeMove\(this\.selected\)/);
  assert.match(sourceOf('dragMove', '18-canvas-drag.js'), /drag\.mode === 'move' \? 'editor\.placedFreelyToast'/);
  assert.match(sourceOf('startReorder', '18-canvas-select-2.js'), /reorderKeepsPlace\([^)]*\)[\s\S]*Math\.max\(reach, 24 \/ this\.scale\)/);
});

test('Q4: a message in the notes stands at their foot, under their last line, inside the window; else it is not placed there', () => {
  const { notesSpot } = load([['notesSpot', '20e-editor-layout-chip.js']]);
  assert.equal(notesSpot(600, 740, 768, 36), 700);   // (one line of notes: at the notes' foot)
  assert.equal(notesSpot(710, 740, 768, 36), 718);   // (notes almost full: just under their last line)
  assert.equal(notesSpot(740, 740, 768, 36), null);   // (no room left in the window)
});

test('T2: Insert › Heading and Line of text get the caret with their words selected, as a text box does', () => {
  const { TYPED_BLOCKS } = load([['TYPED_BLOCKS', '19-tools-animations.js']]);
  assert.deepEqual([...TYPED_BLOCKS], ['heading', 'text', 'eyebrow', 'quote']);
  assert.match(sourceOf('insertBlock', '18-canvas-buttons-2.js'), /const typed = TYPED_BLOCKS\.includes\(kind\);[\s\S]*this\.offerRoom\(made\)\); if \(typed && !editorForm\.on && made\.isConnected && this\.selected === made\) this\.typeInNew\(made\);/);
});

test('N3: one name for the theme sheet: Format, the sheet\'s title (kept by a redraw of the texts), one button in the All slides tab', () => {
  assert.equal(uiText('cmd.themeColours'), 'Theme and colours…');
  assert.equal(uiText('editor.themeSheetTitle'), 'Theme and colours');
  assert.equal(uiText('editor.themeButton'), 'Theme and colours…');
  assert.equal(uiText('editor.chooseTheme'), null);
  assert.match(sourceOf('openLook', '17-editor-panel-2.js'), /title\.dataset\.ui = 'editor\.themeSheetTitle'/);
  const gallery = sourceOf('themeGalleryHtml', '17-editor-panel-2.js');
  assert.equal((gallery.match(/<button/g) || []).length, 3);   // (no themes: one; else Theme and colours… and Theme from a brand…)
  assert.doesNotMatch(gallery, /bar-theme/);
});

test('U5: Undo with the theme sheet open makes the sheet\'s change a step first; a press beside the sheet on a button does that button\'s work', () => {
  assert.match(sourceOf('undo', '17-editor-undo.js'), /const sheet = this\.themeStep && settingsPanel\.isOpen\(\);[^\n]*\n\s*if \(sheet\) \{ this\.closeThemeStep\(\); this\.openThemeStep\(\); \}/);
  assert.match(readRepo('src/js/13-settings-panel-open.js'), /const under = beside \? document\.elementFromPoint\(event\.clientX, event\.clientY\) : null, button = under && under\.closest\('\.editor-bar button'\);/);
  assert.match(readRepo('src/js/13-settings-panel-open.js'), /\.editor-bar button.*\n\s*if \(button && !button\.disabled && !button\.matches\('\[data-action="close"\], \[data-action="delete"\]'\)\)/);   // (Close and Delete of the bar only close the sheet)
  assert.match(sourceOf('redo', '17-editor-undo.js'), /if \(this\.themeStep && settingsPanel\.isOpen\(\)\) \{ this\.closeThemeStep\(\); this\.openThemeStep\(\); \}[^\n]*\n\s*if \(!this\.future\.length\) return;/);   // (Redo records the sheet's pending change first, as Undo does)
});

test('M6: the slide menu in groups, Delete apart at the end; Duplicate with motion in plain words', () => {
  const menu = sourceOf('openSlideMenu', '20f-editor-touch-slides.js');
  assert.ok((menu.match(/'<hr>'/g) || []).length >= 3);
  assert.match(menu, /'<hr>' \+ row\('delete-slide', 'editor\.deleteSlide'\);/);
  assert.equal(uiText('editor.glideName'), 'Duplicate with motion');
  assert.equal(uiText('menu.rowGlide'), 'Duplicate with motion');
  assert.doesNotMatch(readRepo('src/data/ui-texts.html'), /Duplicate to glide/);
});

test('C8: one wording for chart data: the bar, the grid button, its window and the right-click menu say Edit data', () => {
  ['cmd.barNumbers', 'grid.open', 'editor.menuEditData'].forEach(key => assert.equal(uiText(key), 'Edit data…', key));
  assert.equal(uiText('grid.title'), 'Edit data: {name}');
  assert.match(uiText('editor.chartStarNote'), /^A \* before a label highlights that row/);
});

test('I10: Insert shows the three sources of a picture side by side, in the simple menus too', () => {
  const table = readRepo('src/js/20c-commands-menu-table.js'), simple = readRepo('src/js/20c-commands-menu-mode.js');
  assert.match(table, /'insert-image', 'insert-web-picture', 'insert-icon-library', 'insert-video'/);
  assert.match(simple, /'insert-image', 'insert-web-picture', 'insert-icon-library'/);
  assert.equal(uiText('menu.rowImage'), 'Picture from this computer…');
});
