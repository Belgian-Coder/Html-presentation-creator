// Round 336: editor findings (restored themes, narration languages, replaced sounds, review ids, copies over the open file, AI words in a translation, locked texts, CSV formulas, one-language copies).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const ui = key => key, countText = (count, one, many) => (count === 1 ? one : many) + ':' + count;
const sceneOf = html => parseDocument(html).querySelector('section');

test('Office import replaces an example without a title and finishes the new talk', async () => {
  const events = [], model = parseDocument('<div id="deck" data-languages="old"><section data-name="old"></section></div>');
  model.documentElement = model.getElementById('deck');
  let heading;
  Object.defineProperty(model, 'title', { set(value) {
    heading = model.createElement('title');
    heading.textContent = value;
    heading.getAttributeNames = () => [];
    model.append(heading);
  } });
  const editor = {
    model, history: [], whenModelFree: () => true, closeDialog() {}, edit: run => run(), modelAssets: () => ({}),
    modelScenes: () => [model.querySelector('section')], insertSlide: slide => slide, detachSlide: scene => scene.remove(),
    dropTalkBlocks() {}, startTalk() {}, bindNewTalk: () => events.push('bound'), select: slide => events.push(slide.title),
    saySamplesGone() {}, undoToast: () => events.push('toast'),
  };
  const { officeImport } = load(['officeImport'], {
    editor, ui, countText, editorCanvas: { finishTyping() {} }, runSafely: (name, run) => run(),
    editorLanguages: { originalCode: () => 'en' }, notesLanguageOf: () => 'fr', editorTalkView: { joinActive() {} },
    writeAssetsOf: () => events.push('assets'), editorRoutes: { dropMissing: names => events.push(names.join()) },
  });
  officeImport.build = slide => slide;
  officeImport.keepTables = () => events.push('tables');
  await officeImport.insert([{ kind: 'title', title: 'Imported' }], { box: { isConnected: true, closest: () => ({ hidden: false }) } }, null, 'deck.pptx', true);
  assert.equal(heading.textContent, 'Imported');
  assert.equal(model.documentElement.getAttribute('lang'), 'fr');
  assert.deepEqual(events, ['assets', 'tables', 'old', 'bound', 'Imported', 'toast']);
});

test('Earlier versions: Restore takes the theme of the version along, as part of the same undo step', async () => {
  const other = parseDocument('<div id="deck"></div><div id="stage"><section class="scene" data-name="a"></section></div>');
  const query = other.querySelector.bind(other), queryAll = other.querySelectorAll.bind(other), plainly = selector => selector.replace(' > ', ' ');
  other.querySelector = selector => query(plainly(selector));
  other.querySelectorAll = selector => queryAll(plainly(selector));
  const used = [], saved = {}, recorded = [];
  const editor = { model: parseDocument('<div id="deck"></div>'), selected: null, isOpen: () => true, closeDialog() {}, record() { recorded.push(this.nextThemeChange); }, restore() {}, snapshot: () => ({ deckAttributes: [] }) };
  const themes = { Light: { '--color-text': '#000000' } };
  const pieces = [['restore', '17-editor-versions.js']];
  try { load([['themeToTake', '17-editor-versions.js']]); pieces.push(['themeToTake', '17-editor-versions.js']); } catch { /* (code without it) */ }
  const context = load(pieces, { editor, deck: { getAttribute: () => 'd' }, UNDO_DECK_ATTRIBUTES: ['data-deck-id'], DOMParser: class { parseFromString() { return other; } }, editorCanvas: { finishTyping() {} }, showToast() {}, ui, hasOwn: Object.hasOwn,
    dataBlocks: { read: () => ({ active: 'Dark', themes: { Dark: { '--color-text': '#ffffff' } } }) }, cleanThemeName: name => name, isHexColor: value => /^#/.test(value), isStyleValue: () => false,
    themeLibrary: { colorsOf: name => themes[name] || saved[name] || null, save: (name, colors) => { saved[name] = colors; } }, colorSettings: { currentWithLook: () => themes.Light, useTheme: name => used.push(name) } });
  await context.restore.call({ load: async () => '<html>', labelOf: () => '', themeToTake: context.themeToTake, themeTokens: theme => theme }, {}, { isConnected: false });
  assert.deepEqual(used, ['Dark']);
  assert.deepEqual(recorded, [true], 'the step takes the theme back');
  assert.deepEqual(plain(saved), { Dark: { '--color-text': '#ffffff' } }, 'a theme this file lacks is kept');
});

