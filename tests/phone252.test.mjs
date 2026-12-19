// Unit tests of round 252's phone, narrated and a11y work: the caption stage of a narrated copy on an upright phone (captionStageApplies, wordAtTime,
// captionStageLines), the quiz answer read aloud as "A, words" (spokenTextOf with a pause part, P2), the hints for a mouse beside a zoomed slide
// (pointerHintKey, P8), the wiring of P1-P11 and the part sizes. The browser: tests/touch_flows.mjs phone252.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { load, readRepo, uiText } from './helpers.mjs';

/** Equal as JSON (the helpers run in another realm: their arrays are not this realm's). */
const same = (actual, expected, message) => assert.equal(JSON.stringify(actual), JSON.stringify(expected), message);
const pure = load([['captionStageApplies', '16-caption-stage.js'], ['captionStageShows', '16-caption-stage.js'], ['wordAtTime', '16-caption-stage.js'], ['captionStageLines', '16-caption-stage.js'], ['spokenTextOf', '16c-read-aloud.js'], ['pointerHintKey', '16c-phone-view.js']]);

test('captionStageApplies: a narrated copy under a finger, upright, at most 600 px wide', () => {
  const view = extra => Object.assign({ narrated: true, coarse: true, width: 390, height: 844 }, extra);
  assert.equal(pure.captionStageApplies(view()), true, 'a phone held upright');
  assert.equal(pure.captionStageApplies(view({ width: 600, height: 960 })), true, 'a large phone');
  assert.equal(pure.captionStageApplies(view({ width: 844, height: 390 })), false, 'lying down: the slide fills the screen');
  assert.equal(pure.captionStageApplies(view({ width: 768, height: 1024 })), false, 'a tablet: the slide is big enough');
  assert.equal(pure.captionStageApplies(view({ narrated: false })), false, 'not a narrated copy');
  assert.equal(pure.captionStageApplies(view({ coarse: false })), false, 'a mouse');
});

test('captionStageShows (final review 4): only while a line is spoken and no clip of the slide shows its words', () => {
  const view = extra => Object.assign({ narrated: true, coarse: true, width: 390, height: 844, playing: true, line: { text: 'Words' }, clipWords: '' }, extra);
  assert.equal(pure.captionStageShows(view()), true, 'a line spoken, no clip words');
  assert.equal(pure.captionStageShows(view({ line: null })), false, 'no line yet: the small caption box is not hidden for an empty stage');
  assert.equal(pure.captionStageShows(view({ clipWords: 'A clip speaks' })), false, 'a clip\'s words: the small box keeps them in sight');
  assert.equal(pure.captionStageShows(view({ playing: false })), false, 'captions off or no narration');
  assert.equal(pure.captionStageShows(view({ width: 844, height: 390 })), false, 'lying down');
});

test('wordAtTime: a recorded caption\'s letters spread evenly over its time; the word due at a moment', () => {
  const text = 'Each one counts up';   // (letters: 4 + 3 + 6 + 2 = 15)
  same(pure.wordAtTime(text, 2, 4, 2), [0, 4], 'the start: the first word');
  same(pure.wordAtTime(text, 2, 4, 2 + 2 * 5 / 15), [5, 8], 'after 4 letters and a bit: "one"');
  same(pure.wordAtTime(text, 2, 4, 3.9), [16, 18], 'near the end: the last word');
  assert.equal(pure.wordAtTime(text, 2, 4, 1.9), null, 'before the caption');
  assert.equal(pure.wordAtTime(text, 2, 4, 4), null, 'after it');
  assert.equal(pure.wordAtTime('   ', 0, 2, 1), null, 'no word');
  assert.equal(pure.wordAtTime(text, 3, 3, 3), null, 'no time');
  const said = pure.wordAtTime('  Un dossier', 0, 1, .9);
  assert.equal('  Un dossier'.slice(...said), 'dossier', 'leading spaces count in the offsets');
});

test('captionStageLines: the current line and the two before it, in order', () => {
  const lines = ['a', 'b', 'c', 'd', 'e'];
  same(pure.captionStageLines(lines, 'd', 3), ['b', 'c', 'd']);
  same(pure.captionStageLines(lines, 'a', 3), ['a'], 'the first line: nothing before it');
  same(pure.captionStageLines(lines, 'b', 3), ['a', 'b']);
  same(pure.captionStageLines(lines, null, 3), [], 'nothing spoken yet');
  same(pure.captionStageLines(null, 'a', 3), []);
});

test('spokenTextOf (P2): the space after a quiz answer\'s letter becomes a comma, the same length ("A, Un dossier")', () => {
  const parts = [{ text: 'A', hidden: false }, { text: ' ', hidden: false, pause: true }, { text: 'Un dossier de 40 fichiers', hidden: false }, { text: '✓ Correct', hidden: true }];
  const said = pure.spokenTextOf(parts);
  assert.equal(said.length, parts.map(part => part.text).join('').length, 'the offsets still match the button\'s text (the word mark)');
  assert.equal(said.trim(), 'A,Un dossier de 40 fichiers', 'a pause after the letter; the hidden chip is not said');
  assert.equal(pure.spokenTextOf([{ text: 'x', pause: true }]), 'x', 'a pause part without a space is left alone');
});

