// Round 263: unit tests of small pure editor helpers that had none: Ready to present's isUnfinished, the data table number checks,
// the file-name stem of exports, the French typing test, the time field text, the draft test, the video pace and the shared AI number words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** A text element stub: only what isUnfinished reads (its text, children, and what it sits inside). */
const leaf = (text, { sample = false, inside = '' } = {}) => ({
  children: [], textContent: text,
  closest: selector => (selector === '[data-sample]' ? (sample ? {} : null) : inside && selector.includes(inside) ? {} : null),
});
/** A slide stub: its elements and whether it holds a picture, video or drawing of the author's own. */
const slide = (elements, ownMedia = false) => ({ querySelectorAll: () => elements, querySelector: () => (ownMedia ? {} : null) });

const ready = load([['isUnfinished', '20e-editor-ready.js']], { editorTools: { isSampleText: text => /^(Title|Your text|Point \d)$/.test(text) } });
const unfinished = scene => ready.isUnfinished.call({}, scene);

test('isUnfinished: a slide of example words only is unfinished', () => {
  assert.equal(unfinished(slide([leaf('Title'), leaf('Your text')])), true);
  assert.equal(unfinished(slide([leaf('Anything', { sample: true })])), true);   // (marked data-sample)
});

test('isUnfinished: one own word, notes-only text, an empty slide or the author\'s own media make it a slide worth keeping', () => {
  assert.equal(unfinished(slide([leaf('Title'), leaf('Our plan')])), false);
  assert.equal(unfinished(slide([leaf('Notes words', { inside: 'speaker-notes' })])), false, 'texts in notes do not count: no texts left');
  assert.equal(unfinished(slide([])), false, 'nothing on it is not "all example words"');
  assert.equal(unfinished(slide([leaf('Title')], true)), false, 'a picture, video or drawing of the author');
});

test('dataNumberText and dataIsNumber: a cell that is a number, and the plain number a count-up keeps', () => {
  const r = load(['writtenDecimalSign', 'parseWrittenNumber', 'numberInBrackets', 'dataNumberText', 'dataIsNumber'], { documentDecimalMark: () => '.', writtenLanguage: () => 'en' });
  assert.equal(r.dataNumberText('1,284'), '1284');
  assert.equal(r.dataNumberText('-7'), '-7');
  assert.equal(r.dataNumberText('abc'), '0');
  assert.equal(r.dataIsNumber('1,234.5'), true);
  assert.equal(r.dataIsNumber('12%'), true);
  assert.equal(r.dataIsNumber('abc'), false);
  assert.equal(r.dataIsNumber(''), false);
  assert.equal(r.dataIsNumber('Q1 2024'), false, 'letters make it a name');
});

test('deckStem and exportStem: the file name, else the title for a default name, a preview copy keeps its own stem, a talk version is added', () => {
  const stems = (attributes, fileStemOf, title) => load(['fileSlug', 'fileStem', 'outputStem', 'deckStem', 'exportStem'], {
    deck: { getAttribute: name => attributes[name] || null }, currentFileStem: () => fileStemOf, editorTitle: () => title,
  });
  assert.equal(stems({}, 'Quarter report', 'x').deckStem(), 'Quarter-report');
  assert.equal(stems({}, 'Presentation', 'Café: Q1 plan').deckStem(), 'Cafe-Q1-plan', 'a default name takes the talk title, made safe');
  assert.equal(stems({}, 'new-presentation (2)', '').deckStem(), 'new-presentation-(2)', 'no title: the file name is kept');
  assert.equal(stems({ 'data-preview-copy': 'my-talk' }, 'Presentation', 'T').deckStem(), 'my-talk');
  assert.equal(stems({}, 'Quarter report', '').exportStem({ name: 'Short talk' }), 'Quarter-report-short-talk');
  assert.equal(stems({}, 'Quarter report', '').exportStem(null), 'Quarter-report');
});

test('typesFrench: the element\'s own language, else the translation on show, else the slides\' language; never in code', () => {
  const run = (target, shown, base) => load(['typesFrench'], { editorLanguages: { code: () => shown }, editor: { model: { documentElement: { getAttribute: () => base } } } }).typesFrench(target);
  const scene = { }, el = (lang, code = false) => ({ closest: selector => (selector.startsWith('code') ? (code ? {} : null) : lang ? { closest: () => scene, getAttribute: () => lang } : null) });
  assert.equal(run(el('fr-BE'), '', 'en'), true);
  assert.equal(run(el('nl'), 'fr', 'fr'), false, 'its own language wins');
  assert.equal(run(el(''), 'fr', 'en'), true, 'the translation on show');
  assert.equal(run(el(''), '', 'FR'), true, 'the slides\' language');
  assert.equal(run(el('fr', true), 'fr', 'fr'), false, 'never in code');
  assert.equal(run(null, 'fr', 'fr'), false);
});

test('secondsToField and videoPace: the time field text, and a recording\'s pace', () => {
  const r = load(['secondsToField', 'videoPace'], { formatMinutesSeconds: s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0'), narratedPlay: { DEFAULT_SECONDS: 8, GAP_MS: 1500 } });
  assert.equal(r.secondsToField(90), '1:30');
  assert.equal(r.secondsToField(-5), '0:00');
  assert.equal(r.secondsToField('abc'), '0:00');
  assert.deepEqual(JSON.parse(JSON.stringify(r.videoPace(0, true))), { seconds: 0, defaultSeconds: 8, minStepSeconds: 1.5, narrated: true, gapSeconds: 1.5 });
  assert.equal(r.videoPace(5, 0).narrated, false);
});

test('isDraft: a stored draft holds its html as text or as a file', () => {
  const r = load(['isDraft'], { Blob });
  assert.equal(r.isDraft({ html: '<p>x</p>' }), true);
  assert.equal(r.isDraft({ html: new Blob(['x']) }), true);
  assert.equal(r.isDraft({ html: 3 }), false);
  assert.equal(r.isDraft(null), false);
});

test('aiCopiesAsked: the number words of the AI commands are the shared table (also past ten, in three languages)', () => {
  const r = load(['AI_NUMBER_WORDS', 'aiCopiesAsked']);
  assert.equal(r.aiCopiesAsked('slide 4 three times').times, 3);
  assert.equal(r.aiCopiesAsked('dia 4 drie keer').times, 3);
  assert.equal(r.aiCopiesAsked('diapositive 4 deux fois').times, 2);
  assert.equal(r.aiCopiesAsked('slide 4 thrice').times, 3);
  assert.equal(r.aiCopiesAsked('slide 4 twelve times').times, 0, 'more than ten copies: refused by the caller');
  assert.equal(r.aiCopiesAsked('slide 4').times, 1);
});
