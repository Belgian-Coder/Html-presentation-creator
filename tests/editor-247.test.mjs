// Round 247 editor: the tray that adapts instead of clipping, one undo model (the Form view as slide texts, the caret where the typing began),
// the move grip and turn dot of a small box, the Ctrl+D ghost's words, and the selection bar fully shown after a new selection.
// node --test tests/editor-247.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, sourceOf } from './helpers.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const CONFIG = { editor: { handlePx: 13, ghostWordsMin: { width: 110, height: 32 }, barNearPx: 60, barFadePx: 140, barFreshMs: 3000 } };

test('E1-E3: the tray lays itself out again when its width changes, with icon chips when tight and a second line only when a message has too little room', () => {
  const tray = sourceOf('editorTray', '20e-editor-tray.js');
  assert.match(tray, /new ResizeObserver\(/, 'E3: a panel opened or closed beside the slide: the row is laid out again');
  assert.match(tray, /this\.resize\.observe\(tray\)/);
  assert.match(tray, /if \(this\.resize\) this\.resize\.disconnect\(\);/);
  assert.match(tray, /tray\.classList\.add\('is-tight'\)/, 'E1: chips become icon buttons before anything is cut');
  assert.match(tray, /tray\.classList\.toggle\('is-two-rows', two\)/);
  assert.match(tray, /editor\.element\.classList\.toggle\('is-tray-tall', two\);\s*requestAnimationFrame\(\(\) => \{ if \(editor\.isOpen\(\) && editorCanvas\.stageElement\) editorCanvas\.refitIfResized\(\); \}\)/, 'the slide is fitted under a taller row');
  assert.doesNotMatch(tray, /box\.width \* 0\.45/, 'E2: no 45 % cap that wraps a short tip onto three lines');
  assert.match(tray, /toast\.title = words\.textContent\.trim\(\);/, 'the whole message stays in its tooltip');
  const { TRAY_ROOM } = load([['TRAY_ROOM', '20e-editor-tray.js']]);
  assert.ok(TRAY_ROOM.bar >= 96 && TRAY_ROOM.message >= 120, 'the bar and a message keep a useful room');
  const css = read('src/css/editor-touch-2.css');
  assert.match(css, /\.editor\.is-tray-tall \{ --tray-height: 88px; \}/);
  assert.match(css, /\.editor-tray\.is-tight :is\(\.editor-drop-choice, \.editor-dup-fill\) button > \.chip-words \{ position: absolute; width: 1px; height: 1px;[^}]*clip-path: inset\(50%\);/, 'the names stay for screen readers');
  assert.match(css, /button:is\(\[data-place\], \[data-fill\]\) \{ width: 32px; min-width: 32px; min-height: 32px;/, 'icon buttons stay at least 24 px (WCAG 2.2 target size)');
  assert.match(css, /~ \.toast\.in-tray \{[^}]*white-space: nowrap;[^}]*pointer-events: auto; \}/, 'a message in the row is one line and shows its tooltip');
  assert.match(css, /~ \.toast\.in-tray > \.toast-words \{ flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; \}/);
  assert.doesNotMatch(css, /max-width: min\(46vw, 340px\)/);
  const chip = read('src/js/20e-editor-layout-chip.js');
  assert.match(chip, /\['here', 'editor\.dropHere', 'image'\], \['slide', 'editor\.dropNewSlide', 'filePlus'\], \['each', 'editor\.dropEachSlide', 'images'\]/);
  assert.match(chip, /data-place="' \+ where \+ '" title="' \+ escapeHtml\(ui\(key\)\) \+ '">' \+ chipWords\(icon, ui\(key\)\)/, 'each choice has its name as a tooltip');
  const { chipWords } = load([['chipWords', '20e-editor-layout-chip.js']], { uiIcon: (name, extra) => '<svg class="ic ' + extra + '" data-icon="' + name + '"></svg>', escapeHtml: text => text.replace(/</g, '&lt;') });
  assert.equal(chipWords('grid', 'Grid 2 × 3'), '<svg class="ic chip-icon" data-icon="grid"></svg><span class="chip-words">Grid 2 × 3</span>');
});

test('E4: a Form view field is a slide text for Ctrl+Z: the editor\'s undo, never the browser\'s, also after Tab', () => {
  const { fieldUndoesItself } = load([['fieldUndoesItself', '17-editor-keys.js']]);
  const field = (kind, inForm, editable) => ({ isContentEditable: editable, closest: selector => (selector === '.editor-form' && inForm ? {} : selector === '.editor-stage' ? null : null), matches: selector => (selector === '.editor-form-input' ? inForm : kind === 'textarea' && /textarea/.test(selector)) });
  const editor = { fieldsTyped: new WeakSet(), element: { contains: () => true }, fieldUndoesItself };
  const typedNotes = field('textarea', true, false);
  editor.fieldsTyped.add(typedNotes);
  assert.equal(editor.fieldUndoesItself(field('div', true, true), true), false, 'a text field of the Form view');
  assert.equal(editor.fieldUndoesItself(typedNotes, true), false, 'the notes field of the Form view, typed in');
  const panelText = field('textarea', false, false);
  editor.fieldsTyped.add(panelText);
  assert.equal(editor.fieldUndoesItself(panelText, true), true, 'a panel field typed in keeps its own undo');
  assert.equal(editor.fieldUndoesItself(field('div', false, true), true), true, 'a text field elsewhere (the Find field) keeps its own undo');
  const keys = read('src/js/17-editor-keys.js');
  assert.match(keys, /const formPlace = typing && !!active\.closest\('\.editor-form'\) && !!active\.dataset\.formKey \? \{ form: active\.dataset\.formKey, offset: \(editorForm\.caretOf\(active\) \|\| \[0\]\)\[0\] \} : null;/);
  assert.match(keys, /else if \(formPlace\) this\.keepFocusAfterUndo\(formPlace\);/);
  const keep = sourceOf('keepFocusAfterUndo', '17-editor-undo.js');
  assert.match(keep, /\.editor-form-card\.is-current \[data-form-key="' \+ CSS\.escape\(place\.form\) \+ '"\]/);
  assert.match(keep, /editorForm\.setCaret\(field, \[place\.offset, place\.offset\]\);/);
  assert.match(keep, /document\.addEventListener\('input', typing, true\);/, 'letters typed right after the undo keep their caret');
  assert.match(read('src/js/17-editor-screen.js'), /element\.addEventListener\('beforeinput', event => noteTypingStart\(event\.target\), true\);/);
});

test('E9: an undo of the typing puts the caret where that typing began, not at the end of its words', () => {
  const host = { matches: selector => selector === 'input, textarea', closest: selector => (selector === '.editor-form' ? {} : null), selectionStart: 4 };
  const typed = { label: 'Typing' }, editor = { history: [{}, typed] };
  const editorCanvas = { typingRecorded: false, typedAt: 0, typingPauseMs: 1000, typingCaret: null, typingStep: { step: typed } };
  const ctx = load([['noteTypingStart', '17-editor-keys.js'], ['typingStartIn', '17-editor-keys.js']], { editorCanvas, editor, Date, textCaretOffset: () => 0 });
  ctx.noteTypingStart(host);
  assert.equal(editorCanvas.typingCaret.offset, 4, 'the first letter of a typing step: where the caret was');
  editorCanvas.typingRecorded = true; editorCanvas.typedAt = Date.now();
  host.selectionStart = 9;
  ctx.noteTypingStart(host);
  assert.equal(editorCanvas.typingCaret.offset, 4, 'later letters of the same step change nothing');
  assert.equal(ctx.typingStartIn(host), 4);
  assert.equal(ctx.typingStartIn({}), null, 'another text: not its typing');
  editor.history.push({ label: 'Translate everything' });
  assert.equal(ctx.typingStartIn(host), null, 'a step recorded on top of the typing goes back first: the caret is not put at the typing\'s start');
  editor.history.pop();
  assert.equal(ctx.typingStartIn(host), 4, 'the typing the last step again');
  editorCanvas.typedAt = Date.now() - 2000;
  ctx.noteTypingStart(host);
  assert.equal(editorCanvas.typingCaret.offset, 9, 'after a pause a new step begins here');
  editorCanvas.typingRecorded = false;
  assert.equal(ctx.typingStartIn(host), null, 'no typing open: the caret stays where it is');
  ctx.noteTypingStart({ matches: () => false, isContentEditable: false, closest: () => null });
  assert.equal(editorCanvas.typingCaret.host, host, 'a key elsewhere is no typing');
  const undo = read('src/js/17-editor-undo.js');
  assert.match(undo, /this\.undoneTypingAt = typingStartIn\(document\.activeElement\);[^\n]*\n\s*if \(!this\.history\.length\) return;/, 'asked before the typing is ended');
  assert.match(sourceOf('keepFocusAfterUndo', '17-editor-undo.js'), /place = Object\.assign\(\{\}, place, \{ offset: this\.undoneTypingAt \}\)/);
  assert.match(sourceOf('keepFocusAfterUndo', '17-editor-undo.js'), /active !== text && active\.isConnected\) return;/, 'still in the same text: its caret is placed too');
});

