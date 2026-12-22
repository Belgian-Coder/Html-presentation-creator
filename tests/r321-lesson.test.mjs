// Round 321: fixes in narrated lessons (skipped slides, the right answer's click, the transcript, answered quizzes, the kept transcript) and in the Tech check.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, slideStub } from './helpers.mjs';

const PATHS = '16-lesson-paths.js', PANEL = '16-transcript-captions.js', KEEPER = '16-transcript-keeper.js';
const isSkipped = scene => scene.hasAttribute('data-skip');

test('lesson progress leaves out a skipped slide; extra help stays out as before', () => {
  const scenes = [slideStub('a'), slideStub('hidden', { 'data-skip': '' }), slideStub('help', { 'data-skip': '' }), slideStub('b')];
  const stubs = { scenes, mainSlideCount: 4, isSkipped, deck: { hasAttribute: () => true, classList: { add() {} } }, sync: {}, narratedPlay: { hasAny: () => true }, narratedTranscript: { setUp() {} },
    lessonPaths: { infoOf: () => ({ remedial: new Set([2]) }) }, document: { addEventListener() {} }, ui: key => key };
  const { setUp } = load([['setUp', PATHS]], stubs);
  const lesson = { mainNames: new Set(), load() {}, quizOf: () => null, buildBar() {}, buildBox() {}, onSlide() {} };
  setUp.call(lesson);
  assert.deepEqual([...lesson.mainNames], ['a', 'b']);
  assert.equal(lesson.total, 2);
});

test('transcript leaves out a skipped slide, but lists extra help that is skipped', () => {
  const scenes = [slideStub('q'), slideStub('hidden', { 'data-skip': '' }), slideStub('help', { 'data-skip': '' })];
  const { build } = load([['build', PANEL]], { scenes, mainSlideCount: 3, isSkipped, narratedLesson: { info: { remedial: new Set([2]), owner: new Map([[2, 0]]) } }, slideHeadingOf: () => '', titleOf: () => '' });
  assert.deepEqual(plain(build.call({ linesOf: () => ['words'] }).map(entry => entry.scene.dataset.name)), ['q', 'help']);
});

test('the Start screen numbers the slide left as the progress counts, never past the total', () => {
  const scenes = ['a', 'b', 'help', 'c', 'd'].map(name => slideStub(name));
  const { resumePoint } = load([['resumePoint', PATHS]], { scenes, firstSlideOfTalk: () => 0 });
  const lesson = { on: true, progress: { at: 'd', answers: {} }, total: 4, mainNames: new Set(['a', 'b', 'c', 'd']), branchAt: () => null };
  assert.deepEqual(plain(resumePoint.call(lesson)), { index: 4, slide: 4, total: 4 });
});

/** An answer card with a click step. */
function card(step, effect) {
  const attributes = { 'data-reveal-step': step };
  if (effect) attributes['data-reveal-effect'] = effect;
  return { attributes, matches: () => attributes['data-reveal-effect'] === 'highlight', getAttribute: key => (key in attributes ? attributes[key] : null), setAttribute(key, value) { attributes[key] = value; }, removeAttribute(key) { delete attributes[key]; } };
}

test('a right answer that only its click would bring comes with the last of the others, not before', () => {
  const state = { step: 0 }, { showRightCard } = load([['showRightCard', PATHS]], { SHOWN_BEFORE_CLICK: 'x', cueAccess: { apply() {} }, state });
  const effectAt = (right, open, step) => { state.step = step; showRightCard.call({ on: true, answerStep: () => open, quizOf: () => ({ right }) }, {}); return right.attributes['data-reveal-effect']; };
  const late = card('3', 'zoom'), inTurn = card('1'), early = card('1', 'highlight'), alone = card('1');
  assert.deepEqual([effectAt(late, 2, 0), effectAt(late, 2, 1), effectAt(late, 2, 2), effectAt(late, 2, 3), effectAt(late, 2, 1)], ['zoom', 'zoom', 'highlight', 'highlight', 'zoom']);
  assert.equal(effectAt(inTurn, 2, 2), undefined);   // (all answers showing at step 2 hold it already)
  assert.equal(effectAt(alone, 0, 0), 'highlight');
  assert.deepEqual([effectAt(early, 0, 0), 'data-lesson-shown' in early.attributes], ['highlight', false]);
});

test('transcript of a spoken narration shows the spoken words, not the baked notes, in their own language', () => {
  const stubs = { narratedPlay: { cuesOf: () => [] }, deckLanguages: { code: 'nl', narrated: new Set(), hasNarration: () => true, narrationCode: () => 'en' }, stepsOf: () => 0, clamp: (value, low, high) => Math.min(high, Math.max(low, value)), shownLanguage: () => 'nl' };
  const { narratedTranscript } = load(['narratedTranscript'], stubs);
  const scene = slideStub('a', { 'data-narration-tts': 'Spoken words', 'data-transcript': 'The notes', 'data-transcript-nl': 'De notities' });
  assert.deepEqual(plain(narratedTranscript.linesOf(scene).map(line => line.text)), ['Spoken words']);
  assert.equal(narratedTranscript.lineLang(scene), 'en');
});

/** narratedPlay.onSlide on a quiz slide with narration `attributes`, answered or not. */
function playQuiz(attributes, answered) {
  const heard = [];
  class Audio { addEventListener() {} play() { heard.push('audio'); } }
  const { onSlide } = load([['onSlide', '16-narrated-play.js']], { Audio, currentScene: () => slideStub('q', attributes), state: { step: 0 }, assetUrl: name => name, stepsOf: () => 0,
    deckLanguages: { narrationFallback: () => false }, narratedLesson: { on: true, answerFor: () => (answered ? { choice: 0 } : null) }, speech: { supported: () => true }, speechScript: () => [{ text: 'Question?', step: 0 }] });
  const play = { on: true, speed: 1, dropSlide() {}, showStatus() {}, speakFrom: () => heard.push('voice'), planOf: () => ({ steps: [], length: 3 }), cuesOf: () => [] };
  onSlide.call(play);
  return { play, heard };
}

