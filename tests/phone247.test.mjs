// Unit tests of round 247's phone fixes: the scrim under the ⋯ menu (P1, P4), one finger mode for every slider (P2, P3), a pinch on the slider (P5), the vote tag that moves no row (P6),
// the words' slider keeps its first pointer (P7), the magnet between two close presets (P8), the vote button's name (P9). The touch itself: tests/touch_flows.mjs, parts phone247-menu and phone247-slider.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf, readRepo as read } from './helpers.mjs';

test('P1, P4: the ⋯ menu has a scrim over the slide and the bar, under the menu; a finger on it or on the menu starts no swipe; the old swallow is gone', () => {
  const menu = read('src/js/16c-phone-menu.js');
  assert.doesNotMatch(menu, /swallow/, 'one layer takes the touch: no listeners on the window that eat the rest of it');
  assert.doesNotMatch(menu, /document\.addEventListener\('pointerdown'/);
  assert.match(menu, /scrim\.className = 'phone-scrim';/);
  assert.match(menu, /\['touchstart', 'touchmove', 'mousedown', 'mouseup', 'click', 'contextmenu', 'wheel'\]\.forEach\(type => scrim\.addEventListener\(type, eat, \{ passive: false \}\)\);/);
  const css = read('src/css/phone-view-2.css') + read('src/css/phone-view-3.css');
  const scrim = /\.deck\.is-phone-view:not\(\.is-editing\) > \.phone-scrim:not\(\[hidden\]\) \{ display: block; position: absolute; z-index: (\d+); inset: 0;[^}]*touch-action: none;/.exec(css);
  const sheet = /> \.phone-menu:not\(\[hidden\]\) \{ display: grid; position: absolute; z-index: (\d+);/.exec(css);
  const bar = /\n\.controls \{ position: absolute;[^}]*z-index: (\d+);/.exec(read('src/css/controls.css'));
  assert.ok(scrim && sheet && bar, 'the rules are there');
  assert.ok(Number(scrim[1]) < Number(sheet[1]) && Number(scrim[1]) > Number(bar[1]), 'over the bar, under the menu');
  assert.match((read('src/css/phone-view.css') + read('src/css/phone-view-actions.css')), /\.phone-menu, \.phone-scrim,/, 'hidden outside the phone view');
  assert.match(read('src/js/09-controls-touch.js'), /\.phone-slide-view, \.phone-menu, \.phone-scrim',/, 'touchView leaves a finger on the menu or its scrim alone');
  assert.match(sourceOf('phoneView', '16c-phone-view.js'), /if \(this\.drawnKey && this\.menu && !this\.menu\.hidden\) this\.leaveMenu\(\);/, 'the talk moved: the menu closes');
});

test('P1: leaveMenu closes the menu and gives the focus back to ⋯ only when it was in the menu', () => {
  const calls = [];
  const button = { focus: options => calls.push(['focus', options.focusVisible]) };
  const run = inside => {
    const self = { menu: { contains: () => inside }, closeMenu: () => calls.push('close') };
    const { phoneView } = load([['phoneView', '16c-phone-view.js']], { byId: () => button, document: { activeElement: {} } });
    phoneView.leaveMenu.call(self);
  };
  run(true);
  assert.deepEqual(calls, ['close', ['focus', false]]);
  calls.length = 0;
  run(false);
  assert.deepEqual(calls, ['close']);
});

test('P2, P3: on a finger screen every slide\'s slider is above its − and + pads with a knob of 28 screen px at the least, and the finger\'s code reckons with it', () => {
  const css = read('src/css/effects-sankey-whatif.css');
  const coarse = css.slice(css.indexOf('@media (pointer: coarse) {   /* (a finger: 44 screen px'));
  const range = /\n  \.fx-what-if \.wi-controls:not\(\[inert\]\) input\[type="range"\] \{ --wi-hit: max\(44px, calc\(44px \/ \(var\(--stage-scale, 1\) \* var\(--bar-shrink, 1\)\)\)\); --wi-thumb: max\(30px, calc\((\d+)px \/ \(var\(--stage-scale, 1\) \* var\(--bar-shrink, 1\)\)\)\); position: relative; z-index: (\d+);/.exec(coarse);
  const pads = /\n  \.fx-what-if \.wi-controls \.wi-step \{ z-index: (\d+); \}/.exec(coarse), others = /\n  \.fx-what-if :is\(\.wi-controls \.wi-step, \.wi-controls \.wi-reset, \.wi-chips button\) \{ position: relative; z-index: (\d+); \}/.exec(coarse);
  assert.ok(range && pads && others, 'the rules are there');
  assert.ok(Number(range[2]) > Number(pads[1]) && Number(pads[1]) > Number(others[1]), 'the slider above the pads of − and + (its ends are its own), and they above Reset\'s');
  assert.match(coarse.slice(0, coarse.indexOf('\n}')), /:not\(\[inert\]\) input\[type="range"\]::-webkit-slider-thumb \{ width: var\(--wi-thumb\); height: var\(--wi-thumb\); margin-top: calc\(\(8px - var\(--wi-thumb\)\) \/ 2\); \}/);
  const { WHAT_IF_LIVE_THUMB_PX } = load([['WHAT_IF_LIVE_THUMB_PX', '07-fx-what-if-touch.js']]), { WHAT_IF_THUMB_PX } = load([['WHAT_IF_THUMB_PX', '07-fx-what-if-touch.js']]);
  assert.equal(Number(range[1]), WHAT_IF_LIVE_THUMB_PX, 'the CSS knob and the finger\'s code agree');
  assert.match(sourceOf('whatIfFinger', '07-fx-what-if-touch.js'), /range\.closest\('\.phone-slide-view\.is-live'\) \|\| isTouchScreen\(\) \? WHAT_IF_LIVE_THUMB_PX : 0\);/);
  const words = read('src/css/phone-view-2.css') + read('src/css/phone-view-3.css');
  assert.match(words, /\.phone-text \.phone-whatif input\[type="range"\] \{[^}]*appearance: none;[^}]*--wi-thumb: (\d+)px; \}/, 'the words\' slider is drawn as the slide\'s');
  assert.equal(Number(/\.phone-text \.phone-whatif input\[type="range"\] \{[^}]*--wi-thumb: (\d+)px; \}/.exec(words)[1]), WHAT_IF_THUMB_PX);
  assert.match(sourceOf('whatIfControls', '16c-phone-play.js'), /whatIfTrackShare\(finger\.clientX - box\.left, box\.width, WHAT_IF_THUMB_PX\)/, 'and its finger code reckons with that knob');
});

