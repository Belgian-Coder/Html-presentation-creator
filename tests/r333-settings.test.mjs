// Round 17 (r333): texts changed in another slide language reach the copies and Reset; a chosen language, a waiting colour message,
// another window's changes and the projector check of an empty talk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

// what collectTextItems reads and the tiny DOM lacks: nodeValue and parentElement of a text, classList of an element
const probe = parseDocument('<p>x</p>').children[0];
Object.defineProperty(Object.getPrototypeOf(probe.children[0]), 'nodeValue', { get() { return this.text; }, set(value) { this.text = value; } });
Object.defineProperty(Object.getPrototypeOf(probe.children[0]), 'parentElement', { get() { return this.parent; } });
Object.defineProperty(Object.getPrototypeOf(probe.children[0]), 'childNodes', { get() { return []; } });
Object.defineProperty(Object.getPrototypeOf(probe), 'classList', { get() { return { contains: name => this.className.split(' ').includes(name) }; } });

// (the tiny DOM knows no :not: the one closest() that asks it, for a label that follows its words, finds none here)
const proto = Object.getPrototypeOf(probe), closest = proto.closest;
proto.closest = function (selector) { return selector.includes(':not(') ? null : closest.call(this, selector); };

/** A deck in English with Dutch; the Dutch heading is one text where the English one is two, so the numbers of the later texts differ. */
const HTML = '<div id="deck" data-languages=\'[{"code":"nl","name":"Nederlands"}]\'><div id="stage">' +
  '<section class="scene" data-name="a" data-title="Start" data-tr-nl="Begin"><h1 data-tr-nl="Hallo wereld">Hello <b>world</b></h1><p>Same brand</p></section></div></div>';

/** The page as it starts in `lang` (deckLanguages.init, then slideTexts.collect), with `kept` in the browser's storage. */
function page(lang, kept = {}, html = HTML) {
  const doc = parseDocument(html), stage = doc.getElementById('stage');
  const scenes = stage.querySelectorAll('section.scene'), store = new Map(Object.entries(kept));
  const context = load(['deckLanguages', 'collectTextItems', 'editableValueOf', 'originalValueOf', 'writeTextItem', 'slideTexts']
    .concat(sources()), {
    Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 }, LANGUAGE_NAMES: {}, root: { getAttribute: () => 'en', setAttribute() {} }, deck: doc.getElementById('deck'), stage, scenes,
    document: { getElementById: () => doc.getElementById('deck'), querySelectorAll: () => [], querySelector: () => null },
    location: { search: lang ? '?lang=' + lang : '', hash: '' }, parseJsonOr: (text, other) => (text ? JSON.parse(text) : other),
    storage: { read: key => store.get(key) ?? null, write: (key, value) => (value === null ? store.delete(key) : store.set(key, value)) },
    CONFIG: { storageKeys: { slideTexts: 'texts', language: 'language' } }, showToast() {}, sendToPeer() {}, ui: key => key,
    asLanguage: (code, work) => work(), afterTextsChanged() {}, textEditor: { markOutOfDate() {} },
  });
  context.deckLanguages.init();
  context.slideTexts.collect();
  context.slideTexts.applySaved();
  const item = original => context.slideTexts.items.find(candidate => candidate.original === original);
  return { context, store, scenes, item, texts: context.slideTexts };
}
/** The helpers of section 14 that exist (the old code lacks the new ones). */
function sources() { return ['BLANK_TEXT', 'emptiedTexts', 'cloneWithEmptied', 'translatedUnit', 'itemsShownIn', 'unmarkTranslated'].filter(name => { try { load([name]); return true; } catch (e) { return false; } }); }

/** The file as a copy starts from it, with the browser's texts written in. */
function copyOf(texts, onlyKeys) {
  const copy = parseDocument(HTML);
  texts.writeInto(copy, onlyKeys);
  const scene = copy.getElementById('stage').querySelector('section.scene'), heading = scene.querySelector('h1');
  return { scene, heading, brand: scene.querySelector('p').textContent };
}

