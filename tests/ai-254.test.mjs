// Round 254, AI / copies / skill: the request routing table grown with the requests the round 254 probe got wrong (a change of layout without "into", the last
// and first slide, closing slides at the end, slide numbers as "#4", "4th", "four", ranges, a slide to delete, typos) in English, Dutch and French; the facts a
// rewrite keeps; notes that are the speaker's own words; and the "Understood as" chips (the browser flow is ui_flows part ai254, tests/ui_flows_ai254.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const route = load(['AI_SLIDE_WORD', 'AI_LAYOUT_NOUNS', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_SLIDE_ITSELF', 'AI_CHART_NOUNS', 'AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS',
  'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'aiThanksSlideAsked', 'aiChapterEndPlace', 'AI_ORDINAL_WORDS', 'AI_SLIDE_NUMBER', 'AI_SLIDE_END', 'AI_KEY_NAMES', 'AI_ROUTE_KINDS',
  'aiSlideOfRequest', 'aiLayoutAsked', 'aiLayoutIn', 'aiFixLayoutTypos', 'aiLayoutWords', 'aiOneEdit', 'aiClosingAsked', 'aiAsksDelete', 'aiRoute', 'aiLostFacts', 'aiNotesWords', 'aiNotesPrompt', 'aiGuardText', 'aiStripTags', 'aiGuardProblems', 'aiSmallFix',
  'aiRouteAction', 'aiRouteParts', 'aiRouteWith', 'aiRouteFixKey', 'aiRememberFix',
  'aiActionsFor', 'aiAsksNewSlide', 'aiChooseScope', 'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiTotalSeconds', 'aiAssistantSchema', 'aiNewSlidePlace', 'aiCourtesy', 'AI_COURTESY', 'aiNumbersOf', 'aiCopiesAsked', 'aiNotThis', 'aiCommandAlias', 'aiPlainCommand', 'aiLiteralText', 'aiSecondsOf', 'aiEditCommand', 'aiTextSizeAsked', 'aiSlideRef', 'aiMoveWhere', 'AI_COMMAND_VERBS', 'aiNewLayoutAsked', 'aiProofreadAsked', 'aiPlansTalk', 'aiShorterAsk', 'aiNotesAreDirections']);

/** A deck of 26 slides: slide 7 is "Pricing", slide 25 "Next steps", slide 26 "Thanks". */
const SLIDES = Array.from({ length: 26 }, (unused, at) => ({ name: 's' + (at + 1), title: at === 6 ? 'Pricing' : at === 24 ? 'Next steps' : at === 25 ? 'Thanks' : 'Topic ' + (at + 1) }));
/** The same deck with two backup slides after it (28 slides; the talk ends at slide 26). */
const WITH_BACKUP = SLIDES.concat([{ name: 'b1', title: 'Backup 1', backup: true }, { name: 'b2', title: 'Backup 2', backup: true }]);

