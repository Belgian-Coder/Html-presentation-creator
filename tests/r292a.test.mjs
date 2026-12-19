// Unit tests of round 292, fixer A: the closing grid's time line (talkTimeLine), the browser floor of light-dark() (a fallback first), the overlay plate, the 320 px reflow rule,
// the agenda numbers' delay, and the slide text floor script. The browser: tests/ui_flows_r292a.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { load, readRepo, uiText } from './helpers.mjs';

const ui = (key, values = {}) => uiText(key).replace(/\{(\w+)\}/g, (all, name) => values[name]);
const pure = load([['talkTimeLine', '08-talk-end.js'], ['zoomReadingApplies', '16c-zoom-reading.js']], { ui });
const format = ms => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');

test('talkTimeLine: the time spoken against the plan and the slides shown; nothing when no time was spoken or nothing shown', () => {
  assert.equal(pure.talkTimeLine(872000, 900000, 27, format), '14:32 of 15:00 · 27 slides shown');
  assert.equal(pure.talkTimeLine(65000, 0, 1, format), '1:05 · 1 slide shown');
  assert.equal(pure.talkTimeLine(0, 900000, 27, format), '');
  assert.equal(pure.talkTimeLine(500, 900000, 27, format), '');
  assert.equal(pure.talkTimeLine(872000, 900000, 0, format), '');
});

test('zoomReadingApplies: a mouse window as narrow as a phone reflows to the words (320 px), a 500 px window at 100 % still does not', () => {
  const view = extra => Object.assign({ on: true, fine: true, coarse: false, width: 320, zoom: 1, framed: false, follows: false, presenter: false, narrated: false, review: false, editing: false }, extra);
  assert.equal(pure.zoomReadingApplies(view(), 1320, 1.75, 400, 800, 480), true);
  assert.equal(pure.zoomReadingApplies(view({ width: 500 }), 1320, 1.75, 400, 800, 480), false);
  assert.equal(pure.zoomReadingApplies(view({ coarse: true }), 1320, 1.75, 400, 800, 480), false, 'a finger has the phone view');
  assert.equal(pure.zoomReadingApplies(view({ presenter: true }), 1320, 1.75, 400, 800, 480), false);
});

test('light-dark() always has a fallback: the shadow tokens and the operator background hold a plain value first and take light-dark() inside @supports', () => {
  const base = readRepo('src/css/base.css');
  assert.doesNotMatch(base.split('@supports (color: light-dark')[0].split('--shadow-1:')[1].split('\n').slice(0, 7).join('\n'), /light-dark/, 'a plain shadow value first');
  assert.match(base, /@supports \(color: light-dark\(#000, #fff\)\) \{[^]*--shadow-pop: [^;]*light-dark[^]*--shadow-dialog: [^;]*light-dark/);
  const cues = readRepo('src/css/presenter-cues.css');
  assert.match(cues, /\.operator \{ --op-bg: var\(--color-presenter-background\);/);
  assert.match(cues, /@supports \(color: light-dark\(#000, #fff\)\) \{ \.operator \{ --op-bg: light-dark\(/);
  const routes = readRepo('src/css/presenter-routes.css');
  assert.match(routes, /transform: none; box-shadow: 14px 0 30px rgb\(0 0 0 \/ \.35\); \}\n@supports \(color: light-dark/);
});

test('the overlay plate is solid over a chroma-key colour and translucent only over a transparent window; the agenda numbers land with their cards', () => {
  const cues = readRepo('src/css/presenter-cues.css');
  assert.match(cues, /\.ov-plate \{[^}]*background-color: var\(--color-surface\);/);
  assert.match(cues, /\.overlay\[data-bg="transparent"\] \.ov-plate \{ background-color: color-mix\(in srgb, var\(--color-surface\) 94%, transparent\); \}/);
  assert.match((readRepo('src/css/slides-design-pass.css') + readRepo('src/css/slides-design-hero.css') + readRepo('src/css/slides-design-layouts.css')), /data-name="agenda"\] \.agenda-number \{[^}]*var\(--scene-enter-delay\) \+ 80ms\)/);
});

test('the presenter time bar writes its colours and transitions in longhands (no var() inside a shorthand)', () => {
  const glance = readRepo('src/css/presenter-glance.css');
  assert.match(glance, /\.presenter-time-seg::after \{[^}]*transition-property: transform, height, background-color;/);
  assert.match(glance, /\.presenter-time-seg::before \{[^}]*background-color: color-mix\([^}]*transition-property: height, background-color;/);
  assert.doesNotMatch(glance, /\.presenter-time-seg::(?:before|after) \{[^}]*(?<![-\w])(?:background|transition): [^;]*var\(/);
});

test('tools/lint_slide_text_floor.py passes: no slide text under the floor that is not on the allow list', () => {
  const run = spawnSync('python', [join(import.meta.dirname, '..', 'tools', 'lint_slide_text_floor.py')], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});
