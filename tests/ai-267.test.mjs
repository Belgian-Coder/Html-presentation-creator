// Round 267, fixer B: a request nothing matches is no rewrite (A1), "Add a note:" needs no slide (A2), a talk from notes takes its language from the words (A7), notes with no blank line warn (A8).
// The browser flow is ui_flows part ai267b (tests/ui_flows_ai267b.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';

const OUTLINE_PART = '17-editor-outline-pictures.js';
const outline = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'dataParse', 'dataFormula', 'dataBody', 'dataNumber', 'dataDecimalMark', 'dataHasHeader', 'dataBlankCorner', 'tableMarkOf', 'tableRuleLine', 'tableCellsOf', 'tableOfCells', 'tableRunsOf', 'notesBulletOf', 'notesInCapitals', 'notesCalm', 'notesPrepass', 'outlineWhenOf', 'outlineLooseFigure', 'OUTLINE_COMPARE_WORDS', 'OUTLINE_COLUMN_HEADS', 'OUTLINE_THANKS', 'outlineAutoKind', 'outlineVary', 'notesStart', 'notesLanguageOf', 'outlineCrowdedPoints',
  ['parse', OUTLINE_PART], ['skipper', OUTLINE_PART], ['addLine', OUTLINE_PART], ['clean', OUTLINE_PART], ['numberOf', OUTLINE_PART], ['decide', OUTLINE_PART]], { ...pageStub('en'), MAX: 60, outlineSlides: { titleOf: slide => slide.title } });
const ROUTE = ['AI_SLIDE_WORD', 'AI_LAYOUT_NOUNS', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_SLIDE_ITSELF', 'AI_CHART_NOUNS', 'AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS',
  'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'aiThanksSlideAsked', 'aiChapterEndPlace', 'AI_ORDINAL_WORDS', 'AI_SLIDE_NUMBER', 'AI_SLIDE_END', 'AI_KEY_NAMES', 'AI_ROUTE_KINDS',
  'aiSlideOfRequest', 'aiLayoutAsked', 'aiLayoutIn', 'aiFixLayoutTypos', 'aiLayoutWords', 'aiOneEdit', 'aiClosingAsked', 'aiAsksDelete', 'aiRoute', 'aiLostFacts',
  'aiRouteAction', 'aiRouteParts', 'aiRouteWith', 'aiRouteFixKey', 'aiRememberFix',
  'aiActionsFor', 'aiAsksNewSlide', 'aiChooseScope', 'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiTotalSeconds', 'aiAssistantSchema', 'aiNewSlidePlace', 'aiPlansTalk', 'aiShorterAsk',
  'AI_COURTESY', 'aiCourtesy', 'aiSlideRef', 'aiMoveWhere', 'aiMoveTarget', 'aiNewLayoutAsked', 'aiProofreadAsked', 'AI_COMMAND_VERBS', 'aiNumbersOf', 'aiSlideNumbers', 'aiCopiesAsked', 'aiNotThis', 'aiCommandAlias', 'aiPlainCommand', 'aiLiteralText', 'aiSecondsOf', 'aiEditCommand', 'aiTextSizeAsked',
  'AI_LANGUAGE_WORDS', 'aiLanguageIn', 'AI_REWRITE_WORDS', 'aiTranslateTarget', 'aiLiveKind', 'aiLiveRefuses', 'aiWritesText'];
const asks = load(ROUTE, pageStub('en'));
const slides = Array.from({ length: 5 }, (unused, at) => ({ name: 's' + (at + 1), title: 'Topic ' + (at + 1) }));
const cmd = asks;