/** whatIfFinger on a stand-in slider: its listeners, and a touch event maker. */
function finger() {
  const on = {}, moves = [];
  const range = { addEventListener: (type, run) => { on[type] = run; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 240, height: 44 }), offsetWidth: 240, value: 5, closest: () => null };
  const wi = { index: 5, slider: { count: 24 }, snap: position => Math.round(position), presetName: () => '' };
  const { whatIfFinger } = load([['WHAT_IF_THUMB_PX', '07-fx-what-if-touch.js'], ['WHAT_IF_LIVE_THUMB_PX', '07-fx-what-if-touch.js'], ['whatIfTrackShare', '07-fx-what-if-touch.js'], ['whatIfFinger', '07-fx-what-if-touch.js']],
    { clamp: (v, a, b) => Math.min(b, Math.max(a, v)), whatIfBubble() {}, whatIfLetGo() {}, isTouchScreen: () => true });
  whatIfFinger(wi, range, index => moves.push(index), () => {});
  const event = (type, touches) => { const e = { type, touches, cancelable: true, prevented: false, preventDefault() { this.prevented = true; } }; on[type](e); return e; };
  return { wi, moves, event };
}

test('P5: a finger of a pinch that lands on the slider leaves it to the pinch: its touchstart is prevented (the browser\'s own drag does not move it) and the slider does not move', () => {
  const { wi, moves, event } = finger();
  const pinch = event('touchstart', [{ identifier: 1, clientX: 10, clientY: 300 }, { identifier: 2, clientX: 120, clientY: 22 }]);
  assert.equal(pinch.prevented, true);
  assert.equal(wi.touch, undefined, 'no finger took the slider');
  event('touchmove', [{ identifier: 1, clientX: 10, clientY: 300 }, { identifier: 2, clientX: 200, clientY: 22 }]);
  assert.deepEqual(moves, []);
  const one = event('touchstart', [{ identifier: 3, clientX: 120, clientY: 22 }]);
  assert.ok(one.prevented && wi.touch && wi.finger === 3, 'one finger still takes it');
});

