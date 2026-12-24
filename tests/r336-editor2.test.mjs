// Round 336: the last findings on editor files and AI commands.
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const ui = key => key;
/** The object `name: {…}` of a part, up to the next one (`next`), with `stubs` around it. */
const fromFile = (file, name, next, stubs) => {
  const text = readFileSync(new URL('../src/js/' + file, import.meta.url), 'utf8'), from = text.indexOf('    ' + name + ': {');
  const context = vm.createContext(stubs);
  vm.runInContext('globalThis.' + name + ' = ({' + text.slice(from, text.indexOf('    ' + next + ': {', from)) + '}).' + name + ';', context);
  return context;
};
const element = (attributes = {}) => {
  const attrs = new Map(Object.entries(attributes));
  return {
    attrs, innerHTML: '', localName: 'p',
    get attributes() { return Array.from(attrs, ([name, value]) => ({ name, value })); },
    getAttribute: name => (attrs.has(name) ? attrs.get(name) : null),
    setAttribute: (name, value) => attrs.set(name, String(value)),
    removeAttribute: name => attrs.delete(name),
    hasAttribute: name => attrs.has(name),
  };
};

test('Discard forgets the file a new talk was bound to', async () => {
  const context = load(['discardWork'], { clearTimeout, editorDrafts: { remove: async () => {} }, draftKey: () => 'k', draftStrip: { hide() {} }, showToast() {}, ui });
  const editor = { fileHandle: {}, freshFile: {}, freshDeckId: 'x', freshNameSlide: 'y' };
  await context.discardWork.call(editor);
  assert.deepEqual([editor.fileHandle, editor.freshFile, editor.freshDeckId, editor.freshNameSlide], [null, null, null, null]);
});

test('a picture from PowerPoint is kept once: no copy of its data in the slide', () => {
  const made = [];
  const context = load(['buildPicture'], { addAsset: () => 'p', slugOf: text => text, outlineSlides: { finishBuilt() {} } });
  const holder = { className: '', classList: ['image-placeholder'], getAttribute: () => null, replaceWith() {} };
  const doc = { createElement: tag => { const node = Object.assign(element(), { tag, appendChild() {} }); made.push(node); return node; } };
  const scene = { ownerDocument: doc, querySelector: selector => (selector === '.image-placeholder' ? holder : null) };
  context.buildPicture.call({ layout: () => scene }, { picture: { path: 'a/b.png' }, points: [] }, {}, 'data:image/png;base64,AAAA', 'talk.pptx');
  const image = made.find(node => node.tag === 'img');
  assert.equal(image.getAttribute('data-asset'), 'p');
  assert.equal(image.getAttribute('src'), null);
});

test('review ids are unique over the whole deck, and a copied slide leaves them', () => {
  const document = parseDocument('<div><section class="scene"><h2 data-rid="e1">A</h2></section><section class="scene"><h2 data-rid="e1">B</h2></section></div>');
  const scenes = document.querySelectorAll('section');
  const context = load(['ensureIds', 'dropOwnMarks'], { editor: { modelScenes: () => scenes, model: { getElementById: () => null }, changedNodes: new Set(), changed() {}, renderAll() {} }, reviewMode: { textOf: node => node.textContent } });
  context.ensureIds.call({});
  const ids = scenes.map(scene => scene.querySelector('h2').getAttribute('data-rid'));
  assert.equal(ids[0], 'e1');
  assert.notEqual(ids[1], 'e1');
  const copy = parseDocument('<section><h2 data-rid="e1">A</h2></section>').querySelector('section');
  context.dropOwnMarks(copy);
  assert.equal(copy.querySelector('h2').getAttribute('data-rid'), null);
});

test('Change layout does not take the old layout\'s classes and clicks along', () => {
  const context = load(['remakeSlide'], { editorTools: { isSampleElement: () => false, isUntouchedExample: () => false, closeClickGaps() {} }, editorLanguages: {}, editorCanvas: {}, designIdeas: {} });
  const slide = (classes, attributes) => Object.assign(element(attributes), { classList: Object.assign([...classes], { add(name) { this.push(name); } }), querySelector: () => null, querySelectorAll: () => [] });
  const old = slide(['scene', 'hero-split', 'my-look'], { 'data-name': 'a', 'data-steps': '3' }), made = slide(['scene'], {});
  const content = () => ({ querySelector: () => null, querySelectorAll: () => [], append() {}, matches: () => false });
  context.remakeSlide.call({ layoutContent: content, layoutPieces: () => [], layoutGroups: () => [], isSampleHeading: () => false, insertSlide: () => made, carryClicks() {}, pointList: () => null,
    layoutLeftovers: () => [], carryPictures: () => 0, carryNotes() {}, homelessNotes: () => [], templateScenes: () => [{ classList: ['scene', 'hero-split'] }] }, old, {});
  assert.deepEqual([...made.classList], ['scene', 'my-look']);
  assert.equal(made.getAttribute('data-steps'), null);
});