/** The table: request, expected { slide (0: the current one), missing, range, layout, scope, kinds (exactly), has, not, notesEvery, closing, remove, place ('end', 'none' or the number it comes after) }, info. */
const TABLE = [
  // A1: "make <slide> a <layout>" without "into", a slide named by its title, an article left out before a number word
  ['Make slide 5 a comparison', { slide: 5, layout: 'comparison', kinds: [] }],
  ['Can you make slide 5 a comparison', { slide: 5, layout: 'comparison', kinds: [] }],
  ['Could you make slide 5 a comparison?', { slide: 5, layout: 'comparison', kinds: [] }],
  ['Slide 8: make it a timeline', { slide: 8, layout: 'timeline', kinds: [] }],
  ['Make the slide called Next steps a checklist', { slide: 25, layout: 'checklist', kinds: [] }],
  ['Turn the slide titled Pricing into a table', { slide: 7, layout: 'table', kinds: [] }],
  ['Maak van dia 4 twee kolommen', { slide: 4, layout: 'twee kolommen', kinds: [] }],
  ['Make slide 4 two columns', { slide: 4, layout: 'two columns', kinds: [] }],
  ['Maak dia 6 een tijdlijn', { slide: 6, layout: 'tijdlijn', kinds: [] }],
  ['Fais de la diapositive 5 une comparaison', { slide: 5, layout: 'comparaison', kinds: [] }],
  ['Make slide #5 a timeline', { slide: 5, layout: 'timeline', kinds: [] }],
  ['make slide5 a timeline', { slide: 5, layout: 'timeline', kinds: [] }],
  ['Make slide 5 a bit clearer', { slide: 5, layout: '', kinds: ['rewrite'] }],
  ['Make it a team effort', { layout: '' }],
  ['Make slide 5 a comparison of the two plans', { slide: 5, layout: 'comparison', kinds: [] }],
  // A1 typos: one letter off a layout word
  ['Make slide 3 into a timline', { slide: 3, layout: 'timeline', kinds: [] }],
  ['Make slide 5 a comparisson', { slide: 5, layout: 'comparison', kinds: [] }],
  ['Maak van dia 3 een tijdljin', { slide: 3, layout: 'tijdlijn', kinds: [] }],
  ['Transforme la diapositive 2 en tablaeu', { slide: 2, layout: 'tableau', kinds: [] }],
  ['Make the title shorter', { layout: '', kinds: ['rewrite'] }],
  // A2: the last and the first slide
  ['Make the last slide shorter', { slide: 26, kinds: ['rewrite'] }],
  ['Make the closing slide punchier', { slide: 26, kinds: ['rewrite'] }],
  ['Maak de laatste dia korter', { slide: 26, kinds: ['rewrite'] }],
  ['Maak de slotdia krachtiger', { slide: 26, kinds: ['rewrite'] }],
  ['Rends la dernière diapositive plus courte', { slide: 26, kinds: ['rewrite'] }],
  ['Make the last slide shorter', { slide: 26, kinds: ['rewrite'] }, { slides: WITH_BACKUP }],
  ['Make the first slide clearer', { slide: 1, kinds: ['rewrite'] }],
  ['Maak de eerste dia duidelijker', { slide: 1, kinds: ['rewrite'] }],
  ['Rends la première diapositive plus claire', { slide: 1, kinds: ['rewrite'] }],
  ['Write notes for the last slide', { slide: 26, scope: 'slide', kinds: ['setNotes'], notesEvery: false }],
  ['Add a slide after the last slide', { slide: 0, has: ['addSlide'] }],
  ['Add a closing slide', { slide: 0, has: ['addSlide'], closing: true, place: 'end' }],
  // A3: a closing slide at the end
  ['Voeg aan het einde een dankdia toe', { slide: 0, has: ['addSlide'], not: ['addPoint'], closing: true, place: 'end' }],
  ['Voeg een dankdia toe', { has: ['addSlide'], not: ['addPoint'], closing: true, place: 'end' }],
  ['End with a slide about next steps', { has: ['addSlide'], not: ['rewrite', 'addPoint'], closing: true, place: 'end' }],
  ['Add a slide at the end with our contact details', { has: ['addSlide'], not: ['addPoint'], closing: true, place: 'end' }],
  ['Add a summary slide at the end', { has: ['addSlide'], not: ['addPoint'], closing: true, place: 'end' }],
  ['Ajoute une diapositive à la fin avec nos coordonnées', { has: ['addSlide'], closing: true, place: 'end' }],
  ['Eindig met een dia over de volgende stappen', { has: ['addSlide'], closing: true, place: 'end' }],
  ['Termine par une diapositive de remerciements', { has: ['addSlide'], closing: true, place: 'end' }],
  ['Add a slide after slide 3 about pricing', { has: ['addSlide'], closing: false, place: 3 }],
  ['Add a slide about pricing', { has: ['addSlide'], closing: false, place: 'none' }],
  // A9: slide numbers written other ways, ranges, a planned time "45s", every slide in French, a split into two, a slide to delete
  ['Make slide3 shorter', { slide: 3, kinds: ['rewrite'] }],
  ['Make slide #4 shorter', { slide: 4, kinds: ['rewrite'] }],
  ['Make the 4th slide shorter', { slide: 4, kinds: ['rewrite'] }],
  ['Make the fourth slide shorter', { slide: 4, kinds: ['rewrite'] }],
  ['Make slide four shorter', { slide: 4, kinds: ['rewrite'] }],
  ['Maak dia vier korter', { slide: 4, kinds: ['rewrite'] }],
  ['Maak de vierde dia korter', { slide: 4, kinds: ['rewrite'] }],
  ['Maak de 4e dia korter', { slide: 4, kinds: ['rewrite'] }],
  ['Rends la 4e diapositive plus courte', { slide: 4, kinds: ['rewrite'] }],
  ['Rends la quatrième diapositive plus courte', { slide: 4, kinds: ['rewrite'] }],
  ['Rends la diapositive quatre plus courte', { slide: 4, kinds: ['rewrite'] }],
  ['Make slide twelve clearer', { slide: 12, kinds: ['rewrite'] }],
  ['Make slide forty clearer', { slide: 0, kinds: ['rewrite'] }],   // (round 255: the words go to thirty now; forty is still no slide number)
  ['Make slides 3 to 5 shorter', { slide: 3, range: [3, 5], kinds: ['rewrite'] }],
  ['Make slides 3 and 4 shorter', { slide: 3, range: null, kinds: ['rewrite'] }],   // (round 255: two slides, no range: tests/ai-255.test.mjs checks the list)
  ["Maak dia's 3 tot 5 korter", { slide: 3, range: [3, 5], kinds: ['rewrite'] }],
  ['Rends les diapositives 3 à 5 plus courtes', { slide: 3, range: [3, 5], kinds: ['rewrite'] }],
  ['Make slides 25 to 30 shorter', { slide: 0, missing: true, range: [25, 30] }],
  ['Cut slide 5 to 45s', { slide: 5, has: ['setTime'] }],
  ['Set slide 5 to 45 s', { slide: 5, has: ['setTime'] }],
  ['Zet dia 5 op 45s', { slide: 5, has: ['setTime'] }],
  ["Ajoute des notes de l'orateur à chaque diapo", { scope: 'deck', kinds: ['setNotes'], notesEvery: true }],
  ['Ajoute des notes à toutes les diapos', { scope: 'deck', kinds: ['setNotes'], notesEvery: true }],
  ['Turn slide 3 into 2 slides', { slide: 3, layout: '', has: ['splitSlide'], not: ['addSlide'] }],
  ['Maak van dia 3 twee dia’s', { slide: 3, layout: '', has: ['splitSlide'], not: ['addSlide'] }],
  ['Fais de la diapositive 3 deux diapositives', { slide: 3, layout: '', has: ['splitSlide'], not: ['addSlide'] }],
  ['Delete slide 12', { slide: 12, remove: true, kinds: [], layout: '' }],
  ['Remove the last slide', { slide: 26, remove: true, kinds: [] }],
  ['Verwijder dia 5', { slide: 5, remove: true, kinds: [] }],
  ['Supprime la diapositive 3', { slide: 3, remove: true, kinds: [] }],
  ['Delete this slide', { slide: 0, remove: true, kinds: [] }],
  ['Delete the title of slide 4', { slide: 4, remove: false }],
  ["Remove the slide's notes", { remove: false }],
  ['Remove slide 4 notes', { remove: false }],
  ['How do I delete slide 4?', { slide: 0, remove: false, kinds: [] }],
  // final review 254: thanks alone is no closing slide, only next to a slide word
  ['Add a slide about pricing, thanks', { has: ['addSlide'], closing: false, place: 'none' }],
  ['Voeg een dia over prijzen toe, dank je', { has: ['addSlide'], closing: false, place: 'none' }],
  ['Ajoute une diapositive sur les prix, merci', { has: ['addSlide'], closing: false, place: 'none' }],
  ['Voeg een dia toe over de groei dankzij het team', { has: ['addSlide'], closing: false, place: 'none' }],
  ['Add a thank-you slide', { has: ['addSlide'], closing: true, place: 'end' }],
  ['Add a thanks slide', { has: ['addSlide'], closing: true, place: 'end' }],
  ['Add a slide to thank the audience', { has: ['addSlide'], closing: true, place: 'end' }],
  ['Voeg een bedankdia toe', { has: ['addSlide'], closing: true, place: 'end' }],
  ['Ajoute une diapo merci', { has: ['addSlide'], closing: true, place: 'end' }],
  // final review 254: "one", and a number word before by, more, at a time or columns, is no slide number
  ['Show the items of the slide one by one', { slide: 0, missing: false }],
  ['Give the slide one more point', { slide: 0, missing: false }],
  ['Give the slide two more points', { slide: 0, missing: false }],
  ['Show the points of the slide two at a time', { slide: 0, missing: false }],
  ['Maak van de dia twee kolommen', { slide: 0, missing: false, layout: 'twee kolommen', kinds: [] }],
  ['Fais de la diapositive deux colonnes', { slide: 0, missing: false, layout: 'deux colonnes', kinds: [] }],
  ['Make slide two clearer', { slide: 2, kinds: ['rewrite'] }],
  ['Give slide 3 more points', { slide: 3 }],
  // final review 254: only a whole slide is deleted
  ["Delete slide 4's title", { slide: 4, remove: false }],
  ['Delete the slide numbers', { slide: 0, remove: false }],
  ['Remove the slide’s background', { remove: false }],
  ['Delete slide 4', { slide: 4, remove: true, kinds: [] }],
  // final review 254: the end of a chapter is no end of the talk
  ['Add a slide at the end of chapter 2', { has: ['addSlide'], closing: false }],
  ['Voeg een dia toe aan het einde van hoofdstuk 2', { has: ['addSlide'], closing: false }],
  ['Ajoute une diapositive à la fin du chapitre 2', { has: ['addSlide'], closing: false }],
  // still right after round 254
  ['Make this slide 10 seconds shorter', { slide: 0, missing: false, layout: '' }],
  ['Make slide 2 2x faster', { slide: 2, missing: false }],
  ['Write speaker notes for every slide', { slide: 0, scope: 'deck', kinds: ['setNotes'], notesEvery: true }],
  ['Make slide 4 into a comparison', { slide: 4, layout: 'comparison', kinds: [] }],
  ['Turn slide 4 into a chart', { slide: 4, layout: '', has: ['suggestChart'] }],
];

