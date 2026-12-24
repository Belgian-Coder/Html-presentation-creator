// Round 295 B, the AI assistant and Share and export review: the quick-start chips that work now (no Hide first, none that hides the only slide shown), a hide refused when the talk
// would have no slide left, "1 slide" in a missing-slide answer, a rewrite that is only a guess, "add a slide" routed the same in English, Dutch and French, the planned seconds
// and the spotlight settings kept out of audience and review copies (COPY_POLICY, the same rows in deck.py), and the Share and export button that says whether it saves at once.
// The browser flow is ui_flows part r295b (tests/ui_flows_r295b.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub, englishUi, fillIn, uiText, readRepo, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const chips = load(['AI_REWRITE_WORDS', 'aiInstantChipKeys', 'aiShownAfterHide', 'aiSlideMissingKey', 'aiRouteGuessed']);
const slide = (attributes = {}) => ({ hasAttribute: name => name in attributes });

test('the instant chips start with a new slide, never with Hide; Hide only when another slide stays in the talk', () => {
  const many = plain(chips.aiInstantChipKeys(5)), one = plain(chips.aiInstantChipKeys(1));
  assert.notEqual(many[0], 'ai.chipHide');
  assert.equal(many[0], 'ai.chipLayout');
  assert.ok(many.includes('ai.chipHide'));
  assert.ok(!one.includes('ai.chipHide'));
  assert.ok(!plain(chips.aiInstantChipKeys(0)).includes('ai.chipHide'));
  for (const key of many) assert.ok(uiText(key), key);
});

test('a hide that leaves no slide to present is caught: hidden and backup slides do not count', () => {
  const a = slide(), b = slide({ 'data-skip': '' }), c = slide({ 'data-backup': '' }), d = slide();
  assert.equal(chips.aiShownAfterHide([a], [a]), 0);
  assert.equal(chips.aiShownAfterHide([a, b, c], [a]), 0);
  assert.equal(chips.aiShownAfterHide([a, b, c, d], [a]), 1);
  assert.equal(chips.aiShownAfterHide([a, d], []), 2);
  assert.ok(uiText('ai.cmdHideLastShown'));
});

test('"There is no slide N" says "1 slide" for a deck of one, "N slides" otherwise', () => {
  const said = (count, place) => englishUi(chips.aiSlideMissingKey(count, place), { number: 2, count });
  assert.equal(said(1), 'There is no slide 2: the presentation has 1 slide.');
  assert.equal(said(3), 'There is no slide 2: the presentation has 3 slides.');
  assert.match(said(1, true), /has 1 slide\. The new slide goes after/);
  assert.match(said(4, true), /has 4 slides\./);
  assert.doesNotMatch(said(1) + said(1, true), /\b1 slides\b/);
});

test('a rewrite that names no part of the slide and no change is a guess; one that does is not', () => {
  for (const request of ['Write me a poem about the sea', 'Schrijf een gedicht over de zee', 'Écris un poème sur la mer']) assert.ok(chips.aiRouteGuessed(request, 'rewrite'), request);
  for (const request of ['Rends tout plus court', 'Make the title shorter', 'Rewrite this slide', 'Maak deze dia korter', 'Make it punchier', 'Fix the typos', 'Vertaal de tekst']) assert.ok(!chips.aiRouteGuessed(request, 'rewrite'), request);
  assert.ok(!chips.aiRouteGuessed('Write me a poem about the sea', 'slide'), 'only a rewrite can be a guess');
  assert.equal(uiText('ai.understoodGuess'), 'Not sure what you mean. My guess:');
});

const ROUTE = ['AI_SLIDE_WORD', 'AI_LAYOUT_NOUNS', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_SLIDE_ITSELF', 'AI_CHART_NOUNS', 'AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS',
  'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'aiThanksSlideAsked', 'aiChapterEndPlace', 'AI_ORDINAL_WORDS', 'AI_SLIDE_NUMBER', 'AI_SLIDE_END', 'AI_KEY_NAMES', 'AI_ROUTE_KINDS',
  'aiSlideOfRequest', 'aiLayoutAsked', 'aiLayoutIn', 'aiFixLayoutTypos', 'aiLayoutWords', 'aiOneEdit', 'aiClosingAsked', 'aiAsksDelete', 'aiRoute', 'aiLostFacts',
  'aiRouteAction', 'aiRouteParts', 'aiRouteWith', 'aiRouteFixKey', 'aiRememberFix',
  'aiActionsFor', 'aiAsksNewSlide', 'aiChooseScope', 'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiTotalSeconds', 'aiAssistantSchema', 'aiNewSlidePlace', 'aiPlansTalk', 'aiShorterAsk',
  'AI_COURTESY', 'aiCourtesy', 'aiSlideRef', 'aiMoveWhere', 'aiMoveTarget', 'aiNewLayoutAsked', 'aiBareNewSlide', 'aiProofreadAsked', 'AI_COMMAND_VERBS', 'aiNumbersOf', 'aiSlideNumbers', 'aiCopiesAsked', 'aiNotThis', 'aiCommandAlias', 'aiPlainCommand', 'aiLiteralText', 'aiSecondsOf', 'aiEditCommand', 'aiTextSizeAsked',
  'AI_LANGUAGE_WORDS', 'aiLanguageIn', 'AI_REWRITE_WORDS', 'aiTranslateTarget', 'aiLiveKind', 'aiLiveRefuses', 'aiWritesText', 'aiCapabilityAsked', 'aiHowToAsked', 'aiMenuAsked', 'aiRelatedChips',
  'AI_TALK_NUMBERS', 'aiDraftsTalk'];
