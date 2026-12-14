// The shared speaker-notes writer (speakerNotesOf, ensureSpeakerNotes, writeSpeakerNotes in src/js/17-editor-core.js) on a small document.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const { speakerNotesOf, ensureSpeakerNotes, writeSpeakerNotes } = load(['speakerNotesOf', 'ensureSpeakerNotes', 'writeSpeakerNotes', 'noteLinesOf']);   // (round 251: the steps option reads lines with noteLinesOf)
const slide = html => parseDocument('<section class="scene" data-name="a">' + html + '</section>').children[0];
const notesHtml = scene => speakerNotesOf(scene) && speakerNotesOf(scene).outerHTML;

test('writes one paragraph per non-empty line and escapes nothing itself (textContent)', () => {
  const scene = slide('');
  writeSpeakerNotes(scene, ' first \n\n<b>second</b>\n');
  assert.equal(notesHtml(scene), '<aside class="speaker-notes"><p>first</p><p><b>second</b></p></aside>');
  assert.equal(scene.children.filter(node => node.text !== undefined).map(node => node.text).join('|'), '  |\n    ');
});
test('a list of lines works too, and empty text keeps or clears the notes', () => {
  const scene = slide('');
  writeSpeakerNotes(scene, ['a', '', 'b']);
  assert.equal(notesHtml(scene), '<aside class="speaker-notes"><p>a</p><p>b</p></aside>');
  assert.ok(writeSpeakerNotes(scene, '  \n '));
  assert.ok(speakerNotesOf(scene));
  assert.equal(writeSpeakerNotes(scene, '', { clear: true }), null);
  assert.equal(speakerNotesOf(scene), null);
  assert.equal(writeSpeakerNotes(slide(''), ''), null);   // (no notes made for nothing)
});
test('steps and starter tips', () => {
  const scene = slide('<aside class="speaker-notes"><p data-sample="">Tip</p></aside>');
  writeSpeakerNotes(scene, '2: on click\nTip\nplain', { steps: true, sample: 'kept' });
  assert.equal(notesHtml(scene), '<aside class="speaker-notes"><p data-note-step="2">on click</p><p data-sample="">Tip</p><p>plain</p></aside>');
  const all = slide('');
  writeSpeakerNotes(all, ['tip'], { sample: true });
  assert.equal(notesHtml(all), '<aside class="speaker-notes"><p data-sample="">tip</p></aside>');
  const noSteps = slide('');
  writeSpeakerNotes(noSteps, '3: text');
  assert.equal(notesHtml(noSteps), '<aside class="speaker-notes"><p>3: text</p></aside>');
});
test('ensureSpeakerNotes reuses the notes and runs onCreate only for a new one', () => {
  const scene = slide('');
  let made = 0;
  const first = ensureSpeakerNotes(scene, () => made++);
  assert.equal(ensureSpeakerNotes(scene, () => made++), first);
  assert.equal(made, 1);
});
