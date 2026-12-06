// Unit tests of the custom animations' CSS (07-components-motion.js) and the shared random number (07-effects-registry.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const KEYFRAME_DEFAULTS = { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0, blur: 0, scaleX: 1, scaleY: 1, skew: 0, brightness: 1, hue: 0 };
const TOKENS = { '--ease-out': 'cubic-bezier(.2,.75,.2,1)', '--ease-in': 'cubic-bezier(.5,0,.75,0)', '--ease-in-out': 'cubic-bezier(.5,0,.2,1)' };
const page = { document: { documentElement: {} }, getComputedStyle: () => ({ getPropertyValue: name => TOKENS[name] || '' }) };
// (the source of SEGMENT_EASINGS runs on to the next closing brace, so it also brings SPRING_DAMPING and springEasing)
const ctx = load(['hasOwn', 'clamp', 'EASINGS', 'animationEasing', 'SEGMENT_EASINGS', 'segmentEasing', 'animationName', 'usedProperties', 'negate', 'originShift', 'keyframeCss', 'sortedKeyframes', 'animationCss', 'seededRandom'],
  { KEYFRAME_DEFAULTS, ...page });

test('EASINGS: the named easings are the deck\'s own curves; animationEasing gives element.animate their values', () => {
  assert.equal(ctx.EASINGS['ease-in'], 'var(--ease-in)');
  assert.equal(ctx.EASINGS['ease-in-out'], 'var(--ease-in-out)');
  assert.equal(ctx.animationEasing('ease-in'), TOKENS['--ease-in']);
  assert.equal(ctx.animationEasing('nothing'), TOKENS['--ease-out']);
  assert.equal(ctx.animationEasing('linear'), 'linear');
  assert.equal(ctx.animationEasing('elastic'), 'ease-out');   // (a token the page does not have)
});

test('animationName: lower-case letters, digits and dashes, at most 40 characters', () => {
  assert.equal(ctx.animationName('My Anim!!'), 'my-anim');
  assert.equal(ctx.animationName('  --Fade in--  '), 'fade-in');
  assert.equal(ctx.animationName(''), '');
  assert.equal(ctx.animationName('x'.repeat(60)).length, 40);
});

test('springEasing: a linear() list that starts at 0 and ends at 1', () => {
  const easing = ctx.springEasing(0.4);
  assert.match(easing, /^linear\(0, .*, 1\)$/);
  assert.equal(easing.split(',').length, 49);
});

test('segmentEasing: names, steps, springs, cubic-bezier and unknown values', () => {
  assert.equal(ctx.segmentEasing('linear'), 'linear');
  assert.equal(ctx.segmentEasing('hold'), 'steps(1, end)');
  assert.equal(ctx.segmentEasing('hold-start'), 'steps(1, start)');
  assert.equal(ctx.segmentEasing('steps-4'), 'steps(4, end)');
  assert.equal(ctx.segmentEasing('steps-0-start'), 'steps(1, start)');
  assert.match(ctx.segmentEasing('spring-bouncy'), /^linear\(/);
  assert.equal(ctx.segmentEasing('cubic-bezier(.2, 1.5, .8, -0.5)'), 'cubic-bezier(0.2, 1.5, 0.8, -0.5)');
  assert.equal(ctx.segmentEasing('cubic-bezier(1.2, 0, 1, 1)'), null);
  assert.equal(ctx.segmentEasing('wobble'), null);
  assert.equal(ctx.segmentEasing(''), null);
});

test('originShift: the shift from the middle, null for the middle or bad words', () => {
  assert.deepEqual(plain(ctx.originShift('left top')), ['-50%', '-50%']);
  assert.deepEqual(plain(ctx.originShift('center bottom')), ['0%', '50%']);
  assert.deepEqual(plain(ctx.originShift('RIGHT')), ['50%', '0%']);
  assert.equal(ctx.originShift('center'), null);
  assert.equal(ctx.originShift(''), null);
  assert.equal(ctx.originShift('left top right'), null);
  assert.equal(ctx.originShift('middle'), null);
});

test('keyframeCss: only the used properties, defaults for missing values', () => {
  assert.equal(ctx.keyframeCss({ opacity: 0 }, { opacity: true }), 'opacity: calc(0 * var(--element-opacity, 1));');
  assert.equal(ctx.keyframeCss({ x: 20 }, { transform: true }), 'transform: translate(20px, 0px) scale(1) rotate(0deg);');
  assert.equal(ctx.keyframeCss({ x: 'bad' }, { transform: true, origin: ['-50%', '0%'] }), 'transform: translate(0px, 0px) translate(-50%, 0%) scale(1) rotate(0deg) translate(50%, 0%);');
  assert.equal(ctx.keyframeCss({ opacity: 0 }, {}), '');
});

test('sortedKeyframes: sorted, clamped, with a frame at 0 % and at 100 %', () => {
  assert.deepEqual(plain(ctx.sortedKeyframes({ keyframes: [{ at: 50, x: 5 }, { at: 150, x: 9 }, null] })).map(frame => [frame.at, frame.x]), [[0, 5], [50, 5], [100, 9]]);
  assert.deepEqual(plain(ctx.sortedKeyframes({})).map(frame => frame.at), [0, 100]);
});

test('animationCss: keyframes, the play rule and the still copy rule', () => {
  const css = ctx.animationCss({ 'Pop In': { keyframes: [{ at: 0, opacity: 0, scale: 0.5 }, { at: 100, opacity: 1, scale: 1 }], duration: 500, easing: 'linear' } });
  assert.match(css, /@keyframes deck-pop-in-0 \{ 0% \{ opacity: calc\(0 \* var\(--element-opacity, 1\)\); transform: translate\(0px, 0px\) scale\(0\.5\) rotate\(0deg\); \}/);
  assert.match(css, /\.scene\.is-visible \[data-animation="Pop In"\] \{ animation: deck-pop-in-0 500ms linear 0ms 1 normal both; \}/);
  assert.match(css, /\.still-slide \[data-animation="Pop In"\]:not\(\.is-previewing\) \{ opacity: calc\(1 \* var\(--element-opacity, 1\)\) !important;/);
  const click = ctx.animationCss({ Out: { keyframes: [{ at: 0, opacity: 1 }, { at: 100, opacity: 0 }], trigger: 'click' } });
  assert.match(click, /\[data-animation="Out"\]\[data-reveal-step\]\.is-revealed \{ animation: deck-out-0 /);
  assert.match(click, /\.still-slide \[data-animation="Out"\]:not\(\.is-previewing\) \{ opacity: calc\(0\.12 /);
  assert.equal(ctx.animationCss(null), '');
});

test('seededRandom: the same seed gives the same number, always in [0, 1)', () => {
  assert.equal(ctx.seededRandom('wheel-3'), ctx.seededRandom('wheel-3'));
  assert.notEqual(ctx.seededRandom('wheel-3'), ctx.seededRandom('wheel-4'));
  for (let i = 0; i < 500; i++) {
    const value = ctx.seededRandom('seed' + i);
    assert.ok(value >= 0 && value < 1, String(value));
  }
});
