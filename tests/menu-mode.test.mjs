// Unit tests of the Simple menus (round 287, src/js/20c-commands-menu-mode.js): every row Simple lists is a row of its menu in MENUS
// (or of the AI menu), and Simple stays a short list: 35 to 50 top-level items.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

const { MENUS, SIMPLE_MENUS } = load(['MENUS', 'SIMPLE_MENUS']);
const aiPart = readFileSync(new URL('../src/js/20c-commands-ai.js', import.meta.url), 'utf8');
/** The command ids and submenu label keys at the top of each menu (a submenu's own rows are not top level). */
const topLevel = Object.fromEntries(MENUS.map(([id, , rows]) => [id, rows.map(row => (Array.isArray(row) ? row[0] : row)).filter(row => typeof row === 'string' && row !== '-')]));

test('every row Simple lists is a top-level row of its menu', () => {
  const missing = Object.entries(SIMPLE_MENUS).flatMap(([menu, keys]) => keys.filter(key => menu === 'ai' ? !aiPart.includes("['ai', 'menu.ai', ['" + key + "'") : !(topLevel[menu] || []).includes(key)).map(key => menu + ':' + key));
  assert.deepEqual(plain(missing), []);
});

test('Simple shows 35 to 50 top-level items', () => {
  const count = Object.values(SIMPLE_MENUS).reduce((sum, keys) => sum + keys.length, 0);
  assert.ok(count >= 35 && count <= 50, 'Simple lists ' + count + ' items');
});
