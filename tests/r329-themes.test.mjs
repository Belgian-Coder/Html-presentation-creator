// Round 329: fixes of themes, colours and Check my slides (example words in translations, a theme picked as Settings closes, Undo of Reset, a slow brand file, ...).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until } from './helpers.mjs';

/** A stand-in for any element or object: every property and call gives another one; `own` holds what the test sets. */
function anything(own = {}) {
  const target = function () {};
  return new Proxy(target, {
    get(_, key) {
      if (key in own) return own[key];
      if (key === Symbol.toPrimitive) return () => '';
      if (key === 'then') return undefined;
      return (own[key] = anything());
    },
    set(_, key, value) { own[key] = value; return true; },
    apply: () => anything(),
  });
}
const CONFIG = { storageKeys: { estimates: 'est', talkMinutes: 'mins', easyReading: 'easy', theme: 'theme', colors: 'colors', themeAuto: 'auto' } };
/** Browser storage as the page's `storage`. */
function fakeStorage(start = {}) {
  const kept = new Map(Object.entries(start));
  return { kept, read: key => (kept.has(key) ? JSON.parse(JSON.stringify(kept.get(key))) : null), write(key, value) { if (value === null) kept.delete(key); else kept.set(key, value); } };
}
/** `names` loaded as methods of one object (with `own` beside them); a name the source does not have is left out. */
function object(names, stubs, own = {}) {
  const found = names.filter(name => { try { load([name], stubs); return true; } catch (error) { return false; } }), key = name => [].concat(name)[0];
  const context = load(found, stubs);
  return Object.assign(own, Object.fromEntries(found.map(name => [key(name), context[key(name)]])));
}

/** A heading of little words ("See all") with `attributes`; `marked`: it shows example words inside. */
function heading(attributes = {}, marked = false) {
  return {
    textContent: 'See all', matches: selector => selector.includes('h2'), closest: () => null, querySelector: () => (marked ? {} : null),
    getAttribute: name => (name in attributes ? attributes[name] : null), hasAttribute: name => name in attributes,
    setAttribute(name, value) { attributes[name] = value; },
  };
}
/** Check my slides' Remove on `target`, which is no example itself (or, on a canvas showing a translation, `shownSample`). */
function removeFrom(target, shownSample = false) {
  const done = { dropped: [], cleared: [] };
  const template = () => ({ set innerHTML(html) { this.content = { textContent: html }; } });
  const tools = object(['removeSampleTexts', 'isSampleInShownTranslationOnly'], { document: { createElement: template }, editorLayers: { refusesRemoval: () => false, refuses: () => false }, editorCanvas: { change: work => work() }, editor: {} }, {
    isSampleElement: () => shownSample, isSampleText: () => false, onlyLittleWords: () => true, qrCodeOfLink: () => null, soleLineOf: () => null, exampleHeadingOf: () => null, sampleKeepsPlace: () => true, isPhraseInLine: () => false,
    dropSampleTranslations: element => done.dropped.push(element), clearTranslations: element => done.cleared.push(element),
  });
  tools.removeSampleTexts([target]);
  return done;
}

test('Remove for an example left in a translation keeps a heading of little words and its other translations', () => {
  const target = heading(), done = removeFrom(target);
  assert.equal(target.textContent, 'See all');
  assert.deepEqual([done.cleared.length, done.dropped.length], [0, 1]);
});

test('the same on a canvas that shows the translation whose words are all examples', () => {
  const target = heading({ 'data-tr-orig': 'See all' }, true), done = removeFrom(target, true);
  assert.equal(target.textContent, 'See all');
  assert.deepEqual([done.cleared.length, done.dropped.length], [0, 1]);
});

test('two slides with one name get their own rows in Check my slides', () => {
  const tools = object(['checkGroups'], {}, { CHECK_KINDS: { alt: '' } });
  const slide = () => ({ getAttribute: () => 'intro' }), first = slide(), second = slide();
  const groups = tools.checkGroups([[first, 1, 'x', [], 'alt'], [second, 2, 'x', [], 'alt'], [first, 3, 'x', [], 'alt']]);
  assert.deepEqual(plain(groups.map(group => group.items.map(item => item[1]))), [[1, 3], [2]]);
  assert.equal(groups[1].scene, second);
});