test('a translated text and title changed in Dutch are written into data-tr-nl of a copy', () => {
  const { texts, item, store } = page('nl');
  texts.set(item('Hallo wereld'), 'Dag wereld');
  texts.set(texts.items[0], 'Aanvang');
  const copy = copyOf(texts);
  assert.equal(copy.heading.getAttribute('data-tr-nl'), 'Dag wereld');
  assert.equal(copy.scene.getAttribute('data-tr-nl'), 'Aanvang');
  assert.equal(copy.heading.innerHTML, 'Hello <b>world</b>');
  assert.equal(copy.scene.getAttribute('data-title'), 'Start');
  // the editor takes each stored key once
  assert.equal(copyOf(texts, Object.keys(plain(store.get('texts')))).heading.getAttribute('data-tr-nl'), 'Dag wereld');
});

test('a Dutch change kept by the released version (plain key) still shows and reaches the copy', () => {
  const { texts, scenes } = page('nl', { texts: { 'a#1': { original: 'Hallo wereld', text: 'Dag wereld' } } });
  assert.equal(scenes[0].querySelector('h1').textContent, 'Dag wereld');
  assert.equal(copyOf(texts).heading.getAttribute('data-tr-nl'), 'Dag wereld');
});

test('a change of an untranslated text kept by the released version (at its Dutch place) still shows and reaches the copy', () => {
  const { texts, scenes } = page('nl', { texts: { 'a#2': { original: 'Same brand', text: 'New brand' } } });
  assert.equal(scenes[0].querySelector('p').textContent, 'New brand');
  assert.equal(copyOf(texts).brand, 'New brand');
  assert.equal(copyOf(texts, ['a#2']).brand, 'New brand');
});

test('a text without a translation, changed while Dutch shows, changes the original', () => {
  const { texts, item } = page('nl');
  texts.set(item('Same brand'), 'New brand');
  assert.equal(copyOf(texts).brand, 'New brand');
});

test('a Dutch heading emptied in the Texts drawer stays empty in the copy', () => {
  const { texts, item } = page('nl');
  texts.set(item('Hallo wereld'), '');
  assert.equal(copyOf(texts).heading.getAttribute('data-tr-nl'), ' ');
});

test('a text changed again in the Texts drawer after the editor took the first change reaches the file too', () => {
  const { texts, item, store } = page('nl');
  const file = parseDocument(HTML), heading = () => file.getElementById('stage').querySelector('h1').getAttribute('data-tr-nl'), brand = () => file.getElementById('stage').querySelector('p').textContent;
  const taken = {}, take = () => { const saved = plain(store.get('texts')); texts.writeInto(file, Object.keys(saved), taken); Object.keys(saved).forEach(key => { taken[key] = JSON.stringify(saved[key]); }); };
  texts.set(item('Hallo wereld'), 'Dag wereld'); texts.set(item('Same brand'), 'New brand');
  take();
  texts.set(item('Hallo wereld'), 'Hoi wereld'); texts.set(item('Same brand'), 'Newest brand');
  take();
  assert.deepEqual([heading(), brand()], ['Hoi wereld', 'Newest brand']);
  file.getElementById('stage').querySelector('p').textContent = 'Typed in the editor';
  texts.set(item('Same brand'), 'Again');
  take();
  assert.equal(brand(), 'Typed in the editor', 'words typed in the editor since are never overwritten');
});

