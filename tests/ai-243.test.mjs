// Unit tests of the AI assistant's round 243 parts: a rewrite that copies the chapter title or another text (aiCopiedText), notes that mostly say the old ones
// again (aiMostlyReworded), "6 → 1 word" (aiRowSummary), a model message that names something no row changes (aiMessageNamesOther), a local model's translation
// made clean (aiCleanTranslation, 17-editor-ai-text.js) and the file sizes of the On-device AI window in one unit system (aiLocalSize, 17-editor-ai-local.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ui = (key, values = {}) => String(key).replace(/\{(\w+)\}/g, (whole, name) => (name in values ? values[name] : whole));
const r = load(['aiAskedOf', 'aiRowSummary', 'aiCopiedText', 'aiMostlyReworded', 'aiPlainWords', 'aiNotesRepeated', 'aiMessageNamesOther', 'aiNamedTargets', 'aiDiffParts', 'aiWordCount', 'aiWantsShorter', 'aiCleanTranslation',
  'AI_TARGET_WORDS', 'AI_ORDINALS'], { ui, escapeHtml: text => String(text) });

test('aiCopiedText and aiRowSummary: Shorter that gives back the chapter title or another text of the slide is not OK', () => {
  assert.equal(r.aiCopiedText('Welcome to the studio of this year', 'Welcome', ['Welcome', 'Your whole talk']), true);
  assert.equal(r.aiCopiedText('Welcome to the studio', 'welcome!', ['Welcome']), true, 'case and punctuation do not matter');
  assert.equal(r.aiCopiedText('Welcome', 'Welcome', ['Welcome']), false, 'the text was already those words: the same words, said elsewhere');
  assert.equal(r.aiCopiedText('Welcome to the studio', 'Studio welcome', ['Welcome']), false);
  assert.equal(r.aiCopiedText('A', 'B', []), false);
  const sum = plain(r.aiRowSummary('shorter', 'Welcome to the studio of this year', 'Welcome', { others: ['Welcome'] }));
  assert.deepEqual(sum, { asked: 'ai.askShorter', got: ['ai.gotCopied', {}], ok: false });
  assert.equal(r.aiRowSummary('shorter', 'Welcome to the studio of this year', 'Studio year', { others: ['Welcome'] }).ok, true);
});

test('aiRowSummary: one word is said as one word', () => {
  assert.deepEqual(plain(r.aiRowSummary('shorter', 'Our numbers grew fast this year', 'Growth', {}).got), ['ai.gotWordsOne', { from: 6, to: 1 }]);
  assert.deepEqual(plain(r.aiRowSummary('shorter', 'Our numbers grew fast this year', 'Fast growth', {}).got), ['ai.gotWords', { from: 6, to: 2 }]);
  assert.deepEqual(plain(r.aiRowSummary('point', '', 'Growth', {}).got), ['ai.gotNewOne', { count: 1 }]);
  assert.deepEqual(plain(r.aiRowSummary('longer', 'Grow', 'Growth', {}).got), ['ai.gotNotLongerOne', { from: 1, to: 1 }]);
});

test('aiMostlyReworded: notes that say the old ones again in other words are not OK; new things to say are', () => {
  const old = 'Show the numbers of this year. Point at the growth of the studio and pause before the chart.';
  const again = 'Show the numbers for this year and point at the studio growth. Pause before the chart, then show the numbers of the growth again.';
  assert.equal(r.aiMostlyReworded(old, again), true);
  assert.equal(r.aiMostlyReworded(old, old + '\nThen ask the audience which customer surprised them most, and tell the story of the first order.'), false);
  assert.equal(r.aiMostlyReworded('Start here.', 'Start here.\nThen point at the chart and say why it matters to us.'), false);
  assert.equal(r.aiMostlyReworded('Start', 'Start now'), false, 'too few new words to judge');
  const sum = plain(r.aiRowSummary('notes', old, again, {}));
  assert.equal(sum.got[0], 'ai.gotNotesReworded');
  assert.equal(sum.ok, false);
  assert.equal(r.aiRowSummary('notes', 'Start here.', 'Start here.\nThen point at the chart and say why it matters to us.', {}).ok, true);
});

test('aiMessageNamesOther: a message about the chapter or a text no row changes gives way to the usual done line', () => {
  assert.equal(r.aiMessageNamesOther('Punchier text for Bienvenue.', 'Bienvenue', ['title']), true);
  assert.equal(r.aiMessageNamesOther('Shorter title.', 'Welcome', ['title']), false);
  assert.equal(r.aiMessageNamesOther('A shorter subtitle.', 'Welcome', ['title']), true);
  assert.equal(r.aiMessageNamesOther('Notes for this slide.', 'Welcome', ['notes']), false);
  assert.equal(r.aiMessageNamesOther('', 'Welcome', ['title']), false);
  assert.equal(r.aiMessageNamesOther('Welcomed the change.', 'Welcome', ['title']), false, 'a whole word only');
  assert.equal(r.aiMessageNamesOther('Done (see it).', 'See it (', ['title']), false, 'a title with signs is read as words, not as a pattern');
});

test('aiCleanTranslation: a language label and quotes around the whole answer go; quotes inside stay', () => {
  assert.equal(r.aiCleanTranslation('Dutch: De cijfers', 'Dutch'), 'De cijfers');
  assert.equal(r.aiCleanTranslation('"De cijfers"', 'Dutch'), 'De cijfers');
  assert.equal(r.aiCleanTranslation('« Les chiffres »', 'French'), 'Les chiffres');
  assert.equal(r.aiCleanTranslation('Zeg "hallo" en "dag"', 'Dutch'), 'Zeg "hallo" en "dag"');
  assert.equal(r.aiCleanTranslation('  Bestand delen \n', 'Dutch'), 'Bestand delen');
  assert.equal(r.aiCleanTranslation('Dutchman', 'Dutch'), 'Dutchman');
});

test('aiLocalSize: the sizes of the On-device AI window in the units of its help (1.02 GB, 4.1 MB)', () => {
  const c = load(['aiLocalSize', 'fileSizeText'], {});
  assert.equal(c.aiLocalSize(1023645440), '1.02 GB');
  assert.equal(c.aiLocalSize(2841481184), '2.84 GB');
  assert.equal(c.aiLocalSize(4051175), '4.1 MB');
});

test('AI_UNTICK_GOT: the same words, a copy, not shorter or punchier but longer start unticked; shorter or reworded notes and a language guess stay ticked', () => {
  const c = load(['AI_UNTICK_GOT', 'aiRowSummary', 'aiCopiedText', 'aiMostlyReworded', 'aiPlainWords', 'aiNotesRepeated', 'aiDiffParts', 'aiWordCount', 'aiWantsShorter'], { ui, escapeHtml: text => String(text) });
  const unticks = (...args) => c.AI_UNTICK_GOT.includes(c.aiRowSummary(...args).got[0]);
  assert.equal(unticks('notes', 'Say hello and pause.', 'Say hello and pause.', {}), true, 'notes: the same words');
  assert.equal(unticks('punchier', 'Grow fast', 'Grow fast and keep growing every single year', {}), true);
  assert.equal(unticks('shorter', 'Welcome to the studio', 'Welcome', { others: ['Welcome'] }), true);
  assert.equal(unticks('notes', 'One two three four five six seven.', 'One two three four.', {}), false, 'shorter notes are said, not unticked');
  assert.equal(unticks('rewrite', 'Old title', 'Nieuwe titel van het jaar', { found: 'Dutch', want: 'English' }), false);
});
