// Round 253, AI / copies / skill: the request routing table (target slide, layout change, scope, kinds of action, schema) in English, Dutch and French,
// the facts a rewrite must keep, the notes of one slide, and the receipt's private list (the browser flow is ui_flows part ai253, tests/ui_flows_ai253.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, englishUi, readRepo } from './helpers.mjs';

const route = load(['AI_SLIDE_WORD', 'AI_LAYOUT_NOUNS', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_SLIDE_ITSELF', 'AI_CHART_NOUNS', 'AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS',
  'aiSlideOfRequest', 'aiLayoutAsked', 'aiClosingAsked', 'aiRoute', 'aiLostFacts', 'aiNotesWords', 'aiNotesPrompt', 'aiActionsFor', 'aiAsksNewSlide', 'aiChooseScope',
  'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiTotalSeconds', 'aiAssistantSchema', 'aiNewSlidePlace',
  'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'AI_ORDINAL_WORDS', 'AI_SLIDE_NUMBER', 'AI_SLIDE_END', 'AI_KEY_NAMES', 'aiLayoutIn', 'aiFixLayoutTypos', 'aiLayoutWords', 'aiOneEdit', 'aiAsksDelete', 'aiThanksSlideAsked', 'aiChapterEndPlace', 'aiCourtesy', 'AI_COURTESY', 'aiNumbersOf', 'aiCopiesAsked', 'aiNotThis', 'aiCommandAlias', 'aiPlainCommand', 'aiLiteralText', 'aiSecondsOf', 'aiEditCommand', 'aiTextSizeAsked', 'aiSlideRef', 'aiMoveWhere', 'AI_COMMAND_VERBS', 'aiNewLayoutAsked', 'aiProofreadAsked', 'aiPlansTalk', 'aiShorterAsk', 'aiRouteAction']);   // (round 254: the helpers these use now)

/** A deck of 26 slides; slide 7 is "Pricing". */
const SLIDES = Array.from({ length: 26 }, (unused, at) => ({ name: 's' + (at + 1), title: at === 6 ? 'Pricing' : 'Topic ' + (at + 1) }));

/** The table: request, expected { slide (0: the current one), missing, layout, scope, kinds (exactly), has (kinds it must hold), not (kinds it must not hold), notesEvery, closing }, info. */
const TABLE = [
  // A1: a slide named by its number or title, and a change of layout
  ['Make slide 4 into a comparison', { slide: 4, layout: 'comparison', kinds: [] }],
  ['Maak van dia 4 een vergelijking', { slide: 4, layout: 'vergelijking', kinds: [] }],
  ['Transforme la diapositive 4 en comparaison', { slide: 4, layout: 'comparaison', kinds: [] }],
  ['Turn slide 12 into a timeline', { slide: 12, layout: 'timeline', kinds: [] }],
  ['Maak er een tijdlijn van', { slide: 0, layout: 'tijdlijn', kinds: [] }],
  ['Fais de la diapositive 3 une frise chronologique', { slide: 3, layout: 'frise chronologique', kinds: [] }],
  ['Change the layout of slide 5 to cards', { slide: 5, layout: 'cards', kinds: [] }],
  ['Zet dia 9 om in een tijdlijn', { slide: 9, layout: 'tijdlijn', kinds: [] }],
  ['Mets la diapo 2 en tableau', { slide: 2, layout: 'tableau', kinds: [] }],
  ['Make slide 40 into a comparison', { slide: 0, missing: true, layout: 'comparison', kinds: [] }],
  ['Make the title of slide 4 shorter', { slide: 4, layout: '', kinds: ['rewrite'] }],
  ['Maak de titel van dia 4 korter', { slide: 4, layout: '', kinds: ['rewrite'] }],
  ['Rends le titre de la diapositive 4 plus court', { slide: 4, layout: '', kinds: ['rewrite'] }],
  ['Make the slide called Pricing punchier', { slide: 7, layout: '', kinds: ['rewrite'] }],
  ['Maak de dia met de titel "Pricing" krachtiger', { slide: 7, layout: '', kinds: ['rewrite'] }],
  ['Rends la diapositive intitulée « Pricing » plus claire', { slide: 7, layout: '', kinds: ['rewrite'] }],
  ['Make the slide called Unknown clearer', { slide: 0, missing: true, kinds: ['rewrite'] }],
  ['Write notes for slide 4', { slide: 4, scope: 'slide', kinds: ['setNotes'], notesEvery: false }],
  ['Schrijf notities voor dia 4', { slide: 4, scope: 'slide', kinds: ['setNotes'], notesEvery: false }],
  ['Écris des notes pour la diapositive 4', { slide: 4, scope: 'slide', kinds: ['setNotes'], notesEvery: false }],
  ['Split slide 6 into two slides', { slide: 6, has: ['splitSlide'], not: ['addSlide'] }],
  ['Set slide 3 to 45 seconds', { slide: 3, layout: '', has: ['setTime'] }],
  ['Make this slide clearer', { slide: 0, layout: '', scope: 'slide', kinds: ['rewrite'] }],
  ['Make it shorter', { slide: 0, scope: 'selection', kinds: ['rewrite'] }, { selection: true }],
  ['Make the title of slide 4 shorter', { slide: 4, scope: 'slide', kinds: ['rewrite'] }, { selection: true }],
  ['How do I make slide 4 into a timeline?', { slide: 0, layout: '', kinds: [] }],
  ['Hoe maak ik van dia 4 een tijdlijn?', { slide: 0, layout: '', kinds: [] }],
  ['Add a slide after slide 3 about pricing', { slide: 0, layout: '', has: ['addSlide'] }],
  // round 253 review: a duration after "this slide" is no slide number; a change of layout is of the slide itself, and a chart of numbers is suggestChart's
  ['Make this slide 10 seconds shorter', { slide: 0, missing: false, layout: '' }],
  ['Make this slide 2 minutes', { slide: 0, missing: false, layout: '' }],
  ['Give this slide 45 seconds', { slide: 0, missing: false, layout: '' }],
  ['Geef deze dia 90 seconden', { slide: 0, missing: false, layout: '' }],
  ['Donne 30 secondes à cette diapositive', { slide: 0, missing: false, layout: '' }],
  ['Make slide 10 seconds shorter', { slide: 0, missing: false }],
  ['Make slide 2 2x faster', { slide: 2, missing: false }],
  ['Geef dia 3 90 seconden', { slide: 3, missing: false }],
  ['Make this into a timeline', { slide: 0, layout: 'timeline', kinds: [] }],
  ['Turn this slide into a quote', { slide: 0, layout: 'quote', kinds: [] }],
  ['Maak van deze dia een tijdlijn', { slide: 0, layout: 'tijdlijn', kinds: [] }],
  ['Transforme cette diapositive en comparaison', { slide: 0, layout: 'comparaison', kinds: [] }],
  ['Turn these numbers into a chart', { layout: '', has: ['suggestChart'] }],
  ['Maak van deze cijfers een grafiek', { layout: '', has: ['suggestChart'] }],
  ['Transforme ces chiffres en graphique', { layout: '', has: ['suggestChart'] }],
  ['Turn slide 4 into a chart', { slide: 4, layout: '', has: ['suggestChart'] }],
  ['Change the layout of slide 4 to a chart', { slide: 4, layout: 'chart', kinds: [] }],
  ['Change the second point to a quote', { layout: '' }],
  ['Change the title to the team', { layout: '' }],
  ['Verander de titel in het team', { layout: '' }],
  // A2 and the feature: notes for every slide
  ['Write speaker notes for every slide', { slide: 0, scope: 'deck', kinds: ['setNotes'], notesEvery: true }],
  ['Add notes to every slide', { scope: 'deck', kinds: ['setNotes'], notesEvery: true }],
  ['Add speaker notes to all slides', { scope: 'deck', kinds: ['setNotes'], notesEvery: true }],
  ['Schrijf sprekersnotities voor elke dia', { scope: 'deck', kinds: ['setNotes'], notesEvery: true }],
  ["Voeg notities toe aan alle dia's", { scope: 'deck', kinds: ['setNotes'], notesEvery: true }],
  ['Ajoute des notes à chaque diapositive', { scope: 'deck', kinds: ['setNotes'], notesEvery: true }],
  ['Écris les notes de l’orateur pour toutes les diapositives', { scope: 'deck', kinds: ['setNotes'], notesEvery: true }],
  ['Write notes for this slide', { scope: 'slide', kinds: ['setNotes'], notesEvery: false }],
  // A3: the tone is a rewrite, not a click
  ['Maak de toon formeler', { kinds: ['rewrite'] }],
  ['Maak de toon van deze dia formeler', { kinds: ['rewrite'] }],
  ['Make the tone more formal', { kinds: ['rewrite'] }],
  ['Make it more formal', { kinds: ['rewrite'] }],
  ['Rends le ton plus formel', { kinds: ['rewrite'] }],
  ['Schrijf dit formeler', { kinds: ['rewrite'] }],
  ['Toon punt 2 bij klik 1', { has: ['setClick'], not: ['rewrite'] }],
  ['Show point 2 on click 1', { has: ['setClick'] }],
  // A4 and A5: a closing slide is a new slide, never a point
  ['Voeg een slotdia toe met een oproep tot actie', { has: ['addSlide'], not: ['addPoint'], closing: true }],
  ['Voeg een afsluitdia toe', { has: ['addSlide'], not: ['addPoint'], closing: true }],
  ['Add a closing slide with a call to action', { has: ['addSlide'], not: ['addPoint'], closing: true }],
  ['Ajoute une diapositive de conclusion avec un appel à l’action', { has: ['addSlide'], not: ['addPoint'], closing: true }],
  ["Voeg twee tussendia's toe", { has: ['addSlide'], not: ['addPoint'], closing: false }],
  ['Voeg een titeldia over prijzen toe', { has: ['addSlide'], not: ['addPoint'] }],   // (round 260: "Voeg een titeldia toe" alone is a plain command of a layout, tests/ai-260.test.mjs)
  ['Add a point about pricing', { kinds: ['addPoint'] }],
  ['Voeg een punt toe over prijzen', { kinds: ['addPoint'] }],
  ['Add a slide about pricing', { has: ['addSlide'], closing: false }],
];

for (const [request, want, info] of TABLE) {
  test('route: ' + request, () => {
    const got = plain(route.aiRoute(request, Object.assign({ slides: SLIDES, chosen: '', selection: false }, info || {})));
    if ('slide' in want) assert.equal(got.slide, want.slide, 'target slide');
    assert.equal(got.missing, !!want.missing, 'missing');
    if ('layout' in want) assert.equal(got.layout, want.layout, 'layout');
    if ('scope' in want) assert.equal(got.scope, want.scope, 'scope');
    if (want.kinds) assert.deepEqual(got.kinds, want.kinds, 'kinds');
    (want.has || []).forEach(kind => assert.ok(got.kinds.includes(kind), 'has ' + kind + ': ' + got.kinds));
    (want.not || []).forEach(kind => assert.ok(!got.kinds.includes(kind), 'not ' + kind + ': ' + got.kinds));
    if ('notesEvery' in want) assert.equal(got.notesEvery, want.notesEvery, 'notes for every slide');
    if ('closing' in want) assert.equal(got.closing, want.closing, 'closing slide');
    if (got.kinds.length) {   // (the schema allows exactly the kinds of the route)
      const schema = route.aiAssistantSchema([], got.kinds, ['t0', 't1']);
      assert.deepEqual(plain(schema.properties.actions.items.properties.type.enum), got.kinds);
    }
  });
}

test('A1: the slide named in a request, by number or by title; a place of a new slide is no target', () => {
  assert.deepEqual(plain(route.aiSlideOfRequest('Make slide 4 into a comparison', SLIDES)), { number: 4, missing: false });
  assert.deepEqual(plain(route.aiSlideOfRequest('Make slide 27 clearer', SLIDES)), { number: 27, missing: true });
  assert.equal(route.aiSlideOfRequest('Add a slide after slide 3', SLIDES), null);
  assert.equal(route.aiSlideOfRequest('Make this slide clearer', SLIDES), null);
  assert.equal(route.aiSlideOfRequest('30 seconds per slide', SLIDES), null);
  assert.deepEqual(plain(route.aiSlideOfRequest('Make the slide called "pricing" clearer', SLIDES)), { number: 7, missing: false }, 'the title, whatever its case');
  assert.equal(route.aiLayoutAsked('Make the title shorter'), '');
  assert.equal(route.aiLayoutAsked('Mets ce titre en anglais'), '', 'a language is no layout');
  assert.equal(route.aiLayoutAsked('Make slide 4 into two slides'), '', 'two slides is a split');
});

test('A6: a rewrite that drops a key, "press X" or a number lost a fact', () => {
  assert.deepEqual(plain(route.aiLostFacts('And a timer: press P.', 'Timer functionality', [])), ['P']);
  assert.deepEqual(plain(route.aiLostFacts('Press Ctrl+S to save', 'Save with Ctrl+S', ['Ctrl', 'S'])), []);
  assert.deepEqual(plain(route.aiLostFacts('Press Ctrl+S to save', 'Save your work', ['Ctrl', 'S'])), ['Ctrl', 'S']);
  assert.deepEqual(plain(route.aiLostFacts('Druk op B voor zwart', 'Een zwart scherm', [])), ['B']);
  assert.deepEqual(plain(route.aiLostFacts('Appuyez sur F pour le plein écran', 'Plein écran', [])), ['F']);
  assert.deepEqual(plain(route.aiLostFacts('We grew by 40% in 2024', 'We grew a lot', [])), ['40', '2024']);
  assert.deepEqual(plain(route.aiLostFacts('We grew by 40% in 2024', 'Growth of 40% in 2024', [])), []);
});

test('feature: notes for one slide ask for about 130 words a minute of its planned time, with the deck outline', () => {
  assert.equal(route.aiNotesWords(60), 130);
  assert.equal(route.aiNotesWords(0), 60);
  assert.equal(route.aiNotesWords(5), 40);
  assert.equal(route.aiNotesWords(600), 180);
  const prompt = route.aiNotesPrompt({ number: 7, count: 26, name: 's7', title: 'Pricing', texts: ['Three plans', 'Free to start'], seconds: 30 }, 'The deck:\n1. s1: Topic 1', 'Write notes for every slide', 'Dutch');
  assert.match(prompt, /^The deck:/);
  assert.match(prompt, /Slide 7 of 26 "s7", title "Pricing", planned time 30 s/);
  assert.match(prompt, /- Three plans\n- Free to start/);
  assert.match(prompt, /about 65 words, in Dutch/);
});

test('A11: the row summary says "Result: changed 5 of 5 words", not "Came back"', () => {
  const texts = readRepo('src/data/ui-texts.html');
  assert.ok(!/Came back/.test(texts), 'no "Came back" in the interface');
  assert.equal(englishUi('ai.sumGot'), 'Result:');
  assert.equal(englishUi('ai.gotChanged', { changed: 5, from: 5 }), 'changed 5 of 5 words');
});

test('A7: a share card lists only the private things the deck holds', () => {
  const { shareHolds } = load(['isEmptyData', 'shareHolds']);
  const doc = (selectors, tables, values = {}) => ({ querySelector: selector => (selectors.includes(selector) ? {} : null), querySelectorAll: selector => (selectors.includes(selector) ? [{ getAttribute: name => (name in values ? values[name] : 'x') }] : []), getElementById: id => (id === 'deckTables' ? { textContent: tables } : null) });
  const deck = doc(['.speaker-notes', '[data-cues]', '[data-transcripts]'], '\n{}\n', { 'data-transcripts': '[]' });
  assert.equal(shareHolds(deck, '.speaker-notes'), true);
  assert.equal(shareHolds(deck, 'data-cues'), true);
  assert.equal(shareHolds(deck, 'data-rehearsal-audio'), false, 'no recordings in this deck: not listed');
  assert.equal(shareHolds(deck, 'data-transcripts'), false, 'an empty list of transcripts holds none');
  assert.equal(shareHolds(doc(['[data-transcripts]'], '', { 'data-transcripts': '[{"id":"t"}]' }), 'data-transcripts'), true);
  assert.equal(shareHolds(deck, 'deckTables'), false, 'an empty tables block holds nothing');
  assert.equal(shareHolds(doc([], '{"t": {}}'), 'deckTables'), true);
  assert.equal(shareHolds(null, 'data-cues'), true, 'no deck to look at: listed');
});