for (const [request, want, info] of TABLE) {
  test('route 254: ' + request, () => {
    const got = plain(route.aiRoute(request, Object.assign({ slides: SLIDES, chosen: '', selection: false }, info || {})));
    if ('slide' in want) assert.equal(got.slide, want.slide, 'target slide');
    assert.equal(got.missing, !!want.missing, 'missing');
    if ('range' in want) assert.deepEqual(got.range, want.range, 'range');
    if ('layout' in want) assert.equal(got.layout, want.layout, 'layout');
    if ('scope' in want) assert.equal(got.scope, want.scope, 'scope');
    if (want.kinds) assert.deepEqual(got.kinds, want.kinds, 'kinds');
    (want.has || []).forEach(kind => assert.ok(got.kinds.includes(kind), 'has ' + kind + ': ' + got.kinds));
    (want.not || []).forEach(kind => assert.ok(!got.kinds.includes(kind), 'not ' + kind + ': ' + got.kinds));
    if ('notesEvery' in want) assert.equal(got.notesEvery, want.notesEvery, 'notes for every slide');
    if ('closing' in want) assert.equal(got.closing, want.closing, 'closing slide');
    if ('remove' in want) assert.equal(got.remove, want.remove, 'a slide to delete');
    if (want.place === 'end') assert.equal(got.place && got.place.end, true, 'at the end');
    else if (want.place === 'none') assert.equal(got.place, null, 'no place');
    else if (typeof want.place === 'number') assert.equal(got.place && got.place.after, want.place, 'after slide');
    if (got.kinds.length) assert.deepEqual(plain(route.aiAssistantSchema([], got.kinds, ['t0', 't1']).properties.actions.items.properties.type.enum), got.kinds);
  });
}