const a = load(ROUTE, pageStub('en'));
const slides = Array.from({ length: 8 }, (unused, at) => ({ name: 's' + (at + 1), title: 'Topic ' + (at + 1) }));
const routeOf = text => { const found = a.aiRoute(text, { slides, current: 2, chosen: '', selection: false, themes: [] }); return { action: a.aiRouteAction(found), kinds: plain(found.kinds), place: plain(found.place), command: plain(found.command), bare: a.aiBareNewSlide(text) }; };

test('"add a slide" takes the same route in English, Dutch and French (a bare new slide, the same place)', () => {
  const groups = [['Add a slide', 'Voeg een dia toe', 'Ajoute une diapositive'], ['Add a slide at the end', 'Voeg een dia toe aan het einde', 'Ajoute une diapositive à la fin']];
  for (const group of groups) {
    const [english, ...others] = group.map(routeOf);
    assert.equal(english.action, 'slide');
    assert.ok(english.bare);
    for (const [at, other] of others.entries()) assert.deepEqual(other, english, group[at + 1]);
  }
});

const policy = load([...DATA_BLOCK_PIECES, 'COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'isEmptyData', 'applyCopyPolicy'], { parseJsonOr: (text, fallback) => { try { return JSON.parse(text); } catch (error) { return fallback; } } });
const deckOf = () => parseDocument('<div id="deck" data-spotlight=\'{"sizePercent":20}\'><div id="stage"><section class="scene" data-name="a" data-estimate="45"><h1>A</h1></section></div></div>');
const made = options => { const doc = deckOf(); policy.applyCopyPolicy(doc, policy.copyDestinations(options)); return { estimate: doc.querySelector('section.scene').getAttribute('data-estimate'), spotlight: doc.getElementById('deck').getAttribute('data-spotlight') }; };

test('audience (slides only) and review copies drop the planned seconds and the spotlight settings; a narrated copy keeps its seconds; a presenting copy keeps its seconds (round 303: not this browser\'s spotlight); only the author\'s own file keeps both', () => {
  for (const options of [{ withoutEditor: true, withoutPresenter: true, withoutNotes: true }, { review: true }]) assert.deepEqual(made(options), { estimate: null, spotlight: null }, JSON.stringify(options));
  assert.deepEqual(made({ narrated: true }), { estimate: '45', spotlight: null });
  for (const options of [{ withoutEditor: true }, { withoutPresenter: true }, { withoutEditor: true, showPack: true }, { previewCopy: true, withoutEditor: true }]) assert.deepEqual(made(options), { estimate: '45', spotlight: null }, JSON.stringify(options));
  assert.deepEqual(made({}), { estimate: '45', spotlight: '{"sizePercent":20}' });
});

test('deck.py keeps the same two rows (its export of a slides-only copy drops them too)', () => {
  const deckpy = readRepo('.claude/skills/animated-presentation/scripts/deck.py');
  assert.match(deckpy, /\('noNarration', 'attr', 'data-estimate', 'section\.scene'\)/);
  assert.match(deckpy, /\('view slidesOnly noPresenter', 'attr', 'data-spotlight'\)/);
  const receipt = readRepo('src/js/20e-editor-copy-receipt.js'), share = readRepo('src/js/20e-editor-share.js');
  assert.match(receipt, /'data-spotlight': 'copy\.receipt\.spotlight'/);
  assert.match(share, /'data-estimate': 'share\.privEstimates', 'data-spotlight': 'share\.privPointer'/);
});

test('Share and export: "Save" saves at once, "Choose and save…" when a second window asks; the Images card names the file type of each choice', () => {
  const { goKey } = load([['goKey', '20e-editor-share.js']]);
  assert.equal(goKey({ id: 'audience' }), 'share.save');
  assert.equal(goKey({ id: 'images', asks: true }), 'share.saveChoose');
  assert.equal(goKey({ id: 'print', go: 'share.print', asks: true }), 'share.print');
  assert.equal(uiText('share.save'), 'Save');
  assert.equal(uiText('share.saveChoose'), 'Choose and save…');
  const share = readRepo('src/js/20e-editor-share.js');
  assert.match(share, /id: 'images', icon: 'image', badge: 'PNG', badges: \{ carousel: 'PDF', pptx: 'PPTX', thumbnail: 'JPEG' \}/);
  for (const id of ['elsewhere', 'images', 'reading']) assert.match(share, new RegExp("id: '" + id + "'[^\\n]*asks: true"), id);
  assert.equal(fillIn(uiText('toast.noSlideNamed'), { name: 'x' }), 'No slide is named “x”: the talk starts at its first slide.');
});
