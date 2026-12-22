// Round 243 final review: the 1 px nudge (Ctrl+Shift+arrows), a gallery's copied slide without the old slide's private marks, the live ring only with an audience, narration translating with the chosen model,
// the live what-if's controls (never made inert while the slide is lifted; only the miniature's controls freed and taken back), the typing step a paste ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('Ctrl+Shift+arrows nudge by 1 px; the arrows by 1 % and Shift by 5 % as before', () => {
  const { nudgeDelta } = load([['nudgeDelta', '17-editor-keys.js']], { CONFIG: { stage: { width: 1920, height: 1080 } } });
  assert.deepEqual([...nudgeDelta('ArrowRight', false)], [19, 0]);
  assert.deepEqual([...nudgeDelta('ArrowDown', true)], [0, 54]);
  assert.deepEqual([...nudgeDelta('ArrowLeft', true, true)], [-1, 0]);
  assert.deepEqual([...nudgeDelta('ArrowUp', true, true)], [0, -1]);
  const paste = sourceOf('onKey', '19-tools-paste.js');   // (Ctrl+Shift+↑ / ↓ no longer changes the layer order: it is the 1 px nudge)
  assert.match(paste, /withModifier && !event\.altKey && !event\.shiftKey && \(event\.key === 'ArrowUp'/);
  assert.match(sourceOf('arrowKey', '17-editor-keys.js'), /this\.nudgeDelta\(event\.key, event\.shiftKey, withModifier && event\.shiftKey\)/);
});

test('a gallery slide copied from a full slide keeps none of its narration, cues, speaker, notes for the author, review ids, auto-advance or branches', () => {
  const { cleanCopiedSlide } = load([...DATA_BLOCK_PIECES, 'COPY_UNUSED_TEXTS', 'COPY_POLICY', 'isEmptyData', 'applyCopyPolicy', ['cleanCopiedSlide', '19-tools-clipboard.js']]);
  const doc = parseDocument('<section class="scene" data-name="a-2" data-title="Sales" data-narration="x" data-narration-nl="y" data-narration-tts="z" data-cues="Sound: go" data-speaker="Anna" data-editor-note="[Bo] fix" data-review-ids="r1" data-rid="k1" data-advance="5" data-branch="b" data-rejoin data-trans-state="m" data-transition="fade" data-tr-nl="Verkoop">' +
    '<div class="content"><h2 data-rid="k2" data-editor-note="n" data-tr-nl="Kop">Sales</h2></div><aside class="speaker-notes" data-tr-nl="&lt;p&gt;x&lt;/p&gt;" data-tr-fr="y"></aside></section>');
  const scene = doc.querySelector('section');
  cleanCopiedSlide(scene);
  assert.deepEqual(scene.attributes.map(a => a.name), ['class', 'data-name', 'data-title', 'data-transition', 'data-tr-nl']);   // (its title's translation stays with the title)
  assert.deepEqual(scene.querySelector('h2').attributes.map(a => a.name), ['data-tr-nl']);   // (the heading keeps its translation: the heading stays)
  assert.deepEqual(scene.querySelector('aside').attributes.map(a => a.name), ['class']);
  assert.match(sourceOf('gallerySlide', '19-tools-clipboard.js'), /this\.cleanCopiedSlide\(second\);[\s\S]*editor\.galleryNotPlaced/);
});

