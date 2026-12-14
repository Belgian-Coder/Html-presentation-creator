// Unit tests of round 245's phone fixes: the what-if keeps the focus in a modal layer (whatIfLetGo), its finger snap to the presets (whatIfSnap, whatIfSnapRadius),
// the haptic tick under reduced motion (hapticTick), the reading view's address (show), the full-screen view's one list (PHONE_LIVE) and its focus after a finger (close), and the part sizes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import vm from 'node:vm';
import { load, sourceOf } from './helpers.mjs';

/** A method of an object in a part, by its own line (`    name(args) {`) to its closing `    },` (sourceOf finds a const of the same name first). */
function method(name, file) {
  const text = readFileSync(new URL('../src/js/' + file, import.meta.url), 'utf8'), at = text.search(new RegExp('\\n    ' + name + '\\([^)]*\\) \\{\\n'));
  assert.ok(at >= 0, name + ' not found in ' + file);
  return text.slice(at + 1, text.indexOf('\n    },', at) + 7);
}

test('whatIfLetGo: inside the full-screen layer the layer takes the focus (never the page behind); elsewhere the control lets it go', () => {
  const calls = [];
  const layer = { hasAttribute: name => name === 'tabindex', focus: options => { calls.push(['layer', options.focusVisible]); context.document.activeElement = layer; } };
  const control = { blur: () => calls.push('blur') };
  const inLayer = { contains: node => node === control, closest: selector => (selector === '[aria-modal="true"]' ? layer : null) };
  const context = load([['whatIfLetGo', '07-fx-what-if.js']], { document: { activeElement: control } });
  context.whatIfLetGo(inLayer);
  assert.deepEqual(calls, [['layer', false]]);
  calls.length = 0;
  context.document.activeElement = control;
  context.whatIfLetGo({ contains: node => node === control, closest: () => null });
  assert.deepEqual(calls, ['blur']);
  calls.length = 0;
  context.document.activeElement = { blur: () => calls.push('other') };
  context.whatIfLetGo(inLayer);
  assert.deepEqual(calls, [], 'a focus outside the what-if stays where it is');
});

test('whatIfSnap and whatIfSnapRadius: a finger snaps to a preset only within 6 screen px, so every other place stays in reach', () => {
  const { whatIfSnap, whatIfSnapRadius } = load([['WHAT_IF_SNAP_PX', '07-fx-what-if.js'], ['whatIfSnap', '07-fx-what-if.js'], ['whatIfSnapRadius', '07-fx-what-if.js']]);
  assert.equal(whatIfSnapRadius(180, 24), 0, 'the sample slider: 7.5 px a place, every place reachable, no snap');
  assert.equal(whatIfSnapRadius(300, 1000), 20);
  assert.equal(whatIfSnapRadius(0, 24), 0);
  assert.equal(whatIfSnap(19, [0, 15, 20, 24], 0), 19);
  assert.equal(whatIfSnap(20, [0, 15, 20, 24], 0), 20);
  assert.equal(whatIfSnap(512, [100, 500, -1], 20), 500);
  assert.equal(whatIfSnap(521, [100, 500], 20), 521, 'just past the reach: the finger\'s own place');
  assert.equal(whatIfSnap(108, [100, 110], 20), 110, 'the nearest preset wins');
  assert.equal(whatIfSnap(5, [-1], 20), 5, 'a preset with no place (not a number) never snaps');
});

test('the what-if snaps only for a finger: the keys and a mouse move place by place; landing on a preset ticks and pops it once', () => {
  const build = readFileSync(new URL('../src/js/07-fx-what-if.js', import.meta.url), 'utf8');
  assert.match(build, /range\.addEventListener\('input', \(\) => go\(Number\(range\.value\), false\)\);/, 'the keys and a mouse: place by place, no snap');
  assert.match(build, /whatIfFinger\(wi, range, index => \{ range\.dispatchEvent\(new Event\('input', \{ bubbles: true \}\)\); wi\.land\(index\); \}, \(\) => range\.dispatchEvent\(new Event\('change', \{ bubbles: true \}\)\)\);/, 'a finger\'s move is an input event, as the browser\'s own drag');
  const finger = sourceOf('whatIfFinger', '07-fx-what-if.js');
  assert.match(finger, /return wi\.snap\(Math\.round\(clamp\(part, 0, 1\) \* wi\.slider\.count\), length\);/);
  assert.match(finger, /range\.addEventListener\('touchstart', follow, \{ passive: false \}\);/);
  assert.match(sourceOf('whatIfPop', '07-fx-what-if.js'), /if \(!button \|\| motion\.reduced\) return;/);
  const play = sourceOf('whatIfControls', '16c-phone-play.js');
  assert.match(play, /touch = event\.pointerType === 'touch'/);
  assert.match(play, /const landed = touch && wi\.land \? wi\.land\(range\.value\) : -1;/);
});

test('hapticTick: reduced motion keeps the tick (it is about motion on the screen); still one tick per move', () => {
  let ticks = 0, now = 1000;
  const { hapticTick } = load([['hapticTick', '03-helpers.js']], { navigator: { vibrate: () => { ticks++; return true; } }, isTouchScreen: () => true, matchMedia: () => ({ matches: true }), performance: { now: () => now } });
  hapticTick();
  assert.equal(ticks, 1);
  now += 50; hapticTick();
  assert.equal(ticks, 1, 'two ticks within 150 ms are one');
  now += 200; hapticTick();
  assert.equal(ticks, 2);
});

