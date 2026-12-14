// Round 251 slides and presenting: the Run of show's ahead/behind band (runShowGap), Next after the talk ended (markNextEnded, S1), one wording on the last Next (S5),
// the cue sheet's columns (S2), the show pack's Slide column (C1) and the no-audience hint over Set up (S4).
// node --test tests/present-251.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf, uiText, readRepo } from './helpers.mjs';

const formatMinutesSeconds = seconds => { const rounded = Math.round(seconds); return Math.floor(rounded / 60) + ':' + String(rounded % 60).padStart(2, '0'); };
const { runShowGap } = load(['runShowGap'], { formatMinutesSeconds });

test('runShowGap: ahead or behind between the needles, its time only from 15 s on, nothing before the timer runs', () => {
  assert.deepEqual({ ...runShowGap(100000, null) }, { kind: '', label: '' }, 'no plan yet: no band');
  assert.deepEqual({ ...runShowGap(100000, 100400) }, { kind: '', label: '' }, 'under half a second: on the plan');
  assert.deepEqual({ ...runShowGap(142000, 100000) }, { kind: 'ahead', label: '+0:42' });
  assert.deepEqual({ ...runShowGap(30000, 100000) }, { kind: 'behind', label: '−1:10' }, 'a real minus sign');
  assert.deepEqual({ ...runShowGap(110000, 100000) }, { kind: 'ahead', label: '' }, '10 s: the band, no time');
  assert.deepEqual({ ...runShowGap(85000, 100000) }, { kind: 'behind', label: '−0:15' }, '15 s: the time shows');
});

test('markNextEnded: the talk ended, the phone\'s Next is muted with its own name; back on a slide it is Next again', () => {
  const { markNextEnded } = load(['markNextEnded'], { ui: key => key === 'presenter.nextEnded' ? uiText(key) : key });
  const attributes = new Map(), button = { title: '', hasAttribute: name => attributes.has(name), setAttribute: (name, value) => attributes.set(name, value), removeAttribute: name => { attributes.delete(name); if (name === 'title') button.title = ''; } };
  markNextEnded(button, true);
  assert.equal(attributes.get('aria-disabled'), 'true');
  assert.equal(attributes.get('aria-label'), 'Talk ended: Esc goes back to the last slide');
  assert.equal(button.title, attributes.get('aria-label'));
  markNextEnded(button, false);
  assert.equal(attributes.size, 0);
  assert.equal(button.title, '');
  markNextEnded(null, true);
});

test('round 251 S1 and S5: the Next button\'s name and tip; the visible wording is Show all slides, "Next: show all slides" is only its name', () => {
  const draw = sourceOf('drawNextCue');
  assert.match(draw, /navNextName = talkEnd\.element \? 'presenter\.nextEnded' : zoomsOut \? 'presenter\.nextShowAll'/);
  assert.match(draw, /navNextTip = talkEnd\.element \? 'presenter\.nextEnded' : zoomsOut \? 'presenter\.phoneShowAll'/);
  assert.match(draw, /navNext\.setAttribute\('aria-disabled', 'true'\)/);
  assert.match(draw, /clicksBadge\.title = zoomsOut \? '' :/, 'the chip says Show all slides: no second wording in its tip');
  assert.equal(uiText('cue.talkEnds'), null, '"Next shows all slides" is gone');
  assert.equal(uiText('presenter.nextShowAll'), 'Next: show all slides');
});

test('round 251 S2: the cue sheet gives the notes the room: no speaker column, narrower picture, slide, clicks and time columns', () => {
  const css = readRepo('src/css/presenter-2.css');
  const width = name => Number((new RegExp('\\.' + name + '-col \\{ width: (\\d+)mm; \\}').exec(css) || [])[1]);
  assert.deepEqual(['cue-number', 'cue-thumb-cell', 'cue-title', 'cue-clicks', 'cue-time'].map(width), [10, 26, 30, 34, 16]);
  assert.doesNotMatch(css, /\.cue-speaker-col/);
  assert.ok(190 - [10, 26, 30, 34, 16].reduce((a, b) => a + b) >= 74, 'the notes: at least 74 mm of the 190 mm of an A4 page with pictures');
});

test('round 251 C1: the show pack\'s cue sheet shows the slide\'s own heading, the chapter under it, as the presenter\'s does', () => {
  const sheet = sourceOf('cueSheet', '17-editor-export.js');
  assert.match(sheet, /title: scene => slideHeadingOf\(scene, editorLanguages\.code\(\)\), chapter: slideTitle/);
});

test('round 251 S4: the no-audience hint makes the Set up box it covers inert, and the box comes back when the hint goes', () => {
  assert.match(sourceOf('showSoloHint'), /setup\.inert = true/);
  assert.match(sourceOf('endSoloHint'), /setup\.inert = false;\s*fadeOut\(line\)/);
  assert.match(sourceOf('closeSoloHint'), /forEach\(endSoloHint\)/);
});
