// Round 254 editor: the slide list thin or wide by the slide it leaves (thinListWins, never a smaller slide in a wider window), the notes row's room under the slide,
// the chapters of the slide list (runs, moving one chapter, a chapter dropped at a boundary) and the + between slides never on a picture.
// node --test tests/editor-254.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const CONFIG = { stage: { width: 1600, height: 900 } };
const { slideScaleIn, thinListWins } = load(['slideScaleIn', 'thinListWins'], { CONFIG });
const { notesPaneRoomUnder } = load(['notesPaneRoomUnder']);
const { chapterRunsOf, chapterRunAt, chapterMoveTarget, chapterDropIndex } = load(['chapterRunsOf', 'chapterRunAt', 'chapterMoveTarget', 'chapterDropIndex']);
const { slideGapsOf, slideGapNear } = load(['slideGapsOf', 'slideGapNear']);

test('E1: the slide scale of a canvas is what editorCanvas.fit gives (16 px around it, the notes row under it)', () => {
  assert.equal(slideScaleIn(1632, 2000), 1);
  assert.equal(slideScaleIn(3000, 932), 1);
  assert.equal(slideScaleIn(3000, 1032, 100), 1);
  assert.equal(slideScaleIn(10, 10), 0.1);
});

test('E1: the thin list wins while it leaves the larger slide; a tie goes to the wide list', () => {
  // 1600 x 900: the thin list's canvas 1168 wide, the wide one's 944, both 720 high: the thin list gives the larger slide
  assert.equal(thinListWins({ width: 1168, height: 720 }, { width: 944, height: 720 }), true);
  // 2000 x 768: both slides reach the height: the same slide, the wide list (with names) wins
  assert.equal(thinListWins({ width: 1568, height: 690 }, { width: 1344, height: 690 }), false);
  // the notes row under the slide counts: with 500 px of notes both are limited by the height
  assert.equal(thinListWins({ width: 1168, height: 900 }, { width: 944, height: 900 }, 500), false);
  assert.equal(thinListWins({ width: 0, height: 0 }, { width: 944, height: 720 }), false, 'not laid out: no answer');
});

test('E1: the slide given by the better of thin and wide never gets smaller as the window grows (1100 to 2000 px, three heights)', () => {
  for (const height of [560, 690, 900]) {
    let before = 0;
    for (let width = 1100; width <= 2000; width += 20) {
      const thin = { width: width - 432, height }, wide = { width: width - (width < 1400 ? 184 : 236) - (width <= 1440 ? Math.min(420, Math.max(300, width * 0.26)) : 420), height };
      const chosen = thinListWins(thin, wide) ? thin : wide, slide = slideScaleIn(chosen.width, chosen.height) * 1600;
      assert.ok(slide >= before - 1e-6, `smaller at ${width} x ${height}: ${slide} < ${before}`);
      before = slide;
    }
  }
});

test('E13: the room under a slide fitted to the canvas width', () => {
  // 934 x 689 (1366 x 768, thin list): the slide 902 x 507, 16 px around: 149 px left under it
  assert.equal(notesPaneRoomUnder(934, 689, CONFIG.stage), 149);
  assert.equal(notesPaneRoomUnder(1600, 400, CONFIG.stage), 0, 'a slide limited by the height leaves no room');
  const pane = read('src/js/20f-editor-notes-pane.js');
  assert.ok(/Math\.max\(notesPaneDefaultHeight\(window\.innerHeight\), this\.roomUnder\(\)\)/.test(pane), 'the row takes the room under the slide when it is more than its share');
});

test('feature: the chapters of a slide list are the runs of one key', () => {
  const runs = chapterRunsOf(['a', 'a', 'b', 'c', 'c', 'c', 'a']);
  assert.deepEqual(plain(runs), [{ first: 0, last: 1 }, { first: 2, last: 2 }, { first: 3, last: 5 }, { first: 6, last: 6 }]);
  assert.equal(chapterRunAt(runs, 4), 2);
  assert.equal(chapterRunAt(runs, 9), -1);
  assert.deepEqual(plain(chapterRunsOf([])), []);
});

