// Round 262, AI plain edit commands (fixer B, A1): rename a slide, change the theme, add a note, set a slide's time, in English, Dutch and French, without the model;
// requests that only wish for words ("rename the slide to something catchier") stay with the model. The browser flow is ui_flows part ai262b.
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
const SLIDES = Array.from({ length: 10 }, (unused, at) => ({ name: 's' + (at + 1), title: 'Topic ' + (at + 1) }));
const THEMES = [{ name: 'Dark', label: 'Dark' }, { name: 'Light', label: 'Light' }, { name: 'High contrast', label: 'High contrast' }, { name: 'Boardroom', label: 'Boardroom' }];
const edit = (request, current = 2) => plain(r.aiRoute(request, { slides: SLIDES, chosen: '', selection: false, current, themes: THEMES }));
const command = (request, current) => edit(request, current).command;

test('rename: en, nl, fr', () => {
  assert.deepEqual([command('Rename slide 3 to Pricing').kind, command('Rename slide 3 to Pricing').slide, command('Rename slide 3 to Pricing').text], ['rename', 3, 'Pricing']);
  assert.equal(command('retitle this slide to "Our plan."').text, 'Our plan');
  assert.equal(command('rename this slide to Key numbers', 4).slide, 4);
  assert.equal(command('Change the title of slide 5 to Roadmap 2027').text, 'Roadmap 2027');
  assert.equal(command('Hernoem dia 2 naar Prijzen').text, 'Prijzen');
  assert.equal(command('Verander de titel van dia 6 in Conclusie').slide, 6);
  assert.equal(command('Renomme la diapositive 3 en Tarifs').text, 'Tarifs');
  assert.equal(command('Change le titre de la diapositive 4 en Résumé').text, 'Résumé');
  assert.equal(edit('Rename slide 3 to Pricing').scope, 'deck');
  assert.deepEqual(edit('Rename slide 3 to Pricing').kinds, []);
});
test('rename: a missing slide is reported, a wish goes to the model', () => {
  assert.equal(edit('Rename slide 40 to Pricing').missing, true);
  for (const wish of ['rename the slide to something catchier', 'Rename slide 3 to a shorter one', 'rename this slide to something better', 'Hernoem dia 3 naar iets pakkenders', 'Renomme la diapositive 3 en quelque chose de plus clair', 'rename slide 3 to a title that sounds more confident']) {
    assert.equal(command(wish), null, wish);
  }
  assert.equal(command('What if I rename slide 3 to Pricing?'), null);
});
test('theme: names match, others go on', () => {
  assert.equal(command('Change the theme to Dark').theme, 'Dark');
  assert.equal(command('switch to the light theme').theme, 'Light');
  assert.equal(command('use the Boardroom theme').theme, 'Boardroom');
  assert.equal(command('Set theme to high contrast').theme, 'High contrast');
  assert.equal(command('Verander het thema naar Dark').theme, 'Dark');
  assert.equal(command('Wissel naar het thema Light').theme, 'Light');
  assert.equal(command('Passe au thème Boardroom').theme, 'Boardroom');
  assert.equal(command('Change le thème en Dark').theme, 'Dark');
  assert.equal(command('Change the theme to something calmer'), null);
  assert.equal(command('Change the theme to Neon'), null);
  assert.equal(command('Change the theme'), null);
});
test('note: the words after the colon', () => {
  assert.deepEqual([command('Add a note to slide 2: ask for questions').kind, command('Add a note to slide 2: ask for questions').slide, command('Add a note to slide 2: ask for questions').text], ['note', 2, 'ask for questions']);
  assert.equal(command('add a note to this slide: pause here', 5).slide, 5);
  assert.equal(command('Add a speaker note to slide 3 saying remember the demo').text, 'remember the demo');
  assert.equal(command('Voeg een notitie toe aan dia 4: vraag om vragen').text, 'vraag om vragen');
  assert.equal(command('Ajoute une note à la diapositive 2 : pause ici').text, 'pause ici');
  assert.equal(command('Add a note to slide 2'), null);
  assert.equal(command('Add a note to slide 2 about pricing'), null);
});
test('time: seconds and minutes', () => {
  assert.equal(command('Set the time of slide 3 to 90 seconds').seconds, 90);
  assert.equal(command('set the time of slide 4 to 2 minutes').seconds, 120);
  assert.equal(command('Change the duration of this slide to 45 s', 6).slide, 6);
  assert.equal(command('set slide 2 to 30 sec'), null);   // (the short form stays with the older time action)
  assert.equal(command('Zet de tijd van dia 3 op 90 seconden').seconds, 90);
  assert.equal(command('Stel de duur van dia 3 in op 2 minuten').seconds, 120);
  assert.equal(command('Mets la durée de la diapositive 3 à 2 minutes').seconds, 120);
  assert.equal(command('Set the time of slide 3 to 0 seconds'), null);
  assert.equal(command('Set the time of slide 3 to 9000 minutes'), null);
});
test('other requests are not stolen', () => {
  for (const request of ['Make the title shorter', 'Plan the times for 20 minutes', 'Add a note about pricing', 'Hide slide 3', 'Make a 10-minute version', 'Rewrite slide 3 to be punchier']) {
    const found = command(request);
    assert.ok(!found || !['rename', 'theme', 'note', 'time'].includes(found.kind), request);
  }
  assert.equal(command('Hide slide 3').kind, 'hide');
  assert.equal(command('Move slide 3 to the end').kind, 'move');
});
test('A3: fit verbs in French and Dutch', () => {
  for (const request of ['Adapte ma présentation à 15 minutes', 'Ajuste ma présentation à 15 minutes', 'Pas mijn talk aan naar 15 minuten', 'Pas mijn presentatie aan tot 15 minuten']) {
    const route = edit(request);
    assert.ok(route.version && route.version.fit === 900, request + ' ' + JSON.stringify(route.version));
  }
  assert.equal(edit('Ne pas changer ma présentation').version, null);
});

