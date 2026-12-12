// Round 226 editor fixes: each check fails on the code before the fix.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(ROOT, path), 'utf8');
/** The text of the method `name` of an object in `file`, up to the next method at the same indentation. */
const method = (file, name) => { const text = read(file), at = text.search(new RegExp('^    (async )?' + name + '\\(', 'm')); assert.ok(at >= 0, name + ' not found'); const rest = text.slice(at + 1); const end = rest.search(/^    \S/m); return end < 0 ? rest : rest.slice(0, end); };

test('editor.close ends a ▶ Play and an effect preview, and the touch leftovers', () => {
  const close = method('src/js/17-editor-core-editor.js', 'close');
  assert.ok(/editorTools\.stopPlaying\(\)/.test(close) && /editorEffects\.endPreview\(\)/.test(close) && /editorTouch\.onClose\(\)/.test(close));
  const onClose = method('src/js/20f-editor-touch-start.js', 'onClose');
  assert.ok(/interfaceTexts\.adapt = null/.test(onClose) && /--toast-room/.test(onClose) && /history\.back\(\)/.test(onClose));
});

test('the tour and an editor window never stack', () => {
  assert.ok(/editorTour\.end\(\)/.test(method('src/js/17-editor-templates-dialog.js', 'openDialog')));
  assert.ok(/editor\.closeDialog\(\)/.test(method('src/js/20c-editor-commands-2.js', 'start')));
});

test('modalWindow answers keys while the keyboard is on the page', () => {
  const text = read('src/js/09-controls-modal.js');
  assert.ok(/document\.addEventListener\('keydown', event => modalWindow\.onDocumentKey\(event\), true\)/.test(text));
  assert.ok(/trapTab\(top, event\)/.test(text) && /this\.escapes\.get\(top\)/.test(text));
  assert.ok(/this\.open = this\.open\.filter\(item => item !== element\)/.test(text), 'hide forgets the window');
});

test('the Insert menu fade is an overlay, not a mask that lets the buttons show through', () => {
  const css = read('src/css/editor-panels.css');
  assert.ok(!/is-more-below \{[^}]*mask-image/.test(css));
  assert.ok(/\.editor-menu\.is-more-below::after/.test(css));
});

test('the new slide from a layout selects its title; the editor says lang="en"; the draft counts real slides', () => {
  assert.ok(/editorCanvas\.selectElement\(title\)/.test(method('src/js/17-editor-slides.js', 'welcomeNewSlide')));
  assert.ok(/setAttribute\('lang', 'en'\)/.test(read('src/js/17-editor-screen.js')));
  assert.ok(/editor\.element\.appendChild\(layer\)/.test(method('src/js/20e-editor-welcome.js', 'open')), 'the start screen sits inside the editor, which says lang="en"');
  const summary = read('src/js/17-editor-storage.js');
  assert.ok(/new DOMParser\(\)\.parseFromString\(withoutBinary\(await draftText\(draft\)\)/.test(summary) && !/text\.match\(\/<section/.test(summary));
});

test('the interface texts never read a translated table', () => {
  const text = read('src/js/04-texts.js');
  assert.ok(!/translated\(|fromLanguages|EDITOR_TEXT_KEY/.test(text));
});

test('Change layout: a title with no place goes into the first text place; one undo step named Change layout', () => {
  const text = read('src/js/17-editor-slides.js');
  assert.ok(/titleAsText = oldHeading/.test(text) && /\[\{ key: titleAsText, parts: \[titleAsText\] \}\]/.test(text));
  assert.ok(/this\.nextLabel = ui\('editor\.historyChangeLayout'\)/.test(text));
  assert.ok(/"editor\.historyChangeLayout"/.test(read('src/data/ui-texts.html')));
});

test('a split heading keeps the author label; run-time draw lengths stay out of copies; ink guards an empty talk', () => {
  const motion = read('src/js/07-components-motion.js');
  assert.ok(/data-split-label/.test(motion) && !/splitLabel/.test(motion));
  assert.ok(/--draw-length/.test(read('src/js/18-editor-canvas-3.js').replace(/\n/g, ' ').match(/\[data-draw\][^;]*--draw-length[^;]*;/)?.[0] || ''));
  const ink = read('src/js/09-controls-ink.js');
  assert.ok(/!scenes\[state\.currentIndex\]/.test(ink) && /!scenes\[index\]/.test(ink));
});

test('Find an action files exports under File, not Edit', () => {
  const table = read('src/js/20c-commands-menu-table.js');
  assert.ok(/'export-pdf'[^\]]*\]\.forEach\(id => \{ if \(!MENU_OF\[id\]\) MENU_OF\[id\] = 'file'/.test(table.replace(/\n\s*/g, ' ')));
});

test('the tabs of a docked panel on a touch laptop name only the open tab', () => {
  assert.ok(/@media \(min-width: 600px\) and \(max-width: 899px\), \(min-width: 2000px\)/.test(read('src/css/editor-touch.css')));
});
