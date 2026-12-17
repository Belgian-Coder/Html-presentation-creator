// Round 255, AI routing and output guards: the requests the round 255 panel named (Opus O1-O5, O10; Astra; Sol; Neon; Carbon) in English, Dutch and French:
// courtesy without the model, plain commands (delete, hide, show, duplicate, move, open a slide, a new slide of a layout), talk versions ("a 5-minute version"),
// timing plans, proofreading, French and Dutch compound numbers, "slides 3 and 7" as two slides; the "Understood as" chips (titles, no All slides for a layout,
// Proofread and Answer, a kept correction by slide name); one output guard for every action kind (ids as texts, "Slide 4:", stage directions, junk).
// The browser flow is ui_flows part ai255 (tests/ui_flows_ai255.mjs).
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

/** A deck of 26 slides: slide 7 is "Pricing", slide 25 "Next steps", slide 26 "Thanks". */
const SLIDES = Array.from({ length: 26 }, (unused, at) => ({ name: 's' + (at + 1), title: at === 6 ? 'Pricing' : at === 24 ? 'Next steps' : at === 25 ? 'Thanks' : 'Topic ' + (at + 1) }));
const routeOf = (request, info) => plain(r.aiRoute(request, Object.assign({ slides: SLIDES, chosen: '', selection: false, current: 2 }, info || {})));

