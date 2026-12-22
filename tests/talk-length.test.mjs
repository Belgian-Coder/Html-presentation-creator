// Unit tests of a deck's length and its clicks in the editor: "On a click" takes the next click, timers set a slide's
// planned time, Fit to N min scales the planned times, and parts without words never wait for a translation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

test('nextClickStep: one after the slide\'s last click step, at most 40', () => {
  const { nextClickStep } = load([['nextClickStep', '18-canvas-element-place.js']], { stepsOf: scene => scene.steps });
  assert.equal(nextClickStep.call({ scene: { steps: 0 } }), 1);
  assert.equal(nextClickStep.call({ scene: { steps: 3 } }), 4);
  assert.equal(nextClickStep.call({ scene: { steps: 0 } }, { steps: 6 }), 7);   // (another slide of the model)
  assert.equal(nextClickStep.call({ scene: { steps: 40 } }), 40);
});

/** A slide with a data-estimate and, when given, a break timer or an exercise countdown of `minutes`. */
function slide(estimate, timer) {
  return {
    getAttribute: key => (key === 'data-estimate' && estimate != null ? String(estimate) : null),
    querySelector: selector => (timer && selector.startsWith(timer.kind === 'break' ? '.break-timer' : '.fx-timer')
      ? { getAttribute: () => String(timer.minutes), textContent: String(timer.minutes) } : null),
  };
}

test('plannedSeconds: the data-estimate, and at least the length of a break or an exercise countdown', () => {
  const { plannedSeconds } = load(['timerSecondsOf', 'plannedSeconds']);
  assert.equal(plannedSeconds(slide(0, { kind: 'break', minutes: 10 })), 600);
  assert.equal(plannedSeconds(slide(40, { kind: 'countdown', minutes: 5 })), 300);   // (new minutes change the plan at once)
  assert.equal(plannedSeconds(slide(360, { kind: 'countdown', minutes: 5 })), 360);   // (time to explain the exercise stays)
  assert.equal(plannedSeconds(slide(45)), 45);
});

test('fitEstimates: timers keep their length, the other slides share the rest in proportion (5 s steps, at least 5 s)', () => {
  const { fitEstimates } = load(['fitEstimates']);
  const slides = [{ name: 'a', seconds: 60 }, { name: 'b', seconds: 120 }, { name: 'pause', seconds: 600, fixed: true }, { name: 'empty', seconds: 0 }];
  assert.deepEqual(plain(fitEstimates(slides, 13)), { a: 60, b: 120 });   // (already 13 min: unchanged)
  assert.deepEqual(plain(fitEstimates(slides, 16)), { a: 120, b: 240 });
  assert.deepEqual(plain(fitEstimates(slides, 11.5)), { a: 30, b: 60 });
  assert.deepEqual(plain(fitEstimates(slides, 5)), { a: 5, b: 5 });   // (less than the timers: the shortest that makes sense)
});

test('fitEstimates: Fit to N min lands exactly on N (the 5 s steps rounded away are shared out)', () => {
  const { fitEstimates } = load(['fitEstimates']);
  const seconds = [35, 50, 50, 35, 50, 50, 30, 50, 50, 25, 35, 50, 15, 35];   // (a 14-slide pitch, 9:20 planned)
  const slides = seconds.map((value, at) => ({ name: 's' + at, seconds: value }));
  [10, 7, 12, 15].forEach(minutes => {
    const fitted = Object.values(fitEstimates(slides, minutes));
    assert.equal(fitted.reduce((sum, value) => sum + value, 0), minutes * 60, minutes + ' min');
    assert.ok(fitted.every(value => value % 5 === 0 && value >= 5));
  });
});

test('translation progress: a part without words (a letter, a number, a symbol) counts as done and is not missing', () => {
  const translated = new Set(['title']);
  const { progress, missing, worthTranslating } = load([['progress', '17-editor-languages.js'], ['missing', '17-editor-languages.js'], ['worthTranslating', '17-editor-ai-deck.js']],
    { deckLanguages: { translationOf: element => (translated.has(element) ? 'x' : null) } });
  const self = { missing };
  ['A', 'B', '42', '→', '12 %'].forEach(text => assert.equal(worthTranslating(text), false, text));
  assert.equal(worthTranslating('Our plan'), true);
  const rows = [{ element: 'title' }, { element: 'letter', wordless: true }, { element: 'heading' }];
  assert.deepEqual(plain(progress.call(self, 'nl', rows)), { done: 2, total: 3 });
  assert.equal(missing({ element: 'letter', wordless: true }, 'nl'), false);
  assert.equal(missing({ element: 'heading' }, 'nl'), true);
});

test('fitMinimum: the timers plus 5 s for each other slide with a time is the shortest Fit can make', () => {
  const { fitMinimum } = load(['fitMinimum']);
  const slides = [{ name: 'a', seconds: 60 }, { name: 'b', seconds: 120 }, { name: 'pause', seconds: 600, fixed: true }, { name: 'empty', seconds: 0 }];
  assert.deepEqual(plain(fitMinimum(slides)), { timers: 600, shortest: 610 });
});
