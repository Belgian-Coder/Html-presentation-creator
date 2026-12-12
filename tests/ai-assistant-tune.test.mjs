// Unit tests of the AI assistant's request helpers (17-editor-ai-assistant.js, round 233): the new actions checked, a timing plan made to add up, the request's language, questions and their menu items.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const a = load(['AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS', 'AI_HELP_WORDS', 'aiValidateActions', 'aiTotalSeconds', 'aiScaleTimes', 'aiRequestLanguage', 'aiWantsShorter', 'aiIsQuestion', 'aiHelpItems', 'aiWantsIdeas', 'aiAsksTiming', 'aiActionsFor', 'aiAnswerLines', 'aiWantsEvery', 'aiKeepsLength', 'aiCapLengths', 'aiAssistantSchema']);

test('aiValidateActions: addPoint, setTime and setClick are checked against the slide', () => {
  const known = { layouts: [], targets: ['t0', 't1'], slides: ['intro', 'end'], slideCount: 2, languages: ['nl', 'fr', 'en'] };
  const { ok, rejected } = a.aiValidateActions([
    { type: 'addPoint', after: 't1', text: ' Eye contact ' }, { type: 'addPoint', after: 't7', text: 'x' },
    { type: 'setTime', seconds: 45 }, { type: 'setTime', slide: 'end', seconds: 30.4 }, { type: 'setTime', slide: 'nope', seconds: 30 }, { type: 'setTime', seconds: 2 },
    { type: 'setClick', target: 't1', step: 2, effect: 'pop' }, { type: 'setClick', target: 't0', step: 0, effect: 'rise' }, { type: 'setClick', target: 't1', step: 3 }, { type: 'setClick', target: 't0', step: 1, effect: 'explode' },
  ], known);
  assert.deepEqual(plain(ok), [{ type: 'addPoint', after: 't1', text: 'Eye contact' }, { type: 'setTime', slide: '', seconds: 45 }, { type: 'setTime', slide: 'end', seconds: 30 },
    { type: 'setClick', target: 't1', step: 2, effect: 'pop' }, { type: 'setClick', target: 't0', step: 0, effect: '' }]);
  assert.deepEqual(plain(rejected.map(item => item.reason)), ['ai.rejectTarget', 'ai.rejectSlide', 'ai.rejectSeconds', 'ai.rejectTwice', 'ai.rejectEffect']);
});

test('aiTotalSeconds and aiScaleTimes: "a 10-minute talk" is 600 s, the plan adds up to it in steps of 5 s', () => {
  assert.equal(a.aiTotalSeconds('Plan a 10-minute talk'), 600);
  assert.equal(a.aiTotalSeconds('een presentatie van 15 minuten'), 900);
  assert.equal(a.aiTotalSeconds('un exposé de 7,5 minutes'), 450);
  assert.equal(a.aiTotalSeconds('make it shorter'), 0);
  const scaled = a.aiScaleTimes([{ slide: 'a', seconds: 60 }, { slide: 'b', seconds: 120 }, { slide: 'c', seconds: 33 }], 600);
  assert.equal(scaled.reduce((sum, item) => sum + item.seconds, 0), 600);
  assert.ok(scaled.every(item => item.seconds % 5 === 0 && item.seconds >= 5));
  assert.ok(scaled[1].seconds > scaled[0].seconds && scaled[0].seconds > scaled[2].seconds);
});

test('aiRequestLanguage: the language a request is typed in, by its little words', () => {
  assert.equal(a.aiRequestLanguage('Make this text shorter and friendlier.'), 'en');
  assert.equal(a.aiRequestLanguage('Maak deze tekst korter en vriendelijker.'), 'nl');
  assert.equal(a.aiRequestLanguage('Rends ce texte plus court et plus aimable.'), 'fr');
  assert.equal(a.aiRequestLanguage('PDF?'), '');
});

test('aiWantsShorter and aiIsQuestion: shorter in three languages; a how-to question, but not a request for ideas', () => {
  assert.ok(a.aiWantsShorter('make it shorter') && a.aiWantsShorter('maak het korter') && a.aiWantsShorter('rends-le plus court'));
  assert.ok(!a.aiWantsShorter('make it friendlier'));
  assert.ok(a.aiIsQuestion('How do I make a PDF?') && a.aiIsQuestion('Hoe vertaal ik mijn presentatie?') && a.aiIsQuestion('Comment traduire toute ma présentation ?') && a.aiIsQuestion('Où est le thème ?'));
  assert.ok(!a.aiIsQuestion('Translate this slide into Dutch.') && !a.aiIsQuestion('Can you give me 5 ideas?'));
});