test('final review 254: "at the end of chapter 2" is after the last slide of that chapter, never the end of the talk', () => {
  assert.deepEqual(plain(route.aiNewSlidePlace('Add a slide at the end of chapter 2')), { after: 0, slide: 0, chapter: 2 });
  assert.deepEqual(plain(route.aiNewSlidePlace('Voeg een dia toe aan het einde van hoofdstuk 3')), { after: 0, slide: 0, chapter: 3 });
  assert.deepEqual(plain(route.aiNewSlidePlace('Ajoute une diapositive à la fin du chapitre 1')), { after: 0, slide: 0, chapter: 1 });
  assert.deepEqual(plain(route.aiNewSlidePlace('Add a slide at the end of this chapter')), { after: 0, slide: 0, chapter: -1 });
  const chapters = ['Welcome', 'Welcome', 'See it', 'See it', 'See it', 'Share it', 'Share it'].map((chapter, at) => ({ name: 's' + (at + 1), title: 'T' + (at + 1), chapter })).concat([{ name: 'b1', title: 'Backup', chapter: 'Backup', backup: true }]);
  const got = plain(route.aiRoute('Add a slide at the end of chapter 2', { slides: chapters, current: 1, chosen: '', selection: false }));
  assert.deepEqual(got.place, { after: 5, slide: 5, chapter: 2 }, 'after slide 5, the last of "See it"');
  assert.equal(got.closing, false);
  assert.deepEqual(plain(route.aiRoute('Add a slide at the end of this chapter', { slides: chapters, current: 7, chosen: '', selection: false }).place), { after: 7, slide: 7, chapter: -1 }, 'the chapter on show');
  assert.equal(plain(route.aiRoute('Add a slide at the end of chapter 9', { slides: chapters, current: 1, chosen: '', selection: false }).place).missing, true, 'a chapter the talk does not have');
  assert.deepEqual(plain(route.aiRoute('Add a slide at the end', { slides: chapters, current: 1, chosen: '', selection: false }).place), { after: 0, slide: 0, end: true }, 'the end of the talk stays the end');
});

