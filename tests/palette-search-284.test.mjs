// Round 284 E3/E4/MISSING: everyday words find distribute, match size, fit, similar; strikethrough and sub/superscript are commands; first results of old searches stay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain, sourceOf } from './helpers.mjs';

const ctx = load(['commandScore', 'paletteSort', 'rankScore', 'matchRows', 'matchedRows', 'bestFirst', 'COMMANDS', 'COMMAND_WORDS']);
const uiTexts = readFileSync(new URL('../src/data/ui-texts.html', import.meta.url), 'utf8');
const text = key => { const found = uiTexts.match(new RegExp('^\\s*"' + key.replace(/\./g, '\\.') + '": "(.*)",?$', 'm')); return found ? JSON.parse('"' + found[1] + '"') : key; };
const extras = sourceOf('extraCommands');
const extraIds = [...extras.matchAll(/^\s+'?([a-z-]+)'?: \['/gm)].map(match => match[1]);
const extraLabels = Object.fromEntries([...extras.matchAll(/'([a-z-]+)', '(cmd\.[A-Za-z]+)'/g)].map(match => [match[1], match[2]]));
const rows = [...plain(ctx.COMMANDS).map(command => [command[0], command[1]]), ...extraIds.filter(id => id !== 'find').map(id => [id, extraLabels[id]])].map(([id, key]) => ({ id, label: text(key), words: ctx.COMMAND_WORDS[id] || '', group: 'edit', reason: '' }));
const ids = query => ctx.matchRows(rows, query).map(row => row.id);

test('everyday words find the arrange commands', () => {
  assert.ok(['spread-across', 'spread-down'].includes(ids('distribute')[0]), 'distribute');
  assert.ok(['same-width', 'same-height'].includes(ids('match size')[0]), 'match size');
  assert.equal(ids('zoom to fit')[0], 'zoom-fit');
  assert.equal(ids('select similar')[0], 'select-like');
  assert.ok(ids('aspect ratio').includes('free'));
  assert.ok(ids('apply layout to all').includes('change-layout'));
});
test('strikethrough, superscript and subscript are commands', () => {
  assert.equal(ids('strikethrough')[0], 'strikethrough');
  assert.equal(ids('strike through')[0], 'strikethrough');
  assert.equal(ids('superscript')[0], 'superscript');
  assert.equal(ids('subscript')[0], 'subscript');
});
test('align left still finds the text alignment; line up answers to align elements to slide', () => {
  assert.ok(ids('align elements to slide').includes('line-up-centre'));
  assert.equal(ids('align left')[0], 'align-left');
});
test('searches that already worked keep their first result', () => {
  assert.equal(ids('one by one')[0], 'stagger');
  assert.equal(ids('bullets')[0], 'insert-list');
  assert.equal(ids('step')[0], 'history');
  assert.equal(ids('click')[0], 'connect');
  assert.equal(ids('bold')[0], 'bold');
});
