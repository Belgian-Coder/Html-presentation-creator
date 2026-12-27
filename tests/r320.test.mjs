// Round 320: unit tests of fixes in the editor: names of replaced slides, layouts and their pictures and comments, Office import, typing in Outline view.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const office = load(['officeOutline', ['decide', '17-editor-outline-pictures.js'], ['numberOf', '17-editor-outline-pictures.js'], 'documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber',
  'outlineWhenOf', 'outlineLooseFigure', 'OUTLINE_COMPARE_WORDS', 'OUTLINE_COLUMN_HEADS', 'outlineAutoKind'], pageStub('en')).officeOutline;
const para = (text, level = -1, more) => Object.assign({ type: 'para', text, level, list: -1, pictures: [] }, more);

test('Office import: a target from the top of the package is decoded too', () => {
  assert.equal(office.resolve('ppt/slides/slide1.xml', '/ppt/media/my%20photo.png'), 'ppt/media/my photo.png');
  assert.equal(office.resolve('ppt/slides/slide1.xml', '/ppt/slides/../media/a.png'), 'ppt/media/a.png');
});

test('Word import: a picture with a title or a chapter gets a slide of its own; the title and the chapter stay', () => {
  const picture = { path: 'a.png', alt: '' };
  const records = office.docxSlides([para('My talk', -1, { title: true, pictures: [picture] }), para('Results', 0, { pictures: [picture] }), para('Sales', 1), para('Up a lot')]);
  const slides = plain(office.plan(records, slide => ({ kind: 'points', ...slide })));
  assert.deepEqual(slides.map(slide => slide.kind).filter(kind => kind === 'title' || kind === 'chapter'), ['title', 'chapter']);
  assert.deepEqual(slides.filter(slide => slide.picture).map(slide => slide.title), ['My talk', 'Results']);
  assert.equal(slides.at(-1).chapter, 'Results');
});

test('Word import: a chapter with an introduction under it still names the slides after it', () => {
  const slides = plain(office.plan(office.docxSlides([para('First', 0), para('Intro words'), para('Sales', 1), para('Up a lot')]), slide => ({ kind: 'points', ...slide })));
  assert.equal(slides.at(-1).chapter, 'First');
});

test('a replaced slide leaves the versions and "can be left out", also when a new slide has its name', () => {
  const doc = parseDocument('<div id="deck" data-optional-chapters=\'["one"]\' data-routes=\'[{"id":"a","name":"Short","slides":["one","two"],"times":{"one":30,"two":20}}]\'></div>');
  const { dropMissing } = load([['dropMissing', '17-editor-routes.js']]);
  const routes = JSON.parse(doc.getElementById('deck').getAttribute('data-routes'));
  let written = null;
  dropMissing.call({ optionalStored: () => ['one'], deckElement: () => doc.getElementById('deck'), routes: () => routes, write: list => { written = list; } }, ['one']);
  assert.equal(doc.getElementById('deck').hasAttribute('data-optional-chapters'), false);
  assert.deepEqual(plain(written)[0].slides, ['two']);
  assert.deepEqual(plain(written)[0].times, { two: 20 });
});

test('Change layout: a picture in a table, chart, video or sound is not taken out of it', () => {
  const { layoutPictures } = load([['layoutPictures', '17-editor-slides.js']]);
  const scene = parseDocument('<section><table><tr><td><img id="cell"></td></tr></table><div class="video-frame"><img id="poster"></div><div class="image-frame" id="photo"><img></div></section>').querySelector('section');
  assert.deepEqual(plain(layoutPictures(scene).map(node => node.id)), ['photo']);
});