test('A3: "at the end" is a place of a new slide; "after slide 3" stays one', () => {
  assert.deepEqual(plain(route.aiNewSlidePlace('Add a slide at the end')), { after: 0, slide: 0, end: true });
  assert.deepEqual(plain(route.aiNewSlidePlace('Voeg aan het einde een dia toe')), { after: 0, slide: 0, end: true });
  assert.deepEqual(plain(route.aiNewSlidePlace('Ajoute une diapositive à la fin')), { after: 0, slide: 0, end: true });
  assert.deepEqual(plain(route.aiNewSlidePlace('Add a slide after slide 3')), { after: 3, slide: 3 });
  assert.equal(route.aiNewSlidePlace('Add a slide about the end of the year'), null);
});

test('A9: a typo is one letter added, left out, changed or two swapped', () => {
  assert.ok(route.aiOneEdit('timline', 'timeline'));
  assert.ok(route.aiOneEdit('timelnie', 'timeline'), 'a swap');
  assert.ok(!route.aiOneEdit('tiemlnie', 'timeline'), 'two swaps apart is two edits');
  assert.ok(route.aiOneEdit('tiemline', 'timeline'));
  assert.ok(route.aiOneEdit('tabel', 'table'), 'a swap');
  assert.ok(!route.aiOneEdit('timeline', 'timeline'));
  assert.ok(route.aiLayoutWords().includes('comparison') && route.aiLayoutWords().includes('tijdlijn') && !route.aiLayoutWords().includes('team'));
  assert.equal(route.aiFixLayoutTypos('Make slide 3 into a timline'), 'Make slide 3 into a timeline');
  assert.equal(route.aiFixLayoutTypos('Make the title shorter'), 'Make the title shorter');
});

