// Unit tests of the AI assistant's round 238 request helpers (17-editor-ai-requests.js, 17-editor-ai-answers.js): a click on the title nobody asked for, the rewrite tuple of the local model's schema, the language of an answer's texts by their little words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const a = load(['AI_ASSISTANT_ACTIONS', 'AI_ORIGINAL_ONLY', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS', 'aiValidateActions', 'aiAssistantSchema', 'aiDropTitleClicks', 'aiRewriteTuple', 'aiTextLanguage', 'aiRequestLanguage', 'aiWantsEvery', 'aiGuardText', 'aiStripTags']);
const click = (target, step) => ({ type: 'setClick', target, step, effect: step ? 'pop' : '' });

test('aiDropTitleClicks: the title loses a click nobody asked for, and the points move up to click 1', () => {
  const answer = [click('t1', 1), click('t2', 2), click('t3', 3), click('t4', 4), click('t5', 5)];
  const request = 'Let the points appear one per click with a pop effect; the title is there from the start.';
  assert.deepEqual(plain(a.aiDropTitleClicks(answer, ['t0', 't1'], request)), [click('t2', 1), click('t3', 2), click('t4', 3), click('t5', 4)]);
  assert.deepEqual(plain(a.aiDropTitleClicks(answer, ['t0', 't1'], 'Laat de punten één per klik verschijnen; de titel staat er meteen.')).map(item => item.step), [1, 2, 3, 4]);
  assert.deepEqual(plain(a.aiDropTitleClicks(answer, ['t0', 't1'], 'Affiche les points un par clic ; le titre reste sans clic.')).map(item => item.step), [1, 2, 3, 4]);
});

test('aiDropTitleClicks: a step the title shares with a point stays, a title asked for keeps its click, other actions stay', () => {
  const shared = [click('t0', 1), click('t2', 1), click('t3', 2), { type: 'rewrite', target: 't0', text: 'New' }];
  assert.deepEqual(plain(a.aiDropTitleClicks(shared, ['t0'], 'Show the points one by one')), [click('t2', 1), click('t3', 2), { type: 'rewrite', target: 't0', text: 'New' }]);
  const asked = [click('t0', 1), click('t2', 2)];
  assert.deepEqual(plain(a.aiDropTitleClicks(asked, ['t0'], 'Show the title on click 1 and the point on click 2')), plain(asked));
  assert.deepEqual(plain(a.aiDropTitleClicks(asked, [], 'Show the points one by one')), plain(asked));
  assert.deepEqual(plain(a.aiDropTitleClicks([click('t0', 0), click('t2', 1)], ['t0'], 'one by one')), [click('t0', 0), click('t2', 1)]);   // (step 0, shown with the slide, is no click)
});

test('aiRewriteTuple: one rewrite per text, in order, nothing else', () => {
  const schema = a.aiRewriteTuple(a.aiAssistantSchema([], ['rewrite'], ['t0', 't1', 't2']), ['t0', 't1', 't2']);
  const actions = schema.properties.actions;
  assert.equal(actions.minItems, 3); assert.equal(actions.maxItems, 3);
  assert.deepEqual(plain(actions.prefixItems.map(item => [item.properties.type.const, item.properties.target.const, item.required])), [['rewrite', 't0', ['type', 'target', 'text']], ['rewrite', 't1', ['type', 'target', 'text']], ['rewrite', 't2', ['type', 'target', 'text']]]);
  assert.equal(actions.items, undefined);
  assert.deepEqual(plain(schema.required), ['message', 'answer', 'actions']);
});

test('aiTextLanguage: the language of a text by its little words, nothing for a few words', () => {
  assert.equal(a.aiTextLanguage('De editor maakt gebruik van de ingebouwde AI in Chrome en Edge om teksten te verkorten.'), 'nl');
  assert.equal(a.aiTextLanguage('The editor uses the AI built into Chrome and Edge to shorten a text.'), 'en');
  assert.equal(a.aiTextLanguage('L’éditeur utilise l’IA intégrée à Chrome et Edge pour raccourcir un texte et écrire des notes.'), 'fr');
  assert.equal(a.aiTextLanguage('Fonts and pictures'), '');
});

test('aiWantsEvery: "the texts" of the slide count as every text', () => {
  assert.equal(a.aiWantsEvery('Herschrijf de teksten van deze dia voor managers'), true);
  assert.equal(a.aiWantsEvery('Réécris les textes pour des enfants'), true);
  assert.equal(a.aiWantsEvery('Rewrite every text of this slide'), true);
  assert.equal(a.aiWantsEvery('Make this text shorter'), false);
});

test('aiAsksNewSlide: a new slide asked for after this one, with the place first', () => {
  const b = load(['aiAsksNewSlide']);
  assert.equal(b.aiAsksNewSlide('Maak na deze dia een dia die werken met en zonder de assistent vergelijkt.'), true);
  assert.equal(b.aiAsksNewSlide('Add after this slide a slide that compares both ways.'), true);
  assert.equal(b.aiAsksNewSlide('Ajoute après cette diapositive une diapositive qui compare les deux.'), true);
  assert.equal(b.aiAsksNewSlide('Maak deze dia duidelijker'), false);
  assert.equal(b.aiAsksNewSlide('Maak van deze dia een tijdlijn'), false);
});

