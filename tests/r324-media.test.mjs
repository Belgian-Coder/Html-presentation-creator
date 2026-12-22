// Round 324: files a block may use, Keep drawings, the narrated copy's notes, the Narration window.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, uiText } from './helpers.mjs';

const later = () => new Promise(done => setImmediate(done));
const png = 'data:image/png;base64,AAAA', webp = 'data:image/webp;base64,BB';

/** A slide stub with attributes (and speaker notes translated in the languages of `translated`). */
function slide(attributes, translated = []) {
  const aside = { translated };
  return { attributes, dataset: { name: attributes['data-name'] }, getAttribute: key => attributes[key] ?? null, hasAttribute: key => key in attributes,
    setAttribute(key, value) { attributes[key] = value; }, removeAttribute(key) { delete attributes[key]; }, querySelector: () => aside };
}

/** mediaInventory over `assets`, with a reusable-blocks block that can be read or not. */
function inventory(assets, uses, readable) {
  const said = [];
  const { mediaInventory } = load(['mediaInventory'], { editor: { model: {}, edit: work => work() }, dataBlocks: { readable: () => readable },
    ui: key => key, showToast: text => said.push(text), writeAssetsOf() {}, addAsset: (files, data) => { files['img/new.webp'] = data; return 'img/new.webp'; } });
  Object.assign(mediaInventory, { scan: () => ({ assets, uses, groups: [] }), repoint: () => 1, isShown: () => false });
  return { mediaInventory, said };
}
const use = (slides = []) => ({ slides, hits: slides, kinds: new Set(), logo: false, elsewhere: false, templates: false, blocks: false });

test('1: unreadable reusable blocks: Remove unused, Merge and Replace everywhere keep every file', () => {
  const assets = { 'img/a.png': png };
  const { mediaInventory, said } = inventory(assets, new Map([['img/a.png', use()]]), false);
  mediaInventory.removeUnused();
  mediaInventory.mergeDuplicates();
  assert.deepEqual([Object.keys(assets), said], [['img/a.png'], ['media.blocksUnread', 'media.blocksUnread']]);
  mediaInventory.replaceEverywhere('img/a.png', webp);
  assert.deepEqual(Object.keys(assets), ['img/a.png', 'img/new.webp']);
  assert.ok(uiText('media.blocksUnread'));
});

test('1: unreadable reusable blocks: a picture made smaller under a new name keeps the old file', () => {
  const assets = { 'img/a.png': png };
  const { mediaShrink } = load(['mediaShrink'], { mediaInventory: { blocksRead: () => false, repoint() {} }, addAsset: (files, data) => { files['img/a.webp'] = data; return 'img/a.webp'; } });
  mediaShrink.putIn(assets, use([0]), 'img/a.png', webp);
  assert.deepEqual(Object.keys(assets), ['img/a.png', 'img/a.webp']);
  assert.equal(mediaShrink.wouldRename(png, webp), true);
});

test('1: unreadable reusable blocks: a new narration keeps the old sound file', async () => {
  const assets = { 'audio/old.webm': 'data:audio/webm;base64,AA==' }, scene = slide({ 'data-name': 'one', 'data-narration': 'audio/old.webm' });
  const { editorNarration } = load(['hasOwn', 'editorNarration'], { editor: { model: {}, modelScenes: () => [scene], whenModelFree: async () => true, modelAssets: () => assets, edit: work => work() },
    deckLanguages: { narrationName: name => name }, dataBlocks: { readable: () => false }, ui: key => key, writeAssetsOf() {}, assetRefsOf: () => [] });
  Object.assign(editorNarration, { name: 'one', draw() {} });
  editorNarration.change('label', (files, target) => target.removeAttribute('data-narration'));
  await later();
  assert.deepEqual(Object.keys(assets), ['audio/old.webm']);
});

test('2: Make this file smaller keeps a picture that takes the name of an unused file with the same data', () => {
  const assets = { 'img/slide.png': png, 'img/spare.webp': webp };
  const uses = () => new Map([['img/slide.png', use('img/slide.png' in assets ? [0] : [])], ['img/spare.webp', use(shown === 'img/spare.webp' ? [0] : [])]]);
  let shown = 'img/slide.png';
  const { fileShrink } = load(['fileShrink'], { editor: { model: {} }, hasOwn: (object, key) => key in object, ui: key => key, showToast() {}, writeAssetsOf() {},
    mediaInventory: { scan: () => ({ assets, uses: uses() }), isUnused: found => !found.slides.length, change: (label, work) => work(), megabytes: String },
    mediaShrink: { putIn(files, found, name) { files[shown = 'img/spare.webp'] = webp; delete files[name]; return 1; } } });
  Object.assign(fileShrink, { items: [{ name: 'img/spare.webp', kind: 'unused' }], results: new Map([['img/slide.png', { after: webp }]]), blocksRead: () => true, start() {},
    grid: { closest: () => ({ querySelector: () => null }) } });
  fileShrink.apply();
  assert.ok(shown in assets, 'the picture on the slide is still in the file');
});