// Round 262 final fixes (gate G1, G3, G5, G6): requests that only describe a change stay with the model; quoted names and titles stay whole; Dutch and French theme names.
const NAMED = [{ name: 'intro', title: 'Intro' }, { name: 'go-to-market', title: 'Go to market' }, { name: 'plan', title: 'Plan: Q3' }];
const namedCommand = request => plain(r.aiRoute(request, { slides: NAMED, chosen: '', selection: false, current: 1, themes: THEMES })).command;
test('G1: a rename that describes the change goes to the model', () => {
  for (const request of ['Make the title of slide 2 a question', 'Make the title of slide 2 a bit shorter', 'Make the title of slide 2 in English', 'Change the title of slide 3 to be more catchy', 'Zet de titel van dia 2 in het Engels',
    'Mets le titre de la diapo 2 en anglais', 'Rename slide 3 in English', 'Rename slide 2 as a question', 'Change the title of slide 2 to sound more confident', 'Make the title of slide 4 into a question', 'Change the title of slide 2 to French',
    'Zet de titel van dia 2 naar een vraag', 'Verander de titel van dia 2 in het Nederlands', 'Change le titre de la diapo 2 en une question']) {
    assert.equal(command(request), null, request);
  }
});
test('G1: a rename that gives the words still works', () => {
  assert.equal(command('Rename slide 2 to Our results').text, 'Our results');
  assert.equal(command('Hernoem dia 2 naar Onze resultaten').text, 'Onze resultaten');
  assert.equal(command('Renomme la diapo 2 en Nos résultats').text, 'Nos résultats');
  assert.equal(command('Rename slide 2 to "A question"').text, 'A question');
  assert.equal(command('Rename slide 2 to "English"').text, 'English');
});
test('G6: a quoted title is taken as written, even when it starts like a wish', () => {
  assert.equal(command('Rename slide 3 to "More revenue"').text, 'More revenue');
  assert.equal(command('Rename slide 3 to More revenue'), null);
});
test('G5: a quoted slide name with "to" or a colon stays whole', () => {
  assert.equal(namedCommand('rename the slide called "Go to market" to Launch').slide, 2);
  assert.equal(namedCommand('Add a note to slide "Plan: Q3": ask for the budget').slide, 3);
});
test('G3: Dutch and French theme names', () => {
  assert.equal(command('Verander het thema naar Donker').theme, 'Dark');
  assert.equal(command('Passe au thème Sombre').theme, 'Dark');
  assert.equal(command('Wissel naar het thema Licht').theme, 'Light');
  assert.equal(command('Change le thème en Contraste élevé').theme, 'High contrast');
});
