// Round 16: the late findings of round 15 (a skipped last quiz while the narration plays, the end of a corrected line, an empty
// timer number, a vote for an answer that is gone), Fit my talk when Stretch would change nothing, colours of locked elements.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain, sourceOf } from './helpers.mjs';

/** goNext on the last slide of a lesson that plays; `held`: what blocksNext says. */
function lastNext(held) {
  let shown = 0, stopped = 0;
  const { goNext } = load([['goNext', '08-navigation-2.js']], {
    scenes: [{}], state: { currentIndex: 0 }, nextWaitsForSlide: () => false, picturePopout: { close() {} }, playsByItself: () => false, currentScene: () => ({}),
    narratedLesson: { on: true, summary: null, blocksNext: () => held, routeNext: () => -1, showSummary: () => shown++ }, narratedPlay: { on: true, paused: false, stop: () => stopped++ },
    advanceWithinScene: () => false, agenda: { takeNext: () => false }, talkEnd: { takeNext: () => false },
    rehearsals: { beforeNext() {}, follow() {} }, nextSlideIndex: () => -1, goToSlide() {}, updatePresenterView() {},
  });
  goNext();
  return [shown, stopped];
}

test('a last quiz skipped by hand ends the lesson also while the narration plays', () => {
  assert.deepEqual(lastNext('skipped'), [1, 1]);
  assert.deepEqual(lastNext(false), [0, 0], 'an ordinary Next leaves the end to the narration');
});

test('a corrected live line ends in the store where the person saw it end', async () => {
  const stored = { seq: 0, text: 'we sell boats every day', end: 10000 }, line = { seq: 0, text: 'we sell boats', end: 780 };
  const { editLine } = load([['editLine', '16-transcript-keeper.js']], {});
  await editLine.call({
    session: null, closeCorrected: () => 'we sell boats', amend: run => run(), adopt() {}, translate() {}, rewrite: async (id, seq, change) => change(stored),
  }, { id: 'a', lang: 'en', browser: true }, [line], 0, 'en', 'we sell goats');
  assert.deepEqual([stored.text, stored.end], ['we sell goats', 780]);
});

test('a phone vote for an answer that is gone is forgotten, so another language gives it to nobody', () => {
  let kept = { poll: { q: 'Video' }, quiz: {}, row: { q: 1 }, lang: { q: 'en' }, of: { q: 2 } };
  const counts = [0, 0];
  const visit = (code, labels) => {
    const rows = labels.map((label, at) => ({ querySelector: selector => (selector === '.poll-label' ? label : selector.includes('"1"') ? { click: () => counts[at]++ } : null) }));
    const context = load(['picks', 'keepPick', 'restoreVote', 'castVote'], { storage: { read: () => kept, write: (key, value) => { kept = value; } }, CONFIG: { storageKeys: {} }, readingText: { text: node => node }, deckLanguages: { code, originalCode: 'en' } });
    context.restoreVote.call({ votes: new Map(), picks: context.picks, keepPick: context.keepPick, castVote: context.castVote }, { dataset: { name: 'q' }, querySelectorAll: () => rows });
  };
  visit('', ['Slides', 'Demo']);
  visit('nl', ['Dia\'s', 'Proef']);
  assert.deepEqual(counts, [0, 0]);
  assert.deepEqual(plain(kept.poll), {});
});

test('an exercise timer without a number in its ring takes the new minutes', () => {
  assert.doesNotMatch(readFileSync(new URL('../src/js/07-fx-audience.js', import.meta.url), 'utf8'), /node && node\.firstChild\) writeNumberText/);   // (the check that skipped it is gone; writeNumberText itself: r331-numbers)
});

test('Fit my talk: Stretch is off when it would change nothing', () => {
  const slide = (name, seconds) => ({ getAttribute: key => (key === 'data-name' ? name : seconds) });
  const changes = (limit, minutes, seconds) => load([['spreadChanges', '17-editor-fit-talk.js']], { editor: { modelScenes: () => [slide('a', seconds), slide('backup', '30')], fittedTimes: () => ({ a: minutes * 60 }) } }).spreadChanges.call({ limit }, minutes);
  assert.equal(changes(15, 15, '900'), false);
  assert.equal(changes(15, 15, '800'), true);
  assert.equal(changes(15, 15, null), true, 'a slide without a planned time gets one');
  assert.equal(changes(0, 15, '900'), true, 'the talk gets its length');
});

test('a locked element keeps its colour and its picture settings', () => {
  let changed = 0;
  const element = { matches: () => true, style: {}, getAttribute: () => null, removeAttribute() {} };
  const { elementActions } = load([['elementActions', '19-tools-buttons.js']], {
    editorLayers: { refuses: () => true }, editorCanvas: { change: () => changed++, selected: element }, editor: {}, setLook() {}, lookParts: () => ({}), showToast() {}, ui: key => key,
  });
  let picked = 0;
  const actions = elementActions.call({ group: [], pickColour: () => picked++ }, element, { dataset: { colour: '#112233' } });
  ['adjust-reset', 'use-colour', 'pick-colour'].forEach(name => actions[name]());
  assert.deepEqual([changed, picked], [0, 0]);
});

test('Copy to other slides makes its copies as Paste does: no glide name the slide already has', () => {
  assert.match(sourceOf('copyToSlides'), /editorCanvas\.freshCopy\(block, scene\)/);
});

test('Start after previous on a locked element says only that it is locked', () => {
  const said = [];
  const { startAfterPrevious } = load([['startAfterPrevious', '18-editor-canvas-2.js']], {
    editorLayers: { refuses: () => { said.push('locked'); return true; } }, showToast: text => said.push(text), ui: key => key, editorCommands: { applySetting() {} },
  });
  startAfterPrevious.call({ scene: { querySelectorAll: () => [] } }, {});
  assert.deepEqual(said, ['locked']);
});

test('an easing for a locked element is not said to be done', () => {
  assert.match(sourceOf('openEaseMenu'), /if \(this\.applyEase\(targets, item\.dataset\.tlEase\)\) showToast/);
});
