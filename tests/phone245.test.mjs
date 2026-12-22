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
  const context = load([['whatIfLetGo', '07-fx-what-if-touch.js']], { document: { activeElement: control } });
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

test('whatIfMagnet (round 246, in place of round 245\'s 6 px snap; final review F3): a finger is pulled to a preset about 12 px away, between half a place and one place, and let go a little further out (at most 1.2 places)', () => {
  const { whatIfMagnet } = load([['WHAT_IF_MAGNET_PX', '07-fx-what-if-touch.js'], ['WHAT_IF_MAGNET_HOLD_PX', '07-fx-what-if-touch.js'], ['whatIfMagnet', '07-fx-what-if-touch.js']]);
  const at = (...args) => JSON.parse(JSON.stringify(whatIfMagnet(...args)));
  // the sample slider: 180 px, 24 places, 7.5 px a place: the reach is one place (12 px would be 1.6 places: the place beside a preset must stay in reach)
  assert.deepEqual(at(19, [0, 15, 20, 24], null, 7.5), { index: 20, held: 20 }, 'one place from a preset: pulled to it');
  assert.deepEqual(at(18.95, [0, 15, 20, 24], null, 7.5), { index: 19, held: null }, 'past the reach: the finger\'s own place, so 19 is in reach');
  assert.deepEqual(at(18.85, [0, 15, 20, 24], 20, 7.5), { index: 20, held: 20 }, 'held: let go only a little further out (1.2 places)');
  assert.deepEqual(at(18.75, [0, 15, 20, 24], 20, 7.5), { index: 19, held: null });
  assert.deepEqual(at(15.9, [0, 15, 20, 24], 20, 7.5), { index: 15, held: 15 }, 'from one preset to the next');
  // a long slider (0.3 px a place): 12 px is 40 places, but one place at most, so every place stays in reach
  assert.deepEqual(at(512, [100, 500, -1], null, 0.3), { index: 512, held: null });
  assert.deepEqual(at(500.9, [100, 500, -1], null, 0.3), { index: 500, held: 500 });
  assert.deepEqual(at(501.1, [100, 500, -1], null, 0.3), { index: 501, held: null });
  // wide places (40 px): half a place, plain rounding: the magnet adds nothing
  assert.deepEqual(at(2.4, [2], null, 40), { index: 2, held: 2 });
  assert.deepEqual(at(2.6, [2], null, 40), { index: 3, held: null });
  assert.deepEqual(at(2.6, [2], 2, 40), { index: 2, held: 2 }, 'held: a fifth of a place more');
  assert.deepEqual(at(5, [-1], null, 7.5), { index: 5, held: null }, 'a preset with no place (not a number) never pulls');
  assert.deepEqual(at(6.3, [5, 7], null, 7.5), { index: 7, held: 7 }, 'the nearest preset wins (round 247: within its reach, which leaves the place between two presets its own quarter, phone247.test)');
  assert.deepEqual(at(6, [8], 5, 7.5), { index: 6, held: null }, 'a held place that is no preset (any more) holds nothing');
});

test('whatIfMagnet (final review F3): the place beside a preset keeps at least 2 screen px of its own, coming towards the preset and leaving it, on either side', () => {
  const { whatIfMagnet } = load([['WHAT_IF_MAGNET_PX', '07-fx-what-if-touch.js'], ['WHAT_IF_MAGNET_HOLD_PX', '07-fx-what-if-touch.js'], ['whatIfMagnet', '07-fx-what-if-touch.js']]);
  for (const placePx of [7.5, 8, 10, 12, 16, 24, 40]) {
    for (const side of [-1, 1]) {
      const neighbour = 10 + side, own = { approaching: 0, leaving: 0 }, step = 0.01;   // (screen px the finger's place gives the neighbour place)
      for (let pos = 7; pos <= 13; pos += step / placePx) {
        if (Math.round(pos) !== neighbour) continue;   // (only where plain rounding would give the neighbour place)
        if (whatIfMagnet(pos, [10], null, placePx).index === neighbour) own.approaching += step;
        if (whatIfMagnet(pos, [10], 10, placePx).index === neighbour) own.leaving += step;
      }
      assert.ok(own.approaching >= 2 && own.leaving >= 2, `${placePx} px a place, ${side < 0 ? 'below' : 'above'} the preset: the place beside it keeps only ${own.approaching.toFixed(1)} px (coming) / ${own.leaving.toFixed(1)} px (leaving)`);
    }
  }
});

