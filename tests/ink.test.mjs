// The pen and highlighter lines (ink, src/js/09-controls-ink.js): checked lines, a line as an SVG path, a slide's lines as a layer,
// and the copy policy for lines kept in the file (svg[data-ink]: left out of a copy for review unless it is made With drawings).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const ctx = load(['INK_KINDS', 'INK_MAX_POINTS', 'inkLines', 'inkPathData', 'inkPathsHtml', 'inkSvgHtml'], { clamp, CONFIG: { stage: { width: 1600, height: 900 } } });

test('a line becomes an SVG path; one point is a dot', () => {
  assert.equal(ctx.inkPathData([[10, 20], [30.5, 40], [50, 60]]), 'M10 20 L30.5 40 L50 60');
  assert.equal(ctx.inkPathData([[10, 20]]), 'M10 20 l0 0');
  assert.equal(ctx.inkPathData([]), '');
});

test('a slide\'s lines become one layer, a path per line with its kind', () => {
  const lines = [{ kind: 'pen', points: [[1, 2], [3, 4]] }, { kind: 'highlighter', points: [[5, 6]] }];
  assert.equal(ctx.inkPathsHtml(lines), '<path class="ink-pen" d="M1 2 L3 4"/><path class="ink-highlighter" d="M5 6 l0 0"/>');
  assert.equal(ctx.inkSvgHtml(lines.slice(0, 1), 'class="ink-kept" data-ink'), '<svg class="ink-kept" data-ink viewBox="0 0 1600 900" aria-hidden="true"><path class="ink-pen" d="M1 2 L3 4"/></svg>');
});

test('lines from a message or the store are checked: kinds, points on the slide, a click step', () => {
  const lines = plain(ctx.inkLines([
    { kind: 'pen', step: 2, points: [[-5, 10], [2000, 950], ['x', 1], [5]] },
    { kind: 'marker', points: [[1, 1]] },
    { kind: 'highlighter', step: 'later', points: [[1, 1]] },
    null,
  ]));
  assert.deepEqual(lines, [{ kind: 'pen', step: 2, points: [[0, 10], [1600, 900]] }, { kind: 'highlighter', step: 0, points: [[1, 1]] }]);
  assert.deepEqual(plain(ctx.inkLines('nothing')), []);
});

const base = load(['parseJsonOr', 'keptNamesOf']);
const { applyCopyPolicy, copyDestinations } = load(['COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'isEmptyData', 'applyCopyPolicy'], { parseJsonOr: base.parseJsonOr, rehearsalAudio: { keptNamesOf: base.keptNamesOf } });
const FIXTURE = '<div id="deck"><div id="stage"><section class="scene" data-name="a"><h1>Title</h1><svg class="ink-kept" data-ink="" viewBox="0 0 1600 900"><path class="ink-pen" d="M1 2 L3 4"/></svg></section></div></div>';
const keptAfter = options => { const copy = parseDocument(FIXTURE); applyCopyPolicy(copy, copyDestinations(options)); return copy.querySelectorAll('svg[data-ink]').length; };

test('kept drawings stay in normal and slides-only copies, and leave a copy for review unless it is made with them', () => {
  assert.equal(keptAfter({}), 1);
  assert.equal(keptAfter({ withoutEditor: true }), 1);
  assert.equal(keptAfter({ withoutEditor: true, withoutPresenter: true, withoutNotes: true }), 1);
  assert.equal(keptAfter({ review: true }), 0);
  assert.equal(keptAfter({ review: true, withInk: true }), 1);
});

test('only one pointer draws a line: no second finger, no palm while the pen writes', () => {
  const take = load(['INK_PEN_REST_MS', 'inkTakes'], {}).inkTakes;
  const touch = (pointerId, timeStamp = 5000, isPrimary = true) => ({ pointerId, pointerType: 'touch', isPrimary, button: 0, timeStamp });
  assert.equal(take(touch(1), null, -Infinity), true);
  assert.equal(take(touch(2, 5000, false), null, -Infinity), false);   // a second finger
  assert.equal(take({ pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 2, timeStamp: 0 }, null, -Infinity), false);   // right button
  assert.equal(take(touch(1), null, 4500), false);   // a palm while the pen wrote half a second ago
  assert.equal(take(touch(1, 9000), null, 4500), true);   // a finger later
  assert.equal(take({ pointerId: 7, pointerType: 'pen', isPrimary: true, button: 0, timeStamp: 5000 }, null, 5000), true);
  assert.equal(take(touch(1), 1, -Infinity), true);   // the drawing pointer itself
  assert.equal(take(touch(2), 1, -Infinity), false);   // another pointer during the line
});