test('A12: "press release", "type of chart" and "hit the ground" name no key; numbers are compared by their digits', () => {
  assert.deepEqual(plain(route.aiLostFacts('Send the press release today', 'Send it today', [])), []);
  assert.deepEqual(plain(route.aiLostFacts('Pick the type of chart', 'Pick a chart', [])), []);
  assert.deepEqual(plain(route.aiLostFacts('We hit the ground running', 'We started fast', [])), []);
  assert.deepEqual(plain(route.aiLostFacts('1,000 visitors a day', '1000 visitors a day', [])), []);
  assert.deepEqual(plain(route.aiLostFacts('1000 visitors a day', '1.000 bezoekers per dag', [])), []);
  assert.deepEqual(plain(route.aiLostFacts('1000 visitors a day', 'Many visitors', [])), ['1000']);
  assert.deepEqual(plain(route.aiLostFacts('Press Enter to go on', 'Go on', [])), ['Enter']);
  assert.deepEqual(plain(route.aiLostFacts('Press F5 to start', 'Start the show', [])), ['F5']);
  assert.deepEqual(plain(route.aiLostFacts('And a timer: press P.', 'Timer functionality', [])), ['P'], 'round 253 still holds');
  assert.deepEqual(plain(route.aiLostFacts('Druk op de spatiebalk', 'Ga verder', [])), ['spatiebalk']);
});

test('A5-A7: the notes prompt has the old notes, the slide numbered in the talk, the first person and its place in the talk', () => {
  const prompt = route.aiNotesPrompt({ number: 26, count: 26, name: 'thanks', title: 'Thank you', texts: ['Thank you', 'Questions?'], seconds: 30, notes: 'Press Q to open the questions.' }, 'The deck:\n1. title: Welcome', 'Write speaker notes for every slide', 'English');
  assert.match(prompt, /Slide 26 of 26 "thanks"/);
  assert.match(prompt, /It is the last slide: it closes the talk \(no welcome\)\./);
  assert.match(prompt, /Notes now \(keep their facts, numbers and key presses\):\nPress Q to open the questions\./);
  assert.match(prompt, /in the first person/);
  assert.match(prompt, /Never write stage directions/);
  assert.match(route.aiNotesPrompt({ number: 1, count: 26, name: 'title', title: 'Welcome', texts: [], seconds: 0 }, '', 'x', 'Dutch'), /It opens the talk\./);
  assert.doesNotMatch(route.aiNotesPrompt({ number: 5, count: 26, name: 'n', title: 'Numbers', texts: ['42%'], seconds: 0 }, '', 'x', 'English'), /Notes now|opens the talk|closes the talk/);
});

/** What the output guard finds wrong with new notes (aiGuardProblems, the rule Notes for every slide uses): { lost: [facts], direction }. */
const notesProblems = (old, fresh, keys) => { const found = route.aiGuardProblems({ type: 'setNotes', text: fresh }, old, keys, false); return { lost: [].concat(...found.filter(item => item.kind === 'lost').map(item => item.facts)), direction: found.some(item => item.kind === 'direction') }; };

test('A5-A6: notes that lose a key or a number, or are stage directions, are found', () => {
  assert.deepEqual(plain(notesProblems('Press P for the timer.', 'Introduce the timer.', [])), { lost: ['P'], direction: true });
  assert.deepEqual(plain(notesProblems('Press P for the timer.', 'I press P and the timer starts.', [])), { lost: [], direction: false });
  assert.equal(notesProblems('', 'Explain the three plans.', []).direction, true);
  assert.equal(notesProblems('', 'Leg uit hoe de drie plannen werken.', []).direction, true);
  assert.equal(notesProblems('', 'Présentez les trois offres.', []).direction, true);
  assert.equal(notesProblems('', 'The speaker welcomes everyone.', []).direction, true);
  assert.equal(notesProblems('', 'We start with three plans. Most teams pick the middle one.', []).direction, false);
  assert.equal(notesProblems('', 'Explaining is hard, so I keep it short.', []).direction, false);
});

