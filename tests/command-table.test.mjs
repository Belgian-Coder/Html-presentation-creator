// Unit tests of the command tables (20c-editor-commands.js, 20c-commands-menu-table.js): every menu row and search word names a
// command that exists, ids are unique, every label is an interface text; and the cutout slider curve (19d-picture-tools.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { load, plain, jsParts } from './helpers.mjs';

const tables = load(['COMMANDS', 'MENUS', 'MENU_ONLY', 'COMMAND_WORDS']);
const ids = tables.COMMANDS.map(row => row[0]);
const known = new Set([...ids, ...tables.MENU_ONLY.map(row => row[0]),
  'find', 'pin-left', 'pin-right', 'timeline', 'fullscreen', 'focus']);   // (editorCommands.commandById makes these six itself)
/** Every command id and submenu label key in a menu's rows. */
function menuIds(rows, out = []) {
  rows.forEach(row => { if (Array.isArray(row)) menuIds(row[1], out); else if (typeof row === 'string' && row !== '-') out.push(row); });
  return out;
}
const uiTexts = readFileSync(new URL('../src/data/ui-texts.html', import.meta.url), 'utf8');

test('command ids are unique', () => {
  assert.deepEqual(plain(ids.filter((id, at) => ids.indexOf(id) !== at)), []);
});

test('every menu row names a command that exists', () => {
  const missing = tables.MENUS.flatMap(([, , rows]) => menuIds(rows)).filter(id => !known.has(id));
  assert.deepEqual(plain(missing), []);
});

test('every everyday search word names a command that exists', () => {
  assert.deepEqual(plain(Object.keys(tables.COMMAND_WORDS).filter(id => !known.has(id))), []);
});

test('every command and menu label is an interface text', () => {
  const keys = [...tables.COMMANDS, ...tables.MENU_ONLY, ...tables.MENUS].map(row => row[1]);
  assert.deepEqual(plain(keys.filter(key => !uiTexts.includes('"' + key + '"'))), []);
});

test('cutoutTolerance: 0 at the left end, 15 in the middle, the maximum at the right, clamped and rounded', () => {
  const context = load(['clamp', 'CUTOUT_TOLERANCE_MAX']);
  const line = jsParts.map(part => part.text).join('\n').split('\n').find(text => /^ *function cutoutTolerance\(/.test(text));   // (a one-line function: load() would read on)
  vm.runInContext(line + '\nglobalThis.cutoutTolerance = cutoutTolerance;', context);
  const { cutoutTolerance } = context;
  assert.equal(cutoutTolerance(0), 0);
  assert.equal(cutoutTolerance(50), 15);
  assert.equal(cutoutTolerance(100), 60);
  assert.equal(cutoutTolerance(150), 60);
  assert.equal(cutoutTolerance('x'), 0);
  assert.equal(cutoutTolerance(33), 6.5);
});