test('readingView.show: the address names the slide on show (replaced, never pushed)', () => {
  const written = [];
  const scenes = [{ dataset: { name: 'title' } }, { dataset: { name: 'numbers' } }];
  let hash = 'title';
  const context = vm.createContext({ scenes, clamp: (v, a, b) => Math.min(b, Math.max(a, v)), state: { currentIndex: 0 }, hashName: () => hash,
    history: { replaceState: (a, b, url) => { written.push(url); hash = url.slice(1); }, pushState: () => { throw new Error('no push'); } } });
  const show = vm.runInContext('({ ' + method('show', '16c-reading-view.js').replace(/,\s*$/, '') + ' }).show', context);
  const view = { pillLive: undefined, limited: index => index, update() {}, focusPage() {} };
  show.call(view, 1);
  assert.deepEqual(written, ['#numbers']);
  show.call(view, 1);
  assert.deepEqual(written, ['#numbers'], 'the same slide writes nothing');
});

test('one list of the effects played by touch: the full-screen view lifts each of them live but a webcam', () => {
  const lists = vm.runInContext(sourceOf('PHONE_PLAY', '16c-phone-view.js') + '\n({ PHONE_PLAY, PHONE_PLAY_BESIDES_POLL, PHONE_LIVE })', vm.createContext({}));
  const { PHONE_PLAY, PHONE_LIVE, PHONE_PLAY_BESIDES_POLL } = lists;
  assert.deepEqual(PHONE_LIVE.split(', '), ['.fx-poll', '.fx-what-if', '.fx-wheel', '.fx-kanban', '.fx-applause']);
  assert.deepEqual(PHONE_PLAY_BESIDES_POLL.split(', '), PHONE_PLAY.split(', ').filter(name => name !== '.fx-poll'));
  assert.ok(PHONE_PLAY.includes('.fx-webcam'));
  const view = readFileSync(new URL('../src/js/16c-phone-slide-view.js', import.meta.url), 'utf8');
  assert.ok(!/const PHONE_LIVE/.test(view), 'the full-screen view keeps no list of its own');
  assert.match(sourceOf('fill', '16c-phone-slide-view.js'), /scene\.querySelector\(PHONE_LIVE\)/);
});

test('phoneSlideView.close: opened by a finger (and no key since), the focus goes back without a ring, also when a turn of the phone closes it', () => {
  const close = method('close', '16c-phone-slide-view.js');
  assert.ok(close.indexOf("const touchOpened = this.layer.classList.contains('is-touch-opened')") >= 0 && close.indexOf('const touchOpened') < close.indexOf('this.layer.remove()'), 'read before the layer goes');
  assert.match(close, /const byTouch = touchOpened \|\| performance\.now\(\) - this\.touchedAt < 1000;/);
  assert.match(close, /focusVisible: false/);
});

test('the full-screen slide\'s chevrons are 44 px; a live poll\'s rows sit 44 screen px apart; a tablet\'s miniature what-if pads read the scale', () => {
  const css = readFileSync(new URL('../src/css/phone-view.css', import.meta.url), 'utf8');
  assert.match(css, /\.psv-chevron \{ position: absolute; z-index: 1; width: 44px; height: 44px;/);
  assert.match(css, /@media \(pointer: coarse\) \{ \.phone-slide-view\.is-live \.psv-chevron \{ pointer-events: none; \} \}/, 'the bigger chevrons never cover a live control under a finger');
  assert.match(css, /\.phone-slide-view\.is-live \.fx-poll-list \{ --psv-poll-gap: max\(26px, calc\(44px \/ var\(--stage-scale, 1\) - 84px\)\); row-gap: var\(--psv-poll-gap\); \}/);
  assert.match(css, /\.psv-stage \.fx-poll::before \{ content: ''; position: absolute; left: 0; right: 0; top: calc\(var\(--psv-poll-gap, 26px\) \/ -2\); bottom: calc\(var\(--psv-poll-gap, 26px\) \/ -2\); \}/);
  const two = readFileSync(new URL('../src/css/phone-view-2.css', import.meta.url), 'utf8');
  assert.match(two, /\.wi-controls \.wi-step::after \{ width: max\(64px, calc\(44px \/ \(var\(--stage-scale, 1\) \* var\(--bar-shrink, 1\)\)\)\);/);
  assert.match(two, /\.wi-chips button::after \{[^}]*calc\(44px \/ \(var\(--stage-scale, 1\) \* var\(--bar-shrink, 1\)\)\)/);
});

test('every script part stays under 38 KB, and no line of the phone parts stacks two trailing comments', () => {
  const dir = new URL('../src/js/', import.meta.url);
  for (const name of readdirSync(dir)) assert.ok(statSync(new URL(name, dir)).size < 38000, name + ' is ' + statSync(new URL(name, dir)).size + ' bytes');
  for (const name of readdirSync(dir).filter(file => file.startsWith('16c-phone'))) {
    const stacked = readFileSync(new URL(name, dir), 'utf8').split('\n').filter(line => /\)\s{2,}\/\/ \(.*\)\s{2,}\/\/ \(/.test(line));
    assert.deepEqual(stacked, [], name);
  }
});
