// Unit tests of the final review fixes of round 238 (17-editor-ai-requests.js, 17-editor-ai-answers.js): "the texts" only with new words asked for, the title's click and the points' click numbers, the language of a text by French-only letters and two little words, a cut escape.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const a = load(['aiWantsEvery', 'aiDropTitleClicks', 'aiTextLanguage', 'aiRequestLanguage', 'aiCutAnswer']);
const click = (target, step) => ({ type: 'setClick', target, step, effect: step ? 'pop' : '' });

test('aiWantsEvery: a bare "the texts" means every text only with new words asked for (en, nl, fr)', () => {
  assert.equal(a.aiWantsEvery('Fix the typos in the texts'), false);
  assert.equal(a.aiWantsEvery('Check the texts for spelling mistakes'), false);
  assert.equal(a.aiWantsEvery('Controleer de teksten op spelfouten'), false);
  assert.equal(a.aiWantsEvery('Verbeter de fouten in de teksten'), false);
  assert.equal(a.aiWantsEvery('Corrige les fautes dans les textes'), false);
  assert.equal(a.aiWantsEvery('Vérifie l’orthographe dans les textes'), false);
  assert.equal(a.aiWantsEvery('Make the texts shorter'), true);
  assert.equal(a.aiWantsEvery('Rewrite the texts for managers'), true);
  assert.equal(a.aiWantsEvery('Maak de teksten korter en vriendelijker'), true);
  assert.equal(a.aiWantsEvery('Herschrijf de teksten van deze dia voor managers'), true);
  assert.equal(a.aiWantsEvery('Rends les textes plus courts'), true);
  assert.equal(a.aiWantsEvery('Réécris les textes pour des enfants'), true);
  assert.equal(a.aiWantsEvery('Fix the typos in every text'), true);   // (every text named: every text)
  assert.equal(a.aiWantsEvery('Corrige chaque texte'), true);
});

test('aiDropTitleClicks: a step a text keeps on the slide is in use, so no point lands on it', () => {
  const answer = [click('t0', 1), click('t3', 4)];   // (t1 and t2 have clicks 1 and 2 already, the answer leaves them alone)
  assert.deepEqual(plain(a.aiDropTitleClicks(answer, ['t0'], 'Make the third point appear on click 3', ['', '1', '2', ''])), [click('t3', 4)]);
  assert.deepEqual(plain(a.aiDropTitleClicks([click('t0', 1), click('t3', 2)], ['t0'], 'Make the third point appear on a click', ['', '', '', ''])), [click('t3', 1)]);
  assert.deepEqual(plain(a.aiDropTitleClicks([click('t0', 1), click('t1', 2)], ['t0'], 'Laat het punt bij een klik verschijnen', ['1', '1', ''])), [click('t1', 1)]);   // (the title's own step and a text the answer sets again do not count)
});

test('aiDropTitleClicks: keep words count only next to the title word (en, nl, fr)', () => {
  const asked = [click('t0', 1), click('t1', 2), click('t2', 3)];
  assert.deepEqual(plain(a.aiDropTitleClicks(asked, ['t0'], 'Show the title on click 1 and the points stay')), plain(asked));
  assert.deepEqual(plain(a.aiDropTitleClicks(asked, ['t0'], 'Laat de titel en al de punten één voor één verschijnen')), plain(asked));
  assert.deepEqual(plain(a.aiDropTitleClicks(asked, ['t0'], 'Affiche le titre au clic 1 et les points restent')), plain(asked));
  assert.deepEqual(plain(a.aiDropTitleClicks(asked, ['t0'], 'Show the points one by one; the title stays')).map(item => item.step), [1, 2]);
  assert.deepEqual(plain(a.aiDropTitleClicks(asked, ['t0'], 'Toon de punten één voor één, de titel staat er al')).map(item => item.step), [1, 2]);
  assert.deepEqual(plain(a.aiDropTitleClicks(asked, ['t0'], 'Affiche les points un par un, le titre reste')).map(item => item.step), [1, 2]);
  assert.deepEqual(plain(a.aiDropTitleClicks(asked, ['t0'], 'Show the points one by one without a click for the title')).map(item => item.step), [1, 2]);
});

test('aiTextLanguage: "één" and Dutch letters are no French; two little words needed (en, nl, fr)', () => {
  assert.equal(a.aiTextLanguage('Onze aanpak: één team, één doel'), '');
  assert.equal(a.aiTextLanguage('Onze aanpak: één team en één doel voor de klant'), 'nl');
  assert.equal(a.aiTextLanguage('Ideeën voor geïnteresseerde klanten en de partners'), 'nl');
  assert.equal(a.aiTextLanguage('Onze workflow: design, build, test the release'), '');   // (one English little word in Dutch with English terms)
  assert.equal(a.aiTextLanguage('The team ships a release every week to the users'), 'en');
  assert.equal(a.aiTextLanguage('Une équipe, un but et la même énergie'), 'fr');
  assert.equal(a.aiRequestLanguage('Résume en trois points'), 'fr');   // (a request: one French letter still tells)
});

test('aiCutAnswer: an answer cut inside a \\u escape keeps the words before it', () => {
  assert.equal(a.aiCutAnswer('{"message":"x","answer":"Caf\\u00').answer, 'Caf');
  assert.equal(a.aiCutAnswer('{"message":"x","answer":"Caf\\u00e9 ok').answer, 'Café ok');
  assert.equal(a.aiCutAnswer('{"message":"x","answer":"a \\\\u00').answer, 'a \\u00');   // (an escaped slash, then plain letters)
});