test('A1: no instant command and no writing words is not a request for words', () => {
  for (const request of ['blablabla xyz', 'Exporteer als PDF', 'verwijder alle dia’s', 'Export as PDF', 'zzz']) assert.equal(asks.aiWritesText(request), false, request);
});
test('A1: real writing requests still go to the model', () => {
  for (const request of ['Rewrite this', 'Make it shorter', 'Write speaker notes for this slide', 'Translate to Dutch', 'Proofread this slide', 'Maak dit korter', 'Corrige les fautes', 'Add a slide about pricing', 'How do I save?', 'Give me ideas for a title', 'Herschrijf de titel', 'Make this friendlier', 'Make the tone more formal', 'reword', 'paraphrase this', 'condense', 'trim this', 'tighten this up', 'More persuasive', 'bondiger', 'vereenvoudig', 'rédige une intro', 'conclusie toevoegen', 'in English please', 'en anglais', 'in het Frans aub', 'Is this ok?', 'what now', 'waarom dit', 'pourquoi pas', 'hoe werkt het']) assert.equal(asks.aiWritesText(request), true, request);
});
test('G4: a writing request with a colon is not a literal note', () => {
  assert.equal(cmd.aiEditCommand('Write speaker notes: short and friendly', slides, 2, []), null);
  assert.equal(plain(cmd.aiEditCommand('Add a note: say hello', slides, 2, [])).kind, 'note');
});
test('A2: Add a note with no slide named is for the open slide', () => {
  for (const request of ['Add a note: say hello', 'voeg een notitie toe: zeg hallo', 'ajoute une note: dis bonjour', 'Add a note to slide 3: say hello']) {
    const found = plain(cmd.aiEditCommand(request, slides, 2, []));
    assert.equal(found && found.kind, 'note', request);
  }
  assert.equal(plain(cmd.aiEditCommand('Add a note: say hello', slides, 2, [])).slide, 2);
  assert.equal(plain(cmd.aiEditCommand('Add a note to slide 3: hi', slides, 2, [])).slide, 3);
});
test('A7: the language of a talk from notes comes from its words', () => {
  const dutch = plain(outline.parse('# Onze aanpak\n## Waarom dit werkt\n- We hebben een plan voor het team\n- Het is niet moeilijk en we doen het samen\n- De klant is blij met deze aanpak')).slides;
  assert.equal(outline.notesLanguageOf(dutch, 'en'), 'nl');
  const french = plain(outline.parse('# Notre approche\n## Pourquoi cela marche\n- Nous avons un plan pour les clients\n- Il est simple et nous le faisons avec vous\n- Les clients sont contents de cette approche')).slides;
  assert.equal(outline.notesLanguageOf(french, 'en'), 'fr');
  const english = plain(outline.parse('# Our plan\n## Why this works\n- We have a plan for the team\n- It is not hard and we do it with you')).slides;
  assert.equal(outline.notesLanguageOf(english, 'nl'), 'en');
  assert.equal(outline.notesLanguageOf(plain(outline.parse('# Q3\n## 42%')).slides, 'fr'), 'fr');
});
test('G3: short French with je and te keeps the fallback, a chosen language is never overridden', () => {
  const short = plain(outline.parse('# Je te dis\n- Je te vois\n- Je te parle')).slides;
  assert.equal(outline.notesLanguageOf(short, 'en'), 'en');
  const dutch = plain(outline.parse('# Onze aanpak\n## Waarom dit werkt\n- We hebben een plan voor het team\n- Het is niet moeilijk en we doen het samen\n- De klant is blij met deze aanpak')).slides;
  assert.equal(outline.notesLanguageOf(dutch, 'en', 'fr'), 'fr');
});
test('A8: more than 8 points on one slide is a warning', () => {
  const many = plain(outline.parse('## Notes\n' + Array.from({ length: 17 }, (unused, at) => '- point ' + (at + 1)).join('\n'))).slides;
  assert.equal(outline.outlineCrowdedPoints(many), 17);
  assert.equal(outline.outlineCrowdedPoints(plain(outline.parse('## A\n- a\n- b\n## B\n- c')).slides), 0);
  assert.equal(outline.outlineCrowdedPoints([]), 0);
});
test('A8: a blank line between blocks of plain notes starts a new slide', () => {
  const run = text => plain(outline.parse(outline.notesPrepass(text.split('\n')).join('\n'))).slides;
  assert.ok(run('Intro\nline a\nline b\n\nPlan\nline c\nline d').length >= 2);
});