test('pointerHintKey (P8): a touch screen keeps the tap hints, a mouse gets the "Pointer" texts, all in English', () => {
  assert.equal(pure.pointerHintKey('phone.quizHint', true), 'phone.quizHint');
  assert.equal(pure.pointerHintKey('phone.quizHint', false), 'phone.quizHintPointer');
  for (const key of ['phone.moreComes', 'phone.voteHint', 'phone.voteChange', 'phone.quizHint', 'phone.quizRight', 'phone.quizWrong']) {
    const text = uiText(pure.pointerHintKey(key, false));
    assert.ok(text && !/\bTap\b|\btap\b|swipe/i.test(text), key + 'Pointer says no tap or swipe: ' + text);
  }
  assert.equal(uiText('phone.quizHintPointer'), 'Click your answer.');
});

test('round 252 wiring: P1 forced colours, P2 blocks, P3 language marks, P4-P7 and P9 sizes, P10 Alt+R, P11 sticky head, the caption stage, and the part sizes', () => {
  assert.match(readRepo('src/css/effects-audience-analysis.css'), /@media \(forced-colors: active\) \{ \.fx-poll \.poll-fill \{ forced-color-adjust: none; background-color: CanvasText;[^\n]*\.is-winner \.poll-fill \{ background-color: Highlight; \}/);
  const read = readRepo('src/js/16c-read-aloud.js');
  assert.match(read, /BLOCKS: '[^']*, \.phone-choice, \.phone-vote'/);
  assert.match(read, /SKIP: '[^']*\.phone-vote-hint/);
  assert.match(readRepo('src/js/16-lesson-answers.js'), /more\.innerHTML = uiHtml\('lesson\.rightAnswerIs'/);
  assert.match(readRepo('src/js/16-lesson-answers.js'), /button\.appendChild\(slideWordsSpan\(this\.answerText\(card\)\)\)/);
  assert.match(readRepo('src/js/16-narrated-play.js'), /if \(slidesNotEnglish\(\)\) box\.querySelector\('h2'\)\.setAttribute\('lang', shownLanguage\(\)\)/);
  assert.match(readRepo('src/js/16-transcript-captions.js'), /markInterface\(panel\)/);
  assert.match(readRepo('src/css/phone-view-2.css') + readRepo('src/css/phone-view-3.css'), /\.controls \.chapter-bar \{ position: relative; order: 0; flex: 1 1 auto; min-width: 72px;/);
  assert.match(readRepo('src/css/settings.css'), /grid-template-columns: 13\.125rem minmax\(0, 1fr\)/);
  assert.match((readRepo('src/css/controls-touch.css') + readRepo('src/css/controls-screens.css')), /\.controls > button:not\(\.slide-counter\) \{ width: 44px; flex: none; \}/);
  assert.match((readRepo('src/css/controls-touch.css') + readRepo('src/css/controls-screens.css')), /\.viewer-keys > \.sheet-head \{ position: sticky; top: -14px;/);
  const narrated = readRepo('src/css/review-narrated-play.css');
  assert.match(narrated, /\.narrated-transcript header button \{ font: inherit; flex: none; width: 44px; height: 44px;/);
  assert.match(narrated, /\.caption-stage-line\.is-now \{ font-family: var\(--font-display\); font-size: var\(--fs-xl\);/);
  assert.match(readRepo('src/js/09-controls-keys.js'), /readAloud\.toggleWords\(\); else readAloud\.toggleSlide\(\);/);
  assert.match(readRepo('src/js/09-controls-bar.js'), /deck\.hasAttribute\('data-narrated'\) && isTouchScreen\(\)/);
  assert.match(readRepo('src/manifest.txt'), /js\/16-transcript-captions\.js\njs\/16-caption-stage\.js\n/);
  for (const key of ['captionStage.label', 'keys.readAloud']) assert.ok(uiText(key) && !/[À-ÖØ-öø-ÿ]/.test(uiText(key)), key + ' has an English text');
  for (const part of ['src/js/16-caption-stage.js', 'src/js/16c-read-aloud.js', 'src/js/16c-phone-view.js', 'src/js/16c-phone-play.js', 'src/js/16-narrated-play.js', 'src/js/16-transcript-captions.js', 'src/js/16-lesson-answers.js',
    'src/js/09-controls-keys.js', 'src/js/09-controls-bar.js', 'src/css/review-narrated-play.css', 'src/css/phone-view-2.css', 'src/css/controls-touch.css', 'src/css/controls-screens.css', 'src/css/effects-audience-analysis.css', 'src/css/settings.css'])
    assert.ok(statSync(new URL('../' + part, import.meta.url)).size < 38 * 1024, part + ' is under 38 KB');
});