test('feature: "Understood as" says the route as chips', () => {
  const parts = request => plain(route.aiRouteParts(route.aiRoute(request, { slides: SLIDES, chosen: '', selection: false }), SLIDES));
  assert.deepEqual(parts('Make slide 5 a comparison'), [{ part: 'slide', value: '5' }, { part: 'action', value: 'layout' }]);
  assert.deepEqual(parts('Voeg aan het einde een dankdia toe'), [{ part: 'action', value: 'slide' }, { part: 'place', value: 'end' }]);
  assert.deepEqual(parts('Add a slide after slide 3'), [{ part: 'action', value: 'slide' }, { part: 'place', value: '3' }]);
  assert.deepEqual(parts('Add a slide about pricing'), [{ part: 'action', value: 'slide' }, { part: 'place', value: 'here' }]);
  assert.deepEqual(parts('Make the last slide shorter'), [{ part: 'slide', value: 'last' }, { part: 'action', value: 'rewrite' }]);
  assert.deepEqual(parts('Write speaker notes for every slide'), [{ part: 'slide', value: 'all' }, { part: 'action', value: 'notes' }]);
  assert.deepEqual(parts('Set this slide to 45 seconds'), [{ part: 'slide', value: 'current' }, { part: 'action', value: 'time' }]);
  assert.deepEqual(plain(route.aiRouteParts(route.aiRoute('Make it shorter', { slides: SLIDES, chosen: '', selection: true }), SLIDES)), [{ part: 'slide', value: 'selection' }, { part: 'action', value: 'rewrite' }]);
  assert.equal(plain(route.aiRouteWith(route.aiRoute('Make it shorter', { slides: SLIDES, chosen: '', selection: true }), 'slide', 'current', SLIDES)).scope, 'slide');
  assert.deepEqual(parts('Split slide 6 into two slides'), [{ part: 'slide', value: '6' }, { part: 'action', value: 'split' }]);
  assert.equal(route.aiRouteAction(route.aiRoute('How do I add a slide?', { slides: SLIDES, chosen: '', selection: false })), 'answer');
});

test('feature: a chip changed gives an explicit route; the last 20 corrections are kept, one per request', () => {
  const first = route.aiRoute('Make slide 5 a comparison', { slides: SLIDES, chosen: '', selection: false });
  const notes = plain(route.aiRouteWith(first, 'action', 'notes', SLIDES));
  assert.equal(notes.action, 'notes'); assert.deepEqual(notes.kinds, ['setNotes']); assert.equal(notes.layout, ''); assert.equal(notes.slide, 5);
  assert.equal(first.layout, 'comparison', 'the old route stays');
  const last = plain(route.aiRouteWith(first, 'slide', 'last', WITH_BACKUP));
  assert.equal(last.slide, 26, 'the last slide of the talk, not a backup slide');
  const all = plain(route.aiRouteWith(notes, 'slide', 'all', SLIDES));
  assert.equal(all.scope, 'deck'); assert.equal(all.notesEvery, true);
  const added = route.aiRoute('Add a slide about pricing', { slides: SLIDES, chosen: '', selection: false });
  assert.deepEqual(plain(route.aiRouteWith(added, 'place', 'end', SLIDES).place), { end: true, after: 0, slide: 0 });
  assert.deepEqual(plain(route.aiRouteWith(added, 'place', '4', SLIDES).place), { after: 4, slide: 4 });
  const asNew = plain(route.aiRouteWith(first, 'action', 'slide', SLIDES));
  assert.deepEqual(asNew.kinds, ['addSlide', 'suggestChart']); assert.deepEqual(asNew.place, { here: true, after: 0, slide: 0 });
  assert.equal(route.aiRouteFixKey('  Make Slide 5   a comparison. '), 'make slide 5 a comparison');
  let list = [];
  for (let k = 0; k < 25; k++) list = route.aiRememberFix(list, 'request ' + k, notes);
  list = route.aiRememberFix(list, 'Request 3', last);
  assert.equal(list.length, 20);
  assert.equal(list[0].request, 'request 3');
  assert.equal(list.filter(item => item.request === 'request 3').length, 1);
  assert.equal(list[0].route.slide, 26);
});
