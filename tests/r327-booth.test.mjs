// Round 13 of the loop: booth mode starts each round after an opening break slide.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

test('booth mode: from the end it goes back to the first slide that is no break slide; a talk of break slides only still goes round', () => {
  const run = kinds => {
    const gone = [], scenes = kinds.map(kind => ({ querySelector: () => (kind === 'break' ? {} : null) }));
    const context = load([['advance', '16-booth-captions.js'], ['firstSlide', '16-booth-captions.js'], 'nextPlayedIndex', 'isBreakSlide'], { scenes, state: { currentIndex: kinds.length - 1 }, currentScene: () => scenes[kinds.length - 1], clicksLeft: () => 0, goNext() {},
      nextSlideIndex: index => (index + 1 < kinds.length ? index + 1 : -1), firstSlideOfTalk: () => 0, goToSlide: index => gone.push(index) });
    context.advance.call({ on: true, waitsForClip: () => false, planNext() {}, firstSlide: context.firstSlide });
    return gone;
  };
  assert.deepEqual(run(['break', 'slide', 'slide']), [1]);
  assert.deepEqual(run(['slide', 'break', 'slide']), [0]);
  assert.deepEqual(run(['break', 'break']), [0]);
});
