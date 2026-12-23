// Round 265, AI plain commands (fixer B, A1-A7): the number a list lacks is the one said, slide 0 is no slide, a quote inside a note stays, an unknown theme and a rename of
// several slides are refused at once (never sent to the model), comma lists of slides, "Make it dark", "Thema naar Licht", times as 1:30 and "Set slide 4 to 90 seconds", "Noem dia 2: Overzicht".
// The browser flow is ui_flows part ai265b (tests/ui_flows_ai265b.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';

const ROUTE = ['AI_SLIDE_WORD', 'AI_LAYOUT_NOUNS', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_SLIDE_ITSELF', 'AI_CHART_NOUNS', 'AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS',
  'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'aiThanksSlideAsked', 'aiChapterEndPlace', 'AI_ORDINAL_WORDS', 'AI_SLIDE_NUMBER', 'AI_SLIDE_END', 'AI_KEY_NAMES', 'AI_ROUTE_KINDS',
  'aiSlideOfRequest', 'aiLayoutAsked', 'aiLayoutIn', 'aiFixLayoutTypos', 'aiLayoutWords', 'aiOneEdit', 'aiClosingAsked', 'aiAsksDelete', 'aiRoute', 'aiLostFacts',
  'aiRouteAction', 'aiRouteParts', 'aiRouteWith', 'aiRouteFixKey', 'aiRememberFix',
  'aiActionsFor', 'aiAsksNewSlide', 'aiChooseScope', 'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiTotalSeconds', 'aiAssistantSchema', 'aiNewSlidePlace', 'aiPlansTalk', 'aiShorterAsk',
  'AI_COURTESY', 'aiCourtesy', 'aiSlideRef', 'aiMoveWhere', 'aiMoveTarget', 'aiNewLayoutAsked', 'aiProofreadAsked', 'AI_COMMAND_VERBS', 'aiNumbersOf', 'aiSlideNumbers', 'aiCopiesAsked', 'aiNotThis', 'aiCommandAlias', 'aiPlainCommand', 'aiLiteralText', 'aiSecondsOf', 'aiEditCommand', 'aiTextSizeAsked',
  'AI_LANGUAGE_WORDS', 'aiLanguageIn', 'AI_REWRITE_WORDS', 'aiTranslateTarget', 'aiLiveKind', 'aiLiveRefuses'];
const r = load(ROUTE);
const SLIDES = Array.from({ length: 10 }, (unused, at) => ({ name: 's' + (at + 1), title: 'Topic ' + (at + 1) }));
const THEMES = [{ name: 'Dark', label: 'Dark' }, { name: 'Light', label: 'Light' }, { name: 'High contrast', label: 'High contrast' }, { name: 'Boardroom', label: 'Boardroom' }];
const route = (request, current = 2) => plain(r.aiRoute(request, { slides: SLIDES, chosen: '', selection: false, current, themes: THEMES }));