/** A theme tile clicked in Settings with the editor open; `closes`: Settings closes before the fade makes the change. */
async function pickTile(closes) {
  const state = { open: true, steps: 0, theme: 'Dark', toasts: 0, renders: 0 }, clicks = {};
  let fade = null;
  const stubs = {
    byId: id => anything({ addEventListener: (type, run) => { if (type === 'click') clicks[id] = run; }, value: '' }),
    watchGalleryPreview: () => () => {}, watchGalleryArrows() {}, ui: key => key, themeLibrary: { labelOf: name => name }, editorIsOpen: () => true,
    colorSettings: { auto: () => null, hasOverrides: () => false, useTheme: name => { state.theme = name; } },
    editor: { ownThemeStep: work => { state.steps++; work(); }, themeStep: null },
    glide: change => new Promise(done => { fade = () => { change(); done(); }; }),
  };
  const panel = object(['buildThemePane', 'keepTheme'], stubs, { isOpen: () => state.open, themeState: () => 'before', render: () => { state.renders++; }, undoToast: () => { state.toasts++; }, search() {}, renderLook() {} });
  panel.buildThemePane();
  const tile = { dataset: { name: 'Light' } };
  const clicked = clicks.themePane({ target: { closest: () => tile } });
  await until(() => fade);
  if (closes) state.open = false;
  fade();
  await clicked;
  return state;
}

test('a theme picked as Settings closes is an undo step of the editor, with no message after the panel', async () => {
  const closed = await pickTile(true);
  assert.deepEqual([closed.theme, closed.steps, closed.toasts, closed.renders], ['Light', 1, 0, 0]);
  const open = await pickTile(false);
  assert.deepEqual([open.theme, open.steps, open.toasts, open.renders], ['Light', 0, 1, 1]);
});

test('Undo of the Talk page reset leaves the browser and the open editor with the same time', () => {
  const storage = fakeStorage({ est: { intro: 90, other: 20 } }), slides = { intro: 45 };
  let undo = null;
  const stubs = {
    storage, CONFIG, talkRoutes: { list: [] }, ui: key => key, updatePresenterView() {}, showToast: (text, x, action) => { undo = action.run; }, editorIsOpen: () => true, deck: { dataset: {} },
    timePlan: { reset() { storage.write('est', null); }, load() {}, talkMinutes: () => 0 }, editor: { writeEstimates: times => Object.assign(slides, times), writtenTimes: () => ({ ...slides }) },
  };
  const panel = object(['resetTalk'], stubs, { talkChanged: () => true, keptVersionTimes: () => [], extrasNow: () => [], putExtras() {}, fileLength() {}, render() {}, markUndoToast() {} });
  panel.resetTalk();
  undo();
  assert.equal(storage.read('est').intro, 45);
  assert.equal(slides.intro, 45);
  assert.equal(storage.read('est').other, 20);
});

test('Reset of the times gives no time to a slide of the open editor that had none', () => {
  let written = null;
  const scenes = [{ dataset: { name: 'a', estimate: '30' } }, { dataset: { name: 'b' } }, { dataset: { name: 'c', estimate: '40' } }];
  const stubs = { scenes, CONFIG, storage: fakeStorage(), talkRoutes: { list: [] }, editorIsOpen: () => true, editor: { writeEstimates: times => { written = times; }, writtenTimes: () => ({ a: 50 }) } };
  const { timePlan } = load(['timePlan'], Object.assign(stubs, { plannedSeconds: scene => Number(scene.dataset.estimate || 60) }));
  timePlan.load = () => {};
  timePlan.reset();
  assert.deepEqual(plain(written), { a: 30, c: 40 });
});

test('Reset of the Look page also forgets that Easy reading was on', () => {
  const storage = fakeStorage({ easy: true }), quiet = { reset() {}, set() {}, applySpotlightSettings() {} };
  const panel = object(['resetLook'], { storage, CONFIG, askToConfirm: () => true, ui: key => key, colorSettings: quiet, spotlightSettings: quiet, pointerTools: quiet, calmMotion: quiet, chapterMorph: quiet }, { lookChanged: () => true, putExtras() {} });
  panel.resetLook();
  assert.equal(storage.read('easy'), null);
});

test('a time that cannot be read gives no Undo message', () => {
  const inputs = [];
  const element = () => { const own = { listeners: {}, appendChild: () => element(), setAttribute() {}, classList: { toggle() {}, remove() {} } }; own.addEventListener = (type, run) => { own.listeners[type] = run; inputs.push(own); }; return anything(own); };
  const panel = object(['buildEstimateFields'], { document: { createElement: element }, byId: () => anything(), parseMinutesSeconds: () => null, formatMinutesSeconds: String, updatePresenterView() {}, timePlan: {} }, { planNames: () => ['a'] });
  panel.buildEstimateFields();
  let stopped = false;
  inputs.find(input => input.listeners.change).listeners.change({ stopPropagation: () => { stopped = true; } });
  assert.equal(stopped, true);
});