test('the what-if snaps only for a finger: the keys and a mouse move place by place; landing on a preset ticks and pops it once', () => {
  const build = readFileSync(new URL('../src/js/07-fx-what-if.js', import.meta.url), 'utf8');
  assert.match(build, /range\.addEventListener\('input', \(\) => go\(Number\(range\.value\), false\)\);/, 'the keys and a mouse: place by place, no snap');
  assert.match(build, /whatIfFinger\(wi, range, index => \{ range\.dispatchEvent\(new Event\('input', \{ bubbles: true \}\)\); wi\.land\(index\); \}, \(\) => range\.dispatchEvent\(new Event\('change', \{ bubbles: true \}\)\)\);/, 'a finger\'s move is an input event, as the browser\'s own drag');
  const finger = sourceOf('whatIfFinger', '07-fx-what-if-touch.js');
  assert.match(finger, /return wi\.snap\(clamp\(part, 0, 1\) \* wi\.slider\.count, length\);/, 'round 246: the finger\'s own place, not rounded, goes to the magnet');
  assert.match(finger, /range\.addEventListener\('touchstart', follow, \{ passive: false \}\);/);
  assert.match(sourceOf('whatIfPop', '07-fx-what-if-touch.js'), /if \(!button \|\| motion\.reduced\) return;/);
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
  const context = vm.createContext({ scenes, talkPosition: index => index, clamp: (v, a, b) => Math.min(b, Math.max(a, v)), state: { currentIndex: 0 }, hashName: () => hash,
    history: { replaceState: (a, b, url) => { written.push(url); hash = url.slice(1); }, pushState: () => { throw new Error('no push'); } } });
  const show = vm.runInContext('({ ' + method('show', '16c-reading-view.js').replace(/,\s*$/, '') + ' }).show', context);
  const view = { pillLive: undefined, limited: index => index, update() {}, focusPage() {} };
  show.call(view, 1);
  assert.deepEqual(written, ['#numbers']);
  show.call(view, 1);
  assert.deepEqual(written, ['#numbers'], 'the same slide writes nothing');
});

test('one list of the effects played by touch: the full-screen view lifts each of them live but a webcam', () => {
  const lists = vm.runInContext(['PHONE_PLAY', 'PHONE_PLAY_BESIDES_POLL', 'PHONE_LIVE'].map(name => sourceOf(name, '16c-phone-view.js')).join('\n') + '\n({ PHONE_PLAY, PHONE_PLAY_BESIDES_POLL, PHONE_LIVE })', vm.createContext({}));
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
  const css = (readFileSync(new URL('../src/css/phone-view.css', import.meta.url), 'utf8') + readFileSync(new URL('../src/css/phone-view-actions.css', import.meta.url), 'utf8'));
  assert.match(css, /\.psv-chevron \{ position: absolute; z-index: 1; width: 44px; height: 44px;/);
  assert.match(css, /@media \(pointer: coarse\) \{ \.phone-slide-view\.is-live \.psv-chevron \{ pointer-events: none; \} \}/, 'the bigger chevrons never cover a live control under a finger');
  assert.match(css, /\.phone-slide-view\.is-live \.fx-poll-list \{ --psv-poll-gap: max\(26px, calc\(44px \/ var\(--stage-scale, 1\) - 84px\)\); row-gap: var\(--psv-poll-gap\); \}/);
  assert.match(css, /\.psv-stage \.fx-poll::before \{ content: ''; position: absolute; left: 0; right: 0; top: calc\(var\(--psv-poll-gap, 26px\) \/ -2\); bottom: calc\(var\(--psv-poll-gap, 26px\) \/ -2\); \}/);
  const two = readFileSync(new URL('../src/css/phone-view-2.css', import.meta.url), 'utf8');
  assert.match(two, /\.wi-controls \.wi-step::after \{ width: max\(64px, calc\(44px \/ \(var\(--stage-scale, 1\) \* var\(--bar-shrink, 1\)\)\)\);/);
  assert.match(two, /\.wi-chips button::after \{[^}]*calc\(44px \/ \(var\(--stage-scale, 1\) \* var\(--bar-shrink, 1\)\)\)/);
});

test('every script part stays under 38 KB, and no line of any script part stacks two trailing comments (final review N1: all parts, not only the phone ones)', () => {
  const dir = new URL('../src/js/', import.meta.url);
  for (const name of readdirSync(dir)) assert.ok(statSync(new URL(name, dir)).size < 38000, name + ' is ' + statSync(new URL(name, dir)).size + ' bytes');
  for (const name of readdirSync(dir).filter(file => file.endsWith('.js'))) {
    const stacked = readFileSync(new URL(name, dir), 'utf8').split('\n').filter(line => /\)\s{2,}\/\/ \(.*\)\s{2,}\/\/ \(/.test(line));
    assert.deepEqual(stacked, [], name);
  }
});