test('aiHelpItems: the menu items whose words match the question best, Dutch and French words read as the menus\' English', () => {
  const items = [{ path: 'File › Earlier versions…', words: 'history restore' }, { path: 'File › Share and export… › Print or save as PDF…', words: 'print pdf handout' }, { path: 'Format › Theme and colours', words: 'palette' }];
  assert.equal(a.aiHelpItems(items, 'How do I make a PDF of my slides?', 2)[0].path, items[1].path);
  assert.equal(a.aiHelpItems(items, 'Hoe krijg ik een oudere versie terug?', 2)[0].path, items[0].path);
  assert.equal(a.aiHelpItems(items, 'Où est-ce que je change le thème et les couleurs ?', 2)[0].path, items[2].path);
  assert.deepEqual(plain(a.aiHelpItems(items, 'zzz', 2)), []);
});

test('aiActionsFor: only the kinds of change the words ask for; nothing for a question or ideas', () => {
  assert.deepEqual(plain(a.aiActionsFor('Make this text shorter and friendlier.', 'selection')), ['rewrite']);
  assert.deepEqual(plain(a.aiActionsFor('Schrijf sprekersnotities voor deze dia en zet de geplande tijd.', 'slide')), ['setNotes', 'setTime']);
  assert.deepEqual(plain(a.aiActionsFor('Ajoute un point à la liste : le contact visuel.', 'slide')), ['addPoint']);
  assert.deepEqual(plain(a.aiActionsFor('Show the first column on click 1 and the second on click 2.', 'slide')), ['setClick']);
  assert.ok(a.aiActionsFor('Voeg na deze dia een nieuwe dia toe over veiligheid.', 'slide').includes('addSlide'));
  assert.ok(!a.aiActionsFor('Voeg na deze dia een nieuwe dia toe over veiligheid.', 'selection').includes('addSlide'), 'a selection never gets a new slide');
  assert.deepEqual(plain(a.aiActionsFor('Rewrite every text for secondary school pupils.', 'slide')), ['rewrite'], '"secondary" is not "seconds"');
  assert.deepEqual(plain(a.aiActionsFor('How do I make a PDF?', 'slide')), []);
  assert.deepEqual(plain(a.aiActionsFor('Give me 5 slide ideas about safety.', 'slide')), []);
  assert.deepEqual(plain(a.aiActionsFor('Add a slide after this one: three reasons.', 'slide')), ['addSlide', 'suggestChart'], 'a new slide, not one more point');
  assert.deepEqual(plain(a.aiActionsFor('Ajoute une idée reçue de plus à la liste.', 'slide')), ['addPoint'], 'a belief (idée reçue) is not a request for ideas');
});

test('aiAnswerLines, aiWantsEvery, aiKeepsLength and aiAsksTiming', () => {
  assert.deepEqual(plain(a.aiAnswerLines('1. Safety: be careful. 2. Privacy: keep data. 3. Ethics: be fair.')), ['1. Safety: be careful.', '2. Privacy: keep data.', '3. Ethics: be fair.']);
  assert.deepEqual(plain(a.aiAnswerLines('First\nSecond')), ['First', 'Second']);
  assert.deepEqual(plain(a.aiAnswerLines('AI Basics: What is AI?, Risks: Common risks, Safe Practices: Best practices')), ['AI Basics: What is AI?', 'Risks: Common risks', 'Safe Practices: Best practices']);
  assert.ok(a.aiWantsEvery('Rewrite every text of this slide') && a.aiWantsEvery('Herschrijf elke tekst') && a.aiWantsEvery('Réécris chaque texte'));
  assert.ok(!a.aiWantsEvery('Rewrite this text'));
  assert.ok(a.aiKeepsLength('Keep each text as short as it is now') && a.aiKeepsLength('niet langer dan nu') && a.aiKeepsLength('aussi court qu’il l’est'));
  assert.ok(a.aiAsksTiming('Make a timing plan') && a.aiAsksTiming('Maak een tijdsplan') && a.aiAsksTiming('Prépare le minutage'));
});

test('aiCapLengths: every text of the answer schema gets a length cap (the browser\'s model has no token limit)', () => {
  const schema = a.aiCapLengths(a.aiAssistantSchema(['timeline'], ['rewrite', 'setNotes'], ['t0']));
  assert.equal(schema.properties.message.maxLength, 200);
  assert.equal(schema.properties.answer.maxLength, 1500);
  assert.equal(schema.properties.actions.items.properties.text.maxLength, 900);
  assert.equal(schema.properties.actions.items.properties.texts.items.maxLength, 300);
  assert.equal(schema.properties.actions.maxItems, 12);
});