test('a try-out that fails does not leave every later choice a try-out', () => {
  const settings = object(['tryOut'], {}, { useTheme() { throw new Error('broken'); }, apply() {} });
  assert.throws(() => settings.tryOut('Dark'));
  assert.equal(settings.trial, false);
});

test('Match the system reads a theme without a #rrggbb background as the page shows it, and a list is no theme', () => {
  const themes = { White: { '--color-background': '#fff' }, Night: { '--color-background': '#000000' }, List: [] };
  const themeLibrary = object(['colorsOf'], { hasOwn: (map, key) => Object.hasOwn(map, key) }, { all: () => themes });
  assert.equal(themeLibrary.colorsOf('List'), null);
  let kept = null;
  const stubs = { CONFIG, themeLibrary, isHexColor: value => /^#[0-9a-f]{6}$/i.test(String(value)), isDarkColor: load(['isDarkColor']).isDarkColor };
  const settings = object(['chooseSide', 'isDarkTheme'], stubs, { cssDefaults: { '--color-background': '#ffffff' }, choose() {}, apply() {}, auto: () => ({ light: 'x', dark: 'Night' }), write: (key, value) => { if (key === 'auto') kept = value; } });
  settings.chooseSide('White');
  assert.deepEqual(plain(kept), { light: 'White', dark: 'Night' });
});

test('an imported theme whose colours are a list is refused', () => {
  const { importTheme } = load(['importTheme'], { colorSettings: { hasOverrides: () => false }, COLOR_SETTINGS: [] , THEME_STYLE_TOKENS: [] });
  assert.throws(() => importTheme({ colors: [] }), /no colours/);
});

test('the names in a PowerPoint theme are read as words, not as XML', () => {
  const { officeThemeOf } = load(['officeThemeOf']);
  const theme = officeThemeOf('<a:clrScheme name="Smith &amp; Jones&apos;s &#233;&#x41;"></a:clrScheme><a:majorFont><a:latin typeface="A &amp; B"/></a:majorFont>');
  assert.equal(theme.name, "Smith & Jones's éA");
  assert.equal(theme.major, 'A & B');
});

test('a slow brand file does not replace a later choice', async () => {
  const slow = {}, said = [];
  const kit = object([['read', '20h-brand-kit-window.js']], { ui: (key, values = {}) => key + (values.file || ''), editorCanvas: { isPictureFile: () => true } }, {
    mine: false, readSeq: 0, found: null, isOpen: () => true, say: text => said.push(text), drawVariants() {},
    fromPicture: file => new Promise(done => { slow[file.name] = done; }),
  });
  kit.read({ name: 'first' });
  kit.read({ name: 'second' });
  slow.second({ summary: 'second', notes: [] });
  await until(() => kit.found);
  slow.first({ summary: 'first', notes: [] });
  await new Promise(done => setImmediate(done));
  assert.equal(kit.found.summary, 'second');
  assert.equal(said.at(-1), 'second');
});

test('an eyedropper pick that comes after the picker was opened for another colour is dropped', async () => {
  const elements = {}, got = [];
  const byId = id => elements[id] || (elements[id] = anything({ listeners: {}, matches: () => true, addEventListener(type, run) { elements[id].listeners[type] = run; } }));
  let give = null, asked = 0;
  const context = load(['colorPicker'], { byId, canPickScreenColour: () => true, pickScreenColour: () => ({ then: run => { give = run; asked++; } }), hexToHsv: hex => [hex], hsvToHex: hex => hex, uiIcon: () => '', isHexColor: () => true, clamp: value => value, colorSettings: {}, trapTab() {} });
  const picker = context.colorPicker;
  picker.paint = () => {};
  picker.build();
  picker.onInput = hex => got.push(['first', hex]);
  elements.cpPick.listeners.click();
  picker.onInput = hex => got.push(['second', hex]);
  give('#123456');
  assert.deepEqual(got, []);
  elements.cpPick.listeners.click();
  give('#654321');
  assert.equal(asked, 2);
  assert.deepEqual(plain(got), [['second', '#654321']]);
});
