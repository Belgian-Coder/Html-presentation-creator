// Unit tests of round 244's phone fixes: tap to vote on the picture (phoneView.tapVote), the lifted slide read and played in the full-screen view (hideStageWords, lift, putBack),
// the reading view following a link (followHash), All slides giving the keyboard back to ⋯ (slideJump.close), and the keys and pads of the full-screen slide (sources).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, sourceOf } from './helpers.mjs';

/** A poll row stub: its label words, whether it is its own − / + and the slide it is on. */
function rowStub(words, scene, adjust = false) {
  const row = { label: { words } };
  row.closest = selector => selector === '.fx-poll' ? row : selector === 'section.scene' ? scene : selector === '.fx-adjust' && adjust ? {} : null;
  row.querySelector = selector => (selector === '.poll-label' ? row.label : null);
  return row;
}

test('tapVote: a tap on a row of the picture casts this device\'s one vote at once, with the ripple at the finger and no toast; the words redraw', async () => {
  const scene = {}, row = rowStub('Keynote', scene), calls = [];
  const { tapVote } = load([['tapVote', '16c-phone-play.js']], { currentScene: () => scene, cueAccess: { hidden: () => false }, readingText: { text: label => label.words }, setTimeout: (run) => { calls.push('timer'); return 1; }, clearTimeout: () => {} });
  const self = { castVote: (on, label) => { calls.push(['vote', on === scene, label]); return true; }, tapFeedback: (on, oneVote, point) => calls.push(['feedback', on === row, oneVote, point]), draw() {} };
  assert.equal(tapVote.call(self, row, 120, 340), true);
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [['vote', true, 'Keynote'], ['feedback', true, true, [120, 340]], 'timer']);
});

test('tapVote: no vote for a tap on the row\'s own − or +, on another slide, on a row its click still holds back, or off a row (the tap then opens the slide)', () => {
  const scene = {}, other = {};
  let hidden = false;
  const { tapVote } = load([['tapVote', '16c-phone-play.js']], { currentScene: () => scene, cueAccess: { hidden: () => hidden }, readingText: { text: label => label.words }, setTimeout: () => 1, clearTimeout: () => {} });
  const self = { castVote: () => { throw new Error('no vote expected'); }, tapFeedback() {}, draw() {} };
  assert.equal(tapVote.call(self, rowStub('A', scene, true), 0, 0), false);
  assert.equal(tapVote.call(self, rowStub('A', other), 0, 0), false);
  hidden = true;
  assert.equal(tapVote.call(self, rowStub('A', scene), 0, 0), false);
  assert.equal(tapVote.call(self, { closest: () => null }, 0, 0), false);
  assert.equal(tapVote.call(self, null, 0, 0), false);
});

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
  const css = readFileSync(new URL('../src/css/phone-view.css', import.meta.url), 'utf8');
  assert.match(css, /\.phone-slide-view\.is-live \.fx-what-if \.wi-controls input\[type="range"\] \{ --psv-hit: max\(44px, calc\(44px \/ var\(--stage-scale, 1\)\)\)/);
  assert.match(css, /\.phone-slide-view\.is-live \.psv-stage \.fx-poll::before \{/);
  const touch = sourceOf('tapped', '09-controls-touch.js');
  assert.ok(touch.indexOf('phoneView.tapVote(control, x, y)') < touch.indexOf('control.closest(PHONE_PLAY)'), 'a poll row votes before a control keeps its own tap');
});
