// Round 303, fixer A: the presenter view review (the browser checks are in tests/ui_flows_r303a.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, readRepo as read, englishUi, sourceOf } from './helpers.mjs';

test('numberedClickCue: a click whose words another click of the slide repeats gets its number; a unique one does not', () => {
  const words = ['shows the next scenario', 'shows the next scenario', 'plays the gauge'];
  const make = step => load(['numberedClickCue'], {
    currentScene: () => ({ dataset: { name: 'a' } }), stepsOf: () => words.length, state: { step },
    stepClickCue: (scene, at) => words[at - 1], escapeHtml: text => text, ui: (key, v) => key === 'cue.numbered' ? v.n + ' of ' + v.total + ': ' + v.what : key,
  }).numberedClickCue;
  assert.equal(make(0)(), '1 of 3: shows the next scenario');
  assert.equal(make(1)(), '2 of 3: shows the next scenario');
  assert.equal(make(2)(), '');   // (its own words: no number)
  assert.equal(make(3)(), '');   // (no click left)
  assert.equal(englishUi('cue.numbered', { n: 2, total: 4, what: 'shows x' }), '2 of 4: shows x');
});

test('the cue sheet prints its slide pictures on white when Print on white is on for slides', () => {
  const print = sourceOf('print', '10b-presenter-view.js');
  assert.match(print, /pages\.className = 'print-pages cue-pages';\n\s+const paper = options && options\.thumbs && printOnWhite\.isOn\('slides'\) \? printOnWhite\.tokens\(\) : null;/);
  assert.match(print, /if \(paper\) \{ pages\.classList\.add\('is-on-white'\); Object\.entries\(paper\)\.forEach\(\(\[token, value\]\) => pages\.style\.setProperty\(token, value\)\); \}/);
  assert.match(read('src/js/13-themes.js'), /const printOnWhite = \{/);   // (shared: the presenter-only cue sheet may name it)
});

test('plain words: the ready word, the recovery line, the end card, the talk end', () => {
  assert.equal(englishUi('ready.building'), 'Slide still animating');
  assert.equal(englishUi('recover.late', { amount: '≈ 6 min' }) + ' ' + englishUi('recover.suggest', { what: '“A” + “B”', time: '3:10' }), '≈ 6 min behind · skip “A” + “B” (3:10)');
  assert.equal(englishUi('presenter.endCardTitle'), 'End of the talk');
  assert.equal(englishUi('presenter.endCardNext', { count: 27 }), 'Next shows all 27 slides, for questions');
  assert.equal(englishUi('presenter.reopenClock'), 'Reopen the clock');
  assert.equal(englishUi('presenter.talkTimeOfShownPlan', { time: '17:26', plan: '2:40' }), '17:26 spoken · 2:40 planned for the slides you showed');
});

test('the style sheet: one teal live line, Next\'s ring only for Tab, the operator in Sans caps, a calm talk end', () => {
  assert.match((read('src/css/presenter.css') + read('src/css/presenter-side.css')), /\.presenter-nav-next:focus-visible:not\(\.is-key-focus\) \{ outline: none; \}/);
  assert.doesNotMatch(read('src/css/presenter-panel.css'), /\.presenter-nav-next\[data-ready/);   // (no second ring round Next)
  const cues = read('src/css/presenter-cues.css');
  assert.doesNotMatch(cues.slice(0, cues.indexOf('.op-log-list')), /var\(--font-mono\)/);
  assert.match(cues, /\.op-now-pic \.op-pic-frame \{ width: min\(100%, 42vw, 72vmin\); \}/);
  assert.match(read('src/css/presenter-glance.css'), /\[data-talk-ended="true"\] \.presenter-side :is\(\.presenter-cue-light, \.presenter-checks\) \{ display: none; \}/);
  assert.doesNotMatch(read('src/css/presenter-routes.css'), /\.text-row-where \{[^}]*font-mono/);
});
