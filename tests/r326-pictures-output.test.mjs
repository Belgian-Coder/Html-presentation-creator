// Round 326, pictures, video and output findings: the output scope keeps a version by its id, block fonts stay, negative numbers, see-through corners,
// a new chapter's translated name, a video starting past a break slide, a picture that cannot be read, and Design ideas' undo name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, englishUi } from './helpers.mjs';

const slide = (name, attributes = {}) => ({ getAttribute: key => (key === 'data-name' ? name : key in attributes ? attributes[key] : null), hasAttribute: key => key in attributes });

/** outputScope with versions `routes` (the test changes the list), the editor working in `view.active`. */
function scopeWith(routes, said) {
  const view = { active: '', route() { const route = routes.find(one => one.id === this.active) || null; if (!route) this.active = ''; return route; } };
  const { outputScope } = load(['outputScope'], { editorRoutes: { routes: () => routes, talkScenes: () => [], playedOf: () => [], secondsOf: () => 0 }, editorTalkView: view,
    exportScope: { scenesFor: () => [] }, editor: { modelScenes: () => [] }, ui: englishUi, showToast: text => said.push(text), formatMinutesSeconds: String });
  return { outputScope, view };
}
/** Presses the version pill with number `value` in the bar of Share and export. */
function pick(outputScope, value) {
  let change = null;
  const radio = { value, addEventListener: (type, run) => { change = run; } }, line = { classList: { toggle() {} } };
  const bar = { querySelector: query => (query === '.share-scope-radio:checked' ? radio : query === '.share-scope-count' ? line : null), querySelectorAll: () => [radio] };
  outputScope.bindBar({ querySelector: () => bar }, () => {});
  change();
  return line;
}
const versions = () => [{ id: 'a', name: 'Alpha', slides: [] }, { id: 'b', name: 'Beta', slides: [] }];

test('output scope: the version chosen in the bar stays that version when versions are reordered or deleted', () => {
  const routes = versions(), said = [], { outputScope } = scopeWith(routes, said);
  pick(outputScope, '1');
  routes.splice(0, 1);
  routes.push({ id: 'c', name: 'Gamma', slides: [] });
  assert.deepEqual(plain(outputScope.choice()), { choice: '0', backups: false });
  assert.deepEqual(said, []);
});

test('output scope: a chosen version that was deleted is not replaced without saying so, and backups stay out', () => {
  const routes = versions(), said = [], { outputScope, view } = scopeWith(routes, said);
  view.active = 'a';
  pick(outputScope, '1');
  routes.splice(1, 1);
  assert.deepEqual(plain(outputScope.choice()), { choice: '0', backups: false });
  assert.deepEqual(said, ['The talk version you chose is gone. Now used: Alpha.']);
  outputScope.choice();
  assert.equal(said.length, 1, 'said once');
});

test('output scope: deleting the version the editor works in does not drop the bar\'s other choice', () => {
  const routes = versions(), said = [], { outputScope, view } = scopeWith(routes, said);
  view.active = 'a';
  pick(outputScope, '1');
  routes.splice(0, 1);
  assert.deepEqual(plain(outputScope.choice()), { choice: '0', backups: false });
});

test('remove unused theme fonts: a font only a reusable block names stays', () => {
  const { fontsWithoutUnusedThemes, fontNamesIn } = load(['fontsWithoutUnusedThemes', 'fontNamesIn'], { themeFontNames: () => [] });
  assert.ok(fontNamesIn);
  const face = name => "@font-face { font-family: '" + name + "'; src: url(x); }\n";
  const blocks = { deckFonts: { textContent: face('Fraunces') + face('Archivo') }, deckBlocks: { outerHTML: '<script id="deckBlocks">{"blocks": [{"html": "<p style=\\"font-family: \'Fraunces\'\\">x</p>"}]}</script>' } };
  const { css } = fontsWithoutUnusedThemes({ getElementById: id => blocks[id] || null });
  assert.match(css, /Fraunces/);
  assert.doesNotMatch(css, /Archivo/);
});

test('design ideas: a negative number stays negative; a range or a dash is no minus', () => {
  const { designNumberOf } = load(['designNumberOf']);
  assert.deepEqual(plain(designNumberOf('-15% churn')), { value: -15, decimals: 0, unit: '%', text: '-15%' });
  assert.deepEqual(plain(designNumberOf('Cost −8%')), { value: -8, decimals: 0, unit: '%', text: '−8%' });
  assert.deepEqual(plain(designNumberOf('-€200 budget')), { value: -200, decimals: 0, unit: '€', text: '-€200' });
  assert.equal(designNumberOf('Budget €-200').value, -200);
  assert.equal(designNumberOf('5-10% more').value, 5);
  assert.equal(designNumberOf('Growth - 15%').value, 15);
  assert.equal(designNumberOf('Top-10%').value, 10);
});

test('remove background: see-through corners are no black background', () => {
  const { clearFromCorners } = load(['MAX_COLOUR_DISTANCE', 'colourDistance', 'keptAlpha', 'clearFromCorners'], { clamp: (value, low, high) => Math.min(high, Math.max(low, value)) });
  const data = new Uint8ClampedArray(3 * 3 * 4);
  data.set([0, 0, 0, 255], 4 * 4);   // a black dot in the middle of a see-through picture
  data.set([0, 0, 0, 255], 1 * 4);
  assert.equal(clearFromCorners(data, 3, 3, 15), 0);
  assert.equal(data[4 * 4 + 3], 255);
  data.set([0, 0, 0, 255], 0);   // (the subject touches one corner)
  assert.equal(clearFromCorners(data, 3, 3, 15), 0);
  assert.equal(data[3], 255);
});

