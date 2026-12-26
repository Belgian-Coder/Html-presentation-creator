// Unit tests of round 354: the last audit's four fixes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = name => readFileSync(new URL('../src/js/' + name, import.meta.url), 'utf8');

test('a private comment with > inside a translation is removed whole', () => {
  const pattern = /<\/?[a-z][^\t\n\f\r />]*(?![^\t\n\f\r />])(?:[\t\n\f\r /]*[^\t\n\f\r />][^\t\n\f\r />=]*(?![^\t\n\f\r />=])(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"[^"]*"|'[^']*'|[^\t\n\f\r >"'][^\t\n\f\r >]*(?![^\t\n\f\r >])|(?=>))|(?![\t\n\f\r ]*=)))*[\t\n\f\r /]*>/gi;
  assert.ok(source('13-copy-policy.js').includes(pattern.source + '/gi'));   // (after the comments, which are stepped over)
  assert.deepEqual('<b data-editor-note="A -> B">w</b>'.match(pattern), ['<b data-editor-note="A -> B">', '</b>']);
});

test('the phone view does not list a scratch card answer, lost pictures are said, drawing ids stay apart', () => {
  assert.match(source('16c-phone-view-words.js'), /\.quiz-answers, \.fx-poll, \.fx-scratch/);
  assert.match(source('17-editor-slides-add.js'), /editor\.slidesPastedNoFiles/);
  assert.match(source('17-editor-core.js'), /'--copy-' \+ suffix/);
});