test('an answered quiz reached again stays quiet and is ready to go on', () => {
  for (const attributes of [{ 'data-narration': 'n.webm' }, { 'data-narration-tts': 'Question?' }, {}]) {
    const { play, heard } = playQuiz(attributes, true);
    assert.deepEqual(heard, []);
    assert.equal(play.finished, true);
  }
  const recorded = playQuiz({ 'data-narration': 'n.webm' }, true).play;
  assert.ok(recorded.audio, 'the sound is loaded, so a transcript line can play it');
  assert.deepEqual(playQuiz({ 'data-narration': 'n.webm' }, false).heard, ['audio']);
  assert.deepEqual(playQuiz({ 'data-narration-tts': 'Question?' }, false).heard, ['voice']);
});

test('a line without a time plays the recording of an answered quiz from the beginning; a recording that plays goes on', () => {
  let played = 0;
  const scene = {}, play = { on: true, scene, audio: { currentTime: 9, play() { played++; } }, audioDone: true, finished: true, plan: { steps: [] } };
  const { jump } = load([['jump', PANEL]], { state: { currentIndex: 0, step: 0 }, narratedLesson: { holdsAnswer: () => false }, narratedPlay: play });
  const panel = { setCurrent() {}, fullScreen: () => false }, line = { start: null, step: 0, text: 'x' };
  jump.call(panel, { scene, index: 0 }, line);
  assert.deepEqual([played, play.audio.currentTime, play.audioDone, play.finished], [1, 0, false, false]);
  play.audio.currentTime = 4;
  jump.call(panel, { scene, index: 0 }, line);
  assert.deepEqual([played, play.audio.currentTime], [1, 4]);
});

test('a line of a spoken narration that had ended is spoken again after a pause', () => {
  const scene = {}, play = { on: true, paused: true, scene, tts: [{ text: 'One.' }, { text: 'Two.' }], ttsAt: 2, ttsDone: true, finished: true };
  const { jump } = load([['jump', PANEL]], { state: { currentIndex: 0, step: 0 }, narratedLesson: { holdsAnswer: () => false }, narratedPlay: play });
  jump.call({ setCurrent() {}, fullScreen: () => false }, { scene, index: 0 }, { start: null, step: 0, text: 'Two.' });
  assert.deepEqual([play.ttsAt, play.ttsDone, play.finished], [1, false, false]);
});

/** The keeper with a store in memory; `held` delays the reading of the lines of an earlier transcript. */
function keeper(earlier, held) {
  const notes = new Map(), lines = [];
  const stubs = { IDBKeyRange: { bound: () => [] }, captionBase: () => 'en', liveCaptions: { language: () => 'en', hidesFillers: () => false }, sync: {}, shownTitle: () => 'Talk', captionTranslation: { ready: () => [] }, showToast() {}, ui: key => key,
    setInterval: () => 1, clearInterval() {}, currentScene: () => null, state: { step: 0 } };
  const { transcriptKeeper } = load(['transcriptKeeper'], stubs);
  Object.assign(transcriptKeeper, { wanted: () => true, render() {}, talkStart: () => Date.now(), stored: async () => earlier, linesOf: () => held,
    ask: async (mode, make, store = 'sessions') => { make({ put: value => { if (store === 'lines') lines.push(value); else notes.set(value.id, value); }, delete() {} }); return null; } });
  return { transcriptKeeper, notes, lines };
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('stopping before the start is done leaves the words as a finished transcript', async () => {
  const { transcriptKeeper, notes, lines } = keeper([], null);
  const starting = transcriptKeeper.begin();
  transcriptKeeper.heard('hello', '');
  transcriptKeeper.end();
  await starting;
  await settle();
  assert.deepEqual(lines.map(line => line.text), ['hello']);
  assert.deepEqual([...notes.values()].map(note => [note.count, note.partial]), [[1, false]]);
});

test('a line kept while an unfinished transcript is read stays with a transcript that lists it', async () => {
  let release;
  const held = new Promise(resolve => { release = resolve; });
  const { transcriptKeeper, notes, lines } = keeper([{ id: 'tx-old', partial: true, lang: 'en', updated: Date.now(), ms: 0, marks: [] }], held);
  const starting = transcriptKeeper.begin();
  await settle();
  transcriptKeeper.heard('hello', '');
  transcriptKeeper.cut();
  release([]);
  await starting;
  transcriptKeeper.end();
  await settle();
  assert.equal(lines.length, 1);
  assert.equal(notes.get(lines[0].id).count, 1);
  assert.equal(notes.get(lines[0].id).partial, false);
});

test('Tech check closed while the offline captions are checked asks nothing', async () => {
  const asked = [], lesson = { session: 1, isOpen: () => false, ask: async () => { asked.push(1); return 'later'; } };
  const { captionsOfflineStep } = load([['captionsOfflineStep', '12-tech-check.js']], { liveCaptions: { on: true, isSupported: () => true, checkLocal: async () => {}, languageName: () => 'English', machine: { local: 'downloadable' } },
    captionTranslation: { check: async () => {}, supported: () => false }, isOffline: () => false, ui: key => key });
  assert.equal((await captionsOfflineStep.call(lesson, 1)).status, 'skip');
  assert.equal(asked.length, 0);
});
