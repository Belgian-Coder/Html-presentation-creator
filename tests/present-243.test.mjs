// Round 243 presenting: the punchline's word steps (js/07-fx-text.js kineticStep), and the source of the fixes a browser part (ui_flows present243) proves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, sourceOf } from './helpers.mjs';

const { kineticStep } = load(['kineticStep'], {});
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('a kinetic sentence: at most 240 ms a word, all words within 900 ms', () => {
  assert.equal(kineticStep(420, 3), 240);        // (four words: the old 420 ms is cut to 240)
  assert.equal(kineticStep(420, 9), 100);        // (ten words: 900 ms in all)
  assert.equal(kineticStep(120, 3), 120);        // (a quicker stagger of its own stays)
  assert.equal(kineticStep(420, 0), 240);        // (one word: no division by 0)
  for (let last = 1; last < 30; last++) assert.ok(kineticStep(420, last) * last <= 900);
});

test('?templates=1: the layout copies are never backups (Next goes on from the backup layout)', () => {
  const state = read('src/js/02-state.js');
  assert.match(state, /const isBackupScene = scene => scene\.hasAttribute\('data-backup'\) && !layoutCopies\.has\(scene\)/);
  assert.match(state, /const mainSlideCount = scenes\.filter\(scene => !isBackupScene\(scene\)\)\.length/);
});

test('the Esc that closes a box or drawer while the talk runs shows the chip (two presses to leave, not three)', () => {
  const keys = read('src/js/09-controls-keys.js');
  assert.match(keys, /else if \(closePresenterMore\(\)\) \{ if \(escapeGuard\.armAfterClose\(\)\) return; \}/);
  assert.match(keys, /armAfterClose\(\) \{\s+if \(!presenter\.panel \|\| !this\.running\(\) \|\| isBlank\(\) \|\| presenterHoldOn\(\)\) return false;/);
});

test('the live states know a recorded run and the quiet Live line', () => {
  const states = sourceOf('presenterStates');
  assert.match(states, /recording: !!rehearsals\.run && !rehearsals\.rehearsing/);
  assert.match(states, /room\(\) \{[\s\S]*return status === 'connected' && !soloMirror\(\) \? 'live' : '';/);   // (round 245: Live is the strip's room tag, not a state line in the Set up row)
  assert.doesNotMatch(states, /on\.live =/);
  const texts = read('src/data/ui-texts.html');
  for (const key of ['states.recording', 'states.holdNoWindow', 'presenter.roomLive', 'presenter.roomHeld']) assert.ok(texts.includes('"' + key + '"'), key);
});

test('the presenter view: the top bar comes before the notes in the keyboard order', () => {
  const html = sourceOf('presenterPanelHtml');
  assert.ok(html.indexOf('presenterHeadHtml()') < html.indexOf('presenterNotesHtml()'));
  assert.ok(html.indexOf('audienceView.frameHtml()') > 0);
});
