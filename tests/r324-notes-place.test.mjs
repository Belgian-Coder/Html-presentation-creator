// Round 324: speaker notes written inside the slide's content are the slide's notes for the editor too (Notes field, Change layout), as for the exports.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { load } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const slide = html => parseDocument('<html><body><section>' + html + '</section></body></html>').querySelector('section');

test('notes inside the content are found, and Change layout takes them along', () => {
  const old = slide('<div class="content"><p>Words</p><aside class="speaker-notes"><p>Say this</p></aside></div>'), made = slide('<div class="content"></div><aside class="speaker-notes"><p>Example</p></aside>');
  const { speakerNotesOf, carryNotes } = load([['speakerNotesOf', '17-editor-core.js'], ['carryNotes', '17-editor-slides.js']], {});
  assert.equal(speakerNotesOf(old).textContent.trim(), 'Say this');
  carryNotes(old, made, []);
  assert.equal(made.querySelector('.speaker-notes').textContent.trim(), 'Say this');
});

test('the slide\'s own notes come before ones inside its content', () => {
  const { speakerNotesOf } = load([['speakerNotesOf', '17-editor-core.js']], {});
  assert.equal(speakerNotesOf(slide('<div><aside class="speaker-notes">inner</aside></div><aside class="speaker-notes">own</aside>')).textContent, 'own');
});

test('the assistant reads the notes the same way as it writes them: no part looks for them on its own', () => {
  for (const name of readdirSync('src/js').filter(file => file.startsWith('17-editor-ai-'))) assert.doesNotMatch(readFileSync('src/js/' + name, 'utf8'), /querySelector\(':scope > (?:aside)?\.speaker-notes'\)/, name);
});