test('P7: the words\' slider keeps its first pointer: a second one is ignored, and a second finger\'s touchstart is prevented', () => {
  const play = sourceOf('whatIfControls', '16c-phone-play.js');
  assert.match(play, /range\.addEventListener\('pointerdown', event => \{ if \(pointer !== null && pointer !== event\.pointerId\) return; pointer = event\.pointerId;/);
  assert.match(play, /range\.addEventListener\('pointermove', event => \{ if \(touch && event\.pointerId === pointer\)/);
  assert.match(play, /const release = event => \{ if \(event && event\.pointerId !== pointer\) return; pointer = null;/);
  assert.match(play, /range\.addEventListener\('touchstart', event => \{ if \(event\.touches\.length > 1 && event\.cancelable\) event\.preventDefault\(\); \}, \{ passive: false \}\);/);
});

test('P8: two presets two places apart: the place between them keeps screen px of its own, coming and leaving; side by side, plain rounding', () => {
  const { whatIfMagnet } = load([['WHAT_IF_MAGNET_PX', '07-fx-what-if-touch.js'], ['WHAT_IF_MAGNET_HOLD_PX', '07-fx-what-if-touch.js'], ['whatIfMagnet', '07-fx-what-if-touch.js']]);
  for (const placePx of [6, 7.5, 10, 12, 16, 24]) {   // (the full-screen slider has about 6 px a place)
    for (const [from, held] of [[3.6, null], [4, 4], [6.4, null], [6, 6]]) {
      let own = 0, h = held;
      const step = 0.01 / placePx, way = from < 5 ? 1 : -1;
      for (let pos = from; Math.abs(pos - from) <= 2.4; pos += way * step) {
        const got = whatIfMagnet(pos, [4, 6], h, placePx);
        h = got.held;
        if (got.index === 5) own += 0.01;
      }
      assert.ok(own >= 2, `${placePx} px a place, from ${from} (held ${held}): the place between keeps only ${own.toFixed(1)} px`);
    }
  }
  const at = (...args) => JSON.parse(JSON.stringify(whatIfMagnet(...args)));
  assert.deepEqual(at(5, [4, 6], null, 7.5), { index: 5, held: null });
  assert.deepEqual(at(4.7, [4, 6], null, 7.5), { index: 4, held: 4 }, 'still pulled from just past the middle of a place');
  assert.deepEqual(at(4.4, [4, 5], null, 7.5), { index: 4, held: 4 }, 'side by side: each preset its half');
  assert.deepEqual(at(4.6, [4, 5], null, 7.5), { index: 5, held: 5 });
  assert.deepEqual(at(19, [0, 15, 20, 24], null, 7.5), { index: 20, held: 20 }, 'presets far apart keep the reach of one place');
});

test('P6: the "Your vote" tag and its check lie over the row (absolute), so the voted row never grows and the rows after it never move', () => {
  const css = read('src/css/phone-view-2.css') + read('src/css/phone-view-3.css');
  assert.match(css, /\.fx-poll\.is-mine \.poll-label \{ position: relative; \}/);
  assert.match(css, /\.fx-poll\.is-mine \.poll-label::before \{ content: "\\2713"; position: absolute; left: 0; top: 100%;/);
  assert.match(css, /\.fx-poll\.is-mine \.poll-label\[data-your-vote\]::after \{ content: attr\(data-your-vote\); position: absolute;[^}]*white-space: nowrap;/);
  assert.doesNotMatch(css, /\.poll-label\[data-your-vote\]::after \{[^}]*display: block/);
});

test('P9: a words\' vote button is named by its answer (and share); aria-pressed alone says it is the vote', () => {
  const paint = sourceOf('paintVotes', '16c-phone-play.js');
  assert.match(paint, /button\.setAttribute\('aria-pressed', String\(on\)\);/);
  assert.match(paint, /button\.setAttribute\('aria-label', button\.dataset\.label \+ \(pct \? ', ' \+ pct : ''\)\);/);
  assert.doesNotMatch(paint, /aria-label[^\n]*phone\.yourVote/);
});
