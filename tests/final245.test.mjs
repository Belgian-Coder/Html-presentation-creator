// Unit tests of the round 245 final review fixes: Translate everything after an Undo mid-run (machineTranslation.stop, storeLive, keptOf: F1), its pace from the first text done (translatePaceOf: F11),
// and the source rules of the other fixes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('F1: Undo or Redo stops a run of Translate everything; a text that comes back after it is not stored, and the end line counts the texts in the deck', () => {
  const model = new Map([['a#1|text', { tr: 'A' }], ['b#1|text', { tr: null }]]);
  const r = load(['machineTranslation'], {
    editorLanguages: { rows: () => Array.from(model.keys()).map(key => ({ id: key.split('|')[0], kind: 'text', element: model.get(key) })) },
    deckLanguages: { translationOf: element => element.tr },
    editor: { model: { contains: () => true } },
  });
  const job = { controller: new AbortController(), code: 'de', stored: [['a#1|text', 'A'], ['b#1|text', 'B']], before: new Map() };
  r.machineTranslation.job = job;
  assert.equal(r.machineTranslation.keptOf(job), 1, 'only the text still in the deck as the run stored it');
  r.machineTranslation.stop(true);
  assert.ok(job.controller.signal.aborted && job.undone, 'stop(true) aborts and notes that Undo stopped it');
  assert.equal(r.machineTranslation.storeLive(job, { element: {}, scene: {} }, 'x', 'y', 'label'), false, 'nothing is stored after the stop');
  assert.match(read('src/js/17-editor-undo.js'), /restore\(snapshot\) \{\n\s+machineTranslation\.stop\(true\);/, 'every restore (Undo, Redo) stops the run first');
  assert.match(read('src/data/ui-texts.html'), /"editor\.transMachineUndone": "Stopped, because Undo or Redo changed the slides\. Texts of this run still in the slides: \{count\}\./);
});

test('F11: the time a text takes is measured from the first text done, not from the start (the model load)', () => {
  const r = load(['translatePaceOf']);
  assert.equal(r.translatePaceOf(null, 1000, 250), 250);
  assert.equal(r.translatePaceOf({ done: 2, first: 100 }, 1000, 250), 250, 'a guess until three texts are done');
  assert.equal(r.translatePaceOf({ done: 11, first: 60000 }, 65000, 250), 500, 'ten texts in 5 s after the first: 0.5 s each, the minute of loading left out');
  assert.equal(r.translatePaceOf({ done: 5, first: 60000 }, 62000, 250), 350, 'round 246: four texts measured are blended with the guess (4 in 10), so the time does not swing');
});

test('F3: "→" and "->" bridge lines of the notes never reach a narration or a narrated copy\'s transcript (editorNarration.notesOf)', () => {
  const r = load(['isBridgeLine', 'dropBridgeLines', 'ownNoteText', 'isPresenterHint', 'editorNarration'], { deckLanguages: { translationOf: () => null } });
  assert.equal(r.isBridgeLine('→ Now the numbers'), true);
  assert.equal(r.isBridgeLine('  -> Next: the demo'), true);
  assert.equal(r.isBridgeLine('Growth went up → 12%'), false);
  const item = (text, step) => ({ textContent: text, querySelector: () => null, querySelectorAll: () => [], cloneNode: () => item(text, step), hasAttribute: () => false, getAttribute: name => (name === 'data-note-step' && step ? String(step) : null) });
  const items = [item('Welcome everyone.'), item('→ Now the numbers', 2), item('-> and then the demo'), item('Thanks.', 1)];
  const scene = { querySelector: () => ({ querySelectorAll: () => items }) };
  assert.deepEqual(JSON.parse(JSON.stringify(r.editorNarration.notesOf(scene, ''))), [{ text: 'Welcome everyone.', step: 0 }, { text: 'Thanks.', step: 1 }]);
  assert.deepEqual(JSON.parse(JSON.stringify(r.editorNarration.transcriptNotes(scene, ''))), [{ text: 'Welcome everyone.', step: 0 }, { text: 'Thanks.', step: 1 }]);
});

test('F4: inside the what-if every "let go" goes through whatIfLetGo (the full-screen layer keeps the focus), never a bare blur', () => {
  const what = read('src/js/07-fx-what-if.js') + read('src/js/07-fx-what-if-touch.js');   // (round 246: the finger and the keys have their own part)
  const blurs = what.split('\n').filter(line => /\.blur\(\)/.test(line));
  assert.equal(blurs.length, 1, 'only whatIfLetGo itself blurs: ' + blurs.join(' | '));
  assert.match(blurs[0], /if \(document\.activeElement === active && active\.blur\) active\.blur\(\);/);
  assert.match(what, /done\(\); whatIfLetGo\(range\.closest\('\.fx-what-if'\)\);/, 'a finger lifted');
  assert.match(what, /if \(event\.detail > 0\) whatIfLetGo\(el\);/, 'a mouse click on −, +, Reset or a preset');
  assert.match(what, /range\.addEventListener\('pointerup', \(\) => whatIfLetGo\(el\)\);/);
  assert.match(what, /else if \(event\.key === 'Escape'\) whatIfLetGo\(box\.closest\('\.fx-what-if'\)\);/);
});