/** ink with the real taken, bringBack and forgetSlideLines over two slides. */
function inkOf() {
  const scenes = ['a', 'b'].map(name => ({ dataset: { name } }));
  const names = ['inkLines', 'byName', 'slideLines', 'taken', 'bringBack', 'forgetSlideLines'];
  const context = load(names.map(name => [name, '09-controls-ink.js']), { scenes, sendToPeer() {}, clamp: value => value, CONFIG: { stage: { width: 1920, height: 1080 } }, INK_KINDS: ['pen'], INK_MAX_POINTS: 100 });
  const ink = { strokes: new Map(), keep() {}, render() {} };
  names.slice(1).forEach(name => { ink[name] = context[name]; });
  return { ink, scenes };
}
const line = (x, board) => Object.assign({ kind: 'pen', step: 0, points: [[x, x]] }, board ? { board: true } : {});
const xs = (ink, index) => (ink.strokes.get(index) || []).map(item => item.points[0][0]);

test('3: Keep drawings in the file leaves the lines of a slide it did not write', () => {
  const { ink, scenes } = inkOf();
  ink.strokes.set(0, [line(1)]);
  ink.strokes.set(1, [line(2), line(3, true)]);
  const step = {}, layer = { insertAdjacentHTML() {} }, model = [{ dataset: scenes[1].dataset, querySelector: () => layer }];
  const { editorInk } = load(['editorInk'], { ink, editorCanvas: { finishTyping() {} }, ui: key => key, showToast() {}, inkPathsHtml: () => '', editor: { modelScenes: () => model, history: [step], changedNodes: new Set(), edit: work => work() } });
  editorInk.stepsHtml = () => '';
  editorInk.keep();
  assert.deepEqual([xs(ink, 0), xs(ink, 1)], [[1], [3]]);
  assert.deepEqual(plain(step.inkTaken).map(([name]) => name), ['b']);
});

test('4: Undo and Redo of Keep drawings leave the lines drawn since', () => {
  const { ink } = inkOf();
  ink.strokes.set(0, [line(1), line(9, true)]);
  const taken = ink.taken(['a']);
  ink.forgetSlideLines(taken);
  ink.strokes.set(0, [line(5)]);   // (the board wiped and a new line drawn)
  const { editorInk } = load(['editorInk'], { ink });
  editorInk.afterRestore({ inkTaken: taken });
  assert.deepEqual(xs(ink, 0), [1, 5]);
  editorInk.afterRestore({ inkAgain: taken });
  assert.deepEqual(xs(ink, 0), [5]);
});

test('5: a narrated copy asks about, and writes, the notes of exactly the languages whose recording has no captions', () => {
  const source = (scene, code) => (code && scene.hasAttribute('data-narration-' + code) ? code : scene.hasAttribute('data-narration') ? '' : null);
  const { editorNarration } = load(['editorNarration'], { editorLanguages: { list: () => [{ code: 'nl' }] },
    deckLanguages: { narrationName: (name, code) => name + (code ? '-' + code : ''), narrationSource: source, translationOf: (aside, code) => (aside.translated.includes(code) ? 'x' : null) } });
  editorNarration.transcriptNotes = (scene, code) => [{ text: code ? 'Dutch' : 'English', step: 0 }];
  const written = attributes => {
    const scene = slide(attributes, ['nl']);
    const plan = plain(editorNarration.transcriptPlan(scene)).map(entry => entry.code);
    editorNarration.bakeTranscripts({ querySelectorAll: () => [scene] });
    return [plan, Object.keys(scene.attributes).filter(name => /transcript/.test(name))];
  };
  assert.deepEqual(written({ 'data-narration': 'a', 'data-narration-captions': 'c', 'data-narration-nl': 'b' }), [['nl'], ['data-transcript-nl']]);
  assert.deepEqual(written({ 'data-narration-nl': 'b' }), [['nl'], ['data-transcript-nl']]);
});

test('6: a narration says Saved only once the change is made, with an Undo of that step alone', async () => {
  const said = [], scene = slide({ 'data-name': 'one' });
  let free;
  const { editorNarration } = load(['hasOwn', 'editorNarration'], { editor: { model: {}, modelScenes: () => [scene], whenModelFree: () => new Promise(done => { free = done; }), modelAssets: () => ({}), edit: work => work(), undoToast: text => said.push(text) },
    deckLanguages: { narrationName: name => name }, ui: key => key, showToast: text => said.push(text), addAsset: () => 'audio/x.webm', writeAssetsOf() {}, dataBlocks: { readable: () => true }, assetRefsOf: () => [] });
  Object.assign(editorNarration, { name: 'one', draw() {}, stopPlayer() {} });
  editorNarration.keep('data:audio/webm;base64,AA==', 3, [], 'label', editorNarration.target());
  assert.deepEqual(said, []);
  free(false);
  await later();
  assert.deepEqual(said, ['editor.narrationBusy']);
  editorNarration.keep('data:audio/webm;base64,AA==', 3, [], 'label', editorNarration.target());
  free(true);
  await later();
  assert.deepEqual(said, ['editor.narrationBusy', 'editor.narrationSaved']);
});

