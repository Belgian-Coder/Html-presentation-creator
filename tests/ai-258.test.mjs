// Round 258, AI plain commands and the live "Understood as": Undo, a swap of two slides, hide, show and duplicate of several slides or a slide twice,
// a slide moved to the front or back, an open by title or "go back to slide 2", all in English, Dutch and French and without the model; and aiLiveKind, the badge that says
// while typing whether a request is instant or needs the model (pure routing only). The browser flow is ui_flows part r258b (tests/ui_flows_r258b.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ROUTE = ['AI_SLIDE_WORD', 'AI_LAYOUT_NOUNS', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_SLIDE_ITSELF', 'AI_CHART_NOUNS', 'AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS',
  'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'aiThanksSlideAsked', 'aiChapterEndPlace', 'AI_ORDINAL_WORDS', 'AI_SLIDE_NUMBER', 'AI_SLIDE_END', 'AI_KEY_NAMES', 'AI_ROUTE_KINDS',
  'aiSlideOfRequest', 'aiLayoutAsked', 'aiLayoutIn', 'aiFixLayoutTypos', 'aiLayoutWords', 'aiOneEdit', 'aiClosingAsked', 'aiAsksDelete', 'aiRoute', 'aiLostFacts',
  'aiRouteAction', 'aiRouteParts', 'aiRouteWith', 'aiRouteFixKey', 'aiRememberFix',
  'aiActionsFor', 'aiAsksNewSlide', 'aiChooseScope', 'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiTotalSeconds', 'aiAssistantSchema', 'aiNewSlidePlace', 'aiPlansTalk', 'aiShorterAsk',
  'AI_COURTESY', 'aiCourtesy', 'aiSlideRef', 'aiMoveWhere', 'aiMoveTarget', 'aiNewLayoutAsked', 'aiProofreadAsked', 'AI_COMMAND_VERBS', 'aiNumbersOf', 'aiSlideNumbers', 'aiCopiesAsked', 'aiNotThis', 'aiCommandAlias', 'aiPlainCommand', 'aiLiteralText', 'aiSecondsOf', 'aiEditCommand', 'aiTextSizeAsked',
  'AI_LANGUAGE_WORDS', 'aiLanguageIn', 'AI_REWRITE_WORDS', 'aiTranslateTarget', 'aiLiveKind'];
const r = load(ROUTE);

/** A deck of 26 slides: slide 7 is "Pricing", slide 25 "Next steps", slide 26 "Thanks". */
const SLIDES = Array.from({ length: 26 }, (unused, at) => ({ name: 's' + (at + 1), title: at === 6 ? 'Pricing' : at === 24 ? 'Next steps' : at === 25 ? 'Thanks' : 'Topic ' + (at + 1) }));
const routeOf = request => plain(r.aiRoute(request, { slides: SLIDES, chosen: '', selection: false, current: 2 }));

