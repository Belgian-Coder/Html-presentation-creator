// Round 280 E3: "click step", "order of clicks" and "build" find the animation commands; searches that already had a first result keep it.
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

test('click order phrases find the Animations tab', () => {
  for (const query of ['click step', 'order of clicks', 'sequence']) assert.equal(ids(query)[0], 'tab-animations', query);
  assert.equal(ids('build')[0], 'animate-quick');
  assert.ok(ids('appear on click').includes('animate-quick'));
});
test('two columns finds Insert two columns of text', () => {
  assert.equal(ids('two columns')[0], 'insert-columns');
});
test('searches that already worked keep their first result', () => {
  assert.equal(ids('one by one')[0], 'stagger');
  assert.equal(ids('bullets')[0], 'insert-list');
  assert.equal(ids('step')[0], 'history');
  assert.equal(ids('click')[0], 'connect');
  assert.equal(ids('animation')[0], 'animate-quick');
});
