// Unit tests of round 244's editor fixes: the gallery slide's copy drops what the copy policy's slideCopy rows name (transcript, kept drawings, planned time),
// a drop of photos goes where it fits, a mouse drag keeps a box on the slide, the Ctrl+D ghost, the short first-use tip, the Form view's number field, and the wiring of the rest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, sourceOf, plain, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const CONFIG = { stage: { width: 1600, height: 900 }, editor: { keepOnSlidePx: 48 } };

test('E1/E2: a gallery slide copied from a full slide keeps no transcript (any language), kept drawing or planned time; its heading and title stay', () => {
  const { cleanCopiedSlide } = load([...DATA_BLOCK_PIECES, 'COPY_POLICY', 'applyCopyPolicy', ['cleanCopiedSlide', '19-tools-clipboard.js']]);
  const doc = parseDocument('<section class="scene" data-name="a-2" data-title="Sales" data-estimate="45" data-transcript="said" data-transcript-nl="gezegd" data-narration-tts="x">' +
    '<div class="content"><h2>Sales</h2></div><svg class="ink-kept" data-ink=""><path d="M0 0"></path></svg><aside class="speaker-notes"></aside></section>');
  const scene = doc.querySelector('section');
  cleanCopiedSlide(scene);
  assert.deepEqual(scene.attributes.map(a => a.name), ['class', 'data-name', 'data-title']);
  assert.equal(scene.querySelector('svg'), null);
  assert.equal(scene.querySelector('h2').textContent, 'Sales');
});

test('E1: the slide copy is a destination of the one copy policy, only in rows that reach one slide (attributes and removals, never data blocks)', () => {
  const { COPY_POLICY } = load(['COPY_POLICY']);
  const rows = COPY_POLICY.filter(row => row[0].split(' ').includes('slideCopy'));
  assert.ok(rows.length >= 8);
  assert.ok(rows.every(row => ['attr', 'attrs', 'remove'].includes(row[1])));
  const named = rows.map(row => row[2]).join(' ');
  ['data-transcript', 'data-narration', 'data-cues', 'data-speaker', 'data-editor-note', 'data-rid', 'data-advance', 'data-estimate', 'svg[data-ink]'].forEach(name => assert.ok(named.includes(name), name));
  assert.doesNotMatch(sourceOf('cleanCopiedSlide', '19-tools-clipboard.js'), /\/\^data-/);   // (no hand-written list next to the policy)
});

test('E3: dropped photos go on the slide when a gallery fits off its words, else on a slide of their own; the chooser offers all three places', () => {
  const { galleryChoice, GALLERY_PLACES } = load(['GALLERY_PLACES', 'galleryChoice']);
  assert.equal(galleryChoice.placeFor({ crowded: false }), 'here');
  assert.equal(galleryChoice.placeFor({ crowded: true }), 'slide');
  assert.deepEqual(plain(GALLERY_PLACES.map(([where]) => where)), ['here', 'slide', 'each']);
  const choose = sourceOf('choose', '20e-editor-layout-chip.js');
  assert.match(choose, /top\.id !== state\.step\) \{ this\.hide\(\); return; \}/);   // (never undoes a later change)
  assert.match(choose, /editor\.history\.pop\(\);\s*editor\.restore\(top\);/);   // (the drop's own step goes back: no redo step, one step per choice)
  assert.match(sourceOf('pasteGallery', '19-tools-clipboard.js'), /galleryChoice\.start\(/);
  assert.match(sourceOf('gallerySlide', '19-tools-clipboard.js'), /editor\.edit\([\s\S]*placeGallery\(groups\[index\], [^)]*\), names\[index\], true, true\)/);   // (every slide joins the one undo step)
});

test('E8: a copying drag is the undo step Copy by dragging (as for a layout block); one dropped photo is Add picture', () => {
  assert.match(sourceOf('startDrag', '18-canvas-drag.js'), /editor\.nextLabel = copying \? ui\('editor\.historyDragCopy'\)/);
  assert.match(sourceOf('pasteImageData', '19-tools-clipboard.js'), /dropped \? ui\('editor\.historyAddPicture'\) : null/);
  assert.match(readFileSync(new URL('../src/js/20c-commands-bar.js', import.meta.url), 'utf8'), /editorTools\.pasteImage\(file, at, true\)/);
});

