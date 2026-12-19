// Round 291, fixer B (the AI review): how-to questions in Dutch and French (F1), Bigger / Smaller text said other ways and 25% for "much" (F2), "undo" twice (F3),
// "add a slide" with no model (F4), the outline preview's numbers (F5), first slide, a theme without a verb, redo, save, print, export as PDF and zoom (F6),
// the From my notes tile (F7) and the name a fresh talk's first save suggests (F8). The browser flow is ui_flows part r291b (tests/ui_flows_r291b.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub, englishUi, readRepo } from './helpers.mjs';

const ROUTE = ['AI_SLIDE_WORD', 'AI_LAYOUT_NOUNS', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_SLIDE_ITSELF', 'AI_CHART_NOUNS', 'AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS',
  'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'aiThanksSlideAsked', 'aiChapterEndPlace', 'AI_ORDINAL_WORDS', 'AI_SLIDE_NUMBER', 'AI_SLIDE_END', 'AI_KEY_NAMES', 'AI_ROUTE_KINDS',
  'aiSlideOfRequest', 'aiLayoutAsked', 'aiLayoutIn', 'aiFixLayoutTypos', 'aiLayoutWords', 'aiOneEdit', 'aiClosingAsked', 'aiAsksDelete', 'aiRoute', 'aiLostFacts',
  'aiRouteAction', 'aiRouteParts', 'aiRouteWith', 'aiRouteFixKey', 'aiRememberFix',
  'aiActionsFor', 'aiAsksNewSlide', 'aiChooseScope', 'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiTotalSeconds', 'aiAssistantSchema', 'aiNewSlidePlace', 'aiPlansTalk', 'aiShorterAsk',
  'AI_COURTESY', 'aiCourtesy', 'aiSlideRef', 'aiMoveWhere', 'aiMoveTarget', 'aiNewLayoutAsked', 'aiBareNewSlide', 'aiProofreadAsked', 'AI_COMMAND_VERBS', 'aiNumbersOf', 'aiSlideNumbers', 'aiCopiesAsked', 'aiNotThis', 'aiCommandAlias', 'aiPlainCommand', 'aiLiteralText', 'aiSecondsOf', 'aiEditCommand', 'aiTextSizeAsked',
  'AI_LANGUAGE_WORDS', 'aiLanguageIn', 'AI_REWRITE_WORDS', 'aiTranslateTarget', 'aiLiveKind', 'aiLiveRefuses', 'aiWritesText', 'aiCapabilityAsked', 'aiHowToAsked', 'aiMenuAsked', 'aiRelatedChips'];
const a = load(ROUTE, pageStub('en'));
const slides = Array.from({ length: 8 }, (unused, at) => ({ name: 's' + (at + 1), title: 'Topic ' + (at + 1) }));
const THEMES = [{ name: 'dark', label: 'Dark' }, { name: 'light', label: 'Light' }];
const route = (text, selection) => plain(a.aiRoute(text, { slides, current: 2, chosen: '', selection: !!selection, themes: THEMES }));
const understood = load([['routeFor', '17-editor-ai-understood.js']], { aiRoute: a.aiRoute, aiMenuAsked: a.aiMenuAsked, aiTranslateTarget: a.aiTranslateTarget, aiCapabilityAsked: a.aiCapabilityAsked, aiTalkShorterAsked: load(['aiTalkShorterAsked']).aiTalkShorterAsked, aiDraftsTalk: load(['AI_TALK_NUMBERS', 'aiDraftsTalk']).aiDraftsTalk, AI_LANGUAGE_ENGLISH: { fr: 'French', nl: 'Dutch', en: 'English' }, LANGUAGE_NAMES: {} });
const routeFor = request => plain(understood.routeFor.call({ fixedRoute: () => null }, request, { slides, current: 2, chosen: '', selection: false, themes: THEMES }).route);
const help = load(['AI_HELP_WORDS', 'AI_HELP_ALIKE', 'aiHelpWeak']);