test('Narration for all slides in another language: a slide whose notes are not translated is skipped and counted', () => {
  const scenes = ['<section><aside class="speaker-notes" data-tr-nl="Hallo"><p>Hello</p></aside></section>', '<section><aside class="speaker-notes"><p>Bye</p></aside></section>'].map(sceneOf);
  const said = [];
  const names = [['spokenForAll', '17-editor-narration.js']];
  try { load([['notesToSpeak', '17-editor-narration.js']]); names.push(['notesToSpeak', '17-editor-narration.js']); } catch { /* (code without it) */ }
  const context = load(names, { ui, countText, showToast() {}, deckLanguages: { translationOf: (element, code) => element.getAttribute('data-tr-' + code) }, narrationFromNotes: lines => lines.join('\n'),
    editor: { whenModelFree: () => ({ then: run => run(true) }), modelScenes: () => scenes, edit: work => work(), changedNodes: new Set() } });
  context.spokenForAll.call({ lang: 'nl', notesToSpeak: context.notesToSpeak, box: { querySelector: () => ({ value: '' }) }, at: name => name + '-nl', draw() {}, said: words => said.push(words),
    notesOf: (scene, code = 'nl') => [scene.querySelector('aside').getAttribute('data-tr-' + code) || scene.querySelector('aside').textContent] }, null);
  assert.equal(scenes[0].getAttribute('data-narration-tts-nl'), 'Hallo');
  assert.equal(scenes[1].hasAttribute('data-narration-tts-nl'), false);
  assert.match(said[0], /editor\.ttsAllSkippedOne:1/);
});

test('Replace everywhere on a narration sound: the old captions and click times go and the length is the new one', async () => {
  const scene = sceneOf('<section data-narration-nl="a.mp3" data-narration-captions-nl="c.vtt" data-narration-steps-nl="1,2" data-narration-length-nl="9"></section>');
  const assets = { 'a.mp3': 'data:audio/mpeg;base64,AA', 'c.vtt': 'data:text/vtt;base64,AA' };
  const { mediaInventory } = load(['mediaInventory'], { ui, showToast() {}, writeAssetsOf() {}, hasOwn: Object.hasOwn, addAsset: () => 'b.mp3',
    assetRefsOf: () => ['data-narration-nl', 'data-narration-captions-nl'].map(attribute => ({ name: scene.getAttribute(attribute), attribute, element: scene })).filter(ref => ref.name),
    editor: { modelStage: () => scene, model: {}, changedNodes: new Set() }, editorNarration: { measure: async () => 4.5, stillUsed: () => false, peaks: {} } });
  Object.assign(mediaInventory, { scan: () => ({ assets, uses: new Map([['a.mp3', { slides: [1], hits: [] }]]) }), change: (label, work) => work(), repoint: () => 1, blocksRead: () => true });
  await mediaInventory.replaceEverywhere('a.mp3', 'data:audio/mpeg;base64,BB');
  assert.equal(scene.hasAttribute('data-narration-captions-nl'), false);
  assert.equal(scene.hasAttribute('data-narration-steps-nl'), false);
  assert.equal(scene.getAttribute('data-narration-length-nl'), '4.5');
  assert.equal(Object.hasOwn(assets, 'c.vtt'), false);
});

test('Undo keeps the review ids: they go back on the same texts of an older slide', () => {
  let stage = parseDocument('<div><section class="scene" data-name="a"><h2 data-rid="e1">Title</h2><p data-rid="e2">Words</p></section></div>');
  const editor = { modelStage: () => stage, modelScenes: () => stage.querySelectorAll('section'), changedNodes: new Set() };
  const { editorReview } = load(['editorReview'], { editor, reviewMode: { textOf: element => element.textContent } });
  const kept = editorReview.keptIds();
  stage = parseDocument('<div><section class="scene" data-name="a"><p>New</p><h2>Title</h2><p>Words</p></section></div>');
  editorReview.putIds(kept);
  assert.deepEqual(stage.querySelectorAll('[data-rid]').map(element => element.getAttribute('data-rid') + ' ' + element.textContent), ['e1 Title', 'e2 Words']);
});