test('7: voices that arrive late leave the typed words', async () => {
  let ready, drawn = 0;
  const select = { value: '', replaceWith() {}, focus() {} }, box = { querySelector: () => select, addEventListener() {}, focus() {}, replaceWith() {} };
  const dialog = { querySelector: () => ({ set innerHTML(text) {}, querySelector: () => box }) };
  const { editorNarration } = load(['editorNarration'], { canRecordSound: () => true, editorCanvas: { finishTyping() {} }, editor: { selected: slide({ 'data-name': 'one' }), modelScenes: () => [], openDialog: () => dialog }, editorLanguages: { list: () => [], code: () => '' },
    ui: key => key, escapeHtml: String, uiIcon: () => '', microphone: { picker: () => '' }, speech: { ready: () => new Promise(done => { ready = done; }), fillSelect() {} }, MutationObserver: class { observe() {} } });
  editorNarration.draw = () => { drawn++; };
  editorNarration.open();
  editorNarration.ttsFor = 'one';   // (drawn: the box holds the words being typed)
  ready();
  await later();
  assert.deepEqual([editorNarration.ttsFor, drawn], ['one', 2]);
});

test('8: Undo or Redo reads the spoken words again when it changed them; words typed and not kept yet stay otherwise', () => {
  const { editorNarration } = load(['editorNarration'], {});
  const attributes = { 'data-narration-tts': 'Kept words' }, scene = { getAttribute: name => attributes[name] ?? null };
  Object.assign(editorNarration, { ttsFor: 'one', draw() {}, stopPlayer() {}, sceneNow: () => scene, at: name => name });
  editorNarration.ttsKept = editorNarration.keptWords(scene);
  editorNarration.afterRestore();
  assert.equal(editorNarration.ttsFor, 'one', 'an undo of something else leaves the typed words alone');
  attributes['data-narration-tts'] = 'Older words';
  editorNarration.afterRestore();
  assert.equal(editorNarration.ttsFor, '', 'an undo of the kept words fills the box again');
});

test('9: a translation left for another slide writes nothing and does not end the next one', async () => {
  const slides = [slide({ 'data-name': 'one', 'data-narration-tts': 'Hello' }), slide({ 'data-name': 'two' })];
  const waiting = [], state = { textContent: '' }, said = [];
  const { editorNarration } = load(['editorNarration'], { editor: { modelScenes: () => slides, select() {} }, speech: { speaking: () => false }, document: { activeElement: {} },
    editorLanguages: { originalCode: () => 'en' }, ui: key => key, showToast: text => said.push(text), aiFailedText: () => 'failed',
    onDeviceAI: { translate: (text, from, to, options) => new Promise(done => waiting.push({ done, options })) } });
  Object.assign(editorNarration, { name: 'one', lang: 'nl', box: { querySelector: () => state }, draw() {}, stopPlayer() {} });
  const first = editorNarration.translateSpoken();
  editorNarration.goToSlide(1);
  assert.equal(editorNarration.translating, false);
  waiting[0].options.onProgress(0.4);
  assert.equal(state.textContent, '');
  editorNarration.translating = true;   // (a second run is at work)
  waiting[0].done('Hallo');
  await first;
  assert.deepEqual([editorNarration.translating, said], [true, []]);
});

test('10: the captions file is read once however often the window draws', () => {
  let reads = 0;
  const { editorNarration } = load(['editorNarration'], { editor: { modelAssets: () => ({ 'c.vtt': 'data:text/vtt,x' }) }, deckLanguages: { narrationName: name => name },
    mediaCaptions: { cache: new Map(), textOfUrl: url => url, parse: () => { reads++; return [1, 2]; } } });
  const scene = slide({ 'data-narration-captions': 'c.vtt' });
  assert.deepEqual([editorNarration.captionCount(scene), editorNarration.captionCount(scene), reads], [2, 2, 1]);
});

test('Record: a browser that cannot record lets the microphone go again', async () => {
  const closed = [];
  const { editorNarration } = load(['editorNarration'], { canRecordSound: () => true, microphone: { openLive: async () => 'stream', close: stream => closed.push(stream) }, makeRecorder: () => null, ui: key => key, showToast() {} });
  Object.assign(editorNarration, { box: { isConnected: true }, sceneNow: () => ({}), stopPlayer() {} });
  await editorNarration.record();
  assert.deepEqual(closed, ['stream']);
});

test('The receipt of a narrated copy counts a slide whose transcript is only a translation', () => {
  const { transcriptSlides } = load([['transcriptSlides', '17-editor-save.js']]);
  const slide = (...names) => ({ attributes: names.map(name => ({ name })) });
  assert.equal(transcriptSlides({ querySelectorAll: () => [slide('data-name', 'data-transcript'), slide('data-transcript-nl'), slide('data-name')] }), 2);
});
