// Unit tests of the AI assistant's round 244 parts: the texts a request names as the only targets (aiNamedIndexes), the start of another text given back
// as a copy (aiCopiedText), the old notes given back with other quotes (aiPlainWords, aiNotesRepeated), a punchier text cut to too few words (aiRowSummary).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ui = (key, values = {}) => String(key).replace(/\{(\w+)\}/g, (whole, name) => (name in values ? values[name] : whole));
const r = load(['AI_UNTICK_GOT', 'aiAskedOf', 'aiRowSummary', 'aiCopiedText', 'aiMostlyReworded', 'aiPlainWords', 'aiNotesRepeated', 'aiNamedTargets', 'aiNamedIndexes', 'aiRowAsked',
  'aiDiffParts', 'aiWordCount', 'aiWantsShorter', 'AI_TARGET_WORDS', 'AI_ORDINALS'], { ui, escapeHtml: text => String(text) });
const unticks = (...args) => r.AI_UNTICK_GOT.includes(r.aiRowSummary(...args).got[0]);

test('aiNamedIndexes: "make the title shorter" in English, Dutch and French names only the title; a point by its number, both versions of a keys-and-touch pair', () => {
  const facts = [{ kind: 'eyebrow', number: 0 }, { kind: 'title', number: 0 }, { kind: 'point', number: 1, twin: {} }, { kind: 'point', number: 1, twin: {} }, { kind: 'point', number: 2 }, { kind: 'point', number: 3, last: true }];
  for (const request of ['Make the title shorter', 'Maak de titel korter', 'Raccourcis le titre']) assert.deepEqual(plain(r.aiNamedIndexes(r.aiNamedTargets(request), facts)), [1], request);
  assert.deepEqual(plain(r.aiNamedIndexes(r.aiNamedTargets('Make point 1 punchier'), facts)), [2, 3], 'the keys and the touch version of point 1');
  assert.deepEqual(plain(r.aiNamedIndexes(r.aiNamedTargets('Maak het laatste punt korter'), facts)), [5]);
  assert.deepEqual(plain(r.aiNamedIndexes(r.aiNamedTargets('Shorten the title and the second point'), facts)), [1, 4]);
  assert.deepEqual(plain(r.aiNamedIndexes(r.aiNamedTargets('Make this slide punchier'), facts)), [], 'no text named: every text');
  assert.deepEqual(plain(r.aiNamedIndexes(r.aiNamedTargets('Make the subtitle shorter'), facts)), [], 'a text the slide does not have: every text');
});

test('aiCopiedText: the start of another text (2 words or more) given back is a copy; the start of the text itself is not', () => {
  const others = ['File › New presentation… pour votre présentation', 'Enregistrer écrit dans le même fichier'];
  assert.equal(r.aiCopiedText('Ctrl+S enregistre dans le même fichier', 'File › New presentation…', others), true, 'fr Point 3 given the start of Point 2');
  assert.equal(r.aiCopiedText('File › New presentation… pour votre présentation', 'File › New presentation…', ['Ctrl+S enregistre', 'File › New presentation… pour votre présentation']), false, 'its own start: shorter, not a copy');
  assert.equal(r.aiCopiedText('Save the file now', 'File', ['File › New presentation…']), false, 'one word is not a copy of a start');
  assert.equal(r.aiCopiedText('We grow every year', 'We grow fast', ['We grow fast and far']), true);
  assert.equal(r.aiCopiedText('We are growing at a steady pace', 'We grow fast', ['Our numbers']), false);
  assert.deepEqual(plain(r.aiRowSummary('punchier', 'Ctrl+S enregistre dans le même fichier', 'File › New presentation…', { others })).got, ['ai.gotCopied', {}]);
});