/** Menu items as helpIndex() gives them (a few, with the words the menu table adds). */
const ITEMS = [
  { id: 'share-export', path: 'File › Share and export…', words: 'share export send copy save print pdf' },
  { id: 'save', path: 'File › Save', words: 'store keep autosave auto save draft backup' },
  { id: 'new', path: 'File › New presentation…', words: 'new start blank' },
  { id: 'export-pdf', path: 'File › Share and export… › Print or save as PDF…', words: 'print pdf handout paper save as pdf' },
  { id: 'translations', path: 'Slide › Languages › Translations…', words: 'translate language xliff csv' },
  { id: 'insert-image', path: 'Insert › Picture…', words: 'image photo picture' },
  { id: 'zoom-in', path: 'View › Zoom in', words: 'zoom bigger closer' },
];

test('F1: how-to questions that start with hoe or comment are how-tos, and their words find the menu item', () => {
  const table = [['comment enregistrer ?', 'save'], ['comment imprimer mes diapositives ?', 'export-pdf'], ['hoe druk ik af?', 'export-pdf'], ['hoe vertaal ik mijn presentatie?', 'translations'],
    ['hoe sla ik dit bestand op', 'save'], ['comment ajouter une image ?', 'insert-image']];
  for (const [request, id] of table) {
    assert.ok(a.aiHowToAsked(request), request + ' is a how-to');
    const best = help.aiHelpItems(ITEMS, request, 1)[0];
    assert.equal(best && best.id, id, request);
    assert.equal(help.aiHelpWeak(best, request), false, request + ' is a fitting answer');
  }
  assert.ok(!a.aiHowToAsked('Comment on slide 3'), 'an English "comment on" is no how-to');
});
test('F1: a menu item that only fits "add" or "new" is a weak answer ("I could not find that")', () => {
  const item = ITEMS.find(each => each.id === 'new');
  assert.equal(help.aiHelpWeak(item, 'comment ajouter une image ?'), true);
  assert.equal(help.aiHelpWeak(item, 'hoe voeg ik een nieuwe toe?'), true);
  assert.equal(help.aiHelpWeak(null, 'hoe druk ik af?'), true);
  assert.equal(help.aiHelpWeak(item, 'comment faire ?'), true);
});

test('F2: "make it bigger", "much bigger", "tekst veel groter", "fais plus grand" are Bigger text at once; much is 25%', () => {
  const table = [['make it bigger', true, 10, 2], ['Make it bigger', true, 10, 2], ['Maak het groter', true, 10, 2], ['Agrandis-le', true, 10, 2], ['fais plus grand', true, 10, 2],
    ['tekst veel groter', true, 25, 2], ['make the text on slide 2 much bigger', true, 25, 2], ['Make the text a lot smaller', false, 25, 2], ['beaucoup plus petit', false, 25, 2]];
  for (const [request, up, percent, slide] of table) for (const selection of [false, true]) {
    const found = route(request, selection);
    assert.equal(found.refusal, null, request);
    assert.deepEqual(found.kinds, [], request + ' never reaches the model');
    assert.equal(found.command && found.command.kind, 'textSize', request);
    assert.equal(found.command.up, up, request);
    assert.equal(found.command.percent, percent, request);
    assert.equal(found.command.slide, slide, request);
    assert.equal(a.aiLiveKind(found, request), 'instant', request);
  }
  assert.equal(route('make it bigger', true).command.picked, true, '"it" with a text selected is that text');
  assert.equal(route('make it bigger', false).command.picked, false, '"it" with nothing selected is the slide');
  assert.equal(route('make the text on slide 2 much bigger', true).command.picked, false, 'a slide named is the slide');
  const much = route('tekst veel groter').command, less = route('Make the text a lot smaller').command;
  assert.ok(Math.abs(much.factor - 1.25) < 1e-9 && Math.abs(much.factor * less.factor - 1) < 1e-9, 'much bigger then much smaller gives the size back');
});
test('F2: only pictures and boxes keep the size refusal, and it no longer says sizes never change', () => {
  for (const request of ['Make the picture bigger', 'Maak de afbeelding groter']) assert.equal(route(request).refusal.key, 'ai.notSize', request);
  assert.ok(!/do not change sizes/i.test(englishUi('ai.notSize')) && /bigger text/i.test(englishUi('ai.notSize')));
  assert.match(englishUi('ai.cmdBigger', { number: 2, percent: 25 }), /25% bigger/);
  assert.match(englishUi('ai.cmdSizeOverflow'), /too full/);
});

