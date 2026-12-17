// Round 260 fixer B, AI routing without the model: a layout noun with "slide" ("Add a title slide", "Voeg een titeldia toe", "two column slide"), the panel's own "plan the times for N minutes", "Shorten the talk to N minutes" and "J'ai seulement N minutes", "Show all hidden slides",
// "Show this slide" (a hidden slide is shown again), "slide 3 and 4" as two slides, "Annuleer", and the move line with its destination.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ROUTE = ['AI_SLIDE_WORD', 'AI_LAYOUT_NOUNS', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_SLIDE_ITSELF', 'AI_CHART_NOUNS', 'AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS',
  'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'aiThanksSlideAsked', 'aiChapterEndPlace', 'AI_ORDINAL_WORDS', 'AI_SLIDE_NUMBER', 'AI_SLIDE_END', 'AI_KEY_NAMES', 'AI_ROUTE_KINDS',
  'aiSlideOfRequest', 'aiLayoutAsked', 'aiLayoutIn', 'aiFixLayoutTypos', 'aiLayoutWords', 'aiOneEdit', 'aiClosingAsked', 'aiAsksDelete', 'aiRoute', 'aiLostFacts',
  'aiRouteAction', 'aiRouteParts', 'aiRouteWith', 'aiRouteFixKey', 'aiRememberFix',
  'aiActionsFor', 'aiAsksNewSlide', 'aiChooseScope', 'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiTotalSeconds', 'aiAssistantSchema', 'aiNewSlidePlace', 'aiPlansTalk', 'aiShorterAsk',
  'AI_COURTESY', 'aiCourtesy', 'aiSlideRef', 'aiMoveWhere', 'aiMoveTarget', 'aiNewLayoutAsked', 'aiProofreadAsked', 'AI_COMMAND_VERBS', 'aiNumbersOf', 'aiCopiesAsked', 'aiNotThis', 'aiCommandAlias', 'aiPlainCommand', 'aiLiteralText', 'aiSecondsOf', 'aiEditCommand', 'aiTextSizeAsked',
  'aiGuardText', 'aiStripTags', 'aiNotesAreDirections', 'aiGuardProblems', 'aiSmallFix', 'aiValidateActions', 'AI_ORIGINAL_ONLY', 'aiScaleTimes', 'aiShorterPlan'];
const r = load(ROUTE);
const SLIDES = Array.from({ length: 12 }, (unused, at) => ({ name: 's' + (at + 1), title: 'Topic ' + (at + 1) }));
const routeOf = request => plain(r.aiRoute(request, { slides: SLIDES, chosen: '', selection: false, current: 2 }));

test('a layout noun with slide is a new slide of that layout (en, nl, fr)', () => {
  const table = [['Add a title slide', 'title'], ['Add a two column slide', 'two columns'], ['Add a three-column slide', 'three columns'], ['Voeg een titeldia toe', 'title'], ['Voeg een tijdlijndia toe', 'tijdlijn'], ['Ajoute une diapositive titre', 'title'], ['Ajoute une diapositive deux colonnes', 'two columns']];
  for (const [request, layout] of table) { const route = routeOf(request); assert.equal(route.command && route.command.kind, 'newLayout', request); assert.equal(route.command.layout, layout, request); }
  assert.equal(routeOf('Add a slide about pricing').command, null);
});
test('the panel hint "plan the times for N minutes" plans the talk, in three languages', () => {
  for (const request of ['plan the times for 10 minutes', 'Plan de tijd voor 10 minuten', 'Plan de tijden in 10 minuten', 'Planifie les temps pour 10 minutes']) assert.equal(routeOf(request).timing, 600, request);
  assert.equal(routeOf('plan the times for this slide').timing, 0);
});
test('shortening the talk to N minutes, and "I only have N minutes", make a talk version', () => {
  for (const request of ['Shorten the talk to 10 minutes', 'Verkort de talk tot 10 minuten', 'Raccourcis la présentation à 10 minutes', "J'ai seulement 10 minutes", "I've only 10 minutes"]) assert.deepEqual(routeOf(request).version, { fit: 600 }, request);
  assert.deepEqual(routeOf('Shorten the talk by 5 minutes').version, { by: 300 });
  assert.equal(routeOf('Shorten this slide to 10 seconds').version, null);
});
test('show all hidden slides, in three languages; Show this slide asks to show', () => {
  for (const request of ['Show all hidden slides', "Toon alle verborgen dia's", 'Montre toutes les diapositives masquées', 'Unhide all slides']) { const command = routeOf(request).command; assert.equal(command && command.kind, 'show', request); assert.equal(command.all, true, request); }
  const open = routeOf('Show this slide').command;
  assert.equal(open.kind, 'goto'); assert.equal(open.shows, true);
  assert.equal(routeOf('Go to slide 4').command.shows, undefined);
});
test('"slide 3 and 4" is two slides, "move slide 3 to 5" still a move', () => {
  assert.deepEqual(routeOf('Duplicate slide 3 and 4').command.slides, [3, 4]);
  assert.deepEqual(routeOf('Hide slide 3 and 4').command.slides, [3, 4]);
  const move = routeOf('Move slide 3 to 5').command;
  assert.equal(move.kind, 'move'); assert.deepEqual(move.where, { position: 5 });
});
test('Annuleer takes the last change back', () => {
  assert.equal(routeOf('Annuleer').command.kind, 'undo');
});
test('final fixes: a slide title is no title slide, French columns are no list, show-all words, Show me opens', () => {
  assert.equal(r.aiNewLayoutAsked('Add a slide title'), '');
  assert.equal(r.aiNewLayoutAsked('Add a slide with a title'), 'title');
  assert.equal(r.aiNewLayoutAsked('Add a title slide'), 'title');
  const fr = r.aiSlideOfRequest('Mets la diapositive 3 en 2 colonnes', SLIDES);
  assert.equal(fr.number, 3); assert.equal(fr.list, undefined);
  assert.deepEqual(Array.from(r.aiSlideOfRequest('Hide slides 3 and 4', SLIDES).list), [3, 4]);
  assert.equal(routeOf('Show me slide 3').command.shows, undefined);
  assert.equal(routeOf('Show all hidden slides').command.all, true);
});
