// Round 246 editor: the caret back in the text after Ctrl+Z, fill plans at the slide's edges, the first-use tips on a small window, the tray's rules, the turn dot and the ghost's words.
// node --test tests/editor-246.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, sourceOf, plain } from './helpers.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const texts = read('src/data/ui-texts.html');
const text = key => JSON.parse('"' + new RegExp('"' + key.replace(/\./g, '\\.') + '": "((?:[^"\\\\]|\\\\.)*)"').exec(texts)[1] + '"');

test('E1: Ctrl+Z or Ctrl+Y while typing on the slide remembers the text and its caret, and puts the caret back into the restored text', () => {
  const keys = read('src/js/17-editor-keys.js');
  assert.match(keys, /const place = onSlide \? \{ slide: [^\n]*path: editorCanvas\.pathOf\(active\), offset: textCaretOffset\(active\) \} : null;/);
  assert.match(keys, /if \(onSlide\) this\.keepFocusAfterUndo\(place\);/);
  const keep = sourceOf('keepFocusAfterUndo', '17-editor-undo.js');
  assert.match(keep, /editorCanvas\.elementAtPath\(place\.path\)/);
  assert.match(keep, /if \(text\) \{ placeTextCaret\(text, place\.offset\);/);
  assert.match(keep, /active !== canvas/, 'the slide area itself counts as lost: letters there would run keys');
});

test('E2: a fill plan or a ghost step half a pixel past an edge (measured on the scaled canvas) still fits', () => {
  const CONFIG = { stage: { width: 1600, height: 900 }, editor: { fillMax: 40 } };
  const { duplicateFillPlan, duplicateGhostStep } = load([['duplicateFillPlan', '18-canvas-outline.js'], ['duplicateGhostStep', '18-canvas-outline.js']], { CONFIG });
  const exact = plain(duplicateFillPlan({ left: 1400, top: 160, width: 200, height: 100 }, { dx: 0, dy: 160, gap: 60 }, 1, true));
  for (const [left, top] of [[1400, 159.99998], [1400.0001, 160], [1399.9999, 160.0001]]) {
    const plan = plain(duplicateFillPlan({ left, top, width: 200, height: 100 }, { dx: 0, dy: 160, gap: 60 }, 1, true));
    assert.equal(plan.places.length, exact.places.length, 'the same grid at ' + [left, top]);
    assert.ok(plan.places.length > 0);
  }
  const row = plain(duplicateFillPlan({ left: -0.0002, top: 0, width: 200, height: 100 }, { dx: 280, dy: 0, gap: 80 }, 0, false));
  assert.equal(row.places.length, 5, 'a row from x = 0 measured as -0.0002: the copies up to 1600');
  const last = plain(duplicateFillPlan({ left: 1120.0001, top: 300, width: 200, height: 100 }, { dx: 280, dy: 0, gap: 80 }, 0, false));
  assert.equal(last.places.length, 1, 'the next copy ends exactly at 1600: it fits');
  assert.ok(duplicateGhostStep({ x: 1120, y: 300 }, { x: 1400, y: 300 }, { left: 1400.0003, top: 300, width: 200, height: 100 }) === null, 'a ghost past the edge by 280 px: none');
  assert.ok(duplicateGhostStep({ x: 1000, y: 300 }, { x: 1200, y: 300 }, { left: 1200.0003, top: 300, width: 200, height: 100 }), 'a ghost ending at 1600.0003: shown');
  assert.equal(duplicateFillPlan({ left: 1400, top: 100, width: 150, height: 80 }, { dx: 200, dy: 0, gap: 50 }, 0, false).places.length, 0, 'a real overflow still gives none');
});

test('E4: every first-use tip is one short line on a small or short window: its first sentence, cut at ";" and then after a whole word', () => {
  const { shortTip } = load([['shortTip', '20c-commands-bar.js']]);
  const keys = Array.from(texts.matchAll(/"(cmd\.tip(?!s)[A-Za-z]+)":/g)).map(found => found[1]);
  assert.ok(keys.length >= 9, 'the tips are found: ' + keys);
  for (const key of keys) {
    const words = text(key);
    for (const [width, height] of [[683, 384], [1366, 580], [768, 1024], [390, 844]]) {
      const short = shortTip(words, width, height);
      assert.ok(short.length <= Math.min(72, (Math.min(width, 1000) - 100) / 7), key + ' at ' + width + 'x' + height + ': ' + short.length + ' letters: ' + short);
      assert.ok(words.startsWith(short.replace(/…$/, '').replace(/\.$/, '')), key + ': the short tip is the start of the tip');
    }
  }
  assert.ok(text('cmd.tipList').split(/[.!?](\s|$)/)[0].length < 72, 'the list tip\'s first sentence fits one line');
  assert.equal(shortTip('Words: ' + 'a long stretch of words without any stop '.repeat(3) + 'here.', 683, 384), 'Words: a long stretch of words without any stop a long stretch of…');
  assert.equal(shortTip('Picture: drag a corner to size it; ✂ Crop, Look and Frame are in the panel.', 683, 384), 'Picture: drag a corner to size it.', 'a ";" that fits still ends the sentence');
});

test('E5: the tray is for a small window with a mouse only; the bar, the chips and the messages go into it, the slide is fitted under it', () => {
  const tray = sourceOf('editorTray', '20e-editor-tray.js');
  assert.match(tray, /wanted\(\) \{ return !editorTouch\.on && !editorFilmstrip\.active\(\) && \(window\.innerWidth < 760 \|\| window\.innerHeight < 440\); \}/);
  const { editorTray } = load(['editorTray'], { editorTouch: { on: false }, editorFilmstrip: { active: () => false }, window: { innerWidth: 1366, innerHeight: 768 } });
  assert.equal(editorTray.wanted(), false, '1366x768: unchanged');
  for (const [width, height, want] of [[683, 384, true], [1366, 580, false], [1092, 614, false], [700, 900, true], [900, 400, true]]) {
    const context = load(['editorTray'], { editorTouch: { on: false }, editorFilmstrip: { active: () => false }, window: { innerWidth: width, innerHeight: height } });
    assert.equal(context.editorTray.wanted(), want, width + 'x' + height);
  }
  assert.equal(load(['editorTray'], { editorTouch: { on: true }, editorFilmstrip: { active: () => false }, window: { innerWidth: 683, innerHeight: 384 } }).editorTray.wanted(), false, 'a touch screen keeps its own places');
  assert.match(read('src/js/20c-commands-bar.js'), /tray = editorTray\.strip\(\), docked = editorFilmstrip\.active\(\) \|\| lying \|\| !!tray;/);
  const room = sourceOf('overlayRoom', '20e-editor-layout-chip.js');
  assert.match(room, /if \(editorTray\.on\) \{ editorTray\.placeMessage\(\); return; \}/);
  assert.match(room, /if \(editorTray\.on\) \{ editorTray\.sync\(\); editorCommands\.placeBar\(\); editorTray\.placeMessage\(\); return; \}/);
  assert.match(read('src/css/editor-touch-2.css'), /\.editor\.is-tray \.editor-canvas-scroll \{ top: var\(--tray-height\); \}/);
  assert.match(read('src/js/20c-commands-spelling.js'), /runSafely\('tray', \(\) => editorTray\.apply\(\)\);/);
});

test('E3, E6, E7, E8: the fill chip keeps off the grip, the turn dot off the handles, the ghost\'s words inside it, a press on the grip keeps the keyboard on the slide', () => {
  const chip = read('src/js/20e-editor-layout-chip.js');
  assert.match(chip, /own = this\.selectionBox\(info\.box\)/);
  assert.match(sourceOf('dupFill', '20e-editor-layout-chip.js'), /selectionBox\(box\) \{[^]*\[outline, \.\.\.outline\.children\]/);
  const css = read('src/css/editor-canvas.css');
  assert.match(css, /\.editor-selection \.editor-rotate, \.editor-selection\.is-free \.editor-move \{ left: var\(--mid-x, 50%\); \}/);
  assert.match(css, /\.editor-selection\.is-near-top \.editor-rotate \{ top: calc\(var\(--off-top, 0px\) - 4px\); margin-left: calc\(var\(--handle\) \* 1\.6\); \}/);
  assert.match(css, /\.editor-dup-ghost::after \{[^}]*max-width: calc\(100% - 8px \/ var\(--editor-scale, \.5\)\);[^}]*overflow: hidden;/);
  assert.equal(text('editor.dupGhostGap'), 'Next {key} · {gap} px apart');
  assert.match(sourceOf('onPointerDown', '18-canvas-select.js'), /if \(handle && this\.selected\) \{\s*this\.keepKeysOnSlide\(\);/);
});