test('aiActionsFor: the title named in a click request asks for no new words', () => {
  const b = load(['aiActionsFor', 'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiTotalSeconds', 'aiAsksNewSlide']);
  assert.deepEqual(plain(b.aiActionsFor('Show the “Before” column on the first click and the “Now” column on the next click, each with a fitting click effect. The title stays without a click.', 'slide')), ['setClick']);
  assert.deepEqual(plain(b.aiActionsFor('Toon de kolom “Vroeger” bij de eerste klik. De titel blijft zonder klik.', 'slide')), ['setClick']);
  assert.ok(b.aiActionsFor('Make the title punchier', 'slide').includes('rewrite'));
  assert.ok(b.aiActionsFor('Change the title', 'slide').includes('rewrite'));
});

test('aiAnswerLanguage: the menu items an answer quotes do not count', () => {
  const b = load(['aiAnswerLanguage', 'aiTextLanguage', 'aiRequestLanguage']);
  const menus = '- File › Share and export… › Print or save as PDF…\n- File › Save a copy for review…';
  assert.equal(b.aiAnswerLanguage('Kies File › Share and export… › Print or save as PDF… en kies daar hoe je het bestand maakt.', menus), 'nl');
  assert.equal(b.aiAnswerLanguage('Open File › Share and export… › Print or save as PDF… and choose the pages you want to print.', menus), 'en');
});

test('aiRedoTargets, aiMergeRewrites and aiProblemsPrompt: a fix round asks again for the wrong texts only', () => {
  const b = load(['aiRedoTargets', 'aiMergeRewrites', 'aiProblemsPrompt']);
  const problems = [{ action: 2, target: 't1', text: 't1 has the same words as before' }, { action: 6, target: 't5', text: 'the new text of t5 has 40 letters' }, { action: 6, target: 't5', text: 'x' }];
  assert.deepEqual(plain(b.aiRedoTargets(problems)), ['t1', 't5']);
  assert.deepEqual(plain(b.aiRedoTargets(problems.concat([{ action: 1, text: 'the slide texts are in Dutch' }]))), []);
  assert.deepEqual(plain(b.aiRedoTargets([])), []);
  const old = [{ type: 'rewrite', target: 't0', text: 'a' }, { type: 'rewrite', target: 't1', text: 'b' }, { type: 'setNotes', text: 'n' }];
  assert.deepEqual(plain(b.aiMergeRewrites(old, [{ type: 'rewrite', target: 't1', text: 'B' }])), [{ type: 'rewrite', target: 't0', text: 'a' }, { type: 'rewrite', target: 't1', text: 'B' }, { type: 'setNotes', text: 'n' }]);
  assert.match(b.aiProblemsPrompt(problems, ['t1', 't5']), /rewrite actions for t1, t5 only/);
  assert.match(b.aiProblemsPrompt(problems), /whole answer again/);
});

test('aiRewriteTuple: a tuple made again for fewer texts (a fix round)', () => {
  const schema = a.aiRewriteTuple(a.aiRewriteTuple(a.aiAssistantSchema([], ['rewrite'], ['t0', 't1', 't2']), ['t0', 't1', 't2']), ['t1']);
  assert.equal(schema.properties.actions.maxItems, 1);
  assert.equal(schema.properties.actions.prefixItems[0].properties.target.const, 't1');
  assert.equal(schema.properties.actions.prefixItems[0].properties.text.type, 'string');
});

test('aiCutAnswer: the words of an answer cut off at the token limit', () => {
  const b = load(['aiCutAnswer']);
  const cut = '{"message":"5 idées de diapositives.","answer":"1. Titre : « L\'IA »\\n2. Titre : « Les ris';
  assert.deepEqual(plain(b.aiCutAnswer(cut)), { message: '5 idées de diapositives.', answer: '1. Titre : « L\'IA »\n2. Titre : « Les ris', actions: [] });
  assert.equal(b.aiCutAnswer('{"message":"x","answer":"","actions":[{"type":"rew'), null);
  assert.equal(b.aiCutAnswer('{"message":"a \\'), null);
  assert.equal(b.aiCutAnswer('{"answer":"ends in a slash \\').answer, 'ends in a slash');
});

test('aiValidateActions: one more point "after" the title goes at the end of the list', () => {
  const known = { layouts: [], targets: ['t0', 't1', 't2', 't3'], headings: ['t1'], lastPoint: 't3', slides: [], slideCount: 1, languages: ['en'] };
  assert.deepEqual(plain(a.aiValidateActions([{ type: 'addPoint', after: 't1', text: 'Eye contact' }], known).ok), [{ type: 'addPoint', after: 't3', text: 'Eye contact' }]);
  assert.deepEqual(plain(a.aiValidateActions([{ type: 'addPoint', after: 't1', text: 'Eye contact' }], Object.assign({}, known, { lastPoint: '' })).rejected.map(item => item.reason)), ['ai.rejectTarget']);
});