test('a file that holds an emptied translation: later texts of the slide keep their own change, and the emptied one can be filled again', () => {
  const html = HTML.replace(/data-tr-nl="Hallo wereld"/, 'data-tr-nl=" "').replace('</h1><p>', '</h1><p data-tr-nl="Ja">Yes</p><p data-tr-nl="Ja">Sure</p><p>');
  const { texts, scenes, item } = page('nl', {}, html), dutch = () => { const file = parseDocument(html); texts.writeInto(file); return [file.querySelector('h1'), ...file.querySelectorAll('p')].slice(0, 3).map(element => element.getAttribute('data-tr-nl')); };
  assert.equal(scenes[0].querySelector('h1').textContent, '');
  texts.set(texts.items.filter(one => one.original === 'Ja')[1], 'Zeker');
  assert.deepEqual(dutch(), [' ', 'Ja', 'Zeker']);
  texts.set(texts.items.find(one => one.kind === 'text' && one.original === ''), 'Dag');
  assert.deepEqual(dutch(), ['Dag', 'Ja', 'Zeker']);
});

test('a text of the original emptied and taken by the editor: later texts keep their own change, and it can be put back', () => {
  const html = HTML.replace('</h1><p>', '</h1><p>Yes</p><p>'), { texts, item } = page('', {}, html), file = parseDocument(html), stage = file.getElementById('stage'), taken = {};
  const take = () => { const saved = plain(texts.savedFor(taken)); texts.writeInto(file, Object.keys(saved), taken); Object.keys(saved).forEach(key => { taken[key] = JSON.stringify(saved[key]); }); };
  const shown = () => stage.querySelectorAll('p').slice(0, 2).map(element => element.textContent);
  texts.set(item('Yes'), ''); take();
  texts.set(item('Same brand'), 'New brand'); take();
  assert.deepEqual(shown(), ['', 'New brand']);
  texts.set(item('Yes'), 'Yes'); take();
  assert.deepEqual(shown(), ['Yes', 'New brand']);
});

test('a copy of the file in which the editor emptied a text: a later text of the slide still gets its own change', () => {
  const html = HTML.replace('</h1><p>', '</h1><p>Yes</p><p>'), { context, texts, item, store } = page('', {}, html), file = parseDocument(html), taken = {};
  texts.set(item('Yes'), '');
  const saved = plain(store.get('texts')); texts.writeInto(file, Object.keys(saved), taken); Object.keys(saved).forEach(key => { taken[key] = JSON.stringify(saved[key]); });
  texts.set(item('Same brand'), 'New brand');
  const stage = context.cloneWithEmptied(file.getElementById('stage')), copy = { getElementById: id => (id === 'stage' ? stage : file.getElementById(id)) };
  texts.writeInto(copy, undefined, taken);
  assert.deepEqual(stage.querySelectorAll('p').slice(0, 2).map(element => element.textContent), ['', 'New brand']);
});

test('a Save in another tab, which empties the browser\'s copy, never takes a change out of this editor', () => {
  const { texts, item, store } = page(''), file = parseDocument(HTML), taken = {}, brand = () => file.getElementById('stage').querySelector('p').textContent;
  const take = () => { const saved = plain(texts.savedFor(taken)); texts.writeInto(file, Object.keys(saved), taken); Object.keys(saved).forEach(key => { taken[key] = JSON.stringify(saved[key]); }); };
  texts.set(item('Same brand'), 'New brand'); take();
  store.delete('texts'); texts.reload(); take();
  assert.equal(brand(), 'New brand');
});

test('a number or a QR link with an emptied translation gets no stand-in character', () => {
  const html = HTML.replace('</h1><p>', '</h1><b class="count-up" data-to="4" data-tr-nl=" ">4</b><p>'), { scenes } = page('nl', {}, html);
  assert.equal(scenes[0].querySelector('.count-up').textContent.includes('\u200b'), false);
});

