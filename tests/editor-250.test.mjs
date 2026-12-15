// Round 250 editor: the notes under the slide (its lines, "At click N" steps, the time to say them), the lazy enter delay of the animation presets,
// the Replace all undo label, the empty tray row, the slide list's move buttons on one row, Arrange › Make room, Ctrl+B and Ctrl+M behind a window.
// node --test tests/editor-250.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo as read } from './helpers.mjs';

const { noteLinesOf: notesPaneLinesOf, noteLinesText: notesPaneTextOf } = load([['noteLinesOf', '17-editor-core.js'], ['noteLinesText', '17-editor-core.js']]);   // (round 251: the notes lines of the pane and the Slide tab are one pair of helpers)
const { notesPaneSaySeconds } = load([['notesPaneSaySeconds', '20f-editor-notes-pane.js']]);

test('notes pane: "2: words" is a line at click 2, other lines have no step', () => {
  assert.deepEqual(plain(notesPaneLinesOf('Hello\n2: At the chart\n 3 : Spaced\n0: not a click\nTime 10:30 here')), [
    { step: 0, text: 'Hello' }, { step: 2, text: 'At the chart' }, { step: 3, text: 'Spaced' }, { step: 0, text: '0: not a click' }, { step: 0, text: 'Time 10:30 here' }]);
  assert.deepEqual(plain(notesPaneLinesOf('')), [{ step: 0, text: '' }]);
});

test('notes pane: lines back to text round-trip; empty lines at the end go, a line break inside a line becomes a space', () => {
  const text = 'First\n2: Second\nThird';
  assert.equal(notesPaneTextOf(notesPaneLinesOf(text)), text);
  assert.equal(notesPaneTextOf([{ step: 0, text: 'One' }, { step: 4, text: 'Two\nlines' }, { step: 0, text: '' }, { step: 0, text: '  ' }]), 'One\n4: Two lines');
});

test('notes pane: the time to say counts words at the pace given, up to whole 5 seconds', () => {
  assert.equal(notesPaneSaySeconds('', 140), 0);
  assert.equal(notesPaneSaySeconds('One', 140), 5);
  assert.equal(notesPaneSaySeconds(Array(140).fill('word').join(' '), 140), 60);
  assert.equal(notesPaneSaySeconds(Array(141).fill('word').join(' '), 140), 65);
  assert.equal(notesPaneSaySeconds("It's a well-known fact — 42 % of us", 140), 5);   // ("it's" and "well-known" are one word each; a dash is none)
  assert.equal(notesPaneSaySeconds(Array(70).fill('woord ça').join(' '), 140), 60);   // (Dutch and French words count the same)
});

test('A9: the animation presets read the enter delay on first use, never at load', () => {
  const part = read('src/js/18-editor-canvas.js');
  assert.ok(!/const ENTER_DELAY = /.test(part), 'no top-level read of --scene-enter-delay');
  assert.ok(/get delay\(\) \{ return presetEnterDelay\(\); \}/.test(part));
  let reads = 0;
  const { presetEnterDelay } = load([['presetEnterDelay', '18-editor-canvas.js']], { cssTimeMs: () => { reads++; return 110.4; }, deck: {} });
  assert.equal(reads, 0);
  assert.equal(presetEnterDelay(), 110);
  assert.equal(presetEnterDelay(), 110);
  assert.equal(reads, 1, 'read once');
});

test('E5: Replace all on several slides names how many in its undo step', () => {
  const find = read('src/js/20-editor-find.js'), undo = read('src/js/17-editor-undo.js'), texts = read('src/data/ui-texts.html');
  assert.match(find, /editor\.nextWhere = found\.slides > 1 \? ui\('editor\.historySlides'/);
  assert.match(undo, /typeof this\.nextWhere === 'string' \? this\.nextWhere/);
  assert.match(texts, /"editor\.historySlides": "\{count\} slides"/);
});

test('E6: Move up and Move down are next to each other in the slide\'s menu (round 253: the row of icons became the ⋯ menu)', () => {
  const menu = read('src/js/20f-editor-touch-slides.js');
  const rows = [...menu.slice(menu.indexOf('openSlideMenu(item, x, y)')).matchAll(/row\('([a-z-]+)'/g)].slice(0, 13).map(m => m[1]);   // (round 254: a slide of a chapter also has Fold and Rename the chapter, before Delete; round 256: Start a new chapter here)
  assert.deepEqual(rows, ['add-slide', 'duplicate-slide', 'duplicate-glide', 'change-layout', 'slide-up', 'slide-down', 'slide-move-to', 'overview', 'skip-slide', 'chapter-start', 'chapter-fold', 'chapter-rename', 'delete-slide']);
});

test('F3: an open editor window keeps the app keys (Ctrl+B, Ctrl+M) from the slide behind it', () => {
  const part = read('src/js/20c-commands-menubar.js');
  const guard = part.indexOf("if (!editor.element.querySelector('.editor-dialog').hidden) return false;"), bold = part.indexOf("this.runCommand('bold')"), add = part.indexOf("this.runCommand('add-slide')");
  assert.ok(guard > 0 && guard < bold && guard < add);
});

test('F1 and the room command: no 20 s timer on the Make room chip; Arrange › Make room needs a block over words', () => {
  const place = read('src/js/20e-editor-smart-place.js'), table = read('src/js/20c-commands-menu-table.js'), palette = read('src/js/20c-commands-palette.js');
  assert.ok(!/setTimeout\(\(\) => editorLayoutChip\.hide\(\), 20000\)/.test(place));
  assert.match(table, /'free', 'make-room', 'lock'/);
  assert.match(palette, /needs === 'room' && !smartPlace\.overText\(element\)/);
});

test('plainTextEditable: plaintext-only where the browser keeps it, else true (Firefox before 136); the notes lines, the Form and the Outline views ask it', () => {
  const browser = keeps => ({ document: { createElement: () => { let value = 'inherit'; return { get contentEditable() { return value; }, set contentEditable(v) { if (keeps || v !== 'plaintext-only') value = v; else throw new SyntaxError('bad value'); } }; } } });
  assert.equal(load([['plainTextEditable', '17-editor-outline-view.js']], browser(true)).plainTextEditable(), 'plaintext-only');
  assert.equal(load([['plainTextEditable', '17-editor-outline-view.js']], browser(false)).plainTextEditable(), 'true');
  const pane = read('src/js/20f-editor-notes-pane.js');
  assert.ok(!/contenteditable="plaintext-only"/.test(pane) && /contenteditable="' \+ this\.editable \+ '"/.test(pane) && /this\.editable = plainTextEditable\(\)/.test(pane), 'the notes lines ask plainTextEditable');
  assert.ok(/this\.langAttribute\(\)/.test(pane), 'the notes lines carry the language of the slides');
  assert.ok(/plainTextEditable\(\)/.test(read('src/js/20g-editor-form.js')) && /this\.editable = plainTextEditable\(\)/.test(read('src/js/17-editor-outline-view.js')));
});
