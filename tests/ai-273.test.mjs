// Round 273 (fixer B): outlineWhenOf reads French/Dutch quarters (A1), the live "Understood as" and Ask share one route (A7), "what can you do" and "help" are answered at once (A8),
// and the plain commands stay exact (A9: "Zet het donkere thema aan", "make slide 2 hidden" are commands; "Zet de prijs op \u20ac12" and a rewrite of tone stay a rewrite).
// The browser flow is ui_flows part r273b (tests/ui_flows_r273b.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const NAMES = ['AI_SLIDE_WORD', 'AI_LAYOUT_NOUNS', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_SLIDE_ITSELF', 'AI_CHART_NOUNS', 'AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS',
  'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'aiThanksSlideAsked', 'aiChapterEndPlace', 'AI_ORDINAL_WORDS', 'AI_SLIDE_NUMBER', 'AI_SLIDE_END', 'AI_KEY_NAMES', 'AI_ROUTE_KINDS',
  'aiSlideOfRequest', 'aiLayoutAsked', 'aiLayoutIn', 'aiFixLayoutTypos', 'aiLayoutWords', 'aiOneEdit', 'aiClosingAsked', 'aiAsksDelete', 'aiRoute', 'aiLostFacts',
  'aiRouteAction', 'aiRouteParts', 'aiRouteWith', 'aiRouteFixKey', 'aiRememberFix',
  'aiActionsFor', 'aiAsksNewSlide', 'aiChooseScope', 'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiTotalSeconds', 'aiAssistantSchema', 'aiNewSlidePlace', 'aiPlansTalk', 'aiShorterAsk',
  'AI_COURTESY', 'aiCourtesy', 'aiSlideRef', 'aiMoveWhere', 'aiMoveTarget', 'aiNewLayoutAsked', 'aiProofreadAsked', 'AI_COMMAND_VERBS', 'aiNumbersOf', 'aiSlideNumbers', 'aiCopiesAsked', 'aiNotThis', 'aiCommandAlias', 'aiPlainCommand', 'aiLiteralText', 'aiSecondsOf', 'aiEditCommand', 'aiTextSizeAsked',
  'AI_LANGUAGE_WORDS', 'aiLanguageIn', 'AI_REWRITE_WORDS', 'aiTranslateTarget', 'aiLiveKind', 'aiLiveRefuses', 'aiCapabilityAsked', 'aiHowToAsked', 'aiNotThis', 'outlineWhenOf', 'aiMenuAsked'];
const r = load(NAMES);
const SLIDES = Array.from({ length: 10 }, (unused, at) => ({ name: 's' + (at + 1), title: 'Topic ' + (at + 1) }));
const THEMES = [{ name: 'Dark', label: 'Dark' }, { name: 'Light', label: 'Light' }];
const loaded = load([['routeFor', '17-editor-ai-understood.js']], { aiRoute: r.aiRoute, aiMenuAsked: r.aiMenuAsked, aiTranslateTarget: r.aiTranslateTarget, aiCapabilityAsked: r.aiCapabilityAsked, aiTalkShorterAsked: load(['aiTalkShorterAsked']).aiTalkShorterAsked, aiDraftsTalk: load(['AI_TALK_NUMBERS', 'aiDraftsTalk']).aiDraftsTalk, AI_LANGUAGE_ENGLISH: { fr: 'French', nl: 'Dutch', en: 'English' }, LANGUAGE_NAMES: {} });
const share = { fixedRoute: () => null };
const routeFor = (request, selection = false) => loaded.routeFor.call(share, request, { slides: SLIDES, current: 2, chosen: '', selection, themes: THEMES });

