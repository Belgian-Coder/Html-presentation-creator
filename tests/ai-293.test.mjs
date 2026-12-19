// Round 293, the AI assistant fixes of the review panel: how-to and "where is" questions answered from the menus whatever is selected, the live "Understood as" that matches
// what Ask does (redo, how-to, a bare new slide), a whole new talk ("Draft a five-slide talk about …"), Apply's state (a chip changed, nothing ticked, no compose field after Enter),
// no Code lines as prose, an instant result in its own row, the status line that follows the model's phase, the waiting card, the "Try:" chips with a proposal, focus after ×,
// redo pruned like every command, and Dutch and French help words. The browser flow is ui_flows part r293ai (tests/ui_flows_r293ai.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub, englishUi, readRepo } from './helpers.mjs';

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
const route = (text, selection) => plain(a.aiRoute(text, { slides, current: 2, chosen: '', selection: !!selection, themes: [] }));
const understood = load([['routeFor', '17-editor-ai-understood.js'], ['fixedWords', '17-editor-ai-understood.js']], { aiRoute: a.aiRoute, aiMenuAsked: a.aiMenuAsked, aiTranslateTarget: a.aiTranslateTarget, aiCapabilityAsked: a.aiCapabilityAsked, aiTalkShorterAsked: load(['aiTalkShorterAsked']).aiTalkShorterAsked,
  aiDraftsTalk: a.aiDraftsTalk, aiRouteAction: a.aiRouteAction, aiSlideNumbers: a.aiSlideNumbers, AI_LANGUAGE_ENGLISH: { fr: 'French', nl: 'Dutch', en: 'English' }, LANGUAGE_NAMES: {}, ui: englishUi, formatMinutesSeconds: s => String(s), aiShorter: { total: () => 0 } });
const routeFor = (request, selection) => plain(understood.routeFor.call({ fixedRoute: () => null }, request, { slides, current: 2, chosen: '', selection: !!selection, themes: [] }).route);
const help = load(['AI_HELP_WORDS', 'AI_HELP_ALIKE', 'aiHelpWeak']);   // (AI_HELP_WORDS reads on to the help helpers after it)

const HOW_TO = ['how do I add a picture?', 'how do I change the font?', 'How do I export as PDF?', 'Hoe voeg ik een tabel toe?', 'Comment exporter en PDF ?', 'Hoe sla ik dit op?', 'Comment ajouter une image ?'];
const WHERE_IS = ['where is the presenter view?', 'Where are the speaker notes?', "Where's the timeline?", 'Waar staat de tijdlijn?', 'Waar is de presentatorweergave?', "Où est l'export ?", 'Où se trouve le mode présentateur ?'];

test('how-to and "where is" questions are how-tos, in English, Dutch and French; a request that starts with "where it says" is not', () => {
  for (const request of HOW_TO.concat(WHERE_IS)) assert.ok(a.aiHowToAsked(request), request);
  for (const request of ['Where it says 2020, write 2024', 'Make the title shorter', 'Waarom is dit zo lang', 'Draft a five-slide talk about Beethoven']) assert.ok(!a.aiHowToAsked(request), request);
});

test('how-to and "where is" questions are never a Rewrite of the selection', () => {
  for (const request of HOW_TO.concat(WHERE_IS)) {
    const found = routeFor(request, true);
    assert.equal(a.aiRouteAction(found), 'answer', request);
    assert.deepEqual(found.kinds, [], request);
  }
});

test('Ask: with no model ready, a how-to or "where is" question is answered from the menus even with a text selected', async () => {
  for (const request of HOW_TO.concat(WHERE_IS)) {
    const asked = [];
    const ctx = load([['askModelFor', '17-editor-ai-assistant-ask-2.js']], { aiHowToAsked: a.aiHowToAsked, aiBareNewSlide: a.aiBareNewSlide, aiWritesText: () => true, aiUnderstood: { routeOf: () => null }, ui: englishUi });
    const self = { readModel: async () => ({ state: 'not-set-up', provider: 'local' }), answerHowTo: (text) => asked.push(text), panel: { classList: { add() {}, remove() {} } } };
    await ctx.askModelFor.call(self, request, { scope: 'selection', pick: { scene: {} }, point: '', say() {}, note() {} });
    assert.deepEqual(asked, [request], request);
  }
});