test('A1: a list or range names the slide that is missing, nothing is deleted', () => {
  for (const [request, number] of [['Delete slide 3 and 99', 99], ['Delete slides 3 to 99', 11], ['Hide slides 3 and 99', 99], ['Delete slides 20 and 3', 20]]) {
    const found = route(request);
    assert.equal(found.missing, true, request);
    assert.equal(found.number, number, request);
    assert.equal(found.slide, 0, request);
  }
  assert.equal(route('Delete slide 3 and 4').missing, false);
});
test('A2: slide 0 is no slide', () => {
  for (const request of ['Rename slide 0 to X', 'Hide slide 0', 'Hide slide #0', 'Add a note to slide 0: hello', 'Duplicate slide 0']) {
    const found = route(request);
    assert.equal(found.missing, true, request);
    assert.equal(found.number, '0', request);
    assert.equal(found.slide, 0, request);
  }
  assert.equal(route('Hide slide 5').missing, false);
});
test('A3: only a balanced outer quote pair goes from a note', () => {
  assert.equal(r.aiEditCommand('Add a note to slide 2: say "hello: world"', SLIDES, 2, THEMES).text, 'say "hello: world"');
  assert.equal(r.aiEditCommand('Add a note to slide 2: "ask for questions."', SLIDES, 2, THEMES).text, 'ask for questions');
  assert.equal(r.aiEditCommand('Add a note to slide 2: ask for questions.', SLIDES, 2, THEMES).text, 'ask for questions');
  assert.equal(r.aiLiteralText('“Our plan”.'), 'Our plan');
  assert.equal(r.aiLiteralText('say "hi"'), 'say "hi"');
  assert.equal(r.aiLiteralText('« Prix »'), 'Prix');
});
test('A4: an unknown theme is refused at once; real themes, "Make it dark" and "Thema naar Licht" work', () => {
  const side = {};
  assert.equal(r.aiEditCommand('Change theme to nonsense', SLIDES, 2, THEMES, side), null);
  assert.equal(side.refusal.key, 'ai.themeUnknown');
  assert.equal(side.refusal.args.name, 'nonsense');
  assert.match(side.refusal.args.themes, /Dark, Light/);
  const found = route('Change the theme to nonsense');
  assert.equal(found.refusal.key, 'ai.themeUnknown');
  assert.equal(found.command, null);
  assert.deepEqual(found.kinds, []);
  assert.equal(r.aiLiveKind(found, 'Change the theme to nonsense'), 'instant');
  assert.equal(r.aiLiveRefuses(found), true);
  for (const wish of ['Change the theme to something calmer', 'Change the theme to a calmer one', 'Change the theme to calmer', 'Change the theme to match our brand colours', 'Change the theme', 'Make it shorter', 'Verander het thema naar iets rustigers']) {
    assert.equal(route(wish).refusal, null, wish);
  }
  assert.equal(r.aiEditCommand('Make it dark', SLIDES, 2, THEMES).theme, 'Dark');
  assert.equal(r.aiEditCommand('Make this deck light', SLIDES, 2, THEMES).theme, 'Light');
  assert.equal(r.aiEditCommand('Thema naar Licht', SLIDES, 2, THEMES.concat([])).theme, 'Light');
  assert.equal(r.aiEditCommand('Switch to dark mode', SLIDES, 2, THEMES).theme, 'Dark');
  assert.equal(r.aiEditCommand('Make it punchier', SLIDES, 2, THEMES), null);
});
test('A5: comma lists of slides, and a delete of several is refused without a command', () => {
  assert.deepEqual(route('Hide slides 3, 4 and 5').command.slides, [3, 4, 5]);
  assert.deepEqual(route('Hide slide 3, 5 and 7').command.slides, [3, 5, 7]);
  assert.deepEqual(route('Unhide slides 3, 4, 5').command.slides, [3, 4, 5]);
  assert.deepEqual(route('Duplicate slides 3, 4 and 5').command.slides, [3, 4, 5]);
  const del = route('Delete slide 3, 4 and 5');
  assert.equal(del.remove, true);
  assert.equal(del.command, null);
  assert.deepEqual(del.list, [3, 4, 5]);
  assert.equal(r.aiLiveRefuses(del), true);
  assert.equal(r.aiLiveRefuses(route('Delete slide 4')), false);
  assert.equal(r.aiLiveRefuses(route('Hide slides 3 to 5')), false);
  assert.equal(route('Make slide 3, 5 points shorter').list, null);
});
test('A6: a rename of two slides is refused at once', () => {
  for (const request of ['Rename slide 3 and 4 to Pricing', 'Rename slides 3 and 4 to Pricing', 'Rename slides 3 to 5 to Pricing']) {
    const found = route(request);
    assert.equal(found.refusal.key, 'ai.refuseRenameMany', request);
    assert.equal(found.command, null, request);
    assert.deepEqual(found.kinds, [], request);
    assert.equal(r.aiLiveKind(found, request), 'instant', request);
  }
  assert.equal(route('Rename slide 3 to Pricing').command.kind, 'rename');
  assert.equal(route('Rename slide 3 to Pricing and costs').command.text, 'Pricing and costs');
});
test('A7: times as 1:30, and "Noem dia 2: Overzicht"', () => {
  const seconds = request => { const found = r.aiEditCommand(request, SLIDES, 2, THEMES); return found && [found.kind, found.slide, found.seconds]; };
  assert.deepEqual(seconds('Set time of slide 4 to 1:30'), ['time', 4, 90]);
  assert.deepEqual(seconds('Set the time of slide 4 to 1:30'), ['time', 4, 90]);
  assert.equal(seconds('Set slide 4 to 90 seconds'), null);   // (the older time action keeps "set slide N to X": ai-253, ai-254, ai-262)
  assert.deepEqual(seconds('Zet de tijd van dia 3 op 1:05'), ['time', 3, 65]);
  assert.equal(seconds('Set slide 4 to 0:00'), null);
  assert.equal(seconds('Set slide 4 to Dark'), null);
  const named = r.aiEditCommand('Noem dia 2: Overzicht', SLIDES, 2, THEMES);
  assert.deepEqual([named.kind, named.slide, named.text], ['rename', 2, 'Overzicht']);
  assert.equal(r.aiEditCommand('Noem dia 3 naar Prijzen', SLIDES, 2, THEMES).text, 'Prijzen');
});

