// Round 336 (20th full review): import, Change layout, the outline and slide moves keep the content, and nothing private comes out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const deckOf = html => parseDocument('<div id="deck">' + html + '</div>');
const scenesOf = doc => doc.querySelectorAll('section');

test('talkAddress never takes an address from the notes or a skipped slide', () => {
  const api = load([['talkAddress', '17-editor-slides.js']]);
  const scenes = scenesOf(deckOf('<section><p>Hi</p><aside class="speaker-notes"><p>boss@secret.org</p></aside></section><section data-skip=""><p>old@secret.org</p></section><section><p>info@club.org</p></section>'));
  assert.equal(api.talkAddress.call({ modelScenes: () => scenes }), 'info@club.org');
});

test('Change layout puts numbers, counted numbers and sentences with one in the notes; labels stay texts', () => {
  const api = load([['layoutLeftovers', '17-editor-slides.js']], { Node: { TEXT_NODE: 3 } });
  const scene = scenesOf(deckOf('<section><h2>Title</h2><div class="stat"><span class="count-up">42</span><p>label</p></div><p>We grew <span class="count-up">7</span> fold</p><p>2026</p><div class="section-number">02</div></section>'))[0];
  const label = scene.querySelector('.stat p');
  const left = api.layoutLeftovers.call({ layoutContent: one => one, layoutPieces: () => [label] }, scene, () => false);
  assert.deepEqual(plain(left.map(node => node.textContent)), ['42', 'We grew 7 fold', '2026']);
});

test('Change layout keeps a heading typed on a slide that has example marks', () => {
  const context = load(['remakeSlide'], { editorTools: { isSampleElement: () => false, isUntouchedExample: () => false, closeClickGaps() {}, unmarkSample() {} }, editorLanguages: { carry() {} }, editorCanvas: {}, designIdeas: {} });
  const made = () => scenesOf(deckOf('<section><h2>New</h2></section>'))[0];
  const old = scenesOf(deckOf('<section data-samples=""><h2>Before</h2></section>'))[0];
  old.classList = [];
  const result = context.remakeSlide.call({ layoutContent: one => one, layoutPieces: () => [], layoutGroups: () => [], isSampleHeading: () => true, insertSlide: made,
    carryClicks() {}, pointList: () => null, layoutLeftovers: () => [], carryPictures: () => 0, carryNotes() {}, homelessNotes: () => [], templateScenes: () => [] }, old, {});
  assert.equal(result.made.querySelector('h2').textContent, 'Before');
});

test('Deleting or moving a chapter\'s first slide hands its speaker and left-out mark to the next one', () => {
  const api = load([['chapterMarks', '17-editor-slides-add.js'], 'parseJsonOr']);
  const make = () => {
    const doc = deckOf('<section data-name="a" data-title="C" data-speaker="Anna"></section><section data-name="b" data-title="C"></section><section data-name="d" data-title="D"></section>');
    const deck = doc.getElementById('deck');
    deck.setAttribute('data-optional-chapters', '["a"]');
    const editor = { model: doc, modelScenes: () => scenesOf(doc), changedNodes: new Set() };
    return { doc, deck, editor, scenes: scenesOf(doc) };
  };
  const gone = make();
  const after = api.chapterMarks.call(gone.editor, [gone.scenes[0]]);
  gone.scenes[0].remove(); after();
  assert.equal(gone.scenes[1].getAttribute('data-speaker'), 'Anna');
  assert.equal(gone.deck.getAttribute('data-optional-chapters'), '["b"]');
  const moved = make();
  const later = api.chapterMarks.call(moved.editor, [moved.scenes[0]]);
  moved.scenes[2].after(moved.scenes[0]); later();
  assert.deepEqual([moved.scenes[1].getAttribute('data-speaker'), moved.scenes[0].getAttribute('data-speaker')], ['Anna', null]);
  const still = make();
  const none = api.chapterMarks.call(still.editor, [still.scenes[0]]);
  none();   // (moved to where it was)
  assert.equal(still.scenes[0].getAttribute('data-speaker'), 'Anna');
});

test('Clearing the notes keeps their translations', () => {
  let removed = 0;
  const notes = { attributes: [{ name: 'data-tr-fr', value: '<p>Bonjour</p>' }], textContent: '', querySelector: () => null };
  const api = load([['writeNoteLines', '17-editor-panel-3.js']], { editorLanguages: { writeNotes: () => false, code: () => '' }, speakerNotesOf: () => notes, ensureSpeakerNotes: () => notes, mergeSpeakerNotes() {}, removeSpeakerNotes: () => removed++, noteLinesText: () => '' });
  api.writeNoteLines({}, []);
  assert.equal(removed, 0);
  notes.attributes = [];
  api.writeNoteLines({}, []);
  assert.equal(removed, 1);
});

