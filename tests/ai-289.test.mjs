// Round 289, fixer B: Bigger text / Smaller text as instant commands (no model; English, Dutch and French), "make the font bigger" is no font refusal,
// and a request about the notes ("Shorten the notes of slide 3") routes to Notes only, never a rewrite of the slide's words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';

const ROUTE = ['AI_SLIDE_WORD', 'AI_LAYOUT_NOUNS', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_SLIDE_ITSELF', 'AI_CHART_NOUNS', 'AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS',
  'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'aiThanksSlideAsked', 'aiChapterEndPlace', 'AI_ORDINAL_WORDS', 'AI_SLIDE_NUMBER', 'AI_SLIDE_END', 'AI_KEY_NAMES', 'AI_ROUTE_KINDS',
  'aiSlideOfRequest', 'aiLayoutAsked', 'aiLayoutIn', 'aiFixLayoutTypos', 'aiLayoutWords', 'aiOneEdit', 'aiClosingAsked', 'aiAsksDelete', 'aiRoute', 'aiLostFacts',
  'aiRouteAction', 'aiRouteParts', 'aiRouteWith', 'aiRouteFixKey', 'aiRememberFix',
  'aiActionsFor', 'aiAsksNewSlide', 'aiChooseScope', 'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiTotalSeconds', 'aiAssistantSchema', 'aiNewSlidePlace', 'aiPlansTalk', 'aiShorterAsk',
  'AI_COURTESY', 'aiCourtesy', 'aiSlideRef', 'aiMoveWhere', 'aiMoveTarget', 'aiNewLayoutAsked', 'aiProofreadAsked', 'AI_COMMAND_VERBS', 'aiNumbersOf', 'aiSlideNumbers', 'aiCopiesAsked', 'aiNotThis', 'aiCommandAlias', 'aiPlainCommand', 'aiLiteralText', 'aiSecondsOf', 'aiEditCommand', 'aiTextSizeAsked',
  'AI_LANGUAGE_WORDS', 'aiLanguageIn', 'AI_REWRITE_WORDS', 'aiTranslateTarget', 'aiLiveKind', 'aiLiveRefuses', 'aiWritesText'];
const a = load(ROUTE, pageStub('en'));
const slides = Array.from({ length: 8 }, (unused, at) => ({ name: 's' + (at + 1), title: 'Topic ' + (at + 1) }));
const route = (text, selection) => plain(a.aiRoute(text, { slides, current: 2, chosen: '', selection: !!selection, themes: [{ name: 'dark', label: 'Dark' }] }));