// ---- A8 and A9: the wording of Ready to present and Check my slides ----
const uiKeys = (key, values) => (values && values.count !== undefined ? key + ':' + values.count : key);
const words = load([['readyUnderPlan', '20e-editor-ready.js'], ['countText', '17-editor-core.js'], ['checkSummary', '19-tools-check-result.js']], { ui: uiKeys });
test('A8: a talk that fills little of its length says how much is planned', () => {
  assert.deepEqual(plain(words.readyUnderPlan(30, 10)), { planned: '0:30', minutes: 10, left: '9:30' });
  assert.deepEqual(plain(words.readyUnderPlan(0, 5)), { planned: '0:00', minutes: 5, left: '5:00' });
  assert.deepEqual(plain(words.readyUnderPlan(479, 10)), { planned: '7:59', minutes: 10, left: '2:01' });
  assert.equal(words.readyUnderPlan(480, 10), null);   // (80% is close enough)
  assert.equal(words.readyUnderPlan(600, 10), null);
  assert.equal(words.readyUnderPlan(30, 0), null);   // (no talk length: another sentence)
  assert.equal(words.readyUnderPlan(30, NaN), null);
});
test('A9: no problems but example texts left is not "No problems"', () => {
  const group = (kind, count = 1) => ({ kind, items: Array.from({ length: count }, () => [0, 0, 0, [], 0, 0]) });
  assert.equal(words.checkSummary.call({}, [group('sample')]), 'editor.checkSummaryNothingWrong editor.checkSummaryUnfinishedOne:1');
  assert.equal(words.checkSummary.call({}, [group('sample'), group('sample')]), 'editor.checkSummaryNothingWrong editor.checkSummaryUnfinished:2');
  assert.equal(words.checkSummary.call({}, [group('sample'), group('note')]), 'editor.checkSummaryNothingWrong editor.checkSummaryUnfinishedOne:1, editor.checkSummaryComment:1');
  assert.equal(words.checkSummary.call({}, [group('fit'), group('sample')]), 'editor.checkSummaryProblem:1, editor.checkSummarySample:1', 'with a problem the old words stay');
  assert.equal(words.checkSummary.call({}, []), 'editor.checkSummaryNoProblems');
  assert.equal(words.checkSummary.call({}, [group('heavy')]), 'editor.checkSummaryHeavy:1', 'round 302: never "No problems" next to a row to look at');
  assert.equal(words.checkSummary.call({}, [group('eye', 4), group('heavy')]), 'editor.checkSummaryEyes:4, editor.checkSummaryHeavy:1');
  assert.equal(words.checkSummary.call({}, [group('sample'), group('heavy')]), 'editor.checkSummaryHeavy:1, editor.checkSummarySample:1');
  assert.equal(words.checkSummary.call({}, [group('note')]), 'editor.checkSummaryNoProblems, editor.checkSummaryComment:1');
});

// ---- A10 and A11: importing an outline or notes ----
const OUTLINE_PART = '17-editor-outline-pictures.js';
const outline = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'dataParse', 'dataFormula', 'dataBody', 'dataNumber', 'dataDecimalMark', 'dataHasHeader', 'dataBlankCorner', 'tableMarkOf', 'tableRuleLine', 'tableCellsOf', 'tableOfCells', 'tableRunsOf', 'notesBulletOf', 'notesInCapitals', 'notesCalm', 'notesPrepass', 'outlineWhenOf', 'outlineLooseFigure', 'OUTLINE_COMPARE_WORDS', 'OUTLINE_COLUMN_HEADS', 'OUTLINE_THANKS', 'outlineAutoKind', 'outlineVary', 'notesStart',
  ['parse', OUTLINE_PART], ['skipper', OUTLINE_PART], ['addLine', OUTLINE_PART], ['clean', OUTLINE_PART], ['numberOf', OUTLINE_PART], ['decide', OUTLINE_PART]].filter(entry => true), { ...pageStub('en'), MAX: 60, outlineSlides: { titleOf: slide => slide.title } });
