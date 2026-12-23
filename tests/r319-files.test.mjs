// Round 319: unit tests of fixes in the files the deck writes: SVG data URLs, narrated video export, note lines (PowerPoint, reading version, cue sheet),
// takes, what-if presets, wide-colour pictures, a closed carousel export and the brand colour chips.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const NOTES = ['NOTE_LINE_TAGS', 'NOTE_BOX_TAGS', 'isNoteBlock', 'holdsNoteBlock', 'wrapLooseNoteWords', 'noteLineNodes', 'noteLinesOfNotes'];
const BRIDGE = ['isBridgeLine', 'dropBridgeLines'];
const MIXED = '→ bare bridge<em><div>Inside</div>→ em bridge</em><div>→ div bridge</div><h3>Heading</h3><div><p>Para</p>loose words<br>→ loose bridge</div><ul><li>One</li><li>→ li bridge</li><li>Two</li></ul><blockquote>Quote</blockquote>';
const asideOf = html => { const doc = parseDocument(''), aside = doc.createElement('aside'); aside.innerHTML = html; return aside; };
const WORDS = ['Inside', 'Heading', 'Para', 'loose words', 'One', 'Two', 'Quote'];

test('an SVG data URL keeps the quotes of the SVG and holds no quote of its own', () => {
  const { pictureOptimiser } = load(['pictureOptimiser'], { TextDecoder, TextEncoder, atob, btoa, Uint8Array, Set });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" font-family="\'Open Sans\'"><text>say "hi"</text></svg>';
  pictureOptimiser.svgCleaned = text => text.replace('<!--' + 'x'.repeat(200) + '-->', '');
  const url = pictureOptimiser.svgDataUrl('data:image/svg+xml,' + encodeURIComponent(svg + '<!--' + 'x'.repeat(200) + '-->'));
  assert.doesNotMatch(url, /["']/);
  assert.equal(decodeURIComponent(url.slice(url.indexOf(',') + 1)), svg);
});

test('dropBridgeLines takes out a bridge line whatever holds it, and keeps every other line', () => {
  const { dropBridgeLines, noteLinesOfNotes } = load([...BRIDGE, ...NOTES], { document: parseDocument('') });
  const notes = dropBridgeLines(asideOf(MIXED));
  assert.doesNotMatch(notes.textContent, /→/);
  assert.deepEqual(plain(noteLinesOfNotes(notes)).map(line => line.text), WORDS);
  assert.doesNotMatch(notes.innerHTML, /<span/);
  assert.equal(dropBridgeLines(asideOf('<ul><li><p>→ next</p></li><li><p>Own</p></li></ul>')).innerHTML, '<ul><li><p>Own</p></li></ul>', 'no empty list item stays');
});

test('PowerPoint notes: every line of the notes, also a div, a heading or bare words', () => {
  const { pptxExport } = load(['pptxExport', ...NOTES], { editorLanguages: { bakedScene: scene => scene }, readingText: { context: () => ({}), render: () => ({ html: '' }) }, runSafely: () => '',
    ui: key => key, notesWithoutSamples: aside => aside, pptxLinesOf: () => [], pptxAltText: () => '' });
  const aside = asideOf('bare<div>Div words</div><p>Para</p>');
  const scene = { querySelectorAll: () => [], querySelector: () => aside, getAttribute: () => 'T' };
  assert.deepEqual(plain(pptxExport.textsOf(scene, 1, true).notes), ['bare', 'Div words', 'Para']);
});

test('reading version notes: every line of the notes', () => {
  const readingText = { SKIP: '.skip', render: () => ({ title: 'T', html: '' }), within: (context, run) => run(), inlineHtml: line => line.textContent.trim(), text: () => '' };
  const { readingVersion } = load(['readingVersion', ...NOTES], { readingText, notesWithoutSamples: aside => aside, ui: key => key, escapeHtml: text => text, englishHtml: text => text });
  const scene = { querySelectorAll: () => [], querySelector: () => asideOf('<p>Para</p><div>Div words</div>bare'), getAttribute: () => 'a' };
  const html = readingVersion.slideHtml(scene, 0, { notes: true, anchors: new Map([['a', 'a']]) });
  for (const words of ['Para', 'Div words', 'bare']) assert.match(html, new RegExp('<p>' + words + '</p>'));
});

test('cue sheet notes: bare words stay and each list item is a line of its own', () => {
  let notes;
  const { editorShowPack } = load(['editorShowPack', ...NOTES], { editorLanguages: { code: () => '', originalCode: () => 'en' }, formatMinutesSeconds: String, cueRowsOf: (talk, how) => { notes = how.notes; throw new Error('enough'); }, slideWordsHtml: text => text, escapeHtml: text => text, ui: (key, values) => 'click ' + values.step });
  editorShowPack.slideLists = () => ({ talk: [], backups: [] });
  editorShowPack.titleIn = () => '';
  assert.throws(() => editorShowPack.cueSheetPage({}, 0), /enough/);
  editorShowPack.notesIn = () => asideOf('Say hello<ul><li>One</li><li data-note-step="2">Two</li></ul>');
  assert.equal(notes({}), '<p>Say hello</p><p>One</p><p><b class="at" lang="en">click 2</b> Two</p>');
});

test('narrated video export: the export does not end before the narration was asked to play', () => {
  const ended = [];
  const { videoRecorder } = load(['videoRecorder'], { narratedPlay: { on: false, start() {} }, performance: { now: () => 100000 } });
  Object.assign(videoRecorder, { phase: 'recording', narrated: true, startedAt: 0, played: false, progress() {}, end: tail => ended.push(tail) });
  videoRecorder.tick();
  assert.equal(ended.length, 0);
  videoRecorder.play();
  videoRecorder.tick();
  assert.equal(ended.length, 1);
});

test('video export: a share stopped while the stage settled starts no recording', async () => {
  let started = 0, finished = 0;
  const track = { readyState: 'live', applyConstraints: async () => {}, addEventListener() {} };
  class MediaRecorder { static isTypeSupported() { return true; } addEventListener() {} start() { started++; } }
  const { videoRecorder } = load(['videoRecorder'], { MediaRecorder, videoIsTab: () => true, videoMimeChoice: () => ({ type: 'video/webm' }), videoBitrate: () => 1, VIDEO_AUDIO_BITS: 1,
    deck: { classList: { add() {} } }, goToSlide() {}, firstSlideOfTalk: () => 0, setTimeout: done => { track.readyState = 'ended'; done(); }, setInterval() {}, performance: { now: () => 0 },
    scenes: [], nextPlayedIndex: () => -1, videoTimeline: () => [], videoPace: () => ({}), runSafely() {} });
  Object.assign(videoRecorder, { phase: 'asking', cancelled: false, options: {}, narrow: async () => 'region', showBar() {}, finish() { finished++; } });
  await videoRecorder.record({ getVideoTracks: () => [track], getAudioTracks: () => [] }, 1920, 1080);
  assert.deepEqual([started, finished], [0, 1]);
});

test('a retake with a new share mixes that share, not the old one', async () => {
  const made = [], closed = [];
  class Context { createMediaStreamDestination() { return { stream: { getAudioTracks: () => ['mixed'] } }; } createMediaStreamSource(stream) { made.push(stream); return { connect() {} }; } }
  const { takeRecorder } = load(['takeRecorder', 'wakeSound'], { audioContextClass: () => Context, videoIsTab: () => true, videoRecorder: { narrow: async () => 'element' }, canRecordSound: () => false,
    videoMimeChoice: () => null, MediaRecorder: {} });
  const stream = () => ({ getVideoTracks: () => [{ addEventListener() {} }], getAudioTracks: () => ['a'] });
  const display = stream();
  Object.assign(takeRecorder, { display: stream(), mic: stream(), corner: '', options: {}, notStarted() {}, mixer: { context: { close: async () => { closed.push(1); } }, destination: { stream: { getAudioTracks: () => ['old'] } } } });
  await takeRecorder.record(display, 0, 1080);
  assert.equal(closed.length, 1);
  assert.equal(made[0], display);
});

test('joining a take whose first part had no sound asks for a type with a sound codec', async () => {
  let asked;
  class Context { createMediaStreamDestination() { return { stream: { getAudioTracks: () => [{ stop() {} }] } }; } createMediaElementSource() { return { connect() {} }; } async close() {} }
  class MediaRecorder { static isTypeSupported() { return true; } constructor(stream, options) { asked = options.mimeType; throw new Error('enough'); } }
  const { takeRecorder } = load(['takeRecorder', 'wakeSound'], { VIDEO_SIZES: { 1080: [1920, 1080] }, audioContextClass: () => Context, MediaRecorder, MediaStream: class {}, videoBitrate: () => 1, VIDEO_AUDIO_BITS: 1,
    videoMimeChoice: (can, kind, withAudio) => ({ type: kind + (withAudio ? ';codecs=vp9,opus' : ';codecs=vp9'), extension: kind }),
    document: { createElement: () => ({ getContext: () => ({}), captureStream: () => ({ getVideoTracks: () => [{ stop() {} }] }), pause() {} }) }, showToast() {}, ui: key => key });
  takeRecorder.options = { height: 1080 };
  assert.equal(await takeRecorder.join({ pieces: [], total: 0 }, 'video/webm;codecs=vp9'), null);
  assert.equal(takeRecorder.phase, 'list', 'a browser that refuses the type leaves the take as it was');
  assert.equal(asked, 'webm;codecs=vp9,opus');
});

test('reading version of a what-if: a preset that is not a number gets no row', () => {
  const look = { format: value => String(value) };
  const slider = { baseIndex: 1, lo: 0, hi: 10, step: 1, name: 'x', at: index => index, indexOf: value => value };
  const { readingVersion } = load(['readingVersion'], { ui: key => key, escapeHtml: text => text, interfaceWords: text => text, chartLocal: text => text, formatChartNumber: String,
    parseWrittenNumber: text => ({ value: Number(text) || 0, ok: /^\d+$/.test(text) }),
    whatIfChecks: () => ({ parts: { model: { slider }, presets: [{ label: 'Good', text: '5' }, { label: 'Unknown', text: 'n/a' }] }, input: { look, decimals: 0 }, measures: [] }) });
  readingVersion.dataTableHtml = (name, head, rows) => rows.map(row => row[0]).join('|');
  const html = readingVersion.EFFECT_READERS['what-if'].call(readingVersion, {}, 'W');
  assert.match(html, /Good \(5\)/);
  assert.doesNotMatch(html, /Unknown/);
});

test('Make smaller leaves a wide-colour photo alone in a browser without a Display P3 canvas', async () => {
  const { mediaShrink } = load(['mediaShrink'], { fetch: async () => ({ blob: async () => ({ arrayBuffer: async () => new ArrayBuffer(4) }) }),
    pictureOptimiser: { colourProfileOf: () => 'wide', canDrawP3: () => false }, createImageBitmap: async () => { throw new Error('drawn'); },
    Image: class { async decode() {} }, document: { createElement: () => ({ getContext: () => ({ drawImage() {} }), toBlob: done => done(null) }) } });
  mediaShrink.isAnimated = () => false;
  assert.deepEqual(plain(await mediaShrink.encode('data:image/jpeg;base64,AAAA', { width: 0, format: 'webp', quality: 80 })), { stays: true });
});

test('a carousel export closed while its only page is drawn downloads nothing', async () => {
  const job = { stopped: false }, downloads = [];
  const { carouselExport } = load(['carouselExport'], { CAROUSEL_SHAPES: { square: [1, 1] }, carouselLayout: () => ({}), exportStem: () => 't', exportScope: { slugOf: () => 'a' }, numberedPictureName: () => '1.png',
    zipWriter: {}, downloadFile: name => downloads.push(name), canvasToBlob: async () => { job.stopped = true; return {}; },
    slidePictures: { eachSlide: async (scenes, the, progress, draw) => { await draw(scenes[0], 0); return true; } } });
  carouselExport.page = async () => ({ width: 1, height: 1 });
  assert.equal(await carouselExport.save({ scenes: [{ getAttribute: () => 'a' }] }, { shape: 'square', png: true, pdf: false }, job), false);
  assert.deepEqual(downloads, []);
});

test('brand colour chips that show again are no longer aria-hidden', () => {
  const attributes = new Set(['aria-hidden']);
  const row = { hidden: true, firstChild: {}, setAttribute: name => attributes.add(name), removeAttribute: name => attributes.delete(name), replaceChildren() {} };
  const { drawChips } = load([['drawChips', '20h-brand-kit-window.js']], { isHexColor: () => true, escapeHtml: text => text, ui: key => key });
  drawChips.call({ box: { querySelector: () => row }, found: { brand: { accent: '#111111' }, colours: [{ hex: '#111111' }, { hex: '#222222' }] } });
  assert.equal(attributes.has('aria-hidden'), false);
});