test('E5, E6: a box short or thin on screen loses its middle handles; at the slide\'s foot the grip goes above the box, the turn dot beside it', () => {
  const outline = read('src/js/18-canvas-outline.js');
  assert.match(outline, /outline\.classList\.toggle\('is-short', onScreen\.height < CONFIG\.editor\.handlePx \* 3\.2\);/);
  assert.match(outline, /outline\.classList\.toggle\('is-slim', onScreen\.width < CONFIG\.editor\.handlePx \* 3\.2\);/);
  const css = read('src/css/editor-canvas.css');
  assert.match(css, /\.editor \.editor-selection\.is-short \.editor-handle:is\(\[data-dir="n"\], \[data-dir="s"\]\), \.editor \.editor-selection\.is-slim \.editor-handle:is\(\[data-dir="e"\], \[data-dir="w"\]\) \{ display: none; \}/);
  assert.match(css, /\.editor-selection\.is-near-top\.is-short \.editor-rotate \{ top: calc\(var\(--off-top, 0px\) - 4px\); margin-left: calc\(var\(--handle\) \/ -2\); \}/);
  assert.match(css, /@media not \(pointer: coarse\) \{\n  \.editor-selection\.is-free\.is-near-bottom:not\(\.is-near-top\) \.editor-move \{ top: calc\(-4px - var\(--handle\) \* 2\); bottom: auto; \}/);
  assert.match(css, /\.editor-selection\.is-free\.is-near-bottom:not\(\.is-near-top\) \.editor-rotate \{ top: calc\(-4px - var\(--handle\) \* 1\.9\); margin-left: calc\(var\(--handle\) \* 2\.4\); \}/);
  // the grip above the box (from -4 - 2h to -4 - .75h) clears the top handles (from -4 - .5h) and the turn dot beside it (from 2.4h right of the middle) clears the grip (to 2h)
  const h = 13, grip = { top: -4 - 2 * h, bottom: -4 - 2 * h + 1.25 * h, right: 2 * h }, topHandle = -4 - h / 2, dotLeft = 2.4 * h;
  assert.ok(grip.bottom < topHandle && dotLeft > grip.right);
});

test('E7: the Ctrl+D ghost shows its words only when at least about 110 x 32 px on screen', () => {
  const config = read('src/js/01-config.js');
  assert.match(config, /ghostWordsMin: \{ width: 110, height: 32 \},/);
  assert.match(sourceOf('drawDuplicateGhost', '18-canvas-outline.js'), /box\.width \* this\.scale < CONFIG\.editor\.ghostWordsMin\.width \|\| box\.height \* this\.scale < CONFIG\.editor\.ghostWordsMin\.height/);
});

test('E8: the selection bar is fully shown for a moment after a new selection, however far the click was', () => {
  const bar = { hidden: false, style: {}, classList: { toggle() {}, remove() {} }, getBoundingClientRect: () => ({ left: 0, right: 300, top: 0, bottom: 40 }) };
  const { fadeBar } = load([['fadeBar', '20c-commands-bar.js']], { editor: { element: { querySelector: () => bar } }, editorTouch: { on: false }, CONFIG, Date, Math, clamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)) });
  const commands = { fadeBar, pointerAt: { x: 900, y: 600, onSlide: true }, barShownAt: Date.now() };
  commands.fadeBar();
  assert.equal(bar.style.opacity, 1, 'just shown: full');
  commands.barShownAt = Date.now() - 5000;
  commands.fadeBar();
  assert.equal(bar.style.opacity, 0, 'later, with the pointer far: faded as before');
  assert.match(read('src/js/20c-commands-bar.js'), /if \(this\.barFor !== element\) this\.barShownAt = Date\.now\(\);/);
  assert.match(read('src/js/01-config.js'), /barFreshMs: 3000,/);
});