test('the live "Understood as" matches what Ask does: how-to, a bare new slide and redo are instant with no model; a how-to goes to a ready model', () => {
  for (const request of HOW_TO.concat(WHERE_IS)) {
    assert.equal(a.aiLiveKind(route(request, true), request, true), 'instant', request);
    assert.equal(a.aiLiveKind(route(request, true), request, false), 'model', request + ' (a model is ready)');
  }
  for (const request of ['Add a slide', 'add a slide after this one', 'Voeg een dia toe', 'Ajoute une diapositive']) assert.equal(a.aiLiveKind(route(request), request, true), 'instant', request);
  for (const request of ['redo', 'Redo', 'redo that', 'opnieuw doen', 'rétablir']) {
    const found = routeFor(request);
    assert.equal(found.command && found.command.kind, 'redo', request);
    assert.equal(a.aiLiveKind(found, request, true), 'instant', request);
    assert.equal(understood.fixedWords(found), 'Redo the last change', request);
  }
  const live = load([['words', '17-editor-ai-live.js']], { aiUnderstood: { fixedWords: () => '' }, aiHowToAsked: a.aiHowToAsked, ui: englishUi, aiRouteParts: () => [] });
  assert.equal(live.words(route('how do I add a picture?', true), slides, 8, 'how do I add a picture?', true), 'Where it is in the menus');
  assert.equal(englishUi('ai.routeCmdRedo'), 'Redo the last change');
});

test('"Draft a five-slide talk about …" is a whole new talk (Slides from my notes), never "This slide · Rewrite"', () => {
  const table = [['Draft a five-slide talk about Beethoven', 5], ['Write a talk about climate change', 0], ['Make a 10-slide deck on pricing', 10], ["Maak een presentatie van vijf dia's over Beethoven", 5],
    ['Schrijf een lezing over Mozart', 0], ['Rédige un exposé sur Beethoven', 0], ['Crée une présentation de 6 diapositives sur Rome', 6], ['Please draft a new presentation about our roadmap', 0]];
  for (const [request, count] of table) {
    assert.deepEqual(plain(a.aiDraftsTalk(request)), { slides: count }, request);
    const found = routeFor(request, true);
    assert.equal(a.aiRouteAction(found), 'talk', request);
    assert.equal(found.scope, 'deck', request);
    assert.equal(a.aiLiveKind(found, request, false), 'instant', request);
    assert.equal(understood.fixedWords(found), count ? 'A whole new talk of ' + count + ' slides: Slides from my notes' : 'A whole new talk: Slides from my notes', request);
  }
  for (const request of ['Make this presentation shorter', 'Make the talk about AI shorter', 'Add a slide about pricing', 'Write notes for this slide', 'Draft a new slide about pricing', 'Rewrite the title']) {
    assert.equal(a.aiDraftsTalk(request), null, request);
    assert.notEqual(a.aiRouteAction(routeFor(request)), 'talk', request);
  }
});

/** A small stand-in for the panel: the Apply button, the tick boxes and the classes. */
function applyPanel(ticks, differs) {
  const attributes = {}, go = { disabled: false, title: '', setAttribute(name, value) { attributes[name] = value; }, removeAttribute(name) { delete attributes[name]; if (name === 'title') this.title = ''; }, attributes };
  const boxes = ticks.map(checked => ({ checked }));
  return { go, panel: { querySelector: selector => (/apply/.test(selector) ? go : null), querySelectorAll: () => boxes }, routeChanged: () => differs };
}

test('Apply: off while a chip differs; marked unavailable (aria-disabled, still says why) while no row is ticked; on with a tick', () => {
  const ctx = load([['drawApplyState', '17-editor-ai-assistant-rows.js']], { ui: englishUi });
  const none = applyPanel([false, false], false);
  ctx.drawApplyState.call(none);
  assert.equal(none.go.disabled, false);
  assert.equal(none.go.attributes['aria-disabled'], 'true');
  assert.equal(none.go.title, englishUi('ai.noneTicked'));
  const ticked = applyPanel([false, true], false);
  ctx.drawApplyState.call(ticked);
  assert.equal(ticked.go.disabled, false);
  assert.equal(ticked.go.attributes['aria-disabled'], undefined);
  const changed = applyPanel([true], true);
  ctx.drawApplyState.call(changed);
  assert.equal(changed.go.disabled, true);
  assert.equal(changed.go.attributes['aria-disabled'], undefined);
  assert.equal(changed.go.title, englishUi('ai.routeAskFirst'));
});

