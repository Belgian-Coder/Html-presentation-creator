// Round 255 editor: the slide list thin, between or wide by the slide it leaves (listRoomOf: a large window shows the chapters, the slide never smaller in a wider window),
// and the editor's fixes (F7 keys after a click on a slide, O7/O8 Move to…, O17 one Insert, the chapter rename field, notes paste and resize, slide gaps).
// node --test tests/editor-255.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain, sourceOf } from './helpers.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const CONFIG = { stage: { width: 1600, height: 900 } };
const { slideScaleIn, listRoomOf } = load(['slideScaleIn', 'LIST_ROOM_SCALE', 'LIST_NAMES_WIDTH', 'listRoomOf'], { CONFIG });

/** The docks of a window `width` x `height` (its canvas `height` px high) as the style sheet has them: thin 132 + 300, wide 184 or 236 + the panel; a 2560 screen 320 + 480. */
function docksOf(width, large = false) {
  if (large) return { thin: [168, 376], wide: [320, 480] };
  return { thin: [132, 300], wide: [width < 1400 ? 184 : 236, width <= 1440 ? Math.min(420, Math.max(300, width * 0.26)) : 420] };
}
/** listRoomOf for a window, and the slide's width it leaves. */
function roomAt(width, height, below = 0, large = false) {
  const { thin, wide } = docksOf(width, large);
  const room = listRoomOf({ width: width - thin[0] - thin[1], height, left: thin[0], right: thin[1] }, { width: width - wide[0] - wide[1], height, left: wide[0], right: wide[1] }, below);
  const docks = room.left !== null ? [room.left, room.right] : room.thin ? thin : wide;
  return { ...room, docks, slide: slideScaleIn(width - docks[0] - docks[1], height, below) * 1600 };
}

test('feature: a laptop keeps the thin list, a 1920 or 2560 window shows the wide list with its chapters', () => {
  assert.equal(roomAt(1366, 689).thin, true, '1366 x 768: thin');
  assert.equal(roomAt(1600, 821).thin, true, '1600 x 900: thin');
  const full = roomAt(1920, 1001);
  assert.equal(full.thin, false, '1920 x 1080: the names show');
  assert.ok(full.docks[0] >= 184 && full.slide >= 1280 - 1, '1920 x 1080: a list with names and a slide of 1280 px ' + JSON.stringify(full));
  const big = roomAt(2560, 1357, 0, true);
  assert.deepEqual([big.thin, big.left], [false, null], '2560 x 1440: the wide list');
  assert.equal(roomAt(1920, 900 - 79).thin, false, '1920 x 900: the names show');
});

test('feature: between thin and wide the slide stays at 1280 px and the list widens first, then the panel', () => {
  const a = roomAt(1780, 1001), b = roomAt(1840, 1001);
  assert.ok(a.left !== null && b.left !== null, 'between ' + JSON.stringify({ a, b }));
  assert.ok(Math.abs(a.slide - 1280) < 1 && Math.abs(b.slide - 1280) < 1, 'the slide stays 1280 px wide');
  assert.ok(a.left < b.left && a.right === 300, 'the list widens first ' + JSON.stringify({ a, b }));
  const c = roomAt(1900, 1001);
  assert.equal(c.left, 236);
  assert.ok(c.right > 300 && c.right < 420, 'then the panel ' + JSON.stringify(c));
});

test('feature: the slide never gets smaller as the window grows (1100 to 2600 px, five heights, with and without notes)', () => {
  for (const [height, below] of [[560, 0], [689, 0], [821, 0], [1001, 0], [1001, 300]]) {
    let before = 0;
    for (let width = 1100; width <= 2600; width += 4) {
      const { slide } = roomAt(width, height, below, width >= 2200 && height >= 1100);
      if (!(width >= 2200 && height >= 1100) || before === 0 || width > 2200) assert.ok(slide >= before - 1e-6, `smaller at ${width} x ${height} (notes ${below}): ${slide} < ${before}`);
      before = slide;
    }
  }
});