test('A copy is never saved over the file that is open', async () => {
  // the browser empties a file when it is picked: the open one gets the whole presentation back, never the copy
  const save = async (picked, own, answer) => {
    const written = [], toasts = [], asked = [], shared = { ui, askChoice: async (text, choices, onEscape) => { asked.push(text); assert.equal(onEscape, 'stop'); assert.equal(choices[0][0], 'stop'); return answer; }, showToast: words => toasts.push(words), PICKER_FAILED: {}, editorShare: {}, currentFileName: () => 'talk.html', editorFiles: { get: async () => own }, packedTextsOf: async html => html,
      saveTransaction: async work => work({ write: async (handle, html) => { written.push([handle.name, html]); } }), document: { dispatchEvent() {} }, CustomEvent: class {}, Blob, fileSizeText: String, downloadFile() {}, saves: { maybeLanded: new Set() }, textFingerprint: text => 'print of ' + text, boundFreshFile: () => null, freshFileName: () => '', editorNarration: { state: 'idle' } };
    const parts = load([['writeNewFile', '17-editor-save-pick.js'], ['putBackOpenFile', '17-editor-save-pick.js'], ['isOpenFile', '17-editor-save.js'], ['ownHandle', '17-editor-save.js']], shared);
    const editor = { fileHandle: null, ...parts, canWriteFiles: () => true, pickFile: async () => picked, handleBound: () => false, isThisPage: async () => false, runSave: work => work(), takeBrowserSettings() {}, saveInto: async handle => { written.push([handle.name, 'WHOLE']); return true; }, serialize: () => 'WHOLE' };
    const made = await editor.writeNewFile('talk-copy.html', 'COPY', true);
    assert.equal(asked.length, answer ? 1 : 0);
    return [made, written, toasts[0].split(' ')[0]];
  };
  const file = (name, size) => ({ name, getFile: async () => ({ size }), isSameEntry: async function (other) { return this === other; } });
  const own = file('talk.html', 0), other = file('talk.html', 0), copy = file('talk-copy.html', 0);
  assert.deepEqual(await save(own, own), [false, [['talk.html', 'WHOLE']], 'editor.copyOverSource']);
  assert.deepEqual(await save(own, null, 'open'), [false, [['talk.html', 'WHOLE']], 'editor.copyOverSource'], 'no remembered file: an emptied file with this name');
  assert.deepEqual((await save(other, null, 'copy')).slice(0, 2), [true, [['talk.html', 'COPY']]], 'a new file with this name elsewhere never gets the whole presentation unasked');
  assert.deepEqual((await save(other, own, 'copy')).slice(0, 2), [true, [['talk.html', 'COPY']]], 'the same name in another folder');
  assert.deepEqual((await save(other, own, 'open')).slice(0, 2), [false, [['talk.html', 'WHOLE']]], 'the file remembered is one of another folder');
  assert.deepEqual(await save(other, null, 'stop'), [false, [], 'editor.sameNameStopped'], 'Esc writes neither');
  assert.deepEqual((await save(copy, own)).slice(0, 2), [true, [['talk-copy.html', 'COPY']]]);
});

/** The AI writing tools with a translation (`code`) on show: what was stored. */
function writing(code) {
  const stored = [];
  const editorLanguages = { code: () => code, writeTitle: (scene, text) => stored.push(['title', text]), store: (element, language, value) => stored.push([element.tagName || element.tag, language, value]) };
  const { aiWriting } = load(['aiWriting', 'notesOf'], { editorLanguages, ui, showToast() {}, escapeHtml: text => text, AI_TEXT_SKIP: '.skip', deckLanguages: { translationOf: () => null },
    editor: { edit: work => work() }, editorLayers: { refuses: () => false }, ensureSpeakerNotes: scene => scene.querySelector('aside') });
  return { aiWriting, stored };
}

test('AI title and speaker notes with a translation on show are written into the translation, never the original', () => {
  const scene = sceneOf('<section data-title="Old"><h2>Old</h2><aside class="speaker-notes"><p>Say hi</p></aside></section>');
  Object.defineProperty(scene, 'isConnected', { value: true });
  const before = scene.outerHTML, { aiWriting, stored } = writing('fr');
  aiWriting.setTitle(scene, 'Nouveau', 'x');
  aiWriting.addNotes(scene, 'Bonjour', 'x');
  assert.equal(scene.outerHTML, before);
  assert.deepEqual(stored.map(entry => entry.slice(1)), [['Nouveau'], ['fr', 'Nouveau'], ['fr', '<p>Say hi</p><p>Bonjour</p>']]);
});

/** The assistant's change kinds with a stand-in editor. */
function kinds(locked = () => false) {
  const editor = { changedNodes: new Set() };
  return load(['AI_CHANGE_KINDS', 'speakerNotesOf', 'ensureSpeakerNotes', 'aiFillNotes'], { editor, editorLayers: { isLocked: locked }, noteLinesOf: line => [{ text: line, step: 0 }], aiRewriteIn: (element, text) => { element.textContent = text; } }).AI_CHANGE_KINDS;
}
const runOf = (scene, ctx) => ({ ctx, scene, skipped: 0, locked: 0, changes: [], record(kind) { this.changes.push(kind); } });

test('AI Apply leaves speaker notes that were edited after the question', () => {
  const scene = sceneOf('<section data-name="a"><aside class="speaker-notes"><p>Edited by hand</p></aside></section>');
  const run = runOf(scene, { notesAt: new Map([['a', 'As asked']]) });
  kinds().notes.apply.call({ wordsOf: element => element.textContent }, { type: 'setNotes', text: 'From the model' }, run);
  assert.equal(scene.querySelector('aside').textContent, 'Edited by hand');
  assert.equal(run.skipped, 1);
});

