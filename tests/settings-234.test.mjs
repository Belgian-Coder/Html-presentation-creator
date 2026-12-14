// Round 234 Settings: the Go to… box's results (21c-goto.js), the time table's chapter rows and the state badge that repeats a choice (13-settings-panel.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { goToResults, estimateGroups, controlShows } = load(['foldSearchText', 'settingsSearchWords', 'settingsMatch', 'settingsScore', ['goToResults', '21c-goto.js'], 'estimateGroups', 'controlShows']);

const slides = [
  { index: 0, label: '1', number: 1, name: 'Welcome', chapter: 'Start', text: 'A talk about animated slides' },
  { index: 1, label: '2', number: 2, name: 'Key numbers', chapter: 'Results', text: 'Revenue grew twelve percent' },
  { index: 2, label: '3', number: 3, name: 'Themes and colours', chapter: 'Results', text: 'Choose a theme' },
  { index: 3, label: '12', number: 12, name: 'Questions', chapter: 'End', text: 'Thank you' },
];
const settings = [
  { key: 'settings.themeHeading', name: 'Theme', page: 'Look', text: 'Theme colours fonts', keys: ['S'] },
  { key: 'settings.captionsHeading', name: 'Live captions', page: 'Voice', text: 'Captions microphone', keys: ['S'] },
];

test('goToResults: an empty query lists the slides from the current one on, then the first settings', () => {
  const groups = plain(goToResults('', slides, settings, 2));
  assert.deepEqual(groups.map(group => group.kind), ['slide', 'setting']);
  assert.deepEqual(groups[0].items.map(item => item.index), [2, 3, 0, 1]);
});

test('goToResults: a slide is found by its heading before its words, a setting by its name', () => {
  const groups = plain(goToResults('theme', slides, settings, 0));
  assert.deepEqual(groups.map(group => group.kind).sort(), ['setting', 'slide']);
  assert.equal(groups.find(group => group.kind === 'slide').items[0].index, 2);
  assert.equal(groups.find(group => group.kind === 'setting').items[0].key, 'settings.themeHeading');
});

test('goToResults: the group with the best fit comes first', () => {
  assert.equal(plain(goToResults('theme', slides, settings, 0))[0].kind, 'setting');   // (a setting named exactly "Theme" beats a slide whose heading only holds the word)
  assert.equal(plain(goToResults('revenue', slides, settings, 0))[0].kind, 'slide');
});

test('goToResults: a slide number typed whole is the best fit; a start of one still finds it', () => {
  assert.equal(plain(goToResults('12', slides, settings, 0))[0].items[0].index, 3);
  assert.equal(plain(goToResults('1', slides, [], 0))[0].items[0].index, 0);
  assert.ok(plain(goToResults('1', slides, [], 0))[0].items.some(item => item.index === 3));
});

test('goToResults: accents and case are left out; nothing found is an empty list', () => {
  assert.equal(plain(goToResults('COLOURS', slides, settings, 0)).length > 0, true);
  assert.deepEqual(plain(goToResults('zzzz', slides, settings, 0)), []);
});

test('goToResults: the limits cap each group', () => {
  assert.equal(plain(goToResults('', slides, settings, 0, { slides: 2, settings: 1 }))[0].items.length, 2);
});

test('estimateGroups: a slide opens a chapter when its chapter title differs from the one before', () => {
  assert.deepEqual(estimateGroups([{ title: 'Welcome' }, { title: 'Welcome' }, { title: 'Results' }, { title: 'Welcome' }]), [true, false, true, true]);
  assert.deepEqual(estimateGroups([]), []);
});

test('controlShows: a select that shows the badge words (or begins with them before a dot) makes the badge repeat it', () => {
  const card = (...texts) => ({ querySelectorAll: () => texts.map(text => ({ matches: () => true, selectedOptions: [{ text }] })) });
  assert.equal(controlShows(card('English (original)'), 'English (original)'), true);
  assert.equal(controlShows(card('Full talk \u00b7 26 slides \u00b7 15:00'), 'Full talk'), true);
  assert.equal(controlShows(card('Full talk plus'), 'Full talk'), false);
  assert.equal(controlShows(card('Dutch'), 'English'), false);
  assert.equal(controlShows({ querySelectorAll: () => [] }, 'On'), false);
  const number = value => ({ querySelectorAll: () => [{ matches: () => false, value }] });
  assert.equal(controlShows(number('15'), '15 min'), true);
  assert.equal(controlShows(number('150'), '15 min'), false);
  assert.equal(controlShows(number(''), '15 min'), false);
});
