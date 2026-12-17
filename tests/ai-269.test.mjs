// Round 269, fixer B: requests the assistant cannot do by asking get the menu path at once (A3), writing requests with no selection reach the model (A2),
// plain commands said another way are commands (A4), and a short outline's language is read from a few words (A1).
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

test('A3: a font, size, colour, background, picture or animation asked for is refused with its menu path', () => {
  const table = [['Change the font to Arial', 'ai.notFont'], ['Verander het lettertype', 'ai.notFont'], ['Make the picture bigger', 'ai.notSize'], ['Maak de afbeelding groter', 'ai.notSize'], ['Rends l\'image plus grande', 'ai.notSize'],   // (round 291: "Make it bigger", "Maak het groter", "Agrandis-le" are Bigger text now: tests/ai-291.test.mjs)
   
    ['Make the background red', 'ai.notBackground'], ['Maak de achtergrond blauw', 'ai.notBackground'], ['Maak het blauw', 'ai.notColour'], ['Make the title red', 'ai.notColour'],
    ['Add a picture of a cat', 'ai.notPicture'], ['Voeg een afbeelding toe', 'ai.notPicture'], ['Add an animation', 'ai.notAnimation'], ['Voeg een animatie toe', 'ai.notAnimation'],
    ['Make me a sandwich', 'ai.notThat'], ['Turn off the lights', 'ai.notThat'], ['What time is it', 'ai.notThat'], ['Hoe laat is het', 'ai.notThat'], ['Order me a pizza', 'ai.notThat']];
  for (const [request, key] of table) for (const selection of [false, true]) {
    const found = route(request, selection);
    assert.equal(found.refusal && found.refusal.key, key, request);
    assert.deepEqual(found.kinds, [], request + ' never reaches the model');
    assert.equal(a.aiLiveKind(found, request), 'instant', request);
  }
});
test('A3: real writing requests are not refused', () => {
  for (const request of ['Make it shorter', 'Make a bigger impact', 'Add alt text to the picture', 'Add a point about colours', 'Change the colours to blue', 'Change the theme to Dark', 'Add a slide with a picture of the team', 'Make the title a question', 'Add a background story', 'Fix the typos', 'Is the font too small?']) {
    assert.equal(route(request).refusal, null, request);
  }
});
test('A3: a question mark needs a letter before it', () => {
  for (const request of ['???', '?', '!?']) assert.equal(a.aiWritesText(request), false, request);
  for (const request of ['Is this clear?', 'Est-ce clair ?', 'Is dit duidelijk?', 'Clear?']) assert.equal(a.aiWritesText(request), true, request);
});
test('A2: writing requests with no selection are writing', () => {
  for (const request of ['Replace "foo" with "bar"', 'Vervang "foo" door "bar"', 'Remplace "foo" par "bar"', 'Zet de prijs op €12,50', 'Draft an agenda', 'Crée un plan', 'Heb je tips', 'Une suggestion', 'More concrete', 'Concreter', 'Plus concret',
    'Remove the jargon', 'Haal het jargon eruit', 'Enlève le jargon', 'Benadruk het belangrijkste getal', 'Mets en avant le chiffre clé', 'Number the steps', 'Nummer de stappen', 'Numérote les étapes', 'Sort the list alphabetically', 'Sorteer de lijst alfabetisch', 'Explain this slide to a child', 'Leg dit uit aan een kind']) {
    assert.equal(a.aiWritesText(request), true, request);
  }
  for (const request of ['blablabla xyz', 'Export as PDF', 'Exporteer als PDF', 'verwijder alle dia’s']) assert.equal(a.aiWritesText(request), false, request);
});
test('A4: plain commands said another way run without the model', () => {
  const kinds = [['Maak dia 4 zichtbaar', 'goto'], ['Maak 3 kopieën van dia 2', 'duplicate'], ['Geef deze dia 2 minuten', 'time'], ['Make this slide 45 seconds', 'time'], ['Donne 90 secondes à cette diapositive', 'time'], ['Ga naar het begin', 'goto'], ['Mets cette diapositive à la fin', 'move']];
  for (const [request, kind] of kinds) { const found = route(request); assert.equal(found.command && found.command.kind, kind, request); assert.equal(a.aiLiveKind(found, request), 'instant', request); }
  assert.equal(route('Maak dia 4 zichtbaar').command.shows, true);
  assert.equal(route('Maak 3 kopieën van dia 2').command.times, 3);
  assert.equal(route('Geef deze dia 2 minuten').command.seconds, 120);
  assert.equal(route('Ga naar het begin').command.slide, 1);
  assert.equal(route('Set slide 3 to 45 seconds').command, null);
  assert.equal(route('Make the title visible').command, null);
});

const outline = load([['notesLanguageOf', '17-editor-outline-notes.js']], pageStub('en'));
test('A1: a short outline in Dutch or French is read from a few common words', () => {
  const read = text => outline.notesLanguageOf(text.split('\n').map(line => ({ title: line.replace(/^[#\-\s]+/, '') })).filter(slide => slide.title), 'en', '');
  assert.equal(read('# Hallo\n- Dit is een korte test'), 'nl');
  assert.equal(read('# Salut\n- Ceci est un court test'), 'fr');
  assert.equal(read('# Pitch deck\n- Probleem: het is te duur\n- Oplossing: een app\n- Markt: 2 miljard'), 'nl');
  assert.equal(read('# Planning 2025\n- De eerste fase start in maart\n- Het team groeit met drie mensen\n- De begroting is goedgekeurd'), 'nl');
  assert.equal(read('Welkom\nWaarom dit project?\nWat we doen\nHoe het werkt\nWat het kost\nVragen?'), 'nl');
  assert.equal(read('Eén product, één prijs, één team'), 'nl');   // (G4: één is Dutch, not French)
  assert.equal(read('Notre approche\nLes étapes\nRésultats et suite'), 'fr');
  assert.equal(read('# Welcome\n- We are a small team\n- Our goal is simple\n- The customer is happy'), 'en');
  assert.equal(read('Hello\nOk'), 'en');   // (too little to tell: the fallback)
});

test('G1/G2/G3/G5/G6: real requests that look like small talk or a menu item are not refused', () => {
  const real = ['Make me a slide about pricing', 'Make me a new closing slide', 'Maak me een dia over prijzen', 'Make me a summary of this slide', 'Make me a 5-minute version',
    'What is the time of slide 4', 'What is the time budget for this talk', 'What time does chapter 2 start', 'Hoe laat begint hoofdstuk 2',
    'Add background on our company history', 'Give more background about the project', 'Geef meer achtergrond over het project', 'Add notes about the screenshots',
    'Make the message more green', 'Change the font size of the title'];
  for (const request of real) for (const selection of [false, true]) assert.equal(route(request, selection).refusal, null, request);
  for (const request of ['Make me a sandwich', 'What time is it', 'Hoe laat is het', 'Turn off the lights', 'Make the background red']) assert.ok(route(request).refusal, request);
});
test('G7: a command said another way, and G4: een/één is Dutch', () => {
  assert.equal(a.aiCommandAlias('Make slide 4 visible again'), 'Toon slide 4');
  assert.equal(a.aiCommandAlias('Maak dia 4 weer zichtbaar'), 'Toon dia 4');
  assert.equal(a.aiCommandAlias('Make a copy of this slide'), 'Dupliceer this slide 1 keer');
});