test('F5: a finger on the what-if slider maps to the knob\'s middle (half a knob in at each end), not to the whole track', () => {
  const { whatIfTrackShare, WHAT_IF_THUMB_PX } = load(['clamp', 'WHAT_IF_THUMB_PX', 'whatIfTrackShare']);
  assert.equal(WHAT_IF_THUMB_PX, 30);
  assert.match(read('src/css/effects-sankey-whatif.css'), /input\[type="range"\]::-webkit-slider-thumb \{ -webkit-appearance: none; width: 30px;/, 'the same knob as the CSS');
  assert.equal(whatIfTrackShare(15, 230, 30), 0, 'the knob\'s middle at the start');
  assert.equal(whatIfTrackShare(215, 230, 30), 1, 'and at the end');
  assert.equal(whatIfTrackShare(115, 230, 30), 0.5);
  assert.equal(whatIfTrackShare(3, 230, 30), 0, 'before the knob\'s first place: the start');
  assert.equal(whatIfTrackShare(10, 20, 30), 0, 'a track shorter than its knob');
  const touchPart = read('src/js/07-fx-what-if-touch.js');   // (round 246: the finger's part; the full-screen view's knob is a finger's at the least)
  assert.match(touchPart, /const thumb = Math\.max\(length \* WHAT_IF_THUMB_PX \/ \(range\.offsetWidth \|\| length\), range\.closest\('\.phone-slide-view\.is-live'\) \|\| isTouchScreen\(\) \? WHAT_IF_LIVE_THUMB_PX : 0\);/);   // (round 247: on every slide of a finger screen)
  assert.match(touchPart, /const part = whatIfTrackShare\(down \? touch\.clientY - box\.top : touch\.clientX - box\.left, length, thumb\);/);
});

test('N3: the finger snaps to a preset while it moves, and the code says why', () => {
  assert.match(read('src/js/07-fx-what-if-touch.js'), /snapped to a preset close by while it moves \(so the preset ticks as the finger reaches it/);
});

test('F6: the fill chip by a ghost at the slide\'s edge slides along the edge (under the ghost), never falls back onto the copy', () => {
  const { dupFill } = load(['dupFill'], { editorCanvas: { scale: 1, stageElement: { querySelector: () => null, getBoundingClientRect: () => ({ left: 0, top: 0 }) } }, editorTray: { on: false }, CONFIG: { stage: { width: 1600, height: 900 } }, clamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)) });
  const chip = { offsetWidth: 300, offsetHeight: 60, style: {} };
  dupFill.place(chip, { box: { left: 1450, top: 0, width: 150, height: 150 }, step: { dx: 0, dy: 160 } });   // (a column at the right edge: the ghost under the copy)
  assert.deepEqual([chip.style.left, chip.style.top], ['1300px', '318px'], 'under the ghost, moved left onto the slide');
  dupFill.place(chip, { box: { left: 1450, top: 840, width: 150, height: 60 }, step: { dx: -200, dy: 0 } });   // (a row going left along the bottom edge)
  const left = parseFloat(chip.style.left), top = parseFloat(chip.style.top);
  assert.ok(left >= 0 && left + 300 <= 1600 && top >= 0 && top + 60 <= 900, 'on the slide');
  assert.ok(left + 300 <= 1450 || top + 60 <= 840, 'off the copy: ' + [left, top]);
});

test('F7, F8: a vertical step fills the column and its grid says columns × rows as seen; one copy is said in the singular', () => {
  const CONFIG = { stage: { width: 1600, height: 900 }, editor: { fillMax: 40 } };
  const { duplicateFillPlan } = load([['duplicateFillPlan', '18-canvas-outline.js']], { CONFIG });
  const column = JSON.parse(JSON.stringify(duplicateFillPlan({ left: 100, top: 100, width: 300, height: 150 }, { dx: 0, dy: 200, gap: 50 }, 0, true)));
  assert.equal(column.down, true);
  assert.equal(duplicateFillPlan({ left: 100, top: 100, width: 300, height: 150 }, { dx: 400, dy: 0, gap: 100 }, 0, true).down, false);
  const { dupFill } = load(['dupFill']);
  assert.deepEqual(JSON.parse(JSON.stringify(dupFill.gridSize(column))), { columns: column.rows, rows: column.columns }, 'a column: as wide as its rows go');
  assert.deepEqual(JSON.parse(JSON.stringify(dupFill.gridSize({ columns: 4, rows: 2, down: false }))), { columns: 4, rows: 2 });
  const texts = read('src/data/ui-texts.html');
  ['"editor.fillColumn": "Fill the column +{count}"', '"editor.fillRowTipOne": "Fill the row: 1 more copy', '"editor.fillColumnTipOne": "Fill the column: 1 more copy', '"editor.fillDoneOne": "1 copy added, as one step."',
    '"editor.historyFillRowOne": "Filled the row with 1 copy"', '"editor.historyFillColumn": "Filled the column with {count} copies"', '"editor.historyFillColumnOne": "Filled the column with 1 copy"'].forEach(line => assert.ok(texts.includes(line), line));
  const chip = read('src/js/20e-editor-layout-chip.js');
  assert.match(chip, /countText\(plan\.places\.length, 'editor\.fillDoneOne', 'editor\.fillDone'\)/);
  assert.match(chip, /rowButton\.title = countText\(row\.places\.length, 'editor\.fill' \+ line \+ 'TipOne', 'editor\.fill' \+ line \+ 'Tip'\);/);
});

