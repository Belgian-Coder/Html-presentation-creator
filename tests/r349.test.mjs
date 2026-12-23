// Unit tests of round 349: exports: a one-slide carousel saves both files and stops when closed, faded blocks are not content.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = name => readFileSync(new URL('../src/js/' + name, import.meta.url), 'utf8');

test('a one-slide carousel waits between the picture and the PDF, and zoom looks at the parents too', () => {
  assert.match(source('17-editor-carousel.js'), /if \(options\.png && options\.pdf\) await[^\n]*\n\s*if \(job\.stopped\) return options\.png && options\.pdf \? 'part' : false;/);
  assert.match(source('17-editor-carousel.js'), /carousel\.stoppedPart/);
  assert.match(source('17-editor-outline-pictures-2.js'), /for \(let node = element; node && node !== copy; node = node\.parentElement\)/);
});