test('aiRowSummary: notes given back with \' for ’ are the same words; the old notes said twice are unticked', () => {
  const old = 'C’est votre tour. Modifiez cette démo, ou partez d’un modèle : une présentation toute prête avec un conseil sur chaque diapositive.';
  const back = "C'est votre tour. Modifiez cette démo, ou partez d'un modèle : une présentation toute prête avec un conseil sur chaque diapositive.";
  assert.equal(r.aiPlainWords(old), r.aiPlainWords(back));
  assert.equal(r.aiRowSummary('notes', old, back, {}).got[0], 'ai.gotSame');
  assert.equal(unticks('notes', old, back, {}), true);
  assert.equal(r.aiNotesRepeated(old, old + '\n' + back), true, 'the old notes, then the same notes once more');
  assert.equal(r.aiRowSummary('notes', old, old + '\n' + back, {}).got[0], 'ai.gotNotesRepeated');
  assert.equal(unticks('notes', old, old + '\n' + back, {}), true);
  assert.equal(r.aiNotesRepeated(old, old + '\nPuis demandez au public quelle démo il préfère, et racontez la première commande.'), false, 'new things to say');
  assert.equal(unticks('notes', old, old + '\nPuis demandez au public quelle démo il préfère, et racontez la première commande.', {}), false);
  const reworded = 'Show the numbers for this year and point at the studio growth. Pause before the chart, then show the numbers of the growth again.';
  assert.equal(r.aiRowSummary('notes', 'Show the numbers of this year. Point at the growth of the studio and pause before the chart.', reworded, {}).got[0], 'ai.gotNotesReworded', 'reworded notes stay said as reworded (ticked)');
});

test('aiRowSummary: a punchier text cut to under 4 in 10 of its words is unticked; a short punchy one is not', () => {
  assert.deepEqual(plain(r.aiRowSummary('punchier', 'Opslaan bewaart in hetzelfde bestand', 'Sla', {}).got), ['ai.gotCutTooMuchOne', { from: 5, to: 1 }]);
  assert.equal(unticks('punchier', 'Opslaan bewaart in hetzelfde bestand', 'Sla', {}), true);
  assert.equal(unticks('punchier', 'Maak er je eigen talk van', 'Maak talk', {}), true);
  assert.equal(unticks('punchier', 'We are growing at a steady pace', 'We grow fast', {}), false);
  assert.equal(unticks('punchier', 'Press E to edit this demo', 'Press E to edit.', {}), false);
  assert.equal(unticks('shorter', 'Opslaan bewaart in hetzelfde bestand', 'Opslaan', {}), false, 'shorter may cut a lot');
  assert.equal(unticks('punchier', 'Grow fast', 'Grow', {}), true, 'round 245: a 2-word text that loses half its words is unticked too');
  assert.equal(unticks('punchier', 'Grow fast now', 'Grow fast', {}), false, 'a 3-word text that keeps 2 is not');
});

test('onDeviceAI.translatorFor: with the local model chosen a run of translations asks that model (chosen: true); else the browser\'s Translator', async () => {
  const c = load([['translatorFor', '17-editor-ai.js'], ['canTranslate', '17-editor-ai.js']], { localAI: { init: async () => {} } });   // (round 245 final review: the kept files are read first)
  const calls = [];
  const local = { usingLocal: () => true, localPending: () => false, localSetUpNeeded: () => '', has: () => false, create: async () => { throw new Error('no Translator'); }, translate: async (text, source, target, hooks) => { calls.push({ text, source, target, chosen: hooks.chosen }); return 'nl ' + text; } };
  const translator = await c.translatorFor.call(local, { sourceLanguage: 'en', targetLanguage: 'nl' });
  assert.equal(translator.local, true);
  assert.equal(await translator.translate('Hello', {}), 'nl Hello');
  assert.deepEqual(plain(calls), [{ text: 'Hello', source: 'en', target: 'nl', chosen: true }]);
  assert.equal(c.canTranslate.call(local), true, 'the Translations window offers Translate everything without a Translator (the local model set up)');
  const browser = { usingLocal: () => false, has: api => api === 'translator', create: async (api, options) => ({ api, options }) };
  assert.deepEqual(plain(await c.translatorFor.call(browser, { sourceLanguage: 'en', targetLanguage: 'fr' })), { api: 'translator', options: { sourceLanguage: 'en', targetLanguage: 'fr' } });
  assert.equal(c.canTranslate.call({ usingLocal: () => false, has: () => false }), false);
});
