// Round 293 fixes (worker 3): the two slug helpers fold accents the same way; the Simple menus read deckTables through dataBlocks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, readRepo } from './helpers.mjs';

test('fileSlug folds accents, so "Équipe été.png" keeps its letters', () => {
  const { fileSlug } = load(['fileSlug']);
  assert.equal(fileSlug('Équipe été.png'), 'equipe-ete-png');
  assert.equal(fileSlug('Überblick'), 'uberblick');
  assert.equal(fileSlug('My Talk!'), 'my-talk');
});

test('slugOf and fileSlug agree on accented Latin words', () => {
  const { fileSlug, slugOf } = load(['fileSlug', 'slugOf']);
  for (const text of ['Équipe été', 'Crème brûlée', 'Überblick', 'Ça va']) assert.equal(slugOf(text), fileSlug(text), text);
});

test('MENU_USED_BY reads deckTables through dataBlocks, never its own JSON.parse', () => {
  const text = readRepo('src/js/20c-commands-menu-mode.js');
  assert.ok(!/JSON\.parse/.test(text.replace(/\/\/.*$/gm, '')), 'no JSON.parse in the menu mode part');
  assert.ok(/dataBlocks\.read\('deckTables'/.test(text));
});