test('"Match the system": the fonts of both themes are in use', () => {
  const themes = { light: { '--font-body': '"Light Face"' }, dark: { '--font-body': '"Dark Face"' } };
  const context = load(['themeFontNames'], { root: {}, getComputedStyle: () => ({ getPropertyValue: () => '' }), colorSettings: { auto: () => ({ light: 'light', dark: 'dark' }) }, themeLibrary: { colorsOf: name => themes[name] } });
  assert.deepEqual(plain(context.themeFontNames()), ['Light Face', 'Dark Face']);
});

test('a step inside a step stays one step', () => {
  const context = load(['asOneStep']);
  const editor = { history: [{}], asOneStep: context.asOneStep };
  editor.asOneStep('outer', () => { editor.asOneStep('inner', () => { editor.oneStep.recorded = true; }); assert.ok(editor.oneStep); });
  assert.equal(editor.history[0].label, 'outer');
});

test('a media file without a type is known by its name', () => {
  const context = load(['typeOfFile', 'withType']);
  assert.equal(context.typeOfFile({ type: '', name: 'Take 1.M4A' }), 'audio/x-m4a');
  assert.equal(context.typeOfFile({ type: 'image/png', name: 'x.mp3' }), 'image/png');
  assert.equal(context.withType('data:application/octet-stream;base64,AA', 'audio/ogg'), 'data:audio/ogg;base64,AA');
  assert.equal(context.withType('data:audio/ogg;base64,AA', 'audio/ogg'), 'data:audio/ogg;base64,AA');
});

test('the carousel frees its small canvases and spaces its two downloads', async () => {
  const canvas = () => ({ width: 2, height: 2 });
  const smalls = [], log = [];
  const context = load([['save', '17-editor-carousel.js']], { CAROUSEL_SHAPES: { square: [1, 1] }, carouselLayout: () => ({}), exportStem: () => 's', exportScope: { slugOf: () => 'a' }, numberedPictureName: () => 'n.png',
    zipWriter: { start: () => ({}), add: async () => true, finish: () => null }, slidePictures: { eachSlide: async (scenes, job, progress, draw) => { for (let at = 0; at < scenes.length; at++) await draw(scenes[at], at); return true; } },
    canvasToBlob: async () => 'blob', downloadFile: name => log.push(name), carouselPdf: () => [], editorTitle: () => '', Blob: class {}, setTimeout: (run, ms) => { log.push('wait ' + ms); run(); } });
  await context.save.call({ page: async () => canvas(), smaller: () => { const made = canvas(); smalls.push(made); return made; } },
    { scenes: [{ getAttribute: () => 'a' }, { getAttribute: () => 'b' }] }, { shape: 'square', png: true, pdf: true }, {}, () => {});
  assert.deepEqual(smalls.map(made => made.width), [0, 0]);
  assert.deepEqual(log, ['s-carousel-1x1.zip', 'wait 350', 's-carousel-1x1.pdf']);
});

test('captions take the language of the edited presentation', () => {
  const tracks = [];
  const context = load(['setTrack'], { editor: { modelAssets: () => ({}), model: { documentElement: { getAttribute: () => 'nl' } }, selected: { getAttribute: () => 's' } }, addAsset: () => 'c', writeAssetsOf() {},
    mediaCaptions: { dataUrlOf: () => 'data:', toVtt: () => '' }, ui, document: { documentElement: { getAttribute: () => 'en' }, createElement: () => element() } });
  context.setTrack.call({}, { querySelectorAll: () => [], appendChild: track => tracks.push(track) }, 'a.vtt', []);
  assert.equal(tracks[0].getAttribute('srclang'), 'nl');
});

test('an edited transcript can be updated in the file', () => {
  const context = load(['editorTranscripts'], { transcriptKeeper: {}, mergeTranscriptLines: lines => lines, parseJsonOr: text => JSON.parse(text) });
  const transcripts = context.editorTranscripts;
  transcripts.holder = () => ({ getAttribute: () => JSON.stringify([{ id: 't', lines: [{ text: 'old' }] }]) });
  assert.equal(transcripts.changed({ id: 't' }, [{ text: 'old' }]), false);
  assert.equal(transcripts.changed({ id: 't' }, [{ text: 'new' }]), true);
});

test('a narrated copy checks the slides it holds, in the language shown', () => {
  const asked = [];
  const slides = ['a', 'b'].map(name => ({ getAttribute: () => name }));
  const context = load(['copyHasNarration'], { outputScope: { current: () => ({}), serializeScope: () => ({ names: ['b'] }) }, editor: { modelScenes: () => slides }, editorLanguages: { code: () => 'fr' },
    narratedPlay: { hasAny: (list, code) => { asked.push(list.map(scene => scene.getAttribute('data-name')).join(), code); return true; } } });
  context.copyHasNarration();
  assert.deepEqual(asked, ['b', 'fr']);
});