test('F3: "undo" twice takes back two plain commands, newest first, and says when nothing is left', () => {
  const first = { id: 1 }, second = { id: 2 }, history = [{ id: 0 }, first, second];
  const editor = { history, undo() { this.history.pop(); } };
  const said = [];
  const ctx = load([['undoLast', '17-editor-ai-commands-run.js']], { editor, ui: englishUi });
  const self = { last: { step: second, text: 'Hid slide 3' }, steps: [{ step: first, text: 'Duplicated slide 2' }, { step: second, text: 'Hid slide 3' }], panelUndoButtons: () => [] };
  const run = { say: text => said.push(text) };
  ctx.undoLast.call(self, run);
  ctx.undoLast.call(self, run);
  ctx.undoLast.call(self, run);
  assert.deepEqual(said.slice(0, 2), ['Undone: Hid slide 3', 'Undone: Duplicated slide 2']);
  assert.match(said[2], /nothing to undo/i);
  assert.match(said[2], /Ctrl\+Z/);
  assert.equal(history.length, 1);
});

test('F4: "delete slide 2" is instant; "add a slide after this one" opens + New slide with no model; a slide with words stays the model\'s', () => {
  const found = route('delete slide 2');
  assert.equal(found.command.kind, 'delete');
  assert.equal(a.aiLiveKind(found, 'delete slide 2'), 'instant');
  for (const request of ['add a slide after this one', 'Add a slide', 'Add a new slide at the end', 'Voeg een dia toe', 'Voeg een nieuwe dia toe na deze dia', 'Ajoute une diapositive', 'Ajoute une diapositive à la fin']) assert.ok(a.aiBareNewSlide(request), request);
  for (const request of ['Add a slide about pricing', 'Add a slide after this one: three reasons.', 'Voeg een dia toe over kosten', 'Add a timeline slide']) assert.ok(!a.aiBareNewSlide(request), request);
});

