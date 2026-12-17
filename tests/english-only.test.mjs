// The interface is English only (round 231): there is no translated interface table, and every key of the English table is a plain English text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './helpers.mjs';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const english = JSON.parse(/id="deckUiTexts">\s*(\{[\s\S]*\})\s*<\/script>/.exec(readFileSync(join(SRC, 'data', 'ui-texts.html'), 'utf8'))[1]);

test('no Dutch or French interface table is left', () => {
  assert.ok(!existsSync(join(SRC, 'data', 'ui-texts-lang.html')));
  assert.ok(!/ui-texts-lang/.test(readFileSync(join(SRC, 'manifest.txt'), 'utf8')));
  assert.ok(!('ui.language' in english) && !('ui.labelSep' in english));
});

test('the settings language choice is for the slides and says the interface stays English', () => {
  assert.equal(english['lang.heading'], 'Language of the slides');
  assert.match(english['lang.noteMore'], /interface stays in English/);   // (round 253: in the card's How it works fold)
  assert.match(english['lang.noteMoreViewer'], /interface stays in English/);
});

const JS_PARTS = readFileSync(join(SRC, 'manifest.txt'), 'utf8').split(/\r?\n/).filter(line => /^js\//.test(line)).map(part => ({ part, text: readFileSync(join(SRC, part), 'utf8') }));

test('the scripts never read a translated interface table', () => {
  const names = ['interfaceTexts.translated', 'deckUiTextsLang', 'interfaceLanguage', 'inEnglish', 'editorUi', 'authorUi', 'EDITOR_TEXT_KEY', 'languageInText', 'applyEditorTexts', 'markInterfaceInSlide', 'everyLanguage', 'ui.labelSep'];
  const dropRow = "['all', 'remove', 'script#deckUiTextsLang']";   // (the one place that may name the old table: COPY_POLICY drops it from every copy)
  for (const { part, text } of JS_PARTS) {
    const checked = part === 'js/13-copy-policy.js' ? text.replace(dropRow, '') : text;
    for (const name of names) assert.ok(!checked.includes(name), part + ' names ' + name);
  }
  assert.ok(JS_PARTS.find(item => item.part === 'js/13-copy-policy.js').text.includes(dropRow), 'COPY_POLICY drops the old interface table of an older file');
});

test('no interface text is Dutch or French', () => {
  const FOREIGN = /\b(het|een|niet|deze|wordt|klik|druk|jouw|uw|dia's|dia’s|votre|cette|avec|pour|cliquez|appuyez|diapositive|réglages|paramètres)\b/i;
  const found = Object.entries(english).filter(([, text]) => FOREIGN.test(text)).map(([key, text]) => key + ': ' + text);
  assert.deepEqual(found, []);
});

test('markInterface says lang="en" on a part of the interface in a Dutch page, and nothing in an English one', () => {
  const element = () => { const attributes = {}; return { attributes, hasAttribute: name => name in attributes, setAttribute: (name, value) => { attributes[name] = value; } }; };
  for (const [page, expected] of [['nl', 'en'], ['fr-BE', 'en'], ['en', undefined], ['en-GB', undefined]]) {
    const { markInterface } = load(['markInterface'], { document: { documentElement: { getAttribute: () => page } } });
    const part = element();
    markInterface(part);
    assert.equal(part.attributes.lang, expected, page);
  }
});

test('applyInterfaceTexts marks an English text and a control, never a box that only takes its label (it may hold slide words)', () => {
  const made = (tag, data) => { const attributes = {}; return { tag, dataset: data, textContent: '', attributes, hasAttribute: name => name in attributes, setAttribute: (name, value) => { attributes[name] = value; }, matches: selector => selector.split(', ').includes(tag) }; };
  const text = made('span', { ui: 'presenter.pause' }), button = made('button', { uiAriaLabel: 'presenter.notesSmaller' }), notes = made('div', { uiAriaLabel: 'presenter.notesLabel' });
  const { applyInterfaceTexts } = load(['INTERFACE_CONTROLS', 'markInterface', 'applyInterfaceTexts'], { ui: key => key, hasPresenterView: () => true, setInternetBadge() {}, document: { documentElement: { getAttribute: () => 'nl' } } });
  applyInterfaceTexts({ querySelectorAll: () => [text, button, notes] });
  assert.equal(text.attributes.lang, 'en');
  assert.equal(button.attributes.lang, 'en');
  assert.equal(notes.attributes.lang, undefined, 'the notes box holds the slide words: its own lang comes from the slide');
  assert.equal(notes.attributes['aria-label'], 'presenter.notesLabel');
});

const slideBlock = JSON.parse(/id="deckSlideTexts">\s*(\{[\s\S]*\})\s*<\/script>/.exec(readFileSync(join(SRC, 'data', 'slide-texts.html'), 'utf8'))[1]);

test('SLIDE TEXTS: a small block, the same keys in English, Dutch and French, each used by slideText; Dutch says je, French has a no-break space before : and a narrow one before ; ? ! %', () => {
  const keys = Object.keys(slideBlock.en);
  assert.ok(keys.length > 0 && keys.length <= 40, keys.length + ' keys: only words drawn inside slides belong here');
  assert.deepEqual(Object.keys(slideBlock.nl).sort(), keys.slice().sort());
  assert.deepEqual(Object.keys(slideBlock.fr).sort(), keys.slice().sort());
  const used = new Set();
  for (const { text } of JS_PARTS) for (const found of text.matchAll(/slideText\((?=([^\n]{0,120}))/g)) for (const literal of found[1].split(/, \{|\) *[,;+]/)[0].matchAll(/'([\w.]+)'/g)) used.add(literal[1]);   // (the key, or the keys of a ternary, before the values)
  assert.deepEqual(keys.filter(key => !used.has(key)), [], 'keys nothing uses');
  assert.deepEqual([...used].filter(key => key.includes('.') && !keys.includes(key)), [], 'keys slideText asks for that the block has not');
  for (const text of Object.values(slideBlock.nl)) assert.ok(!/\b(u|uw)\b/i.test(text), 'Dutch says je: ' + text);
  for (const text of Object.values(slideBlock.fr)) {
    assert.ok(!/[ \u00a0][;?!%]/.test(text) && !/[^\u202f\s{][;?!%](?!\S)/.test(text.replace(/\{\w+\}/g, 'x')), 'French: U+202F before ; ? ! %: ' + text);
    assert.ok(!/[ \u202f]:/.test(text) && !/[^\u00a0\s{]:(?!\S)/.test(text.replace(/\{\w+\}/g, 'x')), 'French: U+00A0 before : (round 253, as the slides write it): ' + text);
    assert.ok(!text.includes("'"), 'French: ’ not \': ' + text);
  }
});

test('slideText answers in the slides\' language, English when the block has no such language or key; slideTextLang marks words when the stage says another language', () => {
  const run = (pageLang, stageLang) => load(['slideTextTable', 'shownLanguage', 'slideTextCode', 'slideText', 'slideTextLang'], {
    root: { getAttribute: () => pageLang }, stage: { getAttribute: () => stageLang || null },
    hasOwn: (object, key) => Object.prototype.hasOwnProperty.call(object, key), dataBlocks: { read: () => slideBlock },
  });
  assert.equal(run('nl').slideText('whatif.reset'), 'Herstellen');
  assert.equal(run('fr-BE').slideText('whatif.base', { value: '35 s' }), 'Valeur de base 35 s');
  assert.equal(run('de').slideText('whatif.reset'), 'Reset');
  assert.equal(run('nl').slideText('no.such.key'), 'no.such.key');
  assert.equal(run('nl', 'en').slideTextLang(), 'nl', 'a translation is shown: the stage keeps the original language, the drawn words say theirs');
  assert.equal(run('nl').slideTextLang(), '');
  assert.equal(run('de').slideTextLang(), 'en', 'German slides: the words fall back to English and say so');
});

test('uiParts keeps a slide title apart from the English words around it, for the screen reader', () => {
  const { uiParts } = load(['uiParts'], { ui: () => '{title}. Slide {number} of {total}.', hasOwn: (object, key) => Object.prototype.hasOwnProperty.call(object, key) });
  assert.deepEqual(JSON.parse(JSON.stringify(uiParts('sr.slide', { title: 'Bekijk het', number: 2, total: 26 }, ['title']))), [['Bekijk het', false], ['. Slide 2 of 26.', true]]);
});
