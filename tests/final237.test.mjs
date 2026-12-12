// Unit tests of round 237's final fixes: slide words in the language shown, the file's parts without unused files, and the History list's keys leaving the + Insert search alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { slideWordsHtml } = load(['slideWordsHtml'], { escapeHtml: text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), shownLanguage: () => 'en' });

test('slideWordsHtml: a span with the language of the words when it is not English; the language given wins over the one shown', () => {
  assert.equal(slideWordsHtml('Hello <b>'), 'Hello &lt;b>');
  assert.equal(slideWordsHtml('Hallo', 'nl'), '<span lang="nl">Hallo</span>');
  assert.equal(slideWordsHtml('Bonjour', 'fr-BE'), '<span lang="fr-BE">Bonjour</span>');
  assert.equal(slideWordsHtml('Hello', 'en-GB'), 'Hello');
});

function historyKey(target, key) {
  const { editorLayers } = load(['editorLayers'], { gridNeighbour: () => null, editor: {}, editorGallery: {}, document: { activeElement: null } });
  const layers = Object.assign(Object.create(editorLayers), { historyList: { querySelectorAll: () => [] }, historyButton: null, closeHistory() { this.closed = true; } });
  const event = { key, target, preventDefault() { this.prevented = true; } };
  return { handled: layers.onHistoryKey(event), event, layers };
}
const inSearch = { closest: selector => (selector === '.insert-search' ? {} : null) }, elsewhere = { closest: () => null };

test('onHistoryKey: keys typed in the + Insert search stay with it (not Escape), other keys close the list as before', () => {
  for (const key of ['a', 'Backspace', 'ArrowDown', 'ArrowLeft', 'Enter', ' ']) {
    const run = historyKey(inSearch, key);
    assert.equal(run.handled, false, key);
    assert.ok(!run.event.prevented && !run.layers.closed, key);
  }
  const escape = historyKey(inSearch, 'Escape');
  assert.equal(escape.handled, true);
  assert.ok(escape.layers.closed);
  const other = historyKey(elsewhere, 'a');
  assert.equal(other.handled, true);
  assert.ok(other.layers.closed && other.event.prevented);
});