test('feature: a chapter moves one chapter up or down, never inside another', () => {
  const runs = chapterRunsOf(['a', 'a', 'b', 'c', 'c', 'c']);
  assert.equal(chapterMoveTarget(runs, 2, -1), 2, 'c goes before b');
  assert.equal(chapterMoveTarget(runs, 0, 1), 3, 'a goes after b');
  assert.equal(chapterMoveTarget(runs, 2, 1), -1, 'the last cannot go down');
  assert.equal(chapterMoveTarget(runs, 0, -1), -1, 'the first cannot go up');
});

test('feature: a chapter dropped inside another goes to its nearest boundary', () => {
  const runs = chapterRunsOf(['a', 'a', 'a', 'a', 'b', 'c']);
  assert.equal(chapterDropIndex(runs, 1), 0);
  assert.equal(chapterDropIndex(runs, 3), 4);
  assert.equal(chapterDropIndex(runs, 4), 4);
  assert.equal(chapterDropIndex(runs, 6), 6, 'the end stays the end');
});

test('E4: the + between slides is never found on a picture, and a folded chapter has its gap after its last slide', () => {
  const box = (index, top, extra = {}) => Object.assign({ index, left: 0, right: 100, top, bottom: top + 60, pictureTop: top + 3, pictureBottom: top + 57 }, extra);
  const gaps = slideGapsOf([box(0, 0), box(1, 70), box(2, 140, { last: 5 })], 'y', 6);
  assert.equal(gaps[0].index, 1);
  assert.equal(gaps[0].zone.top, 59, 'from the bottom of the picture above');
  assert.equal(gaps[0].zone.bottom, 71, 'to 6 px past the middle of the gap');
  assert.equal(slideGapNear(gaps, 50, 56), null, 'a point on a picture finds no gap');
  assert.equal(slideGapNear(gaps, 50, 65).index, 1);
  assert.equal(gaps[2].index, 6, 'after the folded chapter of slides 3 to 6');
});

test('wiring: Keep on this slide, the slide menu gives the keyboard back, the Overview names a chapter once, hidden wording', () => {
  const canvas = read('src/js/18-editor-canvas-2.js'), menu = read('src/js/19-tools-menu.js'), touch = read('src/js/20f-editor-touch-slides.js'), overview = read('src/js/20-extras-canvas-slides.js');
  assert.ok(/const placed = editor\.history\.pop\(\)/.test(canvas) && /keepBlockHere\(placed, name, path\)/.test(canvas), 'E7: the insert and the move are one undo step; Keep puts the slide back as after the insert');
  assert.ok(/this\.menuReturn = null/.test(menu) && /back && back\(\)/.test(menu) && /editorTools\.menuReturn = fromList/.test(touch), 'E5: Esc from a slide menu goes back to the list');
  assert.ok(/editorLanguages\.headingOf\(scene\)/.test(overview) && /overview-chapter/.test(overview), 'E8: the Overview shows each slide\'s heading and the chapter once');
  assert.ok(/\.is-picked:not\(\.is-selected\) \.editor-thumb/.test(read('src/css/editor-code-textbar.css')), 'E9');
  const texts = read('src/data/ui-texts.html');
  assert.ok(/"editor\.badgeSkipped": "hidden"/.test(texts) && !/marked Skip|tick Skip/.test(texts), 'E10: hidden, never "skipped" or "Skip" for a slide');
  assert.ok(/"editor\.insertMenu": "Insert"/.test(texts) && /"welcome\.coachAdd": "New slide:/.test(texts), 'E11');
  assert.ok(/"editor\.key_ctrlMText": "New slide after this one \(Shift: before it; Insert/.test(texts), 'E12');
  const list = read('src/css/editor-slide-list.css');
  assert.ok(/\.editor\.is-thin-list \.editor-chapter-head::before/.test(list) && /\.editor\.is-thin-list \.editor-thumb-hidden/.test(list) && !/:has\(/.test(list), 'E2 and E14: a tick and an eye in a thin list, no :has()');
});
