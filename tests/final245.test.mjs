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
  assert.equal(r.translatePaceOf({ done: 5, first: 60000 }, 62000, 250), 500, 'four texts in 2 s after the first: 0.5 s each, the minute of loading left out');
});

test('F3: "→" and "->" bridge lines of the notes never reach a narration or a narrated copy\'s transcript (editorNarration.notesOf)', () => {
  const r = load(['isBridgeLine', 'isPresenterHint', 'editorNarration'], { deckLanguages: { translationOf: () => null } });
  assert.equal(r.isBridgeLine('→ Now the numbers'), true);
  assert.equal(r.isBridgeLine('  -> Next: the demo'), true);
  assert.equal(r.isBridgeLine('Growth went up → 12%'), false);
  const item = (text, step) => ({ textContent: text, querySelector: () => null, hasAttribute: () => false, getAttribute: name => (name === 'data-note-step' && step ? String(step) : null) });
  const items = [item('Welcome everyone.'), item('→ Now the numbers', 2), item('-> and then the demo'), item('Thanks.', 1)];
  const scene = { querySelector: () => ({ querySelectorAll: () => items }) };
  assert.deepEqual(JSON.parse(JSON.stringify(r.editorNarration.notesOf(scene, ''))), [{ text: 'Welcome everyone.', step: 0 }, { text: 'Thanks.', step: 1 }]);
  assert.deepEqual(JSON.parse(JSON.stringify(r.editorNarration.transcriptNotes(scene, ''))), [{ text: 'Welcome everyone.', step: 0 }, { text: 'Thanks.', step: 1 }]);
});

test('F4: inside the what-if every "let go" goes through whatIfLetGo (the full-screen layer keeps the focus), never a bare blur', () => {
  const what = read('src/js/07-fx-what-if.js');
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
  assert.match(read('src/js/07-fx-what-if.js'), /const part = whatIfTrackShare\(down \? touch\.clientY - box\.top : touch\.clientX - box\.left, length, length \* WHAT_IF_THUMB_PX \/ \(range\.offsetWidth \|\| length\)\);/);
});

test('N3: the finger snaps to a preset while it moves, and the code says why', () => {
  assert.match(read('src/js/07-fx-what-if.js'), /snapped to a preset close by while it moves \(so the preset ticks as the finger reaches it/);
});
