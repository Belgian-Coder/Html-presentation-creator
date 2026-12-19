// Unit tests of Find an action (20c-commands-palette.js, 20c-commands-menu-table.js): the search finds the commands people look for
// (version history, full screen, focus mode, pin the slide list), an action with the words typed ranks above a long setting, and the
// commands that only the menus knew are in the list of rows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain, sourceOf } from './helpers.mjs';

const ctx = load(['commandScore', 'paletteSort', 'rankScore', 'matchRows', 'matchedRows', 'bestFirst', 'COMMANDS', 'COMMAND_WORDS', 'SEARCH_WORDS', 'MENU_ONLY']);
const uiTexts = readFileSync(new URL('../src/data/ui-texts.html', import.meta.url), 'utf8');
const text = key => { const found = uiTexts.match(new RegExp('^\\s*"' + key.replace(/\./g, '\\.') + '": "(.*)",?$', 'm')); assert.ok(found, key + ' is an interface text'); return JSON.parse('"' + found[1] + '"'); };
const search = { rankScore: ctx.rankScore, matchRows: ctx.matchRows, matchedRows: ctx.matchedRows, bestFirst: ctx.bestFirst };
const extras = sourceOf('extraCommands');
const extraIds = [...extras.matchAll(/^\s+'?([a-z-]+)'?: \['/gm)].map(match => match[1]);
const extraLabels = Object.fromEntries([...extras.matchAll(/'([a-z-]+)', '(cmd\.[A-Za-z]+)'/g)].map(match => [match[1], match[2]]));

/** The action rows (as the palette makes them) for the ids; the label is the real interface text. */
function actionRow(id, labelKey) { return { id, label: text(labelKey), words: ctx.COMMAND_WORDS[id] || '', group: 'edit', reason: '' }; }
const rowsFor = () => [...plain(ctx.COMMANDS).map(command => [command[0], command[1]]), ...extraIds.filter(id => id !== 'find').map(id => [id, extraLabels[id]])].map(([id, key]) => actionRow(id, key));
const best = (query, rows = rowsFor()) => search.matchRows(rows, query).map(row => row.id);

test('Find an action lists the commands that only the menus had: focus, timeline, pin the docks, full screen', () => {
  assert.deepEqual(plain(['focus', 'timeline', 'pin-left', 'pin-right', 'fullscreen'].filter(id => !extraIds.includes(id))), []);
  const source = sourceOf('entries', '20c-commands-palette.js');
  for (const id of ['pin-left', 'pin-right', 'focus', 'timeline', 'fullscreen']) assert.ok(source.includes("'" + id + "'"), id + ' is a row of entries()');
});

test('everyday words find the command', () => {
  assert.equal(best('version history')[0], 'versions');
  assert.equal(best('full screen')[0], 'fullscreen');
  assert.equal(best('focus mode')[0], 'focus');
  assert.equal(best('pin slide list')[0], 'pin-left');
  assert.ok(best('autosave').includes('save') && best('autosave').includes('versions'));
  assert.deepEqual(plain(best('xyzzy')), []);
});

test('an action that has the typed words ranks above a long setting that says them in its sentence', () => {
  const setting = { id: 'set:slide:transition', setting: true, group: 'settings', label: 'Smart transitions: a slide without its own transition morphs when it shares parts with the slide before, pushes into a new chapter, else slides in', search: '', reason: '' };
  const rows = [setting, ...rowsFor()];
  assert.equal(best('new slide', rows)[0], 'add-slide');
  assert.ok(best('new slide', rows).indexOf('add-slide') < best('new slide', rows).indexOf(setting.id));
});

test('a command that can run now comes before a greyed one of the same fit', () => {
  const rows = [{ id: 'a', label: 'Align left', words: '', group: 'edit', reason: 'select an element first' }, { id: 'b', label: 'Align right', words: '', group: 'edit', reason: '' }];
  assert.deepEqual(plain(search.matchRows(rows, 'align').map(row => row.id)), ['b', 'a']);
});

test('the whole name beats the start of a name, and a shorter name beats a longer one', () => {
  assert.ok(ctx.commandScore('Save', '', 'save') > ctx.commandScore('Save as new file…', '', 'save'));
  assert.ok(ctx.commandScore('Save as', '', 'save') > ctx.commandScore('Save a narrated copy', '', 'save'));
  assert.equal(ctx.commandScore('Bold', '', 'xyz'), 0);
});
