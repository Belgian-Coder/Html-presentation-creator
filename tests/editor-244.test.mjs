// Unit tests of round 244's editor fixes: the gallery slide's copy drops what the copy policy's slideCopy rows name (transcript, kept drawings, planned time),
// a drop of photos goes where it fits, a mouse drag keeps a box on the slide, the Ctrl+D ghost, the short first-use tip, the Form view's number field, and the wiring of the rest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, sourceOf, plain, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const CONFIG = { stage: { width: 1600, height: 900 }, editor: { keepOnSlidePx: 48 } };

test('E1/E2: a gallery slide copied from a full slide keeps no transcript (any language), kept drawing or planned time; its heading and title stay', () => {
  const { cleanCopiedSlide } = load([...DATA_BLOCK_PIECES, 'COPY_UNUSED_TEXTS', 'COPY_POLICY', 'isEmptyData', 'applyCopyPolicy', ['cleanCopiedSlide', '19-tools-clipboard.js']]);
  const doc = parseDocument('<section class="scene" data-name="a-2" data-title="Sales" data-estimate="45" data-transcript="said" data-transcript-nl="gezegd" data-narration-tts="x">' +
    '<div class="content"><h2>Sales</h2></div><svg class="ink-kept" data-ink=""><path d="M0 0"></path></svg><aside class="speaker-notes"></aside></section>');
  const scene = doc.querySelector('section');
  cleanCopiedSlide(scene);
  assert.deepEqual(scene.attributes.map(a => a.name), ['class', 'data-name', 'data-title']);
  assert.equal(scene.querySelector('svg'), null);
  assert.equal(scene.querySelector('h2').textContent, 'Sales');
});