test('Apply after Enter: a new proposal never unfolds the folded ask field; the keyboard goes to the proposal', () => {
  const classes = new Set(), heading = { focused: false, focus() { this.focused = true; } };
  const compose = { contains: () => true, getClientRects: () => [] };
  const bar = { parentElement: { classList: { toggle() {} } }, querySelector: () => ({}), hidden: true };
  const panel = { classList: { contains: name => classes.has(name), toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)), add: name => classes.add(name), remove: name => classes.delete(name) },
    querySelector: selector => (selector === '.ai-apply-bar' ? bar : selector === '.ai-compose' ? compose : selector === '.ai-actions .ai-heading' ? heading : null) };
  const ctx = load([['drawApply', '17-editor-ai-assistant-rows.js']], { document: { activeElement: {} }, matchMedia: () => ({ matches: false }), escapeHtml: text => text, ui: englishUi });
  ctx.drawApply.call({ panel, drawApplyState() {} }, true);
  assert.ok(!classes.has('is-composing'), 'no is-composing for a new proposal');
  assert.ok(classes.has('has-proposal'));
  assert.ok(heading.focused, 'the proposal heading has the keyboard');
});

test('the AI never reads a Code window as prose: textsOf leaves out its lines, title and language', () => {
  const at = selector => ({ closest: wanted => (wanted.split(',').map(each => each.trim()).some(each => each === selector) ? {} : null), textContent: 'words' });
  const units = [{ kind: 'text', element: at('h2') }, { kind: 'text', element: at('.fx-code') }, { kind: 'text', element: at('code') }, { kind: 'text', element: at('table') }, { kind: 'text', element: at('p') }];
  const ctx = load(['AI_NOT_PROSE', ['textsOf', '17-editor-ai-assistant-ask.js']], { runSafely: (name, work) => work(), editorLanguages: { unitsOf: () => units }, aiWriting: { textsOf: () => [] } });
  assert.equal(ctx.textsOf({}).length, 2);
  assert.match(ctx.AI_NOT_PROSE, /\.fx-code/);
});

test('an instant command\'s result gets its own row right after its "Understood as" line; the footer is then for screen readers', () => {
  const made = [], classes = new Set();
  const understoodLine = { matches: selector => /ai-understood/.test(selector), after(line) { made.push(['after', line]); } };
  const progress = { textContent: 'Opened slide 4 “Topic 4”.', classList: { contains: name => classes.has(name), add: name => classes.add(name) } };
  const log = { children: [understoodLine], prepend(line) { made.push(['prepend', line]); } };
  const panel = { querySelector: selector => (selector === '.ai-progress' ? progress : selector === '.ai-log' ? log : null) };
  const ctx = load([['echoInstant', '17-editor-ai-assistant-check.js']], { ui: englishUi, document: { createElement: () => ({}) } });
  ctx.echoInstant.call({ panel });
  assert.equal(made.length, 1);
  assert.equal(made[0][0], 'after');
  assert.equal(made[0][1].className, 'ai-instant-said');
  assert.equal(made[0][1].textContent, 'Opened slide 4 “Topic 4”.');
  assert.ok(classes.has('is-echoed'));
  ctx.echoInstant.call({ panel });
  assert.equal(made.length, 1, 'said once');
});

test('the status line stops saying "Reading the guide" once the model writes', () => {
  const said = [], progress = { textContent: englishUi('ai.readingGuide') };
  const localAI = { warmingNow: true, activity: null };
  const ctx = load([['sayPhase', '17-editor-ai-assistant-open.js']], { ui: englishUi, localAI });
  const self = { panel: { querySelector: () => progress } }, run = { say: text => { said.push(text); progress.textContent = text; } };
  ctx.sayPhase.call(self, run);
  assert.deepEqual(said, []);
  localAI.warmingNow = false; localAI.activity = { phase: 'reading' };
  ctx.sayPhase.call(self, run);
  localAI.activity = { phase: 'writing' };
  ctx.sayPhase.call(self, run); ctx.sayPhase.call(self, run);
  assert.deepEqual(said, ['Thinking…', 'Writing the answer…']);
  progress.textContent = englishUi('ai.assistantFixing');
  ctx.sayPhase.call(self, run);
  assert.equal(said.length, 2, 'a line about something else stays');
});