test('A10: a lone "#" is the title slide, two "#" are chapters', () => {
  const made = text => plain(outline.notesStart.withTitle.call(outline.notesStart, plain(outline.parse(text)).slides));
  const one = made('# My talk\n## Why\n- a\n- b');
  assert.deepEqual(one.map(slide => slide.kind + ':' + slide.title), ['title:My talk', 'points:Why']);
  const two = made('# My talk\n## Why\n- a\n- b\n# Part two\n## How\n- c\n- d');
  assert.deepEqual(two.map(slide => slide.kind + ':' + slide.title), ['title:My talk', 'chapter:My talk', 'points:Why', 'chapter:Part two', 'points:How']);   // (two "#": both stay chapters, r257b)
  const own = made('title: Our talk\n# Part one\n## Why\n- a');
  assert.deepEqual(own.map(slide => slide.kind + ':' + slide.title), ['title:Our talk', 'chapter:Part one', 'points:Why']);
  assert.deepEqual(made('## Just a slide\n- a\n- b').map(slide => slide.kind), ['title', 'points']);
  assert.deepEqual(plain(outline.notesStart.withTitle.call(outline.notesStart, [{ kind: 'statement', title: 'Sales update', points: [], numbers: [], notes: [] }])).map(slide => slide.kind + ':' + slide.title), ['title:Sales update']);   // (round 318: one line of notes is one slide)
});
test('A11: Dutch and French notes lines are notes; thanks lines of three languages close the talk', () => {
  const run = text => plain(outline.parse(outline.notesPrepass(text.split('\n')).join('\n'))).slides;
  assert.deepEqual([run('## A\nNotitie: zeg dit\n- punt')[0].points, run('## A\nNotitie: zeg dit\n- punt')[0].notes], [['punt'], ['zeg dit']]);
  assert.deepEqual(run('## A\n- x\nNotities: zeg dit\n- y')[0].notes, ['zeg dit']);
  assert.deepEqual(run('## A\nnotes : dis ceci\n- point')[0].notes, ['dis ceci']);
  assert.deepEqual(run('## A\nRemarque : dis ceci\n- point')[0].notes, ['dis ceci']);
  for (const line of ['Thanks for listening', 'Thank you for your attention', 'Bedankt voor jullie aandacht', 'Dank u wel voor uw aandacht', 'Merci de votre attention', 'Merci pour votre écoute!']) {
    assert.equal(outline.OUTLINE_THANKS.test(line), true, line);
  }
  for (const line of ['Thanks to the team for the plan', 'Merci de répondre avant lundi', 'Bedankt voor de bijdrage van Jan']) assert.equal(outline.OUTLINE_THANKS.test(line), false, line);
});
test('final: colours and modes are never a theme refusal; selection keeps "Make it dark"; "at 10:30" is no duration', () => {
  const go = (request, selection) => plain(r.aiRoute(request, { slides: SLIDES, chosen: '', selection: !!selection, current: 2, themes: THEMES }));
  for (const selection of [false, true]) {
    for (const wish of ['Change the colour to green', 'Change the colours to blue', 'Change colours to warm']) {
      const found = go(wish, selection);
      assert.equal(found.refusal, null, wish + ' ' + selection);
      assert.equal(found.command, null, wish + ' ' + selection);
      assert.ok(found.kinds.length > 0, wish + ' goes to the model');
    }
    for (const wish of ['Go to edit mode', 'Use the reading mode', 'Go fullscreen mode']) assert.equal(go(wish, selection).refusal, null, wish);
    const dark = go('Make the presentation dark', selection);
    assert.equal(dark.command && dark.command.theme, 'Dark', 'Make the presentation dark ' + selection);
  }
  assert.equal(go('Change the theme to nonsense', false).refusal.key, 'ai.themeUnknown');
  assert.equal(go('Change the theme to nonsense', true).refusal, null);
  assert.equal(go('Make it dark', false).command.theme, 'Dark');
  assert.equal(go('Make it dark', true).command, null);
  assert.equal(go('Make this deck light', true).command.theme, 'Light');
  assert.equal(r.aiEditCommand('Set the time of slide 4 to 1:30', SLIDES, 2, THEMES).seconds, 90);
  assert.equal(r.aiEditCommand('Set the time of slide 4 at 10:30', SLIDES, 2, THEMES), null);
  assert.equal(r.aiEditCommand('Set the time of slide 4 at 90 seconds', SLIDES, 2, THEMES).seconds, 90);
});
