// Round 292 B, fixer 1: a placeholder file name gives no alt text, and no editor rule styles a later sibling with :has(~ ...).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { load } from './helpers.mjs';

const { altOfFile } = load([['altOfFile', '18-editor-canvas-2.js']]);

test('a test or temp file name is no description', () => {
  for (const name of ['test.png', 'Test 2.png', 'tmp.jpg', 'temp (3).png', 'sample.png', 'pasted.png', 'new.png']) assert.equal(altOfFile({ name }), '', name);
  assert.equal(altOfFile({ name: 'Test results chart.png' }), 'Test results chart');
  assert.equal(altOfFile({ name: 'Photo of our 2024 team.jpg' }), 'Photo of our 2024 team');
});

test('no editor style sheet has a :has(~ ...) rule (it styles a later sibling and styles the page again at every change)', () => {
  const found = [];
  for (const file of readdirSync('src/css').filter(name => /^editor-.*\.css$/.test(name))) {
    readFileSync('src/css/' + file, 'utf8').split('\n').forEach((line, at) => { if (/:has\(\s*~/.test(line)) found.push(file + ':' + (at + 1)); });
  }
  assert.deepEqual(found, []);
});
