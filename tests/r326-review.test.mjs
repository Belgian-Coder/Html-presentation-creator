// Round 12 of the loop, from its reviews: rules of a block in a block, typing in Translations, count-ups without a number.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('Update all of a block that sits in another block: the new rules take the place of the old ones there', () => {
  const document = parseDocument('<html><body><div data-block="A"><p data-block="B" data-css="c1">b</p><style data-carried-css="c1">old</style></div></body></html>'), content = document.querySelector('body');
  const { rewriteMasters, dropCarriedRules } = load([['rewriteMasters', '19c-blocks.js'], ['dropCarriedRules', '19c-blocks.js']], { editorCode: { unpackCarried() {} } });
  const made = parseDocument('<html><body><p data-block="B" data-css="c1">b<style data-carried-css="c1">new</style></p></body></html>').querySelector('p');
  const other = { name: 'A', html: 'data-block' };
  let changed = null;
  Object.defineProperty(content, 'firstElementChild', { value: content.querySelector('div') });
  rewriteMasters.call({ markupEdit: (html, edit) => { changed = edit(content); return html; }, instantiate: () => made, keepInnerMarks() {}, dropCarriedRules }, { name: 'B' }, [other]);
  assert.equal(changed, true);
  assert.deepEqual(content.querySelectorAll('style').map(style => style.textContent), ['new']);
});

test('Translations: a translation with formatting that arrives while you type leaves the field alone', () => {
  const field = { value: 'mijn woorden', dataset: { shown: '' }, hidden: false, classList: { toggle() {} } };
  const { chipField } = load([['chipField', '17-editor-languages-2.js']], { document: { activeElement: field } });
  chipField.call({ INLINE_TAG_TEST: /<b>/, makeChipField() { throw new Error('the field is replaced'); } }, { querySelector: selector => (selector === 'textarea' ? field : null) }, { kind: 'text' }, 'met <b>nadruk</b>');
  assert.equal(field.hidden, false);
});

test('a count-up without a number keeps its words, never NaN', () => {
  const { countUpText } = load([['countUpText', '05c-count-ups.js']], {});
  assert.equal(countUpText({ dataset: { to: 'many' }, textContent: 'many' }, parseFloat('many')), 'many');
});

test('on-device AI: the attempt that Try again replaced leaves the download line of the new one alone', async () => {
  const waiting = [], progress = [];
  const { create } = load([['create', '17-editor-ai.js']], { isOffline: () => false, runSafely: (name, run) => run(), ui: key => key });
  const ai = { downloads: {}, usingLocal: () => false, changed() {}, create, globalOf: () => ({ create: asked => new Promise((resolve, reject) => { asked.monitor({ addEventListener: (type, run) => progress.push(run) }); waiting.push({ resolve, reject }); }) }) };
  const first = ai.create('translator', {}).catch(() => 'stopped');
  ai.downloads.translator = 0;
  const second = ai.create('translator', {});
  progress[1]({ loaded: .4, total: 1 });
  waiting[0].reject(new Error('aborted'));
  assert.equal(await first, 'stopped');
  progress[0]({ loaded: .9, total: 1 });
  assert.equal(ai.downloads.translator, .4);
  waiting[1].resolve('ready');
  assert.equal(await second, 'ready');
  assert.equal('translator' in ai.downloads, false);
});