test('F5: the outline preview counts only its own rows (a thumbnail\'s points are no slides)', () => {
  const css = readRepo('src/css/editor-find-share.css');
  assert.match(css, /\.outline-list > li \{ counter-increment: slide;/);
  assert.match(css, /\.outline-list > li::before \{ content: counter\(slide\)/);
  assert.ok(!/\.outline-list li[\s:.{]/.test(css), 'no rule of the outline list reaches a nested li');
});

test('F6: first slide, a theme without a verb and redo are plain commands; save, print, export as PDF and zoom answer with the menu', () => {
  assert.equal(route('first slide').command.kind, 'goto');
  assert.equal(route('first slide').command.slide, 1);
  assert.equal(route('de laatste dia').command.slide, 8);
  for (const request of ['thema donker', 'thème sombre', 'dark theme', 'Donker thema']) {
    const found = route(request);
    assert.equal(found.command && found.command.kind, 'theme', request);
    assert.equal(found.command.theme, 'dark', request);
  }
  for (const request of ['Change the theme', 'theme colours']) assert.notEqual((route(request).command || {}).kind, 'theme', request);
  for (const request of ['redo', 'Redo that', 'opnieuw doen', 'rétablis']) assert.equal((route(request).command || {}).kind, 'redo', request);
  const menus = [['save', 'save'], ['opslaan', 'save'], ['Save my work', 'save'], ['enregistrer', 'save'], ['print', 'print'], ['afdrukken', 'print'], ['imprimer', 'print'],
    ['export as pdf', 'export pdf'], ['exporteer naar pdf', 'export pdf'], ['zoom in', 'zoom in'], ['inzoomen', 'zoom in'], ['zoom out', 'zoom out']];
  for (const [request, menu] of menus) {
    assert.equal(a.aiMenuAsked(request), menu, request);
    const found = routeFor(request);
    assert.equal(found.menu, menu, request);
    assert.deepEqual(found.kinds, [], request + ' never reaches the model');
    assert.equal(a.aiLiveKind(found, request), 'instant', request);
  }
  for (const request of ['Save the best for last', 'How do I save?', 'Print the numbers in bold', 'Zoom in on the chart on click 2']) assert.equal(a.aiMenuAsked(request), '', request);
});
test('F6: the chips after "I could not match that" fit the words', () => {
  assert.equal(a.aiRelatedChips('make the colours warmer')[0], 'ai.chipTheme');
  assert.ok(a.aiRelatedChips('the font is too small').includes('ai.chipBigger'));
  assert.ok(a.aiRelatedChips('go back one').includes('ai.chipUndo'));
  assert.deepEqual(plain(a.aiRelatedChips('qwerty')), []);
});

test('F7: the From my notes tile keeps its words inside', () => {
  const css = readRepo('src/css/editor-dialogs-2.css');
  assert.match(css, /\.starter-tile\.is-notes \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.match(css, /\.is-starters \.starter-tile > :is\(\.starter-fan, \.starter-name, \.editor-starter-info\) \{ min-width: 0; max-width: 100%; overflow-wrap: anywhere; \}/);
});

test('F8: a fresh talk\'s first save suggests a name made of its first slide\'s title', () => {
  const make = ({ id = 'deck-new', fresh = 'deck-new', heading = 'Project Aurora', sample = false, title = 'New presentation', path = '/Presentation.html', example = true, bound = null } = {}) => {
    const deckElement = { getAttribute: name => (name === 'data-deck-id' ? id : null) };
    const head = heading === null ? null : { textContent: heading, closest: () => (sample ? {} : null) };
    const editor = { freshDeckId: fresh, freshFile: bound, model: { title, getElementById: () => deckElement }, modelScenes: () => [{ querySelector: () => head, getAttribute: () => 'title' }] };
    return load(['currentFileName', 'freshFileName', 'freshNameSource', 'boundFreshFile', 'saveFileName', 'fileSlug'], { editor, location: { pathname: path }, CONFIG: { copyFileName: 'Presentation.html' }, deck: { hasAttribute: name => example && name === 'data-sample-deck' } });
  };
  assert.equal(make().freshFileName(), 'project-aurora.html');
  assert.equal(make().saveFileName(), 'project-aurora.html');
  assert.equal(make({ heading: 'Présentation d’été' }).freshFileName(), 'presentation-d-ete.html');
  assert.equal(make({ sample: true }).freshFileName(), 'new-presentation.html', 'example words: the talk\'s title');
  assert.equal(make({ id: 'deck-old' }).saveFileName(), 'Presentation.html', 'Undo brought the old talk back');
  assert.equal(make({ fresh: null }).saveFileName(), 'Presentation.html', 'no fresh talk');
  assert.equal(make({ path: '/my-talk.html' }).saveFileName(), 'my-talk.html', 'a file with a name of its own keeps it');
  assert.equal(make({ example: false }).saveFileName(), 'Presentation.html', 'G3: a user\'s own Presentation.html (no data-sample-deck) keeps its name');
  assert.equal(make({ example: false, path: '/talks/' }).saveFileName(), 'Presentation.html', 'G3: an address without .html is no example either');
  assert.equal(make({ bound: { name: 'aurora-final.html', deckId: 'deck-new' } }).saveFileName(), 'aurora-final.html', 'G1: after the first save, the file it was saved into');
  assert.equal(make({ id: 'deck-old', bound: { name: 'aurora-final.html', deckId: 'deck-new' } }).saveFileName(), 'Presentation.html', 'G1: Undo of Start fresh: the example\'s file again');
});

test('Round 306: the suggested name stays with the slide that gave it when another slide becomes the first', () => {
  const deckElement = { getAttribute: name => (name === 'data-deck-id' ? 'deck-new' : null) };
  const scene = (name, heading) => ({ getAttribute: key => (key === 'data-name' ? name : null), querySelector: () => ({ textContent: heading, closest: () => null }) });
  const title = scene('title', 'Quarterly review'), thanks = scene('thanks', 'Thank you');
  let order = [title, thanks];
  const editor = { freshDeckId: 'deck-new', freshFile: null, model: { title: 'New presentation', getElementById: () => deckElement }, modelScenes: () => order };
  const { freshFileName, pinFreshName } = load(['currentFileName', 'freshFileName', 'freshNameSource', 'pinFreshName', 'boundFreshFile', 'fileSlug'], { editor, location: { pathname: '/Presentation.html' }, CONFIG: { copyFileName: 'Presentation.html' }, deck: { hasAttribute: name => name === 'data-sample-deck' } });
  assert.equal(freshFileName(), 'quarterly-review.html');
  assert.equal(editor.freshNameSlide, undefined, 'reading the name pins nothing');
  pinFreshName();   // (the editor does this after every change)
  assert.equal(JSON.stringify(editor.freshNameSlide), '{"deckId":"deck-new","name":"title"}');
  order = [thanks, title];
  assert.equal(freshFileName(), 'quarterly-review.html', 'moved down: still named after its own slide');
  order = [thanks];
  assert.equal(freshFileName(), 'thank-you.html', 'its slide deleted: the first slide names it');
});

test('G7: "much bigger text" and "veel grotere tekst" are 25% bigger; "Make the title bigger" points to the title\'s own Text size', () => {
  for (const request of ['much bigger text', 'veel grotere tekst', 'Make the text much bigger']) {
    const found = route(request);
    assert.equal(found.command && found.command.kind, 'textSize', request);
    assert.equal(found.command.up, true, request);
    assert.equal(found.command.percent, 25, request);
  }
  assert.equal(route('bigger text').command.percent, 10);
  for (const request of ['Make the title bigger', 'Maak de titel groter']) assert.equal((route(request).refusal || {}).key, 'ai.notTitleSize', request);
  assert.match(englishUi('ai.notTitleSize'), /Text size/);
  assert.ok(!/drag a corner/i.test(englishUi('ai.notTitleSize')));
  assert.equal(route('Make the picture bigger').refusal.key, 'ai.notSize');
});

test('G8: only a real how-to question starts with hoe or comment', () => {
  for (const request of ['Comment this slide', 'comment: too long', 'comment out the code', 'Comment ça va', 'hoe', 'Comment', 'Comment on slide 3']) assert.equal(a.aiHowToAsked(request), false, request);
  for (const request of ['comment enregistrer ?', 'comment faire une copie ?', 'Comment ajouter une image', 'comment je change le thème', 'Comment ça marche ?', 'hoe druk ik af?', 'hoe sla ik dit bestand op', 'how do I add a chart?']) assert.equal(a.aiHowToAsked(request), true, request);
});

test('G9: "undo" after "redo" says what came back, never "Undone: Done again: …"', () => {
  const step = { id: 1 }, said = [];
  const editor = { future: [step], history: [], redo() { this.history.push(this.future.pop()); } };
  const ctx = load([['redoLast', '17-editor-ai-commands-run.js'], ['undoLast', '17-editor-ai-commands-run.js'], ['keepStep', '17-editor-ai-commands-run.js']], { editor: Object.assign(editor, { undo() { this.future.push(this.history.pop()); } }), ui: englishUi, toastGate: { last: englishUi('editor.redid', { what: 'Hide slide 3' }) } });
  const self = { last: null, steps: [], panelUndoButtons: () => [], keepStep: ctx.keepStep, clearAsk() {} }, run = { say: text => said.push(text) };   // (round 293: redo keeps its step through keepStep and empties the ask field)
  ctx.redoLast.call(self, run);
  ctx.undoLast.call(self, run);
  assert.equal(said[0], 'Done again: Hide slide 3');
  assert.equal(said[1], 'Undone: Hide slide 3');
});

test('G12: "light theme please" switches the theme; "add slide" without an article is a bare new slide', () => {
  for (const request of ['light theme please', 'theme light please', 'Licht thema graag']) {
    const found = route(request);
    assert.equal(found.command && found.command.kind, 'theme', request);
    assert.equal(found.command.theme, 'light', request);
  }
  for (const request of ['add slide', 'Add new slide', 'voeg dia toe', 'add slide at the end']) assert.ok(a.aiBareNewSlide(request), request);
  assert.ok(!a.aiBareNewSlide('add slide about pricing'));
});