test('Change layout: a point that comes on a click no longer comes with the slide', () => {
  const { takeClick } = load([['takeClick', '17-editor-slides.js']]);
  const doc = parseDocument('<ul><li id="new" class="reveal" style="--order: 3" data-reveal-effect="zoom">New</li><li id="old" data-reveal-step="4">Old</li></ul>');
  const made = doc.getElementById('new'), gone = [];
  made.classList = { remove: name => gone.push(name) };   // (minidom has no classList or style)
  made.style = { removeProperty: name => gone.push(name) };
  takeClick(made, doc.getElementById('old'));
  assert.equal(made.getAttribute('data-reveal-step'), '4');
  assert.deepEqual(gone, ['reveal', '--order']);
  assert.equal(made.hasAttribute('data-reveal-effect'), false);
});

test('Outline view: moving to another slide writes what was typed first, and does nothing after Outline view is closed', () => {
  const calls = [], { followCaret } = load([['followCaret', '17-editor-outline-view.js']], { clearTimeout() {}, setTimeout: run => { run(); return 1; }, editor: { selected: 'first', select: () => calls.push('select') } });
  const row = { closest: () => row }, view = on => ({ on, sceneOf: () => ({ isConnected: true }), commit: () => calls.push('commit') });
  followCaret.call(view(true), row);
  assert.deepEqual(calls, ['commit', 'select']);
  followCaret.call(view(false), row);
  assert.deepEqual(calls, ['commit', 'select']);
});

test('Record a take: when the parts cannot be joined the take stays and can be saved again', async () => {
  const words = [], tidied = [], { join } = load([['join', '20e-editor-take-store.js']], { document: {}, showToast: text => words.push(text), ui: (key, values) => key + ' ' + values.error });
  const recorder = { phase: 'list', joinPieces: async (plan, mime, tidy) => { tidy.push(() => tidied.push('tracks')); throw new Error('not supported'); } };
  assert.equal(await join.call(recorder, {}, ''), null);
  assert.equal(recorder.phase, 'list');
  assert.deepEqual(words, ['take.joinFailed not supported']);
  assert.deepEqual(tidied, ['tracks']);
});

test('Record a take: a part that cannot be read stops the save, so no video with a hole takes the place of the parts', async () => {
  const words = [], forgotten = [], document = { title: '', createElement: () => video };
  const video = { readyState: 0, pause() {}, play: async () => {}, getContext: () => ({}), captureStream: () => ({ getVideoTracks: () => [{ stop() {} }] }), error: null };
  Object.defineProperty(video, 'src', { set(url) { this.error = url === 'blob:bad' ? {} : null; this.ended = true; this.currentTime = 1; setTimeout(() => (this.error ? this.onerror() : this.onloadeddata()), 0); } });
  class MediaRecorder { static isTypeSupported() { return true; } constructor() { this.state = 'inactive'; } addEventListener(type, action) { this[type] = action; } start() { this.state = 'recording'; this.dataavailable({ data: { size: 5 } }); } pause() { this.state = 'paused'; } resume() { this.state = 'recording'; } stop() { this.state = 'inactive'; if (this.stop_) this.stop_(); } }
  const { takeRecorder } = load(['takeRecorder'], { CONFIG: { editor: { takeLoadMs: 1000 } }, VIDEO_SIZES: { 1080: [1920, 1080] }, audioContextClass: () => null, MediaRecorder, MediaStream: class {}, videoBitrate: () => 1, VIDEO_AUDIO_BITS: 1, clearTimeout, setTimeout, Blob, holdJoinWhileHidden: job => { job.hold = () => {}; return () => {}; },
    videoMimeChoice: () => ({ type: 'video/webm' }), URL: { createObjectURL: blob => 'blob:' + blob, revokeObjectURL() {} }, requestAnimationFrame: () => 1, cancelAnimationFrame() {}, formatMinutesSeconds: () => '', document,
    takeIsWhole: () => false, takeJoinPlan: () => ({ total: 20, pieces: [{ id: 'good', start: 0, to: 10 }, { id: 'bad', start: 10, to: 10 }] }), showToast: text => words.push(text), ui: (key, values) => key + (values && values.error ? ' ' + values.error : '') });
  Object.assign(takeRecorder, { phase: 'list', options: { height: 1080 }, segments: [{ id: 'good', mime: 'video/webm' }, { id: 'bad', mime: 'video/webm' }], card: { querySelector: () => ({}) }, showCard() {}, showList() {},
    blobOf: async segment => segment.id, forget: async ids => { forgotten.push(...ids); } });
  await takeRecorder.save();
  assert.deepEqual(words, ['take.joinFailed take.partUnread']);
  assert.deepEqual(forgotten, []);
  assert.equal(takeRecorder.segments.length, 2);
});