test('a Dutch translation goes into the listed nl-be', () => {
  const context = load(['nearCode']);
  const list = codes => ({ list: () => codes.map(code => ({ code })) });
  assert.equal(context.nearCode.call(list(['nl-be']), 'nl'), 'nl-be');
  assert.equal(context.nearCode.call(list(['nl-be', 'nl']), 'nl'), 'nl');
  assert.equal(context.nearCode.call(list(['fr']), 'nl'), 'nl');
});

test('the assistant finds the deck title again', () => {
  const context = load(['aiPathIn', 'aiAtPath']);
  const title = { localName: 'title' }, scene = { contains: () => false, ownerDocument: { querySelector: () => title } };
  assert.equal(context.aiAtPath(scene, context.aiPathIn(scene, title)), title);
});

test('a CSV saved by Excel keeps its accents', () => {
  const context = load(['textOfFile', 'dataDecode'], { TextDecoder, Uint8Array });
  assert.equal(context.textOfFile(new Uint8Array([0xE9]).buffer), 'é');
  assert.equal(context.textOfFile(new Uint8Array([0xFF, 0xFE, 0xE9, 0]).buffer), 'é');
});

test('removing a language removes its recordings, and the question says so', () => {
  const scene = element({ 'data-narration-fr': 'voice', 'data-narration': 'keep' }), assets = { voice: 1, keep: 2 }, asked = [];
  const context = load(['removeLanguage'], { askToConfirm: words => { asked.push(words); return true; }, ui, machineTranslation: {}, editorCanvas: { finishTyping() {} }, translationMarks: { dropLanguage() {} },
    dropStoredLanguage() {}, dropGlossaryLanguage() {}, deckLanguages: { NARRATION: ['data-narration', 'data-narration-captions'] }, assetRefsOf: () => [{ name: 'keep' }], dataBlocks: { readable: () => true }, hasOwn: Object.hasOwn, writeAssetsOf() {},
    editor: { modelScenes: () => [scene], model: { querySelectorAll: () => [] }, edit: run => run(), modelAssets: () => assets, changedNodes: new Set() } });
  context.removeLanguage.call({ list: () => [{ code: 'fr', name: 'Français' }], code: () => '', writeList() {} }, 'fr');
  assert.deepEqual(asked, ['editor.transRemoveAskSound']);
  assert.deepEqual([scene.getAttribute('data-narration-fr'), scene.getAttribute('data-narration'), Object.keys(assets)], [null, 'keep', ['keep']]);
});

test('Undo on a rewrite gives example words their mark back', () => {
  const text = element({ 'data-sample': 'x' });
  text.innerHTML = 'Takes days';
  const context = fromFile('17-editor-ai-assistant-changes.js', 'rewrite', 'notes', { aiElementOf: () => text, aiRewriteIn: (node, words) => { node.innerHTML = words; }, editorLayers: { isLocked: () => false },
    aiPutAttribute: (node, name, value) => (value === null ? node.removeAttribute(name) : node.setAttribute(name, value)), editor: { edit: run => run() } });
  let change = null;
  text.isConnected = true;
  const scene = {};
  context.rewrite.apply.call({ wordsOf: () => 'Takes days' }, { target: 't0', text: 'Fast' }, { scene, ctx: { elements: [text], texts: ['Takes days'] }, record: (kind, action, where, extra) => { change = extra; } });
  assert.equal(context.rewrite.undo.call({ withLabel: (label, run) => run() }, change, {}, 'undo'), '');
  assert.deepEqual([text.innerHTML, text.getAttribute('data-sample')], ['Takes days', 'x']);
});

test('Copy original keeps words that look like tags as words', () => {
  const stored = [];
  const context = load(['commit'], { deckLanguages: { translationOf: () => null, readUnit: () => '&lt;b&gt;' }, editor: { edit: run => run() }, ui });
  context.commit.call({ target: 'nl', shownTranslation: () => '', withTwins: row => [row], sameHtml: () => false, fromText: () => '<b></b>', store: (node, code, value) => stored.push(value) }, { kind: 'text', element: { isConnected: true } }, '<b>', true);
  assert.deepEqual(stored, ['&lt;b&gt;']);
});

test('Make it mine drops the translations of the old name and date', () => {
  const line = element({ 'data-tr-nl': 'Oud', 'data-trans-state': 'nl:machine' });
  const context = load(['putByline'], { editorLanguages: { originalCode: () => 'en' }, Intl, editor: { changed() {} } });
  context.putByline({ querySelector: () => line }, 'Anna');
  assert.deepEqual([...line.attrs.keys()], []);
});