/** The table: request, expected { action (aiRouteAction), slide, missing, kinds, scope, command (kind), where, version, timing, list, range, courtesy, layout }. */
const TABLE = [
  // O4 / Fable F2: courtesy alone is answered without the model
  ['thanks!', { action: 'courtesy', courtesy: 'thanks', kinds: [] }],
  ['Thank you so much', { action: 'courtesy', courtesy: 'thanks' }],
  ['ok, thanks', { action: 'courtesy', courtesy: 'thanks' }],
  ['Great, thank you!', { action: 'courtesy', courtesy: 'thanks' }],
  ['merci beaucoup', { action: 'courtesy', courtesy: 'thanks' }],
  ['Bedankt!', { action: 'courtesy', courtesy: 'thanks' }],
  ['dank je wel', { action: 'courtesy', courtesy: 'thanks' }],
  ['ok', { action: 'courtesy', courtesy: 'ok' }],
  ['Parfait', { action: 'courtesy', courtesy: 'ok' }],
  ['hello', { action: 'courtesy', courtesy: 'hello' }],
  ['Bonjour', { action: 'courtesy', courtesy: 'hello' }],
  ['Add a slide about pricing, thanks', { action: 'slide' }],
  ['Thanks, now make the title shorter', { action: 'rewrite' }],
  // O2 / Astra / Neon: a talk version is the app's plan, never a rewrite of slide 1
  ['Make a 5-minute version of this talk', { action: 'version', version: { fit: 300, version: true }, kinds: [], scope: 'deck' }],
  ['Make a version of 10 minutes', { action: 'version', version: { fit: 600, version: true } }],
  ['Maak een versie van 5 minuten', { action: 'version', version: { fit: 300, version: true } }],
  ['Maak een 5-minutenversie', { action: 'version', version: { fit: 300, version: true } }],
  ['Fais une version de 5 minutes', { action: 'version', version: { fit: 300, version: true } }],
  ['Make my talk fit in 5 minutes', { action: 'version', version: { fit: 300 }, kinds: [] }],
  ['Make it 5 minutes shorter', { action: 'version', version: { by: 300 } }],
  ['Maak het 5 minuten korter', { action: 'version', version: { by: 300 } }],
  ['Raccourcis-la de 5 minutes', { action: 'version', version: { by: 300 } }],
  ['Make this slide 10 seconds shorter', { not: ['version'] }],
  // the planned times for N minutes: a timing plan, no version
  ['Fit the planned times to 20 minutes', { action: 'timing', timing: 1200, kinds: [] }],
  ['Plan the timing of my talk for 20 minutes', { action: 'timing', timing: 1200 }],
  ['Verdeel de tijd over 20 minuten', { action: 'timing', timing: 1200 }],
  // O3: proofreading
  ['Proofread this slide', { action: 'proofread', kinds: ['rewrite'], proofread: true }],
  ['Fix the typos', { action: 'proofread' }],
  ['Check the spelling on slide 4', { action: 'proofread', slide: 4 }],
  ['Controleer de spelling', { action: 'proofread' }],
  ['Verbeter de spelfouten op deze dia', { action: 'proofread' }],
  ['Corrige les fautes', { action: 'proofread' }],
  ['Relis cette diapositive', { action: 'proofread' }],
  ['How do I proofread every slide?', { action: 'answer' }],
  // Sol: notes for this slide are Notes, never Rewrite
  ['Write speaker notes for this slide', { action: 'notes', kinds: ['setNotes'] }],
  ['Schrijf sprekersnotities voor deze dia', { action: 'notes' }],
  ["Écris les notes de l'orateur pour cette diapositive", { action: 'notes' }],
  // Astra: French and Dutch compound numbers
  ['Raccourcis le titre de la diapositive dix-sept', { slide: 17, action: 'rewrite' }],
  ['Raccourcis la diapositive dix-huit', { slide: 18 }],
  ['Raccourcis la diapositive dix-neuf', { slide: 19 }],
  ['Raccourcis la diapositive vingt-et-un', { slide: 21 }],
  ['Raccourcis la diapositive vingt-deux', { slide: 22 }],
  ['Raccourcis la diapositive dix', { slide: 10 }],
  ['Maak dia zeventien korter', { slide: 17 }],
  ['Maak dia eenentwintig korter', { slide: 21 }],
  ['Maak dia vierentwintig korter', { slide: 24 }],
  ['Make slide twenty-one shorter', { slide: 21 }],
  ['Make slide thirty clearer', { slide: 0, missing: true }],
  // Astra: "slides 3 and 7" are two slides, never 3 to 7
  ['Shorten slides 3 and 7', { slide: 3, list: [3, 7], range: null }],
  ["Maak dia's 3 en 7 korter", { slide: 3, list: [3, 7], range: null }],
  ['Raccourcis les diapositives 3 et 7', { slide: 3, list: [3, 7], range: null }],
  ['Make slides 3 to 7 shorter', { slide: 3, range: [3, 7], list: null }],
  // Feature: plain commands, no model
  ['Delete slide 4', { action: 'delete', command: 'delete', slide: 4, kinds: [] }],
  ['Remove the last slide', { action: 'delete', slide: 26 }],
  ['Verwijder dia 5', { action: 'delete', slide: 5 }],
  ['Supprime la diapositive 3', { action: 'delete', slide: 3 }],
  ['Delete this slide', { action: 'delete', slide: 2 }],
  ['Delete slide 40', { missing: true }],
  ['Delete the title of slide 4', { not: ['delete'], slide: 4 }],
  ["Remove the slide's notes", { not: ['delete'] }],
  ['Hide slide 4', { action: 'hide', slide: 4 }],
  ['Skip the last slide in the talk', { action: 'hide', slide: 26 }],
  ['Verberg dia 4', { action: 'hide', slide: 4 }],
  ['Sla dia 4 over', { action: 'hide', slide: 4 }],
  ['Masque la diapositive 4', { action: 'hide', slide: 4 }],
  ['Show slide 4 again', { action: 'show', slide: 4 }],
  ['Toon dia 4 weer', { action: 'show', slide: 4 }],
  ['Unhide slide 4', { action: 'show', slide: 4 }],
  ['Duplicate slide 2', { action: 'duplicate', slide: 2 }],
  ['Dupliceer dia 2', { action: 'duplicate', slide: 2 }],
  ['Duplique la diapositive 2', { action: 'duplicate', slide: 2 }],
  ['Copy the title of slide 3', { not: ['duplicate'] }],
  ['Go to slide 5', { action: 'goto', slide: 5 }],
  ['Open the slide called Pricing', { action: 'goto', slide: 7 }],
  ['Ga naar dia 5', { action: 'goto', slide: 5 }],
  ['Va à la diapositive 5', { action: 'goto', slide: 5 }],
  ['Show slide 5', { action: 'goto', slide: 5 }],
  ['Move slide 3 after slide 7', { action: 'move', slide: 3, where: { after: 7 } }],
  ['Move slide 3 to the end', { action: 'move', slide: 3, where: { end: true } }],
  ['Move the last slide to position 2', { action: 'move', slide: 26, where: { position: 2 } }],
  ['Verplaats dia 3 na dia 7', { action: 'move', slide: 3, where: { after: 7 } }],
  ['Zet dia 9 voor dia 2', { action: 'move', slide: 9, where: { before: 2 } }],
  ['Déplace la diapositive 3 après la diapositive 7', { action: 'move', slide: 3, where: { after: 7 } }],
  ['Déplace la diapositive 3 à la fin', { action: 'move', slide: 3, where: { end: true } }],
  ['Add a timeline slide', { action: 'newLayout', layout: '', commandLayout: 'timeline', kinds: [] }],
  ['Insert a slide with a comparison layout', { action: 'newLayout', commandLayout: 'comparison' }],
  ['Voeg een tijdlijndia toe', { action: 'newLayout', commandLayout: 'tijdlijn' }],
  ['Ajoute une diapositive comparaison', { action: 'newLayout', commandLayout: 'comparaison' }],
  ['Add a slide about pricing', { action: 'slide' }],
  ['Add a timeline slide about our roadmap', { action: 'slide' }],
  // still right after round 255
  ['Make slide 5 a comparison', { action: 'layout', slide: 5 }],
  ['Make the title shorter', { action: 'rewrite' }],
  ['How do I delete a slide?', { action: 'answer' }],
];