test('N4: the keys on the fill chip and the photo chooser stay on the chip (Delete and the arrows never reach the selected copy); Esc closes; Ctrl shortcuts go on', () => {
  const buttons = [0, 1, 2].map(n => ({ n, focus() { document.activeElement = this; } }));
  const document = { activeElement: buttons[0] };
  const { chipKeys } = load(['chipKeys'], { document });
  const press = (key, extra = {}) => { const event = Object.assign({ key, stopped: false, prevented: false, stopPropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; } }, extra); let closed = false; chipKeys(event, buttons, () => { closed = true; }); return Object.assign(event, { closed }); };
  for (const key of ['Delete', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Tab', 'Home', 'd']) assert.ok(press(key).stopped, key + ' stays on the chip');
  document.activeElement = buttons[0];
  press('ArrowDown'); assert.equal(document.activeElement.n, 1, '↓ goes to the next button');
  press('ArrowUp'); press('ArrowUp'); assert.equal(document.activeElement.n, 2, '↑ goes back, round to the last');
  assert.ok(press('Escape').closed);
  const undo = press('z', { ctrlKey: true });
  assert.ok(!undo.stopped && !undo.prevented, 'Ctrl+Z still goes to the editor');
  const chip = read('src/js/20e-editor-layout-chip.js');
  assert.equal((chip.match(/addEventListener\('keydown', event => chipKeys\(/g) || []).length, 2, 'both chips use it');
});

test('F9: on a short wide window (1366 x 580) the picture tip is one line too: a first sentence past 72 letters ends at its first ";"', () => {
  const { shortTip } = load([['shortTip', '20c-commands-bar.js']]);
  const picture = 'Picture: drag a corner to size it; ✂ Crop, Look and Frame are in the panel; drop another picture on the slide to add it.';
  assert.equal(shortTip(picture, 1366, 580), 'Picture: drag a corner to size it.');
  assert.equal(shortTip(picture, 1920, 560), 'Picture: drag a corner to size it.');
  const text = 'Text: click to type; select words for bold, colour or a link (Ctrl+K). Press / outside a text to find any setting in your own words.';
  assert.equal(shortTip(text, 1366, 580), 'Text: click to type; select words for bold, colour or a link (Ctrl+K).', 'a first sentence of 70 letters stays whole');
  assert.equal(shortTip(picture, 1366, 768), picture, 'a big window gets it all');
});

test('F12: with the local model chosen, nothing says "not set up yet" before the kept files are read (onDeviceAI.localPending)', () => {
  let inits = 0;
  const localAI = { restored: false, files: {}, status: 'not-set-up', reason: 'Pick the runtime pack.', init() { inits++; return Promise.resolve(); } };
  const { onDeviceAI } = load(['onDeviceAI'], { localAI, ui: key => key, aiLocalMissing: parts => ['runtime', 'model'].filter(kind => !parts[kind]) });
  onDeviceAI.usingLocal = () => true;
  assert.equal(onDeviceAI.localPending(), true);
  assert.equal(onDeviceAI.localSetUpNeeded(), '', 'no "not set up" while the files are read');
  assert.equal(onDeviceAI.canTranslate(), false, 'no Translate either');
  assert.ok(inits >= 1, 'the files are asked for');
  localAI.restored = true;
  assert.equal(onDeviceAI.localPending(), false);
  assert.equal(onDeviceAI.localSetUpNeeded(), 'Pick the runtime pack.', 'once read: what is missing');
  localAI.files = { runtime: {}, model: {} };
  assert.equal(onDeviceAI.localSetUpNeeded(), '');
  assert.equal(onDeviceAI.canTranslate(), true);
  assert.match(read('src/js/17-editor-ai-local.js'), /\.then\(\(\) => \{ this\.restored = true;/);
});
