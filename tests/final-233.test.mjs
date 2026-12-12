// Unit tests of the final review of round 233: baking a language into block masters, copies of the animation and text style blocks, empty formatting after a rewrite,
// the slide signature of an AI-made slide, removing speaker notes, step ids, aiChunks on punctuation, the offline line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('bakeBlockMasters: a master with translations bakes without error, twice, and the block data read is never changed', () => {
  const html = '<p data-tr-nl="Hallo">Hello</p>';
  const nodes = () => ({ deckBlocks: { textContent: '{"blocks": [{"name": "m", "html": ' + JSON.stringify(html) + '}]}' } });
  const holderFor = () => { const holder = { content: { querySelectorAll: () => [] }, set innerHTML(value) { this.text = value; }, get innerHTML() { return this.text.replace(/ data-tr-[a-z]+="[^"]*"/g, ''); } }; return holder; };
  const ctx = load([...DATA_BLOCK_PIECES, 'dataJson', 'bakeBlockMasters'], { document: { createElement: holderFor }, deckLanguages: { showIn() {} } });
  const copy = () => { const map = nodes(); return { getElementById: id => map[id] || null, map }; };
  const first = copy(), second = copy();
  ctx.bakeBlockMasters(first, 'nl', true);
  assert.equal(JSON.parse(first.map.deckBlocks.textContent).blocks[0].html, '<p>Hello</p>');
  ctx.bakeBlockMasters(second, 'nl', true);   // (the same text again: the cache of dataBlocks must still hold the translation)
  assert.equal(JSON.parse(second.map.deckBlocks.textContent).blocks[0].html, '<p>Hello</p>');
  assert.equal(ctx.dataBlocks.read('deckBlocks', null, copy()).blocks[0].html, html, 'the cached object keeps its translations');
  ctx.bakeBlockMasters({ getElementById: () => null }, 'nl', true);   // (no block: nothing to do)
});

test('editor.animations and textStyles: a copy, so a caller that changes it never changes the data block', () => {
  const shared = { fade: { trigger: 'click' } };
  const ctx = load([['animations', '17-editor-core-editor.js'], ['textStyles', '17-editor-core-editor.js']].map(piece => piece), { dataBlocks: { read: () => shared } });
  const own = ctx.animations.call({ model: {} });
  own.fade.trigger = 'slide';
  assert.equal(shared.fade.trigger, 'click');
  const styles = ctx.textStyles.call({ model: {} });
  styles.x = 1;
  assert.equal(shared.x, undefined);
});

test('pushStep: every step gets an id', () => {
  const ctx = load([['pushStep', '17-editor-undo.js']], { editorLayers: { historyList: null }, CONFIG: { editor: { undoSteps: 50 } }, fadeOut() {} });
  const editor = { history: [], future: [1], stepSeq: 4, toastUntilChange: null, pushStep: ctx.pushStep };
  const step = {};
  editor.pushStep(step);
  assert.equal(step.id, 5);
  editor.pushStep({ id: 2 });
  assert.equal(editor.history[1].id, 2, 'an id it has is kept');
  assert.deepEqual(plain(editor.future), []);
});

test('aiChunks: a long line of only punctuation does not throw', () => {
  const { aiChunks } = load(['aiChunks']);
  const pieces = aiChunks('?!?!?!?!?!?!?!?!?!?!?!?!', 5);
  assert.ok(pieces.length >= 1 && pieces.every(piece => piece.length <= 5));
  assert.equal(aiChunks('One. Two. Three.', 6).length, 3);
});

test('aiDropEmptyFormatting: an emptied <b></b> goes, a formatted word and a picture stay', () => {
  const { aiDropEmptyFormatting } = load(['aiDropEmptyFormatting']);
  const para = parseDocument('<p>Costs <b></b>rise <i><u></u></i><b>fast</b></p>').children[0];
  aiDropEmptyFormatting(para);
  assert.equal(para.outerHTML, '<p>Costs rise <b>fast</b></p>');
});

test('aiSlideSignature: example points (data-sample) left out, so leaving the slide does not change it', () => {
  const { aiSlideSignature } = load(['aiSlideSignature']);
  const scene = parseDocument('<section class="scene"><ul><li data-sample="1">Takes days</li><li>Real</li></ul></section>').children[0];
  const before = aiSlideSignature(scene);
  scene.querySelector('li').remove();   // (what dropLeftoverSamples does)
  assert.equal(aiSlideSignature(scene), before);
  scene.querySelectorAll('li')[0].children[0].text = 'Edited';
  assert.notEqual(aiSlideSignature(scene), before);
});

test('removeSpeakerNotes: the notes go with the space ensureSpeakerNotes added', () => {
  const ctx = load(['speakerNotesOf', 'ensureSpeakerNotes', 'removeSpeakerNotes']);
  const scene = parseDocument('<section class="scene"><h2>T</h2></section>').children[0];
  const before = scene.children.length;
  ctx.ensureSpeakerNotes(scene);
  assert.equal(scene.children.length, before + 3);
  ctx.removeSpeakerNotes(scene);
  assert.equal(scene.children.length, before);
  assert.equal(ctx.speakerNotesOf(scene), null);
  ctx.removeSpeakerNotes(scene);   // (none: nothing happens)
});

test('aiFailedText: offline explains a Translator download, but not an error of the local prompt model', () => {
  const make = (local) => load(['aiErrorKey', 'aiIsDownloadError', 'aiFailedText'], { isOffline: () => true, onDeviceAI: { usingLocal: () => local }, ui: (key, values) => key + (values ? ':' + values.reason : '') });
  const net = Object.assign(new Error('Failed to download the model'), { name: 'NetworkError' });
  assert.equal(make(true).aiFailedText(net), 'ai.offline', 'local model chosen, but the error is the Translator\'s download');
  assert.equal(make(true).aiFailedText(Object.assign(net, { local: true })), 'ai.failed:Failed to download the model');
  assert.equal(make(false).aiFailedText(net), 'ai.offline');
});