for (const [request, want] of TABLE) {
  test('route 255: ' + request, () => {
    const got = routeOf(request), action = r.aiRouteAction(got);
    if ('action' in want) assert.equal(action, want.action, 'action');
    (want.not || []).forEach(kind => assert.notEqual(action, kind, 'not ' + kind));
    if ('slide' in want) assert.equal(got.slide, want.slide, 'slide');
    if ('missing' in want) assert.equal(got.missing, want.missing, 'missing');
    if (want.kinds) assert.deepEqual(got.kinds, want.kinds, 'kinds');
    if (want.scope) assert.equal(got.scope, want.scope, 'scope');
    if (want.courtesy) assert.equal(got.courtesy, want.courtesy, 'courtesy');
    if (want.version) assert.deepEqual(got.version, want.version, 'version');
    if (want.timing) assert.equal(got.timing, want.timing, 'timing');
    if ('proofread' in want) assert.equal(got.proofread, want.proofread, 'proofread');
    if ('list' in want) assert.deepEqual(got.list, want.list, 'list');
    if ('range' in want) assert.deepEqual(got.range, want.range, 'range');
    if (want.where) assert.deepEqual(got.command.where, want.where, 'where');
    if ('layout' in want) assert.equal(got.layout, want.layout, 'layout');
    if (want.commandLayout) assert.equal(got.command.layout, want.commandLayout, 'the new slide\'s layout');
  });
}