test('A1: a quarter or half year in French, Dutch and English starts a "When: what" point', () => {
  for (const [point, when] of [['T4 : Lancement', 'T4'], ['Q3 2025 Launch', 'Q3 2025'], ['kwartaal 2 Start', 'kwartaal 2'], ['trimestre 3 : Bilan', 'trimestre 3'], ['H1 Plan', 'H1'], ['semestre 2 Suite', 'semestre 2']]) {
    const found = r.outlineWhenOf(point);
    assert.ok(found, point);
    assert.equal(found.when, when, point);
  }
  assert.equal(r.outlineWhenOf('Tomorrow we ship'), null);
  assert.equal(r.outlineWhenOf('Take the Task list'), null);
});
test('A7: the live line and Ask read one route: a translation names its language, a capability question is instant', () => {
  for (const [request, language] of [['Translate this slide to French', 'French'], ['Vertaal deze dia naar het Nederlands', 'Dutch']]) {
    const found = routeFor(request);
    assert.equal(found.route.translate, language, request);
    assert.equal(r.aiLiveKind(found.route, request), 'model', request);
  }
  for (const request of ['what can you do?', 'help', 'wat kun je?', 'que peux-tu faire ?']) {
    const found = routeFor(request);
    assert.equal(found.route.capability, true, request);
    assert.equal(r.aiLiveKind(found.route, request), 'instant', request);
  }
  assert.equal(routeFor('Make the title shorter').route.capability, undefined);
});
test('A8: what can you do, help and ? are capability questions; real requests are not', () => {
  for (const request of ['what can you do?', 'What can you do', 'what can i ask you?', 'help', 'Help!', 'hulp', 'wat kun je?', 'wat kun je allemaal?', 'wat kan ik vragen', 'que peux-tu faire ?', 'Que peux-tu faire', 'aide', '?', 'what do you do']) assert.equal(r.aiCapabilityAsked(request), true, request);
  for (const request of ['what can you do about the title being too long', 'Make the title shorter', 'help me write a closing slide', 'Translate this to French', 'Wat kun je schrappen uit deze tekst', 'what can I cut from this slide?']) assert.equal(r.aiCapabilityAsked(request), false, request);
  for (const request of ['how do I add a chart?', 'How can I print this', 'hoe kan ik een dia verbergen?', 'comment faire une copie ?']) assert.equal(r.aiHowToAsked(request), true, request);
  for (const request of ['Make the title shorter', 'Add a slide about how we work', 'Translate to French']) assert.equal(r.aiHowToAsked(request), false, request);
});
test('A9: theme on and hidden are plain commands; look is a menu path; prices and tone stay a rewrite', () => {
  const command = request => plain(r.aiPlainCommand(request, SLIDES, 2, THEMES, {}));
  assert.deepEqual([command('Zet het donkere thema aan').kind, command('Zet het donkere thema aan').theme], ['theme', 'Dark']);
  assert.equal(command('turn on the dark theme').theme, 'Dark');
  assert.deepEqual([command('make slide 2 hidden').kind, command('make slide 2 hidden').slide], ['hide', 2]);
  assert.equal(command('Maak dia 3 verborgen').kind, 'hide');
  assert.equal(r.aiNotThis('make it look more modern').key, 'ai.notLook');
  assert.equal(r.aiNotThis('laat het er moderner uitzien').key, 'ai.notLook');
  for (const request of ['make it look like a timeline', 'make it look less crowded']) assert.ok(!(r.aiNotThis(request) || {}).key, request);   // (G1: a layout or a count of things, not a style)
  assert.equal(r.outlineWhenOf('T1 lymphocytes attack'), null);   // (G4: a bare T1 is no quarter)
  assert.ok(r.outlineWhenOf('T4 : lancer l\'app') && r.outlineWhenOf('Q4: launch'));
  for (const request of ['Zet de prijs op \u20ac12', 'Zet het thema aan', 'switch the dark theme off', 'Make the intro more modern in tone', 'Make it look at the price', 'Turn on the presenter mode', 'Make slide 2 shorter']) {
    assert.equal(command(request), null, request);
    assert.ok(!(r.aiNotThis(request) || {}).key || (r.aiNotThis(request).key !== 'ai.notLook'), request);
  }
  const selected = plain(r.aiRoute('Make the intro more modern in tone', { slides: SLIDES, chosen: '', selection: true, current: 2, themes: THEMES }));
  assert.equal(r.aiRouteAction(selected), 'rewrite');
  assert.ok(!selected.command);
  assert.equal(r.aiNotThis('Make the intro more modern in tone'), null);
});