test('the presenter\'s slide is ringed LIVE only while an audience window answers, never on a mirrored phone; HELD while held (round 245: only with an audience window)', () => {
  const run = ({ status, solo = false, hold = false, qa = false }) => {
    const f = { dataset: {}, hidden: true };
    const { presenterStates } = load([['presenterStates', '10b-presenter-states.js']], { qaPreview: { isOpen: () => qa }, audienceHold: { on: hold, message: '' }, audienceConnection: { status: () => status }, soloMirror: () => solo, ui: key => key });
    const { audienceView } = load([['audienceView', '10b-presenter-live.js']], { presenterStates, readyLight: { paint() {} } });   // (round 256: the ready light paints with the frame; tests/present-256.test.mjs)
    audienceView.renderFrame({ querySelector: () => f });
    return f.hidden ? '' : f.dataset.room;
  };
  assert.equal(run({ status: 'connected' }), 'live');
  assert.equal(run({ status: 'closed' }), '');
  assert.equal(run({ status: 'connecting' }), '');
  assert.equal(run({ status: 'connected', solo: true }), '');
  assert.equal(run({ status: 'closed', hold: true }), '');   // (S3: no audience window, no HELD frame: the strip says "no audience window")
  assert.equal(run({ status: 'connected', hold: true }), 'held');
  assert.equal(run({ status: 'not-responding', hold: true }), 'held');
  assert.equal(run({ status: 'connected', qa: true }), '');
});

test('narration translates with the model the AI windows chose (chosen: true), as the assistant does', async () => {
  const calls = [];
  const { translateSpoken } = load([['translateSpoken', '17-editor-narration.js']], { onDeviceAI: { translate: async (text, from, to, hooks) => { calls.push(hooks.chosen); return text.toUpperCase(); } }, narrationFromNotes: () => '', showToast() {}, ui: k => k, aiFailedText: e => String(e) });
  const box = { querySelector: () => ({ value: '', textContent: '' }) };
  const scene = { getAttribute: () => '@1 hallo\nwereld' };
  const self = { lang: 'fr', box, sceneNow: () => scene, draw() {}, notesOf: () => [], translateFrom: () => 'nl' };
  await translateSpoken.call(self);
  assert.deepEqual(calls, [true, true]);
});

test('the live what-if: the words never make a lifted slide\'s controls inert; only the miniature\'s controls are freed and taken back, and only in the phone view', () => {
  assert.match(sourceOf('whatIfControls', '16c-phone-play.js'), /if \(phoneSlideView\.lifted !== scene\) el\.querySelectorAll\('\.wi-controls, \.wi-chips'\)/);
  const lift = sourceOf('lift', '16c-phone-slide-view.js'), putBack = sourceOf('putBack', '16c-phone-slide-view.js');
  assert.match(lift, /\.fx-what-if :is\(\.wi-controls, \.wi-chips\)\[inert\]/);
  assert.match(putBack, /if \(deck\.classList\.contains\('is-phone-view'\)\) this\.liftFreed\.forEach/);
  const check = sourceOf('check', '16c-phone-view.js');
  assert.ok(check.indexOf('phoneSlideView.close()') < check.indexOf(":is(.wi-controls, .wi-chips)[inert]').forEach(part => { part.inert = false; })"));
  // putBack with stubs: upright, the freed controls go back to inert; turned (no phone view), they stay free
  for (const [phone, inert] of [[true, true], [false, false]]) {
    const part = { inert: false }, scene = {};
    const { putBack } = load([['putBack', '16c-phone-slide-view.js']], { deck: { classList: { contains: name => phone && name === 'is-phone-view' } }, stage: { appendChild() {} }, phoneView: { on: false }, currentScene: () => scene });   // (round 244: putBack asks the phone view to mark its miniature again; off here)
    const self = { lifted: scene, liftMark: { parentNode: {}, replaceWith() {} }, liftFreed: [part] };
    putBack.call(self);
    assert.equal(part.inert, inert);
    assert.equal(self.lifted, null);
  }
});

test('a paste ends its typing step with finishTyping (Keep fitting, the slide name), and a title watch comes back only after a pause', () => {
  const canvas = sourceOf('finishTyping', '18-editor-canvas-4.js');
  assert.match(canvas, /followHeading/);
  const note = sourceOf('noteTyping', '18-editor-canvas-4.js');
  assert.match(note, /paused = this\.typingRecorded && now - this\.typedAt > this\.typingPauseMs/);
  assert.match(note, /if \(watch && paused\) this\.titleWatch = watch;/);
});