test('feature: a move lands where it is asked, and a move to where it is changes nothing', () => {
  assert.deepEqual(plain(r.aiMoveTarget(3, { after: 7 }, 10)), { before: 8, position: 7 });
  assert.deepEqual(plain(r.aiMoveTarget(3, { end: true }, 10)), { before: 0, position: 10 });
  assert.deepEqual(plain(r.aiMoveTarget(9, { before: 2 }, 10)), { before: 2, position: 2 });
  assert.deepEqual(plain(r.aiMoveTarget(10, { position: 2 }, 10)), { before: 2, position: 2 });
  assert.deepEqual(plain(r.aiMoveTarget(2, { position: 5 }, 10)), { before: 6, position: 5 });
  assert.equal(r.aiMoveTarget(3, { after: 2 }, 10), null, 'after slide 2 is where slide 3 is');
  assert.equal(r.aiMoveTarget(3, { before: 4 }, 10), null);
  assert.equal(r.aiMoveTarget(10, { end: true }, 10), null);
  assert.deepEqual(plain(r.aiMoveTarget(3, { end: true }, 10, 8)), { before: 9, position: 8 }, 'to the end: in front of the backup slides 9 and 10');
  assert.equal(r.aiMoveTarget(8, { end: true }, 10, 8), null, 'the last talk slide is at the end already');
  assert.deepEqual(plain(r.aiMoveTarget(9, { end: true }, 10, 8)), { before: 0, position: 10 }, 'a backup slide goes to the very end');
  assert.equal(r.aiMoveTarget(3, { after: 3 }, 10), null);
  assert.equal(r.aiMoveTarget(3, { after: 40 }, 10), null, 'a slide the deck does not have');
});

test('Carbon: a layout or a split has no All slides chip value; the Action chip always offers Proofread and Answer', () => {
  const layout = r.aiRoute('Make slide 5 a comparison', { slides: SLIDES, chosen: '', selection: false });
  const all = plain(r.aiRouteWith(layout, 'slide', 'all', SLIDES));
  assert.equal(all.scope, 'slide', 'a layout stays one slide\'s');
  assert.equal(all.notesEvery, false);
  assert.deepEqual(plain(r.AI_ROUTE_KINDS.answer), []);
  const answer = plain(r.aiRouteWith(r.aiRoute('Make it punchier', { slides: SLIDES, chosen: '', selection: false }), 'action', 'answer', SLIDES));
  assert.equal(r.aiRouteAction(answer), 'answer'); assert.deepEqual(answer.kinds, []);
  const proof = plain(r.aiRouteWith(r.aiRoute('Make it punchier', { slides: SLIDES, chosen: '', selection: false }), 'action', 'proofread', SLIDES));
  assert.equal(proof.proofread, true); assert.deepEqual(proof.kinds, ['rewrite']);
  assert.equal(plain(r.aiRouteWith(proof, 'action', 'rewrite', SLIDES)).proofread, false);
});

test('Astra: a correction of the slide chip is kept by the slide name; a reorder never points it at another slide', () => {
  const route = r.aiRouteWith(r.aiRoute('Make it punchier', { slides: SLIDES, chosen: '', selection: false }), 'slide', '7', SLIDES);
  const kept = plain(r.aiRememberFix([], 'Make it punchier', route, SLIDES));
  assert.equal(kept[0].route.slideName, 's7'); assert.equal(kept[0].route.slideFixed, true);
  const u = load([['fixedRoute', '17-editor-ai-understood.js'], 'aiRouteFixKey', 'aiSlideOfRequest', 'aiAsksNewSlide', 'AI_SLIDE_WORD', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'AI_SLIDE_NUMBER', 'AI_ORDINAL_WORDS', 'AI_SLIDE_END']);
  const moved = SLIDES.slice(); moved.splice(1, 0, moved.splice(6, 1)[0]);   // (Pricing, s7, is slide 2 now)
  const words = { slide: 0, scope: 'slide' }, owner = { forced: null, list: () => kept };
  assert.equal(u.fixedRoute.call(owner, 'Make it punchier', moved, words).slide, 2, 'found by its name');
  assert.equal(u.fixedRoute.call(owner, 'Make it punchier', SLIDES.filter(slide => slide.name !== 's7'), words), null, 'the slide is gone: no correction');
  const actionOnly = plain(r.aiRememberFix([], 'Make the last slide shorter', r.aiRouteWith(r.aiRoute('Make the last slide shorter', { slides: SLIDES, chosen: '', selection: false }), 'action', 'notes', SLIDES), SLIDES));
  const fresh = r.aiRoute('Make the last slide shorter', { slides: SLIDES.slice(0, 20), chosen: '', selection: false });
  assert.equal(u.fixedRoute.call({ forced: null, list: () => actionOnly }, 'Make the last slide shorter', SLIDES.slice(0, 20), fresh).slide, 20, 'a slide from the words is found again from the words');
  assert.equal(u.fixedRoute.call({ forced: null, list: () => [] }, 'x', SLIDES, null), null);
});

