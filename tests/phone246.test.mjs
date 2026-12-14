// Unit tests of round 246's phone fixes: a tap vote on the picture is said (tapFeedback, P6), the full-screen slider's knob and its ends (P1, P4), the pads between six or more poll rows (P7),
// the what-if's finger code in its own part (P8). The touch itself is tested with real touch in tests/touch_flows.mjs (part phone246).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { load } from './helpers.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('P6: a tap vote on the picture or the full-screen slide (oneVote) is said: "Your vote:" in English, then the answer in the slides\' language; a phone lying down says nothing new', () => {
  const said = [];
  const label = { name: 'Keynote' };
  const row = { closest: () => ({ querySelectorAll: () => [] }), querySelector: selector => (selector === '.poll-label' ? label : null), animate() {} };
  const { tapFeedback } = load([['tapFeedback', '16c-phone-play.js']], { ui: key => ({ 'phone.yourVote': 'Your vote' })[key] || key, showToast() {}, motion: { reduced: true },
    announce: parts => said.push(JSON.parse(JSON.stringify(parts))), readingText: { text: node => node.name } });
  const self = { voteTick() {}, ripple() {}, feltVote: true };
  tapFeedback.call(self, row, true, [1, 2]);
  assert.deepEqual(said, [[['Your vote: ', true], ['Keynote', false]]]);
  tapFeedback.call(self, row, false);
  assert.equal(said.length, 1, 'a phone lying down adds a vote a tap: its toast says so once, no vote of its own to say');
});

test('P1, P4: the full-screen slider is above the − and + pads (its ends are its own) and its knob is 28 screen px at the least, as the finger\'s code reckons it', () => {
  const css = read('src/css/phone-view.css');
  const range = /\.phone-slide-view\.is-live \.fx-what-if \.wi-controls input\[type="range"\] \{[^}]*--psv-thumb: max\(30px, calc\((\d+)px \/ var\(--stage-scale, 1\)\)\); position: relative; z-index: (\d+);/.exec(css);
  const step = /\.phone-slide-view\.is-live \.fx-what-if \.wi-controls \.wi-step \{ z-index: (\d+); \}/.exec(css);
  assert.ok(range && step, 'the rules are there');
  assert.ok(Number(range[2]) > Number(step[1]), 'the slider above the pads of − and +');
  const { WHAT_IF_LIVE_THUMB_PX } = load([['WHAT_IF_LIVE_THUMB_PX', '07-fx-what-if-touch.js']]);
  assert.equal(Number(range[1]), WHAT_IF_LIVE_THUMB_PX, 'the CSS knob and the finger\'s code agree');
  assert.ok(WHAT_IF_LIVE_THUMB_PX >= 24, 'a finger-sized knob (WCAG 2.5.8)');
});

test('P4: the bubble over the finger: hidden from a screen reader, never saved, legible in any theme and in forced colours', () => {
  const touchPart = read('src/js/07-fx-what-if-touch.js');
  assert.match(touchPart, /bubble\.setAttribute\('aria-hidden', 'true'\);/);
  assert.match(touchPart, /bubble\.setAttribute\('data-fx-runtime', ''\);/);
  const rule = /\n\.wi-bubble \{([^}]*)\}/.exec(read('src/css/effects-sankey-whatif.css'));
  assert.ok(rule, 'its rule');
  assert.match(rule[1], /background-color: var\(--color-text\); color: var\(--color-background\);/, 'the theme\'s own text pair, turned round');
  assert.match(rule[1], /border: 2px solid transparent;/, 'a border that forced colours show');
  assert.match(rule[1], /pointer-events: none;/, 'never in the finger\'s way');
});

test('P7: six poll rows or more sit 12 px apart: the picture\'s row pads take half of that gap each, so two never overlap', () => {
  const css = read('src/css/phone-view-2.css'), many = read('src/css/effects-audience-analysis.css');
  assert.match(many, /\.fx-poll-list \{ position: relative; display: grid; gap: 26px;/);
  assert.match(many, /:nth-last-of-type\(n\+6\) ~ \.fx-poll \{ min-height: 54px; margin-block: -7px; \}/, 'the rows of a long poll: 26 - 2 × 7 = 12 px apart');
  assert.match(css, /\.stage \.fx-poll-list > \.fx-poll:first-of-type:nth-last-of-type\(n\+6\) ~ \.fx-poll::before \{ top: -6px; bottom: -6px; \}/);
  assert.match(css, /\.psv-stage \.fx-poll-list > \.fx-poll:first-of-type:nth-last-of-type\(n\+6\) ~ \.fx-poll::before \{ top: calc\(var\(--psv-poll-gap, 26px\) \/ -2 \+ 7px\); bottom: calc\(var\(--psv-poll-gap, 26px\) \/ -2 \+ 7px\); \}/);
});

test('P8: the what-if\'s finger and key code is its own part, before the effect, and both parts stay well under 38 KB', () => {
  const manifest = read('src/manifest.txt').split('\n').map(line => line.trim());
  assert.ok(manifest.indexOf('js/07-fx-what-if-touch.js') > 0 && manifest.indexOf('js/07-fx-what-if-touch.js') < manifest.indexOf('js/07-fx-what-if.js'));
  const effect = read('src/js/07-fx-what-if.js'), touch = read('src/js/07-fx-what-if-touch.js');
  ['whatIfFinger', 'whatIfKeys', 'whatIfPop', 'whatIfLetGo', 'whatIfMagnet', 'whatIfTrackShare'].forEach(name => {
    assert.match(touch, new RegExp('\\n  function ' + name + '\\('), name + ' in the touch part');
    assert.doesNotMatch(effect, new RegExp('\\n  function ' + name + '\\('), name + ' not in the effect');
  });
  for (const part of ['src/js/07-fx-what-if.js', 'src/js/07-fx-what-if-touch.js']) assert.ok(statSync(new URL('../' + part, import.meta.url)).size < 32 * 1024, part);
});
