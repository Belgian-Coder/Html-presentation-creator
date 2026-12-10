// One line from a lead and its small parts (joinedLine, src/js/16c-reading-text.js): "72%", "Mail 9 min ago".
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { joinedLine } = load([['joinedLine', '16c-reading-text.js']]);

test('a sign stays on the number inside the bold lead', () => {
  assert.equal(joinedLine('72', [{ html: '%', sign: true }]), '<p class="rv-line"><b>72%</b></p>\n');
});

test('a small word part follows the lead after a space', () => {
  assert.equal(joinedLine('Mail', [{ html: '9 min ago', sign: false }]), '<p class="rv-line"><b>Mail</b> 9 min ago</p>\n');
});

test('a sign after a word part is a word apart', () => {
  assert.equal(joinedLine('5', [{ html: 'min', sign: false }, { html: '%', sign: true }]), '<p class="rv-line"><b>5</b> min %</p>\n');
});