test('Neon: the kept corrections are read as a list only (a stored value that is not a list is none)', () => {
  const u = load([['list', '17-editor-ai-understood.js']], { storage: { read: () => ({ broken: true }) }, AI_ROUTE_FIXES_KEY: 'k' });
  assert.deepEqual(plain(u.list()), []);
});

test('O1 and feature 2: one output guard: ids as texts, "Slide 4:", labels and junk', () => {
  assert.equal(r.aiGuardText('t0', 'text', ['t0']), '');
  assert.equal(r.aiGuardText('t3', 'text', []), '', 'an id alone is no text, whatever the context sent');
  assert.equal(r.aiGuardText('t0, t1', 'text', ['t0']), '');
  assert.equal(r.aiGuardText('t2: Faster checkout', 'text', ['t0']), 'Faster checkout');
  assert.equal(r.aiGuardText("T1 : chiffre d'affaires", 'text', []), "T1 : chiffre d'affaires", 'words that look like an id stay when the context sent none');
  assert.equal(r.aiGuardText('Slide 4: Our plan', 'text', []), 'Our plan');
  assert.equal(r.aiGuardText('Dia 4 – Ons plan', 'text', []), 'Ons plan');
  assert.equal(r.aiGuardText('...', 'text', []), '');
  assert.equal(r.aiGuardText('N/A', 'text', []), '');
  assert.equal(r.aiGuardText('[text]', 'text', []), '');
  assert.equal(r.aiGuardText('Speaker notes: I start with a story.', 'notes', []), 'I start with a story.');
  assert.equal(r.aiGuardText('Slide 3: I start with a story.\n\nThen the numbers.', 'notes', []), 'I start with a story.\n\nThen the numbers.');
  const v = r.aiValidateActions([{ type: 'addSlide', layout: 'title-bullets', title: 'Next steps', texts: ['t0', 't1', 'Book a demo', 't5'] }], { targets: ['t0', 't1'], layouts: ['title-bullets'] });
  assert.deepEqual(plain(v.ok[0].texts), ['Book a demo'], 'Granite\'s ids as points are dropped');
  const empty = r.aiValidateActions([{ type: 'addSlide', layout: 'title-bullets', title: 't0', texts: ['t1'] }], { targets: ['t0', 't1'], layouts: ['title-bullets'] });
  assert.equal(empty.ok.length, 0); assert.equal(empty.rejected[0].reason, 'ai.rejectEmpty');
  const notes = r.aiValidateActions([{ type: 'setNotes', text: 'Slide 2: We cut the wait from 12 to 4 days.' }], { targets: [] });
  assert.equal(notes.ok[0].text, 'We cut the wait from 12 to 4 days.');
});

