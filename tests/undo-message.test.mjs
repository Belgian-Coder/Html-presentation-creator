// The words of an undo or redo message (stepMessageText, src/js/17-editor-core.js; round 234): a deck-wide step names no slide.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { stepMessageText } = load(['stepMessageText']);

test('a step that changed a slide names the slide', () => {
  assert.equal(stepMessageText({ label: 'Edit text', where: 'slide 3', children: ['<a>', '<b>'] }, ['<a>', '<c>'], 'Change'), 'Edit text (slide 3)');
  assert.equal(stepMessageText({ label: 'Add slide', where: 'slide 2', children: ['<a>'] }, ['<a>', '<b>'], 'Change'), 'Add slide (slide 2)');
});

test('a deck-wide step (same slides on both sides) names no slide', () => {
  assert.equal(stepMessageText({ label: 'Theme Swiss', where: 'slide 1', children: ['<a>', '<b>'] }, ['<a>', '<b>'], 'Change'), 'Theme Swiss');
});

test('a theme step names no slide even when the slides differ', () => {
  assert.equal(stepMessageText({ label: 'Theme Swiss', where: 'slide 1', themeChange: true, children: ['<a>'] }, ['<b>'], 'Change'), 'Theme Swiss');
});

test('no label: the fallback; no place: no brackets', () => {
  assert.equal(stepMessageText({ label: '', where: '', children: ['<a>'] }, ['<b>'], 'Change'), 'Change');
});