test('feature: a slide limited by the height leaves its extra width to the list at once', () => {
  const room = roomAt(1500, 600);   // (a low window: the slide is as large in a canvas of 1042 px as in the thin list's 1068)
  assert.ok(room.left > 132 && room.left < 184, 'the list a little wider ' + JSON.stringify(room));
  assert.ok(Math.abs(room.slide - slideScaleIn(5000, 600) * 1600) < 1);
  assert.deepEqual(plain(listRoomOf({ width: 0, height: 0 }, { width: 900, height: 600 })), { thin: false, left: null, right: null }, 'not laid out: as wide');
});

test('feature: the CSS of the list between thin and wide, and a larger thin list on a 2560 screen (F4)', () => {
  const css = read('src/css/editor-slide-list.css');
  assert.ok(/\.editor\.is-list-room:not\(\.left-unpinned\) \{ --left-width: var\(--list-left/.test(css) && /\.editor\.is-list-room:not\(\.right-unpinned\) \{ --right-width: var\(--list-right/.test(css));
  assert.ok(/@media \(min-width: 2200px\) and \(min-height: 1200px\) \{\s*\.editor\.is-thin-list:not\(\.left-unpinned\) \{ --left-width: 168px; \}/.test(css), 'F4: 168 px at 2560');
  assert.ok(!/:has\(/.test(css), 'no :has()');
});

test('F7: a slide just clicked in the list (no element selected) takes ↑ ↓ Home End, ← → and F2 as the list does', () => {
  const keys = read('src/js/17-editor-keys.js');
  assert.ok(/if \(onSlide && this\.picksInHand && this\.listKeyAfterClick\(event\)\) return;\n\s*if \(this\.arrowKey/.test(keys), 'asked before the arrows nudge anything');
  const method = sourceOf('listKeyAfterClick', '17-editor-keys.js');
  assert.ok(/editorCanvas\.selected/.test(method) && /'ArrowUp', 'ArrowDown', 'Home', 'End', 'ArrowLeft', 'ArrowRight', 'F2'/.test(method) && /this\.onSlideListKey\(/.test(method));
});

test('O8: a list opened from a menu row gives the keyboard back to where it was, never to the page body', () => {
  const line = { name: 'line', isConnected: true, tabIndex: 0, getClientRects: () => [1], closest: () => null, matches: () => true };
  const { editorLayers } = load(['editorLayers'], { document: { body: {} }, editor: { element: { querySelector: () => line } } });
  const focusable = (name, extra = {}) => ({ name, isConnected: true, tabIndex: 0, getClientRects: () => [1], closest: () => null, matches: selector => /button/.test(selector), ...extra });
  const layers = Object.assign(Object.create(editorLayers), { historyButton: focusable('menubar', { matches: () => false }), historyOpener: focusable('Slide'), historyList: { contains: () => false } });
  assert.equal(editorLayers.focusBackTo.call(layers).name, 'Slide', 'a menu bar (no button) gives it to the opener');
  layers.historyButton = focusable('button');
  assert.equal(editorLayers.focusBackTo.call(layers).name, 'button', 'a button takes it back');
  layers.historyButton = null; layers.historyOpener = null;
  assert.equal(editorLayers.focusBackTo.call(layers).name, 'line', 'else the open slide in the list');
});

test('Neon: a paste of several lines in a notes line keeps its click; the lines are not drawn again at every pixel of a drag; no redraw inside a redraw', () => {
  const pane = read('src/js/20f-editor-notes-pane.js') + read('src/js/20f-editor-notes-lines.js');
  assert.ok(/if \(words\.includes\('\\n'\)\) \{ const lines = this\.typedLines\(words\); lines\[0\] = \{ step: Number\(row\.dataset\.step\) \|\| lines\[0\]\.step/.test(pane), 'onInput keeps the line\'s step');
  assert.ok(/requestAnimationFrame\(\(\) => \{ frame = 0; this\.height = startHeight \+ startY - last; this\.apply\(false\); \}\)/.test(pane), 'a drag: once a frame, no redraw');
  assert.ok(/addEventListener\('resize', \(\) => \{ if \(this\.open && this\.element && editor\.isOpen\(\)\) this\.apply\(false\); \}\)/.test(pane));
  assert.ok(/catch \(error\) \{ if \(error && error\.name === 'NotFoundError'\) return; throw error; \}/.test(pane), 'nor inside render');
});

test('Carbon: the + of a touch screen after a folded chapter, folded rows out of the halves search, the ⋯ placed once a frame', () => {
  const gaps = read('src/js/20f-editor-slide-gaps.js');
  assert.ok(/const after = items\[at\]\.classList\.contains\('is-folded'\) \? at \+ slideChapters\.runScenes\(at\)\.length : at \+ 1;/.test(gaps));
  assert.ok(/filter\(at => !all\[at\]\.classList\.contains\('is-folded-away'\)\)/.test(gaps));
  assert.ok(/if \(!frame\) frame = requestAnimationFrame\(\(\) => \{   \/\/ \(once a frame: read the boxes, then write the place\)/.test(gaps));
});

test('Carbon and Sol: Keyboard shortcuts asks for the presenter view; a pasted picture goes back to its slide; Make room is refused when the words would run off', () => {
  assert.ok(/if \(hasPresenterView\(\)\) groups\.push\(\['editor\.shortcutsPresenting', keyListHtml\(\)\]\)/.test(sourceOf('shortcuts', '20e-editor-help.js')));
  const paste = sourceOf('pasteImageData', '19-tools-clipboard.js');
  assert.ok(/if \(!shown \|\| !this\.backToSlide\(home\)\) return;/.test(paste) && /editorCanvas\.askForAlt\(editorCanvas\.selected && editorCanvas\.selected\.querySelector\('img'\)\);/.test(paste));
  assert.ok(/editorCanvas\.readFile\(file, dataUrl => this\.pasteImageData\(file, dataUrl, at, dropped, slide\)/.test(sourceOf('pasteImage', '19-tools-clipboard.js')));
  assert.ok(/if \(!this\.roomFits\(\)\) \{/.test(sourceOf('makeRoom', '20e-editor-smart-place.js')));
});

test('chapters: an emptied name clears the chapter on Enter only; a translation never says the chapters joined; the field has the slides\' language', () => {
  const rename = sourceOf('rename', '20f-editor-chapters.js'), run = sourceOf('renameRun', '20f-editor-chapters.js');
  assert.ok(/if \(keep && field\.value !== initial && \(value \|\| byKey\)\)/.test(rename) && /field\.lang = /.test(rename) && /setTimeout\(\(\) => finish\(true, false\)\)/.test(rename));
  assert.ok(/const neighbour = value && !editorLanguages\.code\(\) && /.test(run));
  const css = read('src/css/editor-slide-list.css');
  assert.ok(/\.editor \.editor-chapter-rename \{ position: absolute; z-index: 8;/.test(css), 'the rename field has its style');
});

test('O7, O17, F13, F17, O15: the words', () => {
  const texts = read('src/data/ui-texts.html');
  for (const [key, words] of [['editor.titleScope', 'Applies to'], ['editor.pictureDescribe', 'Describe this picture'], ['toast.openAgain', 'Open again']]) assert.ok(texts.includes('"' + key + '": "' + words + '"'), key);
  assert.ok(/"toast\.windowBlocked": "The browser blocked the window “\{name\}”/.test(texts));
  assert.ok(/\.editor:not\(\.hides-menubar\) \.editor-bar \.editor-insert-button \.bar-label \{ position: absolute; width: 1px;/.test((read('src/css/editor-core.css') + read('src/css/editor-core-docks.css'))), 'O17: the bar\'s + keeps its name for a screen reader');
  assert.ok(/class="move-chapter"/.test(sourceOf('openMoveTo', '20f-editor-touch-slides.js')));
});
