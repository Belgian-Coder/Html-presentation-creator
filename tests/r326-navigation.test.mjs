// Round 326: media follow a step back, the phone's full-screen slide does not replay, a count-up without a number.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf } from './helpers.mjs';

test('1: the audience window: a pause sent before a clip\'s click leaves the click to start it', () => {
  const state = { step: 0 };
  const video = { paused: true, currentTime: 0, classList: { contains: () => false }, getAttribute: () => '1', pause() {}, play() { this.paused = false; } };
  const scene = { dataset: { name: 'one' }, querySelectorAll: () => [video] };
  const { mediaSync } = load(['playStepOf', 'mediaSync'], { state, currentScene: () => scene, MEDIA_PLAYED: 'video' });
  const send = playing => mediaSync.apply({ slideName: 'one', index: 0, playing, time: 0 });
  send(false);
  assert.ok(!video.playRequested);
  state.step = 1;
  send(false);
  assert.equal(video.playRequested, true);   // (a real pause at or after its click stays)
  state.step = 0; video.playRequested = false;
  send(true);
  assert.deepEqual([video.playRequested, video.paused], [true, false]);
  send(false);
  assert.equal(video.playRequested, true);   // (started ahead of its click, then paused: stays paused)
});

test('3: the phone\'s full-screen view moves the live slide without replaying its entrances', () => {
  const finished = [], scene = {}, part = { remove() {} };
  const { phoneSlideView } = load(['phoneSlideView'], { finishQuietly: s => finished.push(s), document: { removeEventListener() {}, querySelector: () => null },
    byId: () => null, stage: {}, slideViewFocusBack: () => null, ui: key => key, clearTimeout() {}, performance: { now: () => 0 } });
  Object.assign(phoneSlideView, { layer: { classList: { contains: () => false }, remove() {} }, lifted: scene, inerted: [], putBack() { this.lifted = null; } });
  phoneSlideView.close();
  assert.deepEqual(finished, [scene]);
  const open = sourceOf('open', '16c-phone-slide-view.js');
  assert.ok(open.indexOf('finishQuietly(this.lifted)') > open.indexOf('deck.appendChild(layer)'));   // (only once the view is on the page)
  assert.match(sourceOf('goToSlide'), /phoneSlideView\.putBack\(\); finishQuietly\(leaving\)/);
});

test('5: a count-up without a number keeps its words', () => {
  const element = { dataset: {}, textContent: '42', matches: () => true, closest: () => null };
  const { animateCountUps } = load(['countUpRange', 'animateCountUps'], { motion: { reduced: true }, isCalmMotion: () => false, cueAccess: { hidden: () => false },
    adoptCountUpUnit() {}, fitCountUp() {}, stopCountUp() {}, holdCountUpRoom() {}, countUpText: (e, v) => String(v) });
  animateCountUps(element, false);
  assert.equal(element.textContent, '42');
});

test('5: decimals outside what a number can be written with do not throw', () => {
  const { countUpText } = load(['countUpText'], { countUpMarks: () => ({}), numberGroupFrom: () => 5, numberGroupMark: () => ',', documentDecimalMark: () => '.',
    clamp: (v, a, b) => Math.min(b, Math.max(a, v)), numberText: (v, o) => v.toFixed(o.decimals) });
  assert.equal(countUpText({ dataset: { to: '2', decimals: '-1' } }, 2), '2');
  assert.equal(countUpText({ dataset: { to: '2', decimals: '120' } }, 2), (2).toFixed(20));
});