test('review 6: the second caret check after an undo leaves the caret alone once a key or the person moved it', () => {
  const run = act => {
    const listeners = {}, timers = [], frames = [], placed = [];
    let caret = 0;
    const text = { isContentEditable: true, isConnected: true, contains: node => node === text };
    const document = { activeElement: text, body: {}, addEventListener: (type, fn) => { listeners[type] = fn; }, removeEventListener: type => { delete listeners[type]; } };
    const window = { getSelection: () => ({ rangeCount: 1, anchorNode: text }) };
    const ctx = load([['keepFocusAfterUndo', '17-editor-undo.js']], { document, window, setTimeout: fn => timers.push(fn), requestAnimationFrame: fn => frames.push(fn),
      editorCanvas: { elementAtPath: () => text }, placeTextCaret: (host, offset) => { placed.push(offset); caret = offset; }, textCaretOffset: () => caret, editorForm: {}, CSS: { escape: s => s } });
    const editor = { undoneTypingAt: null, isOpen: () => true, element: { querySelector: () => ({}) }, selected: { getAttribute: () => 'numbers' }, focusRegion() {} };
    ctx.keepFocusAfterUndo.call(editor, { slide: 'numbers', path: [0], offset: 3 });
    frames.forEach(fn => fn());
    act(listeners, value => { caret = value; });
    timers.forEach(fn => fn());   // (the 250 ms check and the end of the listening)
    return placed;
  };
  assert.deepEqual(run(() => {}), [3, 3], 'nothing done after the undo: the second check puts the caret back after a redraw');
  assert.deepEqual(run(listeners => listeners.keydown({ key: 'ArrowRight' })), [3], 'an arrow key after the undo: the second check moves no caret back');
  assert.deepEqual(run((listeners, move) => { move(5); listeners.selectionchange(); }), [3], 'a caret moved by the person (a click): the second check leaves it');
  assert.deepEqual(run((listeners, move) => listeners.selectionchange()), [3, 3], 'the caret where it was put: the selection change was the check\'s own');
  assert.deepEqual(run(listeners => listeners.keydown({ key: 'Shift' })), [3, 3], 'a modifier alone moves nothing');
});

test('review 8: the undo part\'s header names the parts it takes editorForm, translationReview and the caret helpers from', () => {
  const uses = read('src/js/17-editor-undo.js').split('\n').find(line => line.startsWith('//@ uses:'));
  for (const name of ['editorForm', 'translationReview', 'typingStartIn', 'placeTextCaret', 'textCaretOffset']) assert.match(uses, new RegExp('[ ,]' + name + '[ ,]'), name);
  const from = /\(from ([^)]*)\)/.exec(uses)[1].split(', ');
  for (const part of ['20g-editor-form', '17-editor-translate-review', '17-editor-keys']) assert.ok(from.includes(part), part);
});