test('One field on many picked slides draws the editor once', () => {
  let draws = 0;
  const api = load([['onSlideFieldChange', '17-editor-panel-3.js']], { ui: key => key, parseMinutesSeconds: () => 90 });
  const scenes = scenesOf(deckOf('<section data-name="a"></section><section data-name="b"></section>'));
  const editor = { manySlideFields: ['estimate', 'hideLogo'], slideTargets: () => scenes, asOneStep: (label, work) => work(), edit(change) { change(); draws++; }, changedNodes: new Set(), forgetBrowserTimes() {}, renderPanel() {}, onSlideFieldChange: api.onSlideFieldChange };
  api.onSlideFieldChange.call(editor, { dataset: { slideField: 'estimate' }, value: '1:30' }, scenes[0]);
  assert.equal(draws, 1);
  assert.deepEqual(plain(scenes.map(scene => scene.getAttribute('data-estimate'))), ['90', '90']);
});

test('A talk length set in Check my slides forgets the one Settings kept', () => {
  const written = [];
  const api = load([['changeDeckSetting', '19-tools-panel-2.js']], { editor: { model: deckOf(''), edit: change => change(), renderPanel() {} }, clamp: (n, low, high) => Math.min(high, Math.max(low, n)),
    storage: { write: (key, value) => written.push([key, value]) }, CONFIG: { storageKeys: { talkMinutes: 'talk' } } });
  api.changeDeckSetting.call({}, 'talkMinutes', { value: '30' });
  assert.deepEqual(plain(written), [['talk', null]]);
});

test('PowerPoint: show="false" is hidden, a chart is counted, a hidden slide\'s notes never join a shown one', () => {
  const context = load(['xmlTree', 'officeOutline']);
  const slide = context.officeOutline.pptxSlide('<p:sld show="false"><p:cSld><p:spTree><p:graphicFrame><a:graphic/></p:graphicFrame></p:spTree></p:cSld></p:sld>', {});
  assert.equal(slide.hidden, true);
  assert.equal(slide.graphics, 1);
  const record = extra => Object.assign({ title: '', subtitle: '', points: [], pictures: [], notes: [], hidden: false, layout: '', table: null }, extra);
  const slides = context.officeOutline.plan([record({ title: 'Shown' }), record({ hidden: true, notes: ['private'] })], () => {});
  assert.deepEqual(plain(slides.map(one => one.notes)), [[]]);
});

test('An SVG with its own entities is left as it is', () => {
  const api = load([['svgCleaned', '17-editor-picture-optimise.js']]);
  const svg = '<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY ns "http://www.w3.org/2000/svg">]><svg xmlns="&ns;"/>';
  assert.equal(api.svgCleaned(svg), svg);
});

test('Open a shared copy takes its title and slide language', () => {
  const api = load([['takeTalkName', '17-editor-panel.js']], { deckLanguages: { PATTERN: /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/ }, editorLanguages: { chosen: '' } });
  const attributes = new Map([['lang', 'en']]), own = { getAttributeNames: () => [], removeAttribute() {}, setAttribute() {} };
  const deckStub = { getAttribute: () => null, setAttribute() {}, removeAttribute() {} };
  const model = { title: 'Old', documentElement: { setAttribute: (name, value) => attributes.set(name, value) }, querySelector: () => own, getElementById: () => deckStub };
  api.takeTalkName.call({ model }, { title: 'Nieuw', documentElement: { getAttribute: () => 'nl' }, querySelector: () => own, getElementById: () => deckStub });
  assert.deepEqual([model.title, attributes.get('lang')], ['Nieuw', 'nl']);
});

test('An outline past the limit keeps the other slides, counts what was made and joins the talk version', () => {
  const toasts = [], joined = [];
  const editor = { closeDialog() {}, clearSamplesFirst: () => 0, edit: change => change(), insertSlide: source => { if (source === 'bad') throw new Error(); return source; }, select() {}, saySamplesGone() {}, renderAll() {}, selected: null };
  const context = load([['insert', '17-editor-outline-build.js']], { editor, notesStart: { coverToFill: slides => ({ slides }), showNotes() {} }, pastedTables: { keepPending() {} }, outlineLayouts: { linkAgenda() {} }, editorRoutes: {},
    editorTalkView: { joinActive: scenes => joined.push(...scenes) }, runSafely: (label, work) => { try { work(); } catch (error) { /* skipped */ } }, ui: key => key, countText: count => String(count), showToast: text => toasts.push(text) });
  const self = { text: 'one\ntwo\nthree', parse: () => ({ capped: true, end: 2 }), build: slide => slide };
  context.insert.call(self, ['a', 'bad']);
  assert.equal(self.text, 'three');
  assert.deepEqual(toasts, ['1 editor.outlineRestKept']);
  assert.deepEqual(joined, ['a']);
});