/** request: expected { kind (the command), slide, slides, times, second, where, missing }. */
const TABLE = [
  // A1: Undo takes back the panel's last change
  ['undo', { kind: 'undo' }], ['Undo that', { kind: 'undo' }], ['Please undo the last change', { kind: 'undo' }], ['take that back', { kind: 'undo' }],
  ['Maak dat ongedaan', { kind: 'undo' }], ['ongedaan maken', { kind: 'undo' }], ['Annuler', { kind: 'undo' }], ['Annule ça', { kind: 'undo' }], ['Défais le dernier changement', { kind: 'undo' }],
  // A2: swap two slides
  ['Swap slide 2 and 3', { kind: 'swap', slide: 2, second: 3 }], ['Swap slides 2 and 3', { kind: 'swap', slide: 2, second: 3 }], ['Swap the last slide with slide 2', { kind: 'swap', slide: 26, second: 2 }],
  ['Wissel dia 2 en 3 om', { kind: 'swap', slide: 2, second: 3 }], ["Wissel dia's 2 en 3 om", { kind: 'swap', slide: 2, second: 3 }], ['Verwissel dia 4 met dia 9', { kind: 'swap', slide: 4, second: 9 }],
  ['Échange les diapositives 2 et 3', { kind: 'swap', slide: 2, second: 3 }], ['Inverse la diapositive 2 et la diapositive 5', { kind: 'swap', slide: 2, second: 5 }],
  ['Swap slide 2 and 40', { kind: 'swap', slide: 40, missing: true }],
  // A2: several slides at once (a range, or two slides)
  ['Hide slides 3 to 5', { kind: 'hide', slide: 3, slides: [3, 4, 5] }], ['Skip slides 3 through 5', { kind: 'hide', slides: [3, 4, 5] }], ['Hide slide 3 through 5', { kind: 'hide', slides: [3, 4, 5] }],
  ['Verberg dia 4 tot en met 6', { kind: 'hide', slides: [4, 5, 6] }], ["Verberg dia's 4 tot en met 6", { kind: 'hide', slides: [4, 5, 6] }], ["Sla dia's 4 tot en met 6 over", { kind: 'hide', slides: [4, 5, 6] }],
  ['Masque les diapositives 3 à 5', { kind: 'hide', slides: [3, 4, 5] }],
  ['Show slides 3 and 7 again', { kind: 'show', slides: [3, 7] }], ["Toon dia's 3 en 7 weer", { kind: 'show', slides: [3, 7] }], ['Unhide slides 3 to 5', { kind: 'show', slides: [3, 4, 5] }],
  ['Duplicate slides 2 and 3', { kind: 'duplicate', slides: [2, 3], times: 1 }], ["Dupliceer dia's 2 tot en met 4", { kind: 'duplicate', slides: [2, 3, 4] }],
  ['Hide slides 20 to 30', { kind: 'hide', slide: 27, missing: true }],
  // A2: a slide to the front or the back
  ['Zet dia 12 vooraan', { kind: 'move', slide: 12, where: { start: true } }], ['Zet dia 3 achteraan', { kind: 'move', slide: 3, where: { end: true } }], ['Verplaats dia 3 helemaal achteraan', { kind: 'move', slide: 3, where: { end: true } }],
  ['Move slide 5 to the front', { kind: 'move', slide: 5, where: { start: true } }], ['Move slide 5 to the back', { kind: 'move', slide: 5, where: { end: true } }],
  ['Mets la diapositive 4 en tête', { kind: 'move', slide: 4, where: { start: true } }], ['Mets la diapositive 4 en dernier', { kind: 'move', slide: 4, where: { end: true } }],
  // A2: open a slide by its title, or go back to one
  ['Go to the pricing slide', { kind: 'goto', slide: 7 }], ['Open the Pricing slide', { kind: 'goto', slide: 7 }], ['Ga naar de Pricing dia', { kind: 'goto', slide: 7 }], ['Va à la Pricing diapositive', { kind: 'goto', slide: 7 }],
  ['Go back to slide 2', { kind: 'goto', slide: 2 }], ['Ga terug naar dia 2', { kind: 'goto', slide: 2 }], ['Retourne à la diapositive 2', { kind: 'goto', slide: 2 }],
  // A2: a slide copied more than once
  ['Duplicate this slide twice', { kind: 'duplicate', slide: 2, times: 2 }], ['Duplicate slide 5 three times', { kind: 'duplicate', slide: 5, times: 3 }], ['Duplicate slide 5 3x', { kind: 'duplicate', slide: 5, times: 3 }],
  ['Dupliceer dia 2 tweemaal', { kind: 'duplicate', slide: 2, times: 2 }], ['Dupliceer dia 2 drie keer', { kind: 'duplicate', slide: 2, times: 3 }],
  ['Duplique la diapositive 2 deux fois', { kind: 'duplicate', slide: 2, times: 2 }],
  // still as before
  ['Duplicate slide 2', { kind: 'duplicate', slide: 2, times: 1 }], ['Move slide 3 to 5', { kind: 'move', slide: 3, where: { position: 5 } }], ['Go to slide 5', { kind: 'goto', slide: 5 }],
];
for (const [request, want] of TABLE) {
  test('route 258: ' + request, () => {
    const got = routeOf(request);
    assert.ok(got.command, 'a plain command, no model');
    assert.equal(got.command.kind, want.kind, 'kind');
    if ('slide' in want) assert.equal(got.command.slide, want.slide, 'slide');
    if ('slides' in want) assert.deepEqual(got.command.slides, want.slides, 'slides');
    if ('times' in want) assert.equal(got.command.times, want.times, 'times');
    if ('second' in want) assert.equal(got.command.second, want.second, 'second');
    if ('missing' in want) assert.equal(got.missing, want.missing, 'missing');
    if (want.where) assert.deepEqual(got.command.where, want.where, 'where');
    assert.deepEqual(got.kinds, [], 'the model is asked nothing');
  });
}