test('after a translation was emptied, later changes on that slide reach their own text, and words typed again come back', () => {
  const html = HTML.replace('</h1><p>', '</h1><p data-tr-nl="Ja">Yes</p><p data-tr-nl="Ja">Sure</p><p>');
  const { texts, item, store } = page('nl', {}, html), file = parseDocument(html), stage = () => file.getElementById('stage');
  const taken = {}, take = () => { const saved = plain(texts.savedFor(taken)); texts.writeInto(file, Object.keys(saved), taken); Object.keys(saved).forEach(key => { taken[key] = JSON.stringify(saved[key]); }); };
  const dutch = () => [stage().querySelector('section.scene'), stage().querySelector('h1'), ...stage().querySelectorAll('p')].map(element => element.getAttribute('data-tr-nl'));
  texts.set(item('Hallo wereld'), ''); texts.set(texts.items[0], '');
  take();
  texts.set(item('Ja'), 'Zeker');
  take();
  assert.deepEqual(dutch(), [' ', ' ', 'Zeker', 'Ja', null]);
  texts.set(item('Hallo wereld'), 'Hoi'); texts.set(texts.items[0], 'Aanvang');
  take();
  assert.deepEqual(dutch(), ['Aanvang', 'Hoi', 'Zeker', 'Ja', null]);
  void store;
});

test('a change the released version kept, taken by the editor and changed again, reaches the file; put back too', () => {
  for (const [key, original, attribute] of [['a#1', 'Hallo wereld', 'data-tr-nl'], ['a#2', 'Same brand', '']]) {
    const { texts, item } = page('nl', { texts: { [key]: { original, text: 'Older' } } });
    const file = parseDocument(HTML), taken = {}, stage = file.getElementById('stage'), now = () => (attribute ? stage.querySelector('h1').getAttribute(attribute) : stage.querySelector('p').textContent);
    const take = () => { const saved = plain(texts.savedFor(taken)); texts.writeInto(file, Object.keys(saved), taken); Object.keys(saved).forEach(name => { taken[name] = JSON.stringify(saved[name]); }); };
    take();
    assert.equal(now(), 'Older');
    texts.set(item(original), 'Newer'); take();
    assert.equal(now(), 'Newer');
  }
  const { texts, item } = page('nl', { texts: { 'a#2': { original: 'Same brand', text: 'Older' } } }), file = parseDocument(HTML), taken = {};
  const take = () => { const saved = plain(texts.savedFor(taken)); texts.writeInto(file, Object.keys(saved), taken); Object.keys(saved).forEach(name => { taken[name] = JSON.stringify(saved[name]); }); };
  take(); texts.set(item('Same brand'), 'Same brand'); take();
  assert.equal(file.getElementById('stage').querySelector('p').textContent, 'Same brand');
});

test('a language code with digits in the address is read whole', () => {
  const { asked } = load(['asked'], { location: { search: '?lang=es-419', hash: '' }, storage: { read: () => null }, CONFIG: { storageKeys: {} }, document: { getElementById: () => null } });
  assert.equal(asked(), 'es-419');
});

test('a text put back in the Texts drawer goes back in the file too, but not words typed in the editor since', () => {
  const { texts, item } = page('nl');
  const file = parseDocument(HTML), brand = () => file.getElementById('stage').querySelector('p').textContent, taken = {};
  const take = () => { const saved = plain(texts.savedFor(taken)); texts.writeInto(file, Object.keys(saved), taken); Object.keys(saved).forEach(key => { taken[key] = JSON.stringify(saved[key]); }); };
  texts.set(item('Same brand'), 'New brand'); take();
  texts.set(item('Same brand'), 'Same brand'); take();
  assert.equal(brand(), 'Same brand');
  texts.set(item('Same brand'), 'New brand'); take();
  texts.resetAll(); take();
  assert.equal(brand(), 'Same brand', 'Reset all too');
  texts.set(item('Same brand'), 'New brand'); take();
  file.getElementById('stage').querySelector('p').textContent = 'Typed in the editor';
  texts.resetAll(); take();
  assert.equal(brand(), 'Typed in the editor');
});

test('Settings counts the changes of another language, so Reset everything finds them', () => {
  const { texts } = page('', { texts: { 'a#1@nl': { original: 'Hallo wereld', text: 'Dag' } } });
  assert.equal(texts.changeCount(), 1);
  assert.equal(copyOf(texts).heading.getAttribute('data-tr-nl'), 'Dag');
});