test('the waiting card names the smaller model\'s real size, hides Stop while it waits, and has no stray bullet; the "Try:" chips fold with a proposal', () => {
  const size = load(['aiLocalSize'], { fileSizeText: bytes => bytes + ' B' }).aiLocalSize(1023645440);
  assert.equal(englishUi('ai.downloadSmaller', { name: 'Granite 4.0 1b Q4_K_M', size }), 'Smaller model: Granite 4.0 1b Q4_K_M, 1.02 GB…');
  const panelSource = readRepo('src/js/17-editor-ai-assistant-panel.js') + readRepo('src/js/17-editor-ai-assistant-open.js');
  assert.match(panelSource, /if \(stop\) stop\.hidden = true;/);
  assert.match(panelSource, /aiDlModel\('granite'\)/);
  const css = readRepo('src/css/editor-ai.css');
  assert.match(css, /\.editor-assistant\.has-proposal \.ai-empty\.is-compact \{ display: none; \}/);
  assert.match(css, /\.ai-log \.ai-note-fold \{ list-style: none;/);
  assert.match(readRepo('src/js/17-editor-ai-assistant-check.js'), /line\.className = 'ai-note-fold'/);
});

test('closing the AI assistant with × gives the keyboard to the AI menu button when the opener row is gone', () => {
  let focused = '';
  const menu = { getClientRects: () => [{}], focus: () => { focused = 'menu'; } };
  const ctx = load([['close', '17-editor-ai-assistant-open.js']], {
    editor: { isOpen: () => true, element: { classList: { remove() {} }, querySelector: selector => (/data-menu-id="ai"/.test(selector) ? menu : null) }, focusRegion: () => { focused = 'canvas'; } },
    editorCanvas: { refitIfResized() {} }, isTabStop: () => true, document: { addEventListener() {} } });
  const self = { panel: { hidden: false }, controller: null, opener: { isConnected: false }, stop() {}, listen() {}, outlineRow() {}, coverBehind() {} };
  ctx.close.call(self);
  assert.equal(focused, 'menu');
});

test('redo keeps its step with the same pruning and 50-entry limit as every command', () => {
  const history = Array.from({ length: 60 }, (unused, at) => ({ id: at }));
  const ctx = load([['keepStep', '17-editor-ai-commands-run.js']], { editor: { history } });
  const self = { steps: [{ step: { id: 'gone' }, text: 'old' }] };
  history.forEach((step, at) => ctx.keepStep.call(self, { step, text: 'change ' + at }));
  assert.equal(self.steps.length, 50);
  assert.equal(self.steps[0].text, 'change 10');
  assert.equal(self.last.text, 'change 59');
  assert.ok(!self.steps.some(entry => entry.text === 'old'), 'a step the editor no longer has goes');
  assert.match(readRepo('src/js/17-editor-ai-commands-run.js'), /if \(step\) this\.keepStep\(/);
});

test('help words: common Dutch and French terms find the menu item', () => {
  const ITEMS = [
    { id: 'insert-table', path: 'Insert › Table…', words: 'table grid rows columns' },
    { id: 'insert-chart', path: 'Insert › Chart…', words: 'chart graph bars' },
    { id: 'share-export', path: 'File › Share and export…', words: 'share export send copy' },
    { id: 'export-pdf', path: 'File › Share and export… › Print or save as PDF…', words: 'print pdf handout paper' },
    { id: 'save', path: 'File › Save', words: 'store keep autosave draft' },
    { id: 'insert-image', path: 'Insert › Picture…', words: 'image photo picture' },
  ];
  const table = [['Hoe voeg ik een tabel toe?', 'insert-table'], ['Comment ajouter un tableau ?', 'insert-table'], ['Hoe maak ik een grafiek?', 'insert-chart'], ['Comment insérer un graphique ?', 'insert-chart'],
    ['Hoe exporteer ik mijn presentatie?', 'share-export'], ['Comment exporter ?', 'share-export'], ['Hoe kan ik afdrukken?', 'export-pdf'], ['Comment imprimer ?', 'export-pdf'],
    ['Hoe kan ik opslaan?', 'save'], ['Comment enregistrer ?', 'save']];
  for (const [request, id] of table) {
    const best = help.aiHelpItems(ITEMS, request, 1)[0];
    assert.equal(best && best.id, id, request);
    assert.ok(!help.aiHelpWeak(best, request), request + ' is a real answer');
  }
});