test('start a new chapter here: the old chapter\'s translated name does not stay', () => {
  const scenes = [0, 1, 2].map(() => {
    const held = { 'data-title': 'Results', 'data-tr-nl': 'Resultaten', 'data-tr-fr': 'Résultats' };
    return { held, getAttribute: key => held[key] ?? null, setAttribute: (key, value) => { held[key] = value; }, removeAttribute: key => { delete held[key]; } };
  });
  const { startHere } = load(['startHere'], { chapterRunAt: () => 0, ui: key => key, announce() {}, requestAnimationFrame() {}, showToast() {},
    editorLanguages: { originalCode: () => 'en', list: () => [{ code: 'nl' }, { code: 'fr' }] },
    editor: { modelScenes: () => scenes, sampleWord: (text, code) => ({ en: 'New chapter', nl: 'Nieuw hoofdstuk' })[code] || null, edit: run => run(), changedNodes: new Set() } });
  const chapters = { runs: () => [{ first: 0, last: 2 }], rename() {}, startHere };
  chapters.startHere(1);
  assert.equal(scenes[0].held['data-tr-nl'], 'Resultaten');
  assert.equal(scenes[1].held['data-tr-nl'], 'Nieuw hoofdstuk');
  assert.equal(scenes[2].held['data-tr-fr'], undefined);
});

test('video export: a talk that opens on a break slide starts filming on the slide after it', async () => {
  const track = { readyState: 'live', applyConstraints: async () => {}, addEventListener() {} }, went = [], filmed = [];
  class MediaRecorder { static isTypeSupported() { return true; } addEventListener() {} start() {} }
  const { videoRecorder } = load(['videoRecorder'], { MediaRecorder, videoIsTab: () => true, videoMimeChoice: () => ({ type: 'video/webm' }), videoBitrate: () => 1, VIDEO_AUDIO_BITS: 1,
    deck: { classList: { add() {} } }, goToSlide: index => went.push(index), firstSlideOfTalk: () => 0, setTimeout: done => { done(); }, setInterval() {}, performance: { now: () => 0 },
    scenes: ['break', 'one', 'two'], nextPlayedIndex: index => (index < 0 ? 1 : index < 2 ? index + 1 : -1), videoSlideInfo: name => filmed.push(name), videoTimeline: () => [], videoPace: () => ({}), runSafely() {} });
  Object.assign(videoRecorder, { phase: 'asking', cancelled: false, options: {}, narrow: async () => 'region', showBar() {} });
  await videoRecorder.record({ getVideoTracks: () => [track], getAudioTracks: () => [] }, 1920, 1080);
  assert.equal(went[0], 1);
  assert.deepEqual(filmed, ['one', 'two']);
});

test('make a colour transparent: a picture the browser may not read is said, not thrown', async () => {
  const canvas = { getContext: () => ({ drawImage() {}, getImageData() { throw new Error('SecurityError'); } }) }, said = [];
  const { apply } = load([['apply', '19d-picture-tools.js']], { wholePictureOf: () => ({}), document: { createElement: () => canvas }, showToast: text => said.push(text), ui: key => key });
  await apply.call({ cutoutSize: () => ({ width: 4, height: 4 }) }, { naturalWidth: 4, naturalHeight: 4 }, {});
  assert.deepEqual(said, ['editor.cutoutBlocked']);
  assert.equal(canvas.width, 0);
});

test('change layout: a name given by Design ideas stays the undo step\'s name', () => {
  const { changeLayout } = load([['changeLayout', '17-editor-slides.js']], { ui: key => key, showToast() {} });
  const names = [], editor = { selected: {}, nextLabel: 'Design idea: Numbers', slideTargets: () => [1, 2], select() {}, closeDialog() {}, edit() { names.push(this.nextLabel); } };
  changeLayout.call(editor, {});
  assert.deepEqual(names, ['Design idea: Numbers']);
  editor.nextLabel = null;
  changeLayout.call(editor, {});
  assert.equal(names[1], 'editor.historyChangeLayout');
  assert.equal(editor.nextLabel, null);
});

test('output scope: "the version is gone" is said once, never beside another version\'s slides', () => {
  const routes = versions(), said = [], { outputScope, view } = scopeWith(routes, said);
  const opened = () => {   // (Share and export opened: the bar drawn, nothing pressed)
    outputScope.current();
    const line = { classList: { toggle() {} } }, bar = { querySelector: query => (query === '.share-scope-count' ? line : null), querySelectorAll: () => [] };
    outputScope.bindBar({ querySelector: () => bar }, () => {});
    return line.textContent;
  };
  view.active = 'a';
  pick(outputScope, '1');
  routes.splice(1, 1);
  assert.match(opened(), /is gone/);
  assert.doesNotMatch(opened(), /is gone/, 'not again at the next opening');
  view.active = 'a';
  outputScope.bar = { choice: 'a', backups: false, active: 'a', gone: true };
  view.active = '';
  assert.doesNotMatch(opened(), /is gone/, 'the editor works in All slides now');
});