test('choosing the original language wins over data-open-language', () => {
  const store = new Map(), deck = parseDocument('<div id="deck" data-open-language="nl" data-languages=\'[{"code":"nl"}]\'></div>').getElementById('deck');
  const { deckLanguages } = load(['deckLanguages'], {
    LANGUAGE_NAMES: {}, root: { getAttribute: () => 'en' }, deck, document: { getElementById: () => deck }, parseJsonOr: (text, other) => (text ? JSON.parse(text) : other),
    storage: { read: key => store.get(key) ?? null, write: (key, value) => (value === null ? store.delete(key) : store.set(key, value)) },
    CONFIG: { storageKeys: { language: 'language' } }, location: { search: '', hash: '', href: 'file:///t.html', reload() {} }, history: { replaceState() {} }, URL, sync: { kind: {} }, sendToPeer() {},
  });
  assert.equal(deckLanguages.asked(), 'nl');
  deckLanguages.code = 'nl';
  deckLanguages.choose('');
  assert.equal(deckLanguages.asked(), '');
});

test('a colour message still waiting does not come after a theme chosen since', () => {
  let theme = 'one', timer = null, pick = null, open = null;
  const toasts = [];
  const element = () => ({ dataset: {}, setAttribute() {}, append() {}, appendChild() {}, prepend() {}, addEventListener(type, run) { if (this.className === 'swatch-chip') open = run; } });
  const { buildColorPickers } = load(['buildColorPickers'], {
    byId: () => Object.assign(element(), { parentElement: element() }), document: { createElement: element }, ui: key => key, COLOR_SETTINGS: [{ token: '--a', labelKey: 'a' }],
    colorPicker: { open: (chip, value, changed) => { pick = changed; } }, colorSettings: { valueOf: () => '#000', set() {} }, clearTimeout: () => {}, setTimeout: run => { timer = run; },
  });
  const panel = { colorRows: [], themeState: () => [theme], renderLook() {}, undoToast: message => toasts.push(message), putThemeState() {} };
  buildColorPickers.call(panel);
  open();
  pick('#111');
  timer();
  assert.equal(toasts.length, 1);
  pick('#222');
  theme = 'two';
  timer();
  assert.equal(toasts.length, 1);
});

test('another window: Calm motion and cleared storage are followed', () => {
  const done = [], memory = new Map([['calm', '1'], ['other', '2']]);
  const note = name => () => done.push(name);
  const { handleStorageChange } = load(['handleStorageChange'], {
    storage: { memory, forget: key => memory.delete(key) }, clicker: { STORE: 'clicker', load: note('clicker') }, mediaCaptions: { load: note('captions') }, calmMotion: { init: note('calm') },
    CONFIG: { storageKeys: { calmMotion: 'calm', mediaCaptions: 'mc', colors: 'c', theme: 't', themes: 'ts', themeAuto: 'ta', spotlight: 's', estimates: 'e', slideTexts: 'st', interfaceTexts: 'it' } },
    colorSettings: { apply: note('colours') }, pointerTools: { applySpotlightSettings: note('spotlight') }, timePlan: { load: note('times') }, updatePresenterView() {}, fitStageToWindow() {},
    slideTexts: { reload: note('texts') }, interfaceTexts: { reload: note('interface') }, refreshInterfaceTexts() {}, settingsPanel: { isOpen: () => false },
  });
  handleStorageChange({ key: 'calm' });
  assert.deepEqual(done, ['calm']);
  done.length = 0;
  memory.set('other', '2');
  handleStorageChange({ key: null });
  assert.equal(memory.size, 0);
  assert.deepEqual(done, ['clicker', 'captions', 'calm', 'colours', 'spotlight', 'times', 'texts', 'interface']);
});

test('the projector check of a talk without slides says so instead of failing', () => {
  let said = 0;
  const { projectorCheck } = load(['projectorCheck'], { scenes: [], emptyDeck: { say: () => said++ } });
  projectorCheck.open();
  assert.equal(said, 1);
});
