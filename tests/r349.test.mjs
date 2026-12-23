// Unit tests of round 349: exports: stage directions stay out of reader notes, a one-slide carousel saves both files, faded blocks are not content.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';

const source = name => readFileSync(new URL('../src/js/' + name, import.meta.url), 'utf8');

test('the notes of a reader copy leave out stage directions too', () => {
  const asked = [];
  const { notesWithoutSamples } = load([['notesWithoutSamples', '13-copy-policy.js']], { dropBridgeLines: (own, isPrivate) => { asked.push(isPrivate); return own; }, isPresenterOnlyLine: 'stage' });
  const aside = { cloneNode: () => ({ querySelectorAll: () => [] }) };
  notesWithoutSamples(aside, true);
  notesWithoutSamples(aside);
  assert.deepEqual(asked, ['stage', undefined], 'undefined takes the bridge lines, the default of dropBridgeLines');
  for (const name of ['17-editor-pptx.js', '17-editor-reading-version.js']) assert.match(source(name), /notesWithoutSamples\([^\n]*\), true\)/, name);
});

test('a one-slide carousel waits between the picture and the PDF, and zoom looks at the parents too', () => {
  assert.match(source('17-editor-carousel.js'), /if \(options\.png && options\.pdf\) await/);
  assert.match(source('17-editor-outline-pictures-2.js'), /for \(let node = element; node && node !== copy; node = node\.parentElement\)/);
});