test('aiTextSizeAsked: bigger and smaller text in English, Dutch and French', () => {
  const bigger = ['Make the font bigger', 'make the text bigger', 'Bigger text', 'Larger font', 'Increase the font size', 'Make the text a bit larger please', 'bigger',
    'Maak de tekst groter', 'Tekst groter', 'Grotere letters', 'Vergroot de tekst', 'groter', 'Maak het lettertype groter',
    'Rends le texte plus grand', 'Texte plus grand', 'Agrandis le texte', 'Police plus grande', 'plus grand', 'Augmente la taille du texte'];
  const smaller = ['Make the font smaller', 'Smaller text', 'Decrease the text size', 'Shrink the text', 'smaller',
    'Maak de tekst kleiner', 'Kleinere tekst', 'Verklein de tekst', 'kleiner', 'Rends le texte plus petit', 'Réduis le texte', 'plus petit', 'Texte plus petit'];
  for (const request of bigger) assert.deepEqual(plain(a.aiTextSizeAsked(request)), { up: true, slideWords: '' }, request);
  for (const request of smaller) assert.deepEqual(plain(a.aiTextSizeAsked(request)), { up: false, slideWords: '' }, request);
});
test('aiTextSizeAsked: a slide named before or after the size word', () => {
  assert.deepEqual(plain(a.aiTextSizeAsked('Make the text on slide 3 bigger')), { up: true, slideWords: 'slide 3' });
  assert.deepEqual(plain(a.aiTextSizeAsked('Make the text bigger on slide 5')), { up: true, slideWords: 'slide 5' });
  assert.deepEqual(plain(a.aiTextSizeAsked('Maak de tekst op dia 4 kleiner')), { up: false, slideWords: 'dia 4' });
  assert.deepEqual(plain(a.aiTextSizeAsked('Smaller text on this slide')), { up: false, slideWords: 'this slide' });
});
test('aiTextSizeAsked: no text size for other things made bigger, questions or wishes', () => {
  for (const request of ['Make the title bigger', 'Make the picture bigger', 'Is the text too small?', 'Make a bigger impact', 'Make the text shorter', 'Bigger is better for this slide'])   // (round 291: "Make it bigger", "Maak het groter", "Agrandis-le" are Bigger text now: tests/ai-291.test.mjs)
    assert.equal(a.aiTextSizeAsked(request), null, request);
});
test('route: Bigger text / Smaller text is an instant command (no model, no refusal), on the selection or the slide', () => {
  for (const [request, up] of [['Make the font bigger', true], ['Maak de tekst kleiner', false], ['Rends le texte plus grand', true], ['Smaller text', false]]) {
    const found = route(request);
    assert.equal(found.refusal, null, request);
    assert.deepEqual(found.kinds, [], request + ' never reaches the model');
    assert.equal(found.command.kind, 'textSize', request);
    assert.equal(found.command.up, up, request);
    assert.equal(found.command.slide, 2, request + ' works on the open slide');
    assert.equal(found.command.picked, false, request);
    assert.equal(a.aiLiveKind(found, request), 'instant', request);
    assert.equal(a.aiRouteAction(found), 'textSize');
  }
  const picked = route('Bigger text', true);
  assert.equal(picked.command.picked, true, 'with a text selected it works on that text');
  const named = route('Make the text on slide 5 bigger', true);
  assert.equal(named.command.slide, 5);
  assert.equal(named.command.picked, false, 'a slide named: the whole slide, never the selection');
  assert.ok(Math.abs(route('Smaller text').command.factor * 1.1 - 1) < 1e-9, 'smaller is the inverse of 10% bigger');
  assert.equal(route('Make the text on slide 99 bigger').missing, true, 'a slide the deck lacks is said');
});
test('aiNotThis: a font made bigger or smaller is no font refusal', () => {
  for (const request of ['Make the font bigger', 'Make the font smaller', 'Maak het lettertype groter', 'Rends la police plus grande']) assert.notEqual((a.aiNotThis(request) || {}).key, 'ai.notFont', request);
  assert.equal(a.aiNotThis('Change the font to Arial').key, 'ai.notFont');
});
test('route: a request about the notes is Notes only, never a rewrite of the slide', () => {
  for (const request of ['Shorten the notes of slide 3', 'Make the notes of slide 3 shorter', 'Maak de notities van dia 3 korter', 'Rends les notes de la diapositive 3 plus courtes', 'Rewrite the speaker notes', 'Make the notes friendlier']) {
    const found = route(request);
    assert.deepEqual(found.kinds, ['setNotes'], request);
    assert.equal(a.aiRouteAction(found), 'notes', request);
  }
  assert.equal(route('Shorten the notes of slide 3').slide, 3);
  for (const request of ['Shorten the title and the notes', 'Make the text shorter and write notes', 'Rewrite this slide to say we grew', 'Make the points shorter and add notes'])
    assert.ok(route(request).kinds.includes('rewrite'), request + ' still rewrites the slide');
});
test('route: a request for the slide AND its notes is not Notes only', () => {
  for (const request of ['Simplify slide 3, its notes too', 'Make slide 3 shorter, notes too', 'Shorten slide 3 as well as its notes', 'Shorten the slide, notes included', 'Shorten everything on slide 3 including the notes',
    'Shorten the heading of slide 3; update its notes', 'Raccourcis la diapo 3 avec ses notes', 'Korter maken: dia 3 plus notities'])
    assert.ok(route(request).kinds.includes('rewrite'), request + ' still rewrites the slide');
});