/** Requests that stay the model's, or an answer. */
for (const request of ['Undo the title shorter', 'How do I undo a change?', 'Swap the title and the subtitle', 'Duplicate slide 2 50 times', 'Hide slides 3 to 5 words', 'Go to the red slide', 'Make slide 3 through 5 shorter']) {
  test('no command 258: ' + request, () => assert.equal(routeOf(request).command, null));
}

test('a range of more than one slide is found with one slide word and through', () => {
  assert.deepEqual(plain(r.aiSlideOfRequest('Make slide 3 through 5 shorter', SLIDES).range), [3, 5]);
  assert.equal(r.aiSlideOfRequest('Move slide 3 to 5', SLIDES).range, undefined, '"to" can mean a place');
});

test('the slides of a command as words, and how many copies a duplicate asks for', () => {
  assert.equal(r.aiSlideNumbers([4]), 'slide 4'); assert.equal(r.aiSlideNumbers([3, 4, 5]), 'slides 3 to 5'); assert.equal(r.aiSlideNumbers([3, 7]), 'slides 3 and 7'); assert.equal(r.aiSlideNumbers([2, 3]), 'slides 2 and 3');
  assert.equal(r.aiCopiesAsked('slide 4 twice').times, 2); assert.equal(r.aiCopiesAsked('slide 4 twice').words, 'slide 4'); assert.equal(r.aiCopiesAsked('slide 4').times, 1); assert.equal(r.aiCopiesAsked('slide 4 11 times').times, 0);
});

/** The badge while typing: request, expected 'instant' or 'model' ('' for nothing typed). */
const LIVE = [
  ['', ''], ['   ', ''],
  ['undo', 'instant'], ['Hide slides 3 to 5', 'instant'], ['Verberg dia 4', 'instant'], ['Duplique la diapositive 2 deux fois', 'instant'], ['Go to the pricing slide', 'instant'], ['thanks!', 'instant'], ['bedankt', 'instant'],
  ['Make slide 5 a comparison', 'instant'], ['Add a timeline slide', 'instant'], ['Make this talk 10 minutes shorter', 'instant'], ['Make a 5-minute version of this talk', 'instant'], ['Plan a 15-minute talk', 'instant'], ['Delete slides 3 to 5', 'instant'],
  ['Make the title punchier', 'model'], ['Maak de titel korter', 'model'], ['Raccourcis le titre', 'model'], ['Proofread this slide', 'model'], ['Add a slide about pricing', 'model'], ['How do I delete a slide?', 'model'], ['Translate this slide to French', 'model'],
];
for (const [request, want] of LIVE) test('live badge: "' + request + '"', () => {
  const route = r.aiRoute(request, { slides: SLIDES, chosen: '', selection: false, current: 2 });
  assert.equal(r.aiLiveKind(route, request), want);
});