test('E1: the slide copy is a destination of the one copy policy, only in rows that reach one slide (attributes and removals, never data blocks)', () => {
  const { COPY_POLICY } = load(['COPY_UNUSED_TEXTS', 'COPY_POLICY']);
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
  assert.match(choose, /editor\.takeStepBack\(\);\s*editor\.future\.push\([^\n]*\n\s*editor\.restore\(top\);/);   // (the drop's own step goes back, kept for Redo as Undo keeps it; the new place clears it: one step per choice)
  assert.match(sourceOf('pasteGallery', '19-tools-clipboard.js'), /galleryChoice\.start\(/);
  assert.match(sourceOf('gallerySlide', '19-tools-clipboard.js'), /editor\.edit\([\s\S]*placeGallery\(groups\[index\], [^)]*\), names\[index\], true, true\)/);   // (every slide joins the one undo step)
});

test('E8: a copying drag is the undo step Copy by dragging (as for a layout block); one dropped photo is Add picture', () => {
  assert.match(sourceOf('startDrag', '18-canvas-drag.js'), /editor\.nextLabel = copying \? ui\('editor\.historyDragCopy'\)/);
  assert.match(sourceOf('pasteImageData', '19-tools-clipboard.js'), /dropped \? ui\('editor\.historyAddPicture'\) : null/);
  assert.match(readFileSync(new URL('../src/js/20c-commands-bar.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/js/20c-commands-numbers.js', import.meta.url), 'utf8'), /editorTools\.pasteImage\(file, at, true\)/);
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
  assert.match(readFileSync(new URL('../src/js/18-canvas-outline.js', import.meta.url), 'utf8'), /const off = this\.offEdges\(box, handle\);\s*\['left', 'top', 'right', 'bottom'\]\.forEach\(side => outline\.classList\.toggle\('is-off-' \+ side, off\[side\]\)\);/);
});

test("review 244: a box hangs past an edge: that side's handles go only while the opposite side's stay; past both edges they stay, pulled inside", () => {
  const { offEdges } = load([['offEdges', '18-canvas-outline.js']], { CONFIG });
  const off = (left, top, width, height) => plain(offEdges({ left, top, width, height }, 20));
  assert.deepEqual(off(100, 100, 400, 300), { left: false, top: false, right: false, bottom: false });   // (on the slide)
  assert.deepEqual(off(100, 700, 400, 400), { left: false, top: false, right: false, bottom: true });   // (past the bottom: the s handles go, the n ones stay)
  assert.deepEqual(off(-200, -100, 600, 300), { left: true, top: true, right: false, bottom: false });   // (past top and left: s, e and se stay)
  assert.deepEqual(off(100, -100, 400, 1100), { left: false, top: false, right: false, bottom: false });   // (full-bleed height: n and s both stay, corners too)
  assert.deepEqual(off(-100, -100, 1800, 1100), { left: false, top: false, right: false, bottom: false });   // (past all four edges: every handle stays)
  assert.deepEqual(off(-100, 700, 1800, 400), { left: false, top: false, right: false, bottom: true });   // (full width, past the bottom: the n handles stay)
  assert.deepEqual(off(100, 885, 400, 30), { left: false, top: false, right: false, bottom: false });   // (only a little past: pulled inside as before)
});

test('E-feature: the Ctrl+D ghost goes as far again as the last copy, says the room between, and never off the slide', () => {
  const { duplicateGhostStep } = load([['duplicateGhostStep', '18-canvas-outline.js']], { CONFIG });
  assert.deepEqual({ ...duplicateGhostStep({ x: 200, y: 300 }, { x: 400, y: 300 }, { left: 400, top: 300, width: 150, height: 80 }) }, { dx: 200, dy: 0, gap: 50 });
  assert.deepEqual({ ...duplicateGhostStep({ x: 100, y: 100 }, { x: 100, y: 220 }, { left: 100, top: 220, width: 300, height: 100 }) }, { dx: 0, dy: 120, gap: 20 });
  assert.equal(duplicateGhostStep({ x: 200, y: 300 }, { x: 200, y: 300 }, { left: 200, top: 300, width: 100, height: 100 }), null);
  assert.equal(duplicateGhostStep({ x: 900, y: 300 }, { x: 1300, y: 300 }, { left: 1300, top: 300, width: 200, height: 100 }), null);   // (the next one would leave the slide: Ctrl+D puts it beside, no ghost)
});

test('E10: a first-use tip on a short or narrow window is its first sentence; a big window gets it all', () => {
  const { shortTip } = load([['shortTip', '20c-commands-numbers.js']]);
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
  const { labelOf } = load([['labelOf', '20g-editor-form-fields.js']], { ui, editorCanvas: { partNameOf: () => 'Text' } });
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

/** A galleryChoice with a stub editor whose undo list it works on: `placeSteps` (the step ids each placing records), `landing` (run before a placing's promise ends). */
function chooserWith({ landing } = {}) {
  let seq = 0;
  const said = [], frames = [];
  const editor = { history: [], future: [], takeStepBack() { return this.history.pop(); }, element: null, selected: { getAttribute: () => 'a' }, isOpen: () => true, modelScenes: () => [], restored: [],
    snapshot() { return { children: ['now'] }; }, restore(step) { this.restored.push(step.id); } };
  const record = () => { editor.history.push({ id: ++seq, label: 'Gallery' }); editor.future = []; };
  const editorTools = { placePhotos: () => { record(); return Promise.resolve().then(() => landing && landing(editor)); }, galleryHere: () => ({}) };
  const ctx = load(['GALLERY_PLACES', 'galleryChoice'], { editor, editorTools, editorCanvas: { scene: { dataset: { name: 'a' } } }, ui: (key, values) => key + (values ? JSON.stringify(values) : ''),
    announce: text => said.push(text), runSafely: (label, work) => { try { work(); } catch (e) { /* stopped */ } }, requestAnimationFrame: work => frames.push(work),
    document: { querySelector: () => null, addEventListener() {}, removeEventListener() {} }, window: { addEventListener() {}, removeEventListener() {} }, escapeHtml: text => text, uiIcon: () => '' });
  const flush = () => { while (frames.length) frames.shift()(); };
  return { chooser: ctx.galleryChoice, editor, said, flush };
}

test('review 244: a Ctrl+Z during the landing of the photos ends the chooser: a later choice never takes back an earlier edit', async () => {
  const { chooser, editor } = chooserWith({ landing: stub => stub.history.pop() });   // (Ctrl+Z while the photos land on their slide)
  editor.history.push({ id: 99, label: 'Earlier edit' });
  chooser.state = { pictures: [{}, {}], slide: 'a', at: null, where: 'slide', names: ['a'] };
  chooser.place(null);
  await new Promise(done => setTimeout(done, 0));
  assert.equal(chooser.state, null);   // (hidden: the step it would undo is not the drop's)
  chooser.choose('here');
  assert.deepEqual(plain(editor.history.map(step => step.id)), [99]);
  assert.deepEqual(plain(editor.restored), []);
});

test("review 244: another place keeps the drop's step for Redo until the new place is made; a stopped re-placement can be redone", async () => {
  const { chooser, editor, flush } = chooserWith();
  chooser.state = { pictures: [{}, {}], slide: 'a', at: null, where: 'here', names: ['a'] };
  chooser.place({});
  await new Promise(done => setTimeout(done, 0));
  assert.equal(chooser.state.step, 1);
  chooser.choose('slide');
  assert.deepEqual(plain(editor.restored), [1]);
  assert.equal(editor.future.length, 1);
  assert.equal(editor.future[0].id, 1);   // (Ctrl+Y brings the photos back while the new place is not made)
  flush();   // (the new place is made: one new step, the redo list cleared)
  assert.deepEqual(plain(editor.history.map(step => step.id)), [2]);
  assert.equal(editor.future.length, 0);
  // the slide changes before the new place is made: the photos are gone, Ctrl+Y has them
  await new Promise(done => setTimeout(done, 0));
  const stopped = chooserWith();
  stopped.chooser.state = { pictures: [{}, {}], slide: 'b', at: null, where: 'here', names: ['b'] };
  stopped.chooser.place({});
  await new Promise(done => setTimeout(done, 0));
  stopped.chooser.choose('each');
  stopped.flush();   // (the open slide is 'a', not 'b': the re-placement stops)
  assert.equal(stopped.editor.history.length, 0);
  assert.deepEqual(plain(stopped.editor.future.map(step => step.id)), [1]);
});

test('review 244: the chooser says Alt+T only when no message with a button of its own takes Alt+T', async () => {
  const { chooser, said } = chooserWith();
  chooser.state = { pictures: [{}, {}], slide: 'a', at: null, where: 'here', names: ['a'] };
  chooser.say();
  assert.match(said[0], /^editor\.dropChoiceSaid\{/);
  const withToast = load(['GALLERY_PLACES', 'galleryChoice'], { ui: key => key, announce: text => said.push(text), document: { querySelector: css => (css === '.toast.has-action' ? {} : null) } }).galleryChoice;
  withToast.state = { where: 'slide' };
  withToast.say();
  assert.equal(said[1], 'editor.dropChoiceSaidPlain');
  assert.match(read244('src/data/ui-texts.html'), /"editor\.dropChoiceSaidPlain": "Photos placed: \{where\}\."/);
});

const read244 = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