test('AI Apply leaves locked texts as they are and counts them', () => {
  const scene = sceneOf('<section><p data-editor-locked="">Old</p></section>'), element = scene.querySelector('p');
  Object.defineProperty(element, 'isConnected', { value: true });
  const K = kinds(node => node.hasAttribute('data-editor-locked')), run = runOf(scene, { elements: [element], texts: ['Old'] }), self = { wordsOf: node => node.textContent };
  K.rewrite.apply.call(self, { type: 'rewrite', target: 't0', text: 'New' }, run);
  K.click.apply.call(self, { type: 'setClick', target: 't0', step: 2 }, run);
  assert.equal(element.textContent, 'Old');
  assert.equal(element.hasAttribute('data-reveal-step'), false);
  assert.equal(run.locked, 2);
});

test('AI Apply counts a change whose text is gone', () => {
  const run = runOf(sceneOf('<section></section>'), { elements: [] }), K = kinds();
  K.click.apply.call({}, { type: 'setClick', target: 't3', step: 1 }, run);
  K.addPoint.apply.call({}, { type: 'addPoint', after: 't3', text: 'x' }, run);
  assert.equal(run.skipped, 2);
});

test('Bigger text leaves a locked text at its size', () => {
  const said = [], changed = [], text = { getAttribute: () => null, matches: () => false };
  const editor = { selected: 'scene', nextLabel: null };
  const { aiEditRun } = load(['aiEditRun'], { ui, countText, editor, editorCanvas: { scene: { contains: () => true }, selected: null, sizeHolderOf: item => item, change: work => { changed.push(1); work(); } },
    editorLayers: { isLocked: () => true }, editorTools: { group: [] }, textSizeOf: () => '', clamp: (value, low, high) => Math.min(high, Math.max(low, value)), writeTextSize: () => changed.push(2) });
  aiEditRun.sizeTexts = () => [text];
  aiEditRun.textSize({ factor: 1.1, up: true }, 'scene', 1, { say: words => said.push(words) }, null, { done() {} });
  assert.deepEqual(changed, []);
  assert.deepEqual(said, ['ai.applyLockedOne:1']);
});

test('Translation CSV: no cell starts a spreadsheet formula, and the import gives the exact words back', () => {
  const { csvCell } = load([['csvCell', '17-editor-languages-3.js']]), { parseCsv } = load(['parseCsv']);
  const words = ['=SUM(A1)', '+cmd', '-x', '@me', '-5', '+3 %', "'=kept", "'quoted'", 'plain'];
  const line = words.map(word => csvCell(word)).join(',');
  plain(parseCsv(line)[0]).forEach((back, at) => assert.equal(back, words[at]));
  assert.deepEqual(words.filter(word => /^"[=+\-@]/.test(csvCell(word))), ['-5', '+3 %'], 'only plain numbers start with a sign');
});

test('Save one language: the quiz feedback and transcript in that language are written in, the others go', () => {
  const copy = parseDocument('<div id="deck"></div><div id="stage"><section class="scene" data-transcript="line" data-transcript-nl="regel"><div data-feedback="No" data-feedback-nl="Nee" data-feedback-fr="Non"></div></section></div>');
  copy.documentElement = { getAttribute: () => 'en', setAttribute() {} };
  const { bake } = load([['bake', '17-editor-languages-canvas.js']], { deckLanguages: { originalCode: 'en', showIn() {}, showNarration() {}, translationOf: () => null }, NARRATION_LANGUAGE: /^$/, bakeBlockMasters() {}, productionCues: {} });
  bake.call({ unitsOf: () => [] }, copy, 'nl');
  const answer = copy.querySelector('[data-feedback]'), scene = copy.querySelector('section');
  assert.equal(answer.getAttribute('data-feedback'), 'Nee');
  assert.equal(scene.getAttribute('data-transcript'), 'regel');
  assert.deepEqual([answer, scene].flatMap(node => node.attributes.map(one => one.name)).filter(name => /-(nl|fr)$/.test(name)), []);
});

test('Save a copy with the slides only: the copy is built once the ticking stops, not at every tick', async () => {
  const { settled } = load([['settled', '17-editor-export.js']], { setTimeout, clearTimeout });
  const picked = name => ({ scenes: [{ getAttribute: () => name }] });
  let made = 0, drawn = 0;
  const sized = settled({ isConnected: true }, () => ++made, () => drawn++, 5);
  assert.equal(sized(picked('a')), null);
  assert.equal(sized(picked('b')), null);
  await until(() => drawn === 1);
  assert.equal(made, 1);
  assert.equal(sized(picked('b')), 1);
});