test('a recording that another window writes to now is not deleted with the others', () => {
  const { mayGrow } = load([['mayGrow', '10-timer-rehearsal-audio.js']], { Date });
  assert.equal(mayGrow({ partial: true, updated: Date.now() - 1000 }), true);
  assert.equal(mayGrow({ partial: true, updated: Date.now() - 60000 }), false);
  assert.equal(mayGrow({ partial: true, updated: Date.now(), blob: {} }), false);
  assert.equal(mayGrow(undefined), false);
});

test('a recording deleted while it loads does not start to play', () => {
  const { rehearsalAudio } = load(['rehearsalAudio'], { storage: { read: () => 'yes' }, CONFIG: { storageKeys: {} } }), { release } = rehearsalAudio, box = { loading: 'a', heard: '', playToken: 4 };
  assert.equal(typeof rehearsalAudio.wanted, 'function', 'the question whether the voice is wanted keeps its name');
  release.call(box, 'b');
  assert.equal(box.playToken, 4);
  release.call(box, 'a');
  assert.equal(box.playToken, 5);
});

test('run of show: in a version with its own order a left-out slide counts from the furthest slide reached', () => {
  const state = { currentIndex: 3 }, talkRoutes = { active: { order: true } };
  const { hereIndex } = load([['hereIndex', '10b-presenter-runshow.js']], { state, talkRoutes, isBackupSlide: () => false, paceTracker: { furthestIndex: 5 } });
  assert.equal(hereIndex([5, 1, 2]), 5);
  talkRoutes.active = null;
  assert.equal(hereIndex([1, 2, 5]), 2);
});

test('Change layout: comments without a new place: whole ones first, then line by line, a comment written twice needs two places', () => {
  const { homelessNotes } = load([['homelessNotes', '17-editor-slides.js']]);
  const nodes = notes => { const page = parseDocument(''); return notes.map(note => { const node = page.createElement('p'); node.setAttribute('data-editor-note', note); return node; }); };
  const lost = (old, homed) => homelessNotes(nodes(old), homed).map(node => node.getAttribute('data-editor-note'));
  assert.deepEqual(plain(lost(['Fix\nAgain', 'Fix'], ['Fix'])), ['Fix\nAgain']);
  assert.deepEqual(plain(lost(['Check', 'Check'], ['Check'])), ['Check']);
  assert.deepEqual(plain(lost(['Fix'], ['Fix typo'])), ['Fix']);
  assert.deepEqual(plain(lost(['One', 'Two'], ['One\nTwo'])), [], 'joined comments are at home');
});

test('Word import: a picture between the title and its subtitle leaves the subtitle on the title slide', () => {
  const { docxSlides } = load([['docxSlides', '17-editor-office-read.js']]);
  const para = extra => ({ type: 'para', level: -1, list: -1, text: '', pictures: [], ...extra });
  const slides = docxSlides.call({ LONG: 200 }, [para({ title: true, text: 'My talk', pictures: ['logo'] }), para({ subtitle: true, text: 'A short word' }), para({ level: 0, text: 'First' })]);
  assert.deepEqual(plain(slides.map(slide => [slide.layout, slide.title, slide.subtitle, slide.points.length])), [['title', 'My talk', 'A short word', 0], ['', 'My talk', '', 0], ['', 'First', '', 0]]);
});
