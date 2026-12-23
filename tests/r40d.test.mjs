// Round 40 review, editor AI and commands: email links, a minus and a click number in the fact check, a timing request for one slide, old notes kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const plain = value => JSON.parse(JSON.stringify(value));

test('linkAddressOf: an email address is a mail link, never https://', () => {
  const { linkAddressOf } = load([['linkAddressOf', '20c-commands-menus.js']]);
  assert.deepEqual(plain(linkAddressOf('anna@site.be', [])), { href: 'mailto:anna@site.be' });
  assert.deepEqual(plain(linkAddressOf('site.be', [])), { href: 'https://site.be' });
});

test('aiLostFacts: a lost minus is a lost fact; a note line\'s click number is none', () => {
  const { aiLostFacts } = load(['aiLostFacts', 'AI_KEY_NAMES']);
  assert.deepEqual(plain(aiLostFacts('Margin -15%', 'Margin 15%', [])), ['-15']);
  assert.deepEqual(plain(aiLostFacts('Margin \u221215%', 'A margin of -15%', [])), []);
  assert.deepEqual(plain(aiLostFacts('Hello\n2: then this', 'Hello, then this', [])), []);
});

test('aiPlansTalk: "slide 2" is that slide, not the whole talk', () => {
  const { aiPlansTalk } = load(['aiPlansTalk', 'aiAsksTiming', 'aiTotalSeconds', 'AI_NUMBER_WORDS']);
  assert.equal(aiPlansTalk('Plan the timing of slide 2 for 1 minute'), false);
  assert.equal(aiPlansTalk('Plan the timing for 10 minutes'), true);
});

test('keepOldNotes: only all the old notes count as given back', () => {
  const lines = [{ step: 0, text: 'First line that is long enough to be a start' }, { step: 2, text: 'Second line' }];
  const { keepOldNotes } = load(['keepOldNotes', 'aiPlainWords', 'noteLinesText'], { speakerNotesOf: () => ({}), noteLinesOfNotes: () => lines });
  const actions = [{ type: 'setNotes', text: 'First line that is long enough to be a start\nSomething new' }];
  keepOldNotes(actions, { scene: {}, code: '' });
  assert.equal(actions[0].text, 'First line that is long enough to be a start\n2: Second line\nSomething new');
});

test('aiSlideRef: a slide asked by a title that cannot be resolved is never the open slide', () => {
  const { aiSlideRef } = load(['AI_SLIDE_WORD', 'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'AI_SLIDE_NUMBER', 'AI_ORDINAL_WORDS', 'aiSlideRef'], { aiSlideOfRequest: () => null });
  assert.equal(aiSlideRef('the slide called "New slide"', [{ title: 'New slide' }], 3), null);
});
