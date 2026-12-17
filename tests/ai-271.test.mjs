// Round 271, fixer B: "Add a slide about pricing" with a text selected asks for a slide (A3), "Maak ongedaan" is undo (A4), "Gebruik het donkere thema" is a theme (A5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';

const NAMES = ['AI_SLIDE_WORD', 'AI_LAYOUT_NOUNS', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_SLIDE_ITSELF', 'AI_CHART_NOUNS', 'AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS',
  'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'aiThanksSlideAsked', 'aiChapterEndPlace', 'AI_ORDINAL_WORDS', 'AI_SLIDE_NUMBER', 'AI_SLIDE_END', 'AI_KEY_NAMES', 'AI_ROUTE_KINDS',
  'aiSlideOfRequest', 'aiLayoutAsked', 'aiLayoutIn', 'aiFixLayoutTypos', 'aiLayoutWords', 'aiOneEdit', 'aiClosingAsked', 'aiAsksDelete', 'aiRoute', 'aiLostFacts',
  'aiRouteAction', 'aiRouteParts', 'aiRouteWith', 'aiRouteFixKey', 'aiRememberFix',
  'aiActionsFor', 'aiAsksNewSlide', 'aiChooseScope', 'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiTotalSeconds', 'aiAssistantSchema', 'aiNewSlidePlace', 'aiPlansTalk', 'aiShorterAsk',
  'AI_COURTESY', 'aiCourtesy', 'aiSlideRef', 'aiMoveWhere', 'aiMoveTarget', 'aiNewLayoutAsked', 'aiProofreadAsked', 'AI_COMMAND_VERBS', 'aiNumbersOf', 'aiSlideNumbers', 'aiCopiesAsked', 'aiNotThis', 'aiCommandAlias', 'aiPlainCommand', 'aiLiteralText',
  'AI_LANGUAGE_WORDS', 'aiLanguageIn', 'AI_REWRITE_WORDS', 'aiTranslateTarget', 'aiLiveKind', 'aiLiveRefuses', 'aiWritesText', 'aiEditCommand', 'aiTextSizeAsked', 'aiSecondsOf'];
const a = load(NAMES, pageStub('en'));
const slides = Array.from({ length: 8 }, (unused, at) => ({ name: 's' + (at + 1), title: 'Topic ' + (at + 1) }));
const route = (text, selection) => plain(a.aiRoute(text, { slides, current: 2, chosen: '', selection: !!selection, themes: [{ name: 'dark', label: 'Dark' }, { name: 'light', label: 'Light' }] }));
const kind = request => { const found = route(request, false).command; return found && found.kind; };

test('A3: a new slide is asked for even with a text selected', () => {
  for (const request of ['Add a slide about pricing', 'Make me a new closing slide', 'Voeg een dia over prijzen toe', 'Ajoute une diapositive sur les prix']) {
    for (const selection of [false, true]) assert.ok(route(request, selection).kinds.includes('addSlide'), request + ' ' + selection);
  }
  for (const request of ['Make it shorter', 'Rewrite this slide', 'Add a point about pricing', 'Maak het korter']) assert.ok(!route(request, true).kinds.includes('addSlide'), request);
});
test('G4: a request that points at the selected text keeps the selection scope', () => {
  for (const request of ['Make this a new slide title', 'Move this text to a new slide', 'Zet deze tekst op een nieuwe dia']) assert.equal(route(request, true).scope, 'selection', request);
  assert.equal(route('Add a slide about pricing', true).scope, 'slide');
});
test('A4: undo said in Dutch and French is a command, a content edit is not', () => {
  for (const request of ['Maak ongedaan', 'Maak dat ongedaan', 'Annule ça', 'Défais', 'Undo', 'Annuleer']) assert.equal(kind(request), 'undo', request);
  for (const request of ['Maak de titel korter', 'Maak de titel ongedaan zwaarder', 'Make the title bigger', 'Maak het ongedaan lijkend op een vraag']) assert.notEqual(kind(request), 'undo', request);
});
test('A5: a theme asked for with the verb gebruik, not content requests', () => {
  for (const request of ['Gebruik het donkere thema', 'Gebruik het lichte thema', 'Use the dark theme', 'Utilise le thème sombre', 'Gebruik het thema Donker']) assert.equal(kind(request), 'theme', request);
  for (const request of ['Gebruik kortere zinnen', 'Gebruik meer voorbeelden', 'Gebruik een vriendelijker toon', 'Utilise des phrases plus courtes', 'Use shorter sentences']) assert.notEqual(kind(request), 'theme', request);
});