test('O5: notes for one slide get the same guard: stage directions, "This slide shows…", lost keys and numbers', () => {
  assert.equal(r.aiNotesAreDirections('This slide shows our three plans.'), true);
  assert.equal(r.aiNotesAreDirections('Deze dia toont de drie plannen.'), true);
  assert.equal(r.aiNotesAreDirections('Cette diapositive présente les trois offres.'), true);
  assert.equal(r.aiNotesAreDirections('We start with three plans. Explain the middle one. Highlight the price.'), true, 'most sentences are directions');
  assert.equal(r.aiNotesAreDirections('We start with three plans. Most teams pick the middle one. Explain why later.'), false);
  assert.equal(r.aiNotesAreDirections('On this slide I show three plans.'), false, 'the first person is the speaker\'s own words');
  const kinds = found => plain(found.map(item => item.kind));
  assert.deepEqual(kinds(r.aiGuardProblems({ type: 'setNotes', text: 'This slide shows the timer.' }, 'Press P for the timer.', [], false)), ['lost', 'direction']);
  assert.deepEqual(kinds(r.aiGuardProblems({ type: 'setNotes', text: 'I press P and the timer starts.' }, 'Press P for the timer.', [], false)), []);
  assert.deepEqual(kinds(r.aiGuardProblems({ type: 'rewrite', target: 't0', text: 'Many visitors' }, '1000 visitors a day', [], false)), ['lost']);
  assert.deepEqual(kinds(r.aiGuardProblems({ type: 'rewrite', target: 't0', text: 'We grew fast this year' }, 'We grew fsat this yaer', [], true)), [], 'a proofreading fix of two words');
  assert.deepEqual(kinds(r.aiGuardProblems({ type: 'rewrite', target: 't0', text: 'Growth was strong in every quarter' }, 'We grew fsat this yaer', [], true)), ['big'], 'a rewrite is no proofreading fix');
  assert.ok(r.aiGuardProblems({ type: 'setNotes', text: 'This slide covers the plans.' }, '', [], false).some(found => found.kind === 'direction'), 'the notes guard reads the same rule');
});

test('Neon: a talk of 15:02 cut by 5 minutes is exact (aiScaleTimes spreads the 1 to 4 seconds left); the claim that it fails is wrong', () => {
  const chapters = [{ title: 'A', key: 'a', optional: false, slides: [{ name: 'a1', seconds: 301 }, { name: 'a2', seconds: 300 }] }, { title: 'B', key: 'b', optional: false, slides: [{ name: 'b1', seconds: 301 }] }];
  const plan = plain(r.aiShorterPlan(chapters, 902 - 300));
  assert.equal(plan.exact, true);
  assert.equal(plan.kept.reduce((all, item) => all + item.seconds, 0), 602);
});

test('Astra: updating a talk version of that length keeps its own slides and changes only their times', () => {
  const s = load([['planFor', '17-editor-ai-shorter.js'], 'aiShorterPlan', 'aiScaleTimes']);
  const chapters = [{ title: 'A', key: 'a', optional: false, slides: [{ name: 'a1', seconds: 100 }, { name: 'a2', seconds: 100 }] }, { title: 'B', key: 'b', optional: false, slides: [{ name: 'b1', seconds: 200 }, { name: 'b2', seconds: 200 }] }];
  const version = { id: 'v5', name: '5 min', minutes: 5, slides: ['a1', 'b1'], times: { a1: 120, b1: 200 } };
  const owner = { versionOf: seconds => (seconds === 300 ? version : null) };
  const plan = plain(s.planFor.call(owner, 300, chapters));
  assert.deepEqual(plan.kept.map(item => item.name), ['a1', 'b1'], 'the version\'s own slides');
  assert.equal(plan.kept.reduce((all, item) => all + item.seconds, 0), 300);
  assert.equal(plan.version, 'v5'); assert.equal(plan.exact, true); assert.equal(plan.same, false); assert.deepEqual(plan.cuts, []);
  assert.equal(plain(s.planFor.call({ versionOf: () => Object.assign({}, version, { times: { a1: 100, b1: 200 } }) }, 300, chapters)).same, true, 'it has this length already');
  assert.equal(plain(s.planFor.call({ versionOf: () => null }, 300, chapters)).version, undefined, 'no version: the whole talk\'s plan');
});