test('E9: a mouse drag keeps at least 48 px of a box on the slide; a box already further out goes no further, and comes back freely', () => {
  const { keepOnSlide } = load([['keepOnSlide', '18-canvas-drag.js']], { CONFIG });
  assert.equal(keepOnSlide(1000, 600, 500, 0, 900), 852);   // (dragged far down: its top stays 48 px above the bottom edge)
  assert.equal(keepOnSlide(-900, 100, 300, 0, 1600), -252);   // (far left: 48 px of it stay)
  assert.equal(keepOnSlide(400, 100, 300, 0, 1600), 400);   // (on the slide: as dragged)
  assert.equal(keepOnSlide(1000, 880, 500, 0, 900), 880);   // (already further out: no further, but not pulled back)
  assert.equal(keepOnSlide(500, 880, 500, 0, 900), 500);
  assert.equal(keepOnSlide(900, 100, 20, 0, 900), 880);   // (a box smaller than 48 px: all of it stays)
  const css = readFileSync(new URL('../src/css/editor-canvas.css', import.meta.url), 'utf8');
  assert.match(css, /\.is-off-bottom \.editor-handle\[data-dir\^="s"\][^{]*\{ display: none; \}/);
  assert.match(readFileSync(new URL('../src/js/18-canvas-outline.js', import.meta.url), 'utf8'), /toggle\('is-off-bottom', box\.top \+ box\.height - CONFIG\.stage\.height > handle\)/);
});

test('E-feature: the Ctrl+D ghost goes as far again as the last copy, says the room between, and never off the slide', () => {
  const { duplicateGhostStep } = load([['duplicateGhostStep', '18-canvas-outline.js']], { CONFIG });
  assert.deepEqual({ ...duplicateGhostStep({ x: 200, y: 300 }, { x: 400, y: 300 }, { left: 400, top: 300, width: 150, height: 80 }) }, { dx: 200, dy: 0, gap: 50 });
  assert.deepEqual({ ...duplicateGhostStep({ x: 100, y: 100 }, { x: 100, y: 220 }, { left: 100, top: 220, width: 300, height: 100 }) }, { dx: 0, dy: 120, gap: 20 });
  assert.equal(duplicateGhostStep({ x: 200, y: 300 }, { x: 200, y: 300 }, { left: 200, top: 300, width: 100, height: 100 }), null);
  assert.equal(duplicateGhostStep({ x: 900, y: 300 }, { x: 1300, y: 300 }, { left: 1300, top: 300, width: 200, height: 100 }), null);   // (the next one would leave the slide: Ctrl+D puts it beside, no ghost)
});

test('E10: a first-use tip on a short or narrow window is its first sentence; a big window gets it all', () => {
  const { shortTip } = load([['shortTip', '20c-commands-bar.js']]);
  const text = 'Text: click to type; select words for bold, colour or a link (Ctrl+K). Press / outside a text to find any setting in your own words.';
  assert.equal(shortTip(text, 683, 384), 'Text: click to type; select words for bold, colour or a link (Ctrl+K).');
  assert.equal(shortTip(text, 768, 1024), 'Text: click to type; select words for bold, colour or a link (Ctrl+K).');
  assert.equal(shortTip(text, 1366, 768), text);
  assert.equal(shortTip('Chart: double-click it to edit its numbers.', 683, 384), 'Chart: double-click it to edit its numbers.');
});

test('E6: in the Form view an agenda\'s "01" is a Number field, its words the Title', () => {
  const element = (tag, cls, text) => ({ tagName: tag.toUpperCase(), textContent: text, parentElement: null, getAttribute: name => (name === 'class' ? cls : null),
    matches: selector => selector.split(',').some(one => { one = one.trim(); return one === tag || (cls && one === '.' + cls) || (cls && /^\[class\*="(\w+)"\]$/.test(one) && cls.includes(/"(\w+)"/.exec(one)[1])); }),
    closest: () => null });
  const ui = key => ({ 'editor.partNumber': 'Number', 'editor.formCardTitle': 'Title', 'editor.formSmall': 'Small text', 'editor.formLine': 'Line' }[key] || key);
  const { labelOf } = load([['labelOf', '20g-editor-form.js']], { ui, editorCanvas: { partNameOf: () => 'Text' } });
  assert.equal(labelOf({ kind: 't', element: element('span', 'agenda-number', '01') }, true, true), 'Number');
  assert.equal(labelOf({ kind: 't', element: element('span', '', '02') }, true, true), 'Number');
  assert.equal(labelOf({ kind: 't', element: element('b', '', 'See it') }, true, false), 'Title');
  assert.equal(labelOf({ kind: 't', element: element('small', '', 'layouts that move') }, true, false), 'Small text');
});

test('E4, E5, E7: the start card is a modal dialog in its markup; Esc leaves the Form view before it closes the editor; the form picture is the slide as the file holds it', () => {
  assert.match(sourceOf('open', '20e-editor-welcome.js'), /editor-welcome-card" role="dialog" aria-modal="true" aria-labelledby="welcomeTitle"/);
  const escape = sourceOf('onEscapeKey', '17-editor-keys.js');
  assert.ok(escape.indexOf('editorForm.setView(false)') > 0 && escape.indexOf('editorForm.setView(false)') < escape.indexOf('this.askToClose()'));
  assert.match(sourceOf('drawThumb', '20g-editor-form-2.js'), /editorCanvas\.stillCopyOf\(editorCanvas\.cleanCopy\(\), editor\.modelAssets\(\)\)/);
});
