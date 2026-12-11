// The editor's own words stay English while the editor is open, but the show pack's words (editor.pack.*) go into the audience files and follow the deck's language.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { sourceOf } from './helpers.mjs';

const EDITOR_TEXT_KEY = vm.runInNewContext(sourceOf('EDITOR_TEXT_KEY').replace(/^\s*const EDITOR_TEXT_KEY = /, '(').replace(/;\s*$/, ')'));

test('editor and menu texts stay English, the show pack texts do not', () => {
  assert.ok(EDITOR_TEXT_KEY.test('editor.draftWhat'));
  assert.ok(EDITOR_TEXT_KEY.test('cmd.showPack'));
  assert.ok(EDITOR_TEXT_KEY.test('menu.file'));
  assert.ok(!EDITOR_TEXT_KEY.test('editor.pack.title'));
  assert.ok(!EDITOR_TEXT_KEY.test('editor.pack.printTitle'));
  assert.ok(!EDITOR_TEXT_KEY.test('slide.next'));
});
