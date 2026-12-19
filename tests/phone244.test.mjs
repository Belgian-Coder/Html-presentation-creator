// Unit tests of round 244's phone fixes: tap feedback, the lifted slide read and played in the full-screen view (hideStageWords, lift, putBack),
// the reading view following a link (followHash), All slides giving the keyboard back to ⋯ (slideJump.close), and the keys and pads of the full-screen slide (sources).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, sourceOf } from './helpers.mjs';

test('tapFeedback: the phone view\'s one vote says nothing in a toast (the words\' hint does); a phone lying down says the first vote was added', () => {
  const toasts = [], row = { closest: () => ({ querySelectorAll: () => [] }), querySelector: () => null, animate() {} };   // (round 246: no label, so nothing to say)
  const { tapFeedback } = load([['tapFeedback', '16c-phone-play.js']], { ui: key => key, showToast: text => toasts.push(text), motion: { reduced: false } });
  const self = { voteTick() { this.ticked = (this.ticked || 0) + 1; }, ripple(on, point) { this.rippled = point; } };
  tapFeedback.call(self, row, true, [1, 2]);
  assert.deepEqual(toasts, []);
  assert.deepEqual(self.rippled, [1, 2]);
  assert.equal(self.ticked, 1);
  tapFeedback.call(self, row);
  assert.deepEqual(toasts, ['phone.voteAdded']);
});

test('hideStageWords: a slide lifted into the full-screen view loses the phone view\'s marks and gets none (a screen reader and Tab reach it there)', () => {
  const lifted = { marks: 3 }, stageNode = { marks: 2 }, cleared = [];
  const { hideStageWords } = load([['hideStageWords', '16c-phone-view-words.js']], { stage: stageNode, phoneSlideView: { lifted }, deck: { classList: { contains: () => false } }, phoneStagePlan: () => { throw new Error('no marks expected'); } });
  const self = { on: true, roomy: () => false, showStageWords: root => cleared.push(root) };
  hideStageWords.call(self, lifted);
  assert.deepEqual(cleared, [stageNode, lifted]);
});

test('hideStageWords: a tablet (roomy) keeps the what-if\'s controls on the miniature reachable; a phone does not', () => {
  for (const roomy of [true, false]) {
    let keep = null;
    const { hideStageWords } = load([['hideStageWords', '16c-phone-view-words.js']], { stage: {}, phoneSlideView: { lifted: null }, deck: { classList: { contains: () => false } },
      phoneStagePlan: (scene, ask) => { keep = ask; return { hide: [], tab: [] }; } });
    hideStageWords.call({ on: true, roomy: () => roomy, showStageWords() {} }, {});
    const control = { matches: selector => selector.includes('.fx-what-if .wi-controls') };
    assert.equal(keep.keep(control), roomy);
  }
});

test('putBack: in the phone view the miniature is marked again for its words; off the phone view nothing is', () => {
  for (const on of [true, false]) {
    const scene = {}, marked = [];
    const { putBack } = load([['putBack', '16c-phone-slide-view.js']], { deck: { classList: { contains: () => on } }, stage: { appendChild() {} }, phoneView: { on, hideStageWords: s => marked.push(s) }, currentScene: () => scene });
    putBack.call({ lifted: scene, liftMark: { parentNode: {}, replaceWith() {} }, liftFreed: [] });
    assert.deepEqual(marked, on ? [scene] : []);
  }
});

test('followHash: the reading view on its own shows the slide a link names; tied to a talk, or a name of no slide, it stays', () => {
  const scenes = [{ dataset: { name: 'title' } }, { dataset: { name: 'what-if' } }];
  for (const [linked, name, shown] of [[false, 'what-if', 1], [true, 'what-if', null], [false, 'nothing', null], [false, 'title', null]]) {
    const { followHash } = load([['followHash', '16c-reading-view.js']], { hashName: () => name, scenes });
    const self = { box: {}, linked: () => linked, shownIndex: () => 0, show(index) { this.shown = index; } };
    followHash.call(self);
    assert.equal(self.shown ?? null, shown);
  }
});

test('slideJump.close: opened from the ⋯ menu by keyboard, Esc gives the keyboard back to ⋯ (returnTo), before the opener', () => {
  const focused = [], more = { isConnected: true, focus: () => focused.push('more') }, counter = { setAttribute() {}, focus: () => focused.push('counter') };
  const file = readFileSync(new URL('../src/js/09-controls-modal.js', import.meta.url), 'utf8'), from = file.indexOf('    close(focusMoved) {'), body = file.slice(from, file.indexOf('\n    },', from) + 7);   // (slideJump's own close: a const of the same name comes first in the part)
  const close = new Function('focusReturn', 'return ({ ' + body.trim().replace(/,$/, '') + ' }).close;')({ restore: () => focused.push('deck') });
  const self = { isOpen: () => true, element: {}, opener: counter, byKeyboard: true, returnTo: more };
  close.call(self);
  assert.deepEqual(focused, ['more']);
  close.call({ ...self, returnTo: null, element: {} });
  assert.deepEqual(focused, ['more', 'counter']);
});

test('the full-screen slide: PageUp and PageDown on its live slider stay the slider\'s; only a finger marks it touch-opened; the slide\'s pads read its scale there', () => {
  const view = readFileSync(new URL('../src/js/16c-phone-slide-view.js', import.meta.url), 'utf8');
  assert.match(view, /closest\('input, select'\) && this\.lifted\.contains\(event\.target\)\) \{ if \(event\.key\.startsWith\('Page'\)\) event\.stopPropagation\(\); return; \}/);
  assert.match(view, /if \(performance\.now\(\) - \(hapticTick\.touchedAt \|\| -1e4\) < 800\) layer\.classList\.add\('is-touch-opened'\)/);
  assert.match(view, /layer\.tabIndex = -1;/);
  assert.match(sourceOf('paint', '16c-phone-slide-view.js'), /this\.stageBox\.style\.setProperty\('--stage-scale', String\(scale\)\)/);
  const css = (readFileSync(new URL('../src/css/phone-view.css', import.meta.url), 'utf8') + readFileSync(new URL('../src/css/phone-view-actions.css', import.meta.url), 'utf8'));
  assert.match(css, /\.phone-slide-view\.is-live \.fx-what-if \.wi-controls input\[type="range"\] \{ --psv-hit: max\(44px, calc\(44px \/ var\(--stage-scale, 1\)\)\)/);
  assert.match(css, /\.phone-slide-view\.is-live \.psv-stage \.fx-poll::before \{/);
  const touch = sourceOf('tapped', '09-controls-touch.js');
  assert.ok(!touch.includes('tapVote') && touch.includes("!control.closest('.fx-poll') && control.closest(PHONE_PLAY)"), 'a poll\'s picture opens the slide and never votes (round 257)');
});
