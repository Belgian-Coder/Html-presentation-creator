// Round 14 of the loop: windows whose bright button is the step that helps (Make this file smaller, Transcripts, Slides from an outline).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf } from './helpers.mjs';

/** A stand-in element: its classes, its hidden mark and the parts it finds. */
const part = (found = {}) => { const names = new Set(); return { hidden: false, style: {}, names, classList: { toggle: (name, on) => { if (on) names.add(name); else names.delete(name); } }, querySelector: selector => found[selector] || null, closest: () => null }; };

test('Make this file smaller: the button that makes it smaller is the bright one, Done only when nothing does', () => {
  const run = (fonts, count) => {
    const drop = fonts ? part() : null, done = part(), corner = part(), apply = part(); done.names.add('is-primary');
    apply.closest = () => ({ style: {} });
    const box = part({ '.shrink-fonts-drop': drop, '.shrink-file-apply': apply });
    box.closest = () => part({ '.editor-dialog-x': corner, '[data-action="close-dialog"]:not(.editor-dialog-x)': done });
    const { paint } = load([['paint', '17-editor-file-shrink.js']], { mediaInventory: { megabytes: String }, ui: key => key });
    paint.call({ grid: { querySelector: () => box }, items: [], results: new Map(), totals: () => ({ before: 2, after: 1, count, waiting: 0 }) });
    return { fonts: !!drop && drop.names.has('is-primary'), done: done.names.has('is-primary'), apply: !apply.disabled };
  };
  assert.deepEqual(run(true, 0), { fonts: true, done: false, apply: false });
  assert.deepEqual(run(true, 3), { fonts: false, done: false, apply: true });
  assert.deepEqual(run(false, 0), { fonts: false, done: true, apply: false });
});

test('Slides from an outline: no "Insert 0 slides"; Transcripts: a button to the switch its line names', () => {
  assert.match(sourceOf('open', '17-editor-outline-pictures.js'), /!result\.slides\.length \? ui\(start \? 'notesStart\.goNone' : 'editor\.outlineInsertNone'\)/);
  assert.match(sourceOf('wireDialog', '16-transcript-keeper.js'), /settingsPanel\.openAt\('transcriptKeep'\)/);
});
