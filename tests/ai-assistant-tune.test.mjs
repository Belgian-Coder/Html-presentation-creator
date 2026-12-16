// Unit tests of the AI assistant's request helpers (17-editor-ai-requests.js and the pure helpers of 17-editor-ai-assistant.js, round 233): the new actions checked, a timing plan made to add up, the request's language, questions and their menu items.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const a = load(['AI_ASSISTANT_ACTIONS', 'AI_ORIGINAL_ONLY', 'AI_OUTLINE_KINDS', 'AI_CLICK_EFFECTS', 'AI_HELP_WORDS', 'AI_HELP_ALIKE', 'aiValidateActions', 'aiTotalSeconds', 'aiScaleTimes', 'aiRequestLanguage', 'aiWantsShorter', 'aiIsQuestion', 'aiHelpItems', 'aiWantsIdeas', 'aiAsksTiming', 'aiActionsFor', 'aiAsksNewSlide', 'aiAnswerLines', 'aiWantsEvery', 'aiKeepsLength', 'aiCapLengths', 'aiAssistantSchema', 'aiSlideContext', 'aiChooseScope', 'AI_REWRITE_WORDS', 'aiTranslateTarget', 'aiLanguageIn', 'AI_LANGUAGE_WORDS', 'aiPathIn', 'aiSettlePaths', 'aiElementOf', 'aiAtPath', 'aiGuardText', 'aiStripTags']);

test('aiValidateActions: addPoint, setTime and setClick are checked against the slide', () => {
  const known = { layouts: [], targets: ['t0', 't1'], slides: ['intro', 'end'], slideCount: 2, languages: ['nl', 'fr', 'en'] };
  const { ok, rejected } = a.aiValidateActions([
    { type: 'addPoint', after: 't1', text: ' Eye contact ' }, { type: 'addPoint', after: 't7', text: 'x' },
    { type: 'setTime', seconds: 45 }, { type: 'setTime', slide: 'end', seconds: 30.4 }, { type: 'setTime', slide: 'nope', seconds: 30 }, { type: 'setTime', seconds: 2 },
    { type: 'setClick', target: 't1', step: 2, effect: 'pop' }, { type: 'setClick', target: 't0', step: 0, effect: 'rise' }, { type: 'setClick', target: 't1', step: 3 }, { type: 'setClick', target: 't0', step: 1, effect: 'explode' },
  ], known);
  assert.deepEqual(plain(ok), [{ type: 'addPoint', after: 't1', text: 'Eye contact' }, { type: 'setTime', slide: '', seconds: 45 }, { type: 'setTime', slide: 'end', seconds: 30 },
    { type: 'setClick', target: 't1', step: 2, effect: 'pop' }, { type: 'setClick', target: 't0', step: 0, effect: '' }]);
  assert.deepEqual(plain(rejected.map(item => item.reason)), ['ai.rejectTarget', 'ai.rejectSlide', 'ai.rejectSeconds', 'ai.rejectTwice', 'ai.rejectEffect']);
});

test('aiTotalSeconds and aiScaleTimes: "a 10-minute talk" is 600 s, the plan adds up to it in steps of 5 s', () => {
  assert.equal(a.aiTotalSeconds('Plan a 10-minute talk'), 600);
  assert.equal(a.aiTotalSeconds('een presentatie van 15 minuten'), 900);
  assert.equal(a.aiTotalSeconds('un exposé de 7,5 minutes'), 450);
  assert.equal(a.aiTotalSeconds('make it shorter'), 0);
  const scaled = a.aiScaleTimes([{ slide: 'a', seconds: 60 }, { slide: 'b', seconds: 120 }, { slide: 'c', seconds: 33 }], 600);
  assert.equal(scaled.reduce((sum, item) => sum + item.seconds, 0), 600);
  assert.ok(scaled.every(item => item.seconds % 5 === 0 && item.seconds >= 5));
  assert.ok(scaled[1].seconds > scaled[0].seconds && scaled[0].seconds > scaled[2].seconds);
});

test('aiRequestLanguage: the language a request is typed in, by its little words', () => {
  assert.equal(a.aiRequestLanguage('Make this text shorter and friendlier.'), 'en');
  assert.equal(a.aiRequestLanguage('Maak deze tekst korter en vriendelijker.'), 'nl');
  assert.equal(a.aiRequestLanguage('Rends ce texte plus court et plus aimable.'), 'fr');
  assert.equal(a.aiRequestLanguage('PDF?'), '');
});

test('aiWantsShorter and aiIsQuestion: shorter in three languages; a how-to question, but not a request for ideas', () => {
  assert.ok(a.aiWantsShorter('make it shorter') && a.aiWantsShorter('maak het korter') && a.aiWantsShorter('rends-le plus court'));
  assert.ok(!a.aiWantsShorter('make it friendlier'));
  assert.ok(a.aiIsQuestion('How do I make a PDF?') && a.aiIsQuestion('Hoe vertaal ik mijn presentatie?') && a.aiIsQuestion('Comment traduire toute ma présentation ?') && a.aiIsQuestion('Où est le thème ?'));
  assert.ok(!a.aiIsQuestion('Translate this slide into Dutch.') && !a.aiIsQuestion('Can you give me 5 ideas?'));
});

test('aiHelpItems: the menu items whose words match the question best, Dutch and French words read as the menus\' English', () => {
  const items = [{ path: 'File › Earlier versions…', words: 'history restore' }, { path: 'File › Share and export… › Print or save as PDF…', words: 'print pdf handout' }, { path: 'Format › Theme and colours', words: 'palette' }];
  assert.equal(a.aiHelpItems(items, 'How do I make a PDF of my slides?', 2)[0].path, items[1].path);
  assert.equal(a.aiHelpItems(items, 'Hoe krijg ik een oudere versie terug?', 2)[0].path, items[0].path);
  assert.equal(a.aiHelpItems(items, 'Où est-ce que je change le thème et les couleurs ?', 2)[0].path, items[2].path);
  assert.deepEqual(plain(a.aiHelpItems(items, 'zzz', 2)), []);
});

test('aiActionsFor: only the kinds of change the words ask for; nothing for a question or ideas', () => {
  assert.deepEqual(plain(a.aiActionsFor('Make this text shorter and friendlier.', 'selection')), ['rewrite']);
  assert.deepEqual(plain(a.aiActionsFor('Schrijf sprekersnotities voor deze dia en zet de geplande tijd.', 'slide')), ['setNotes', 'setTime']);
  assert.deepEqual(plain(a.aiActionsFor('Ajoute un point à la liste : le contact visuel.', 'slide')), ['addPoint']);
  assert.deepEqual(plain(a.aiActionsFor('Show the first column on click 1 and the second on click 2.', 'slide')), ['setClick']);
  assert.ok(a.aiActionsFor('Voeg na deze dia een nieuwe dia toe over veiligheid.', 'slide').includes('addSlide'));
  assert.ok(!a.aiActionsFor('Voeg na deze dia een nieuwe dia toe over veiligheid.', 'selection').includes('addSlide'), 'a selection never gets a new slide');
  assert.deepEqual(plain(a.aiActionsFor('Rewrite every text for secondary school pupils.', 'slide')), ['rewrite'], '"secondary" is not "seconds"');
  assert.deepEqual(plain(a.aiActionsFor('How do I make a PDF?', 'slide')), []);
  assert.deepEqual(plain(a.aiActionsFor('Give me 5 slide ideas about safety.', 'slide')), []);
  assert.deepEqual(plain(a.aiActionsFor('Add a slide after this one: three reasons.', 'slide')), ['addSlide', 'suggestChart'], 'a new slide, not one more point');
  assert.deepEqual(plain(a.aiActionsFor('Ajoute une idée reçue de plus à la liste.', 'slide')), ['addPoint'], 'a belief (idée reçue) is not a request for ideas');
});

test('aiAnswerLines, aiWantsEvery, aiKeepsLength and aiAsksTiming', () => {
  assert.deepEqual(plain(a.aiAnswerLines('1. Safety: be careful. 2. Privacy: keep data. 3. Ethics: be fair.')), ['1. Safety: be careful.', '2. Privacy: keep data.', '3. Ethics: be fair.']);
  assert.deepEqual(plain(a.aiAnswerLines('First\nSecond')), ['First', 'Second']);
  assert.deepEqual(plain(a.aiAnswerLines('AI Basics: What is AI?, Risks: Common risks, Safe Practices: Best practices')), ['AI Basics: What is AI?', 'Risks: Common risks', 'Safe Practices: Best practices']);
  assert.ok(a.aiWantsEvery('Rewrite every text of this slide') && a.aiWantsEvery('Herschrijf elke tekst') && a.aiWantsEvery('Réécris chaque texte'));
  assert.ok(!a.aiWantsEvery('Rewrite this text'));
  assert.ok(a.aiKeepsLength('Keep each text as short as it is now') && a.aiKeepsLength('niet langer dan nu') && a.aiKeepsLength('aussi court qu’il l’est'));
  assert.ok(a.aiAsksTiming('Make a timing plan') && a.aiAsksTiming('Maak een tijdsplan') && a.aiAsksTiming('Prépare le minutage'));
});

test('aiCapLengths: every text of the answer schema gets a length cap (the browser\'s model has no token limit)', () => {
  const schema = a.aiCapLengths(a.aiAssistantSchema(['timeline'], ['rewrite', 'setNotes'], ['t0']));
  assert.equal(schema.properties.message.maxLength, 200);
  assert.equal(schema.properties.answer.maxLength, 1500);
  assert.equal(schema.properties.actions.items.properties.text.maxLength, 900);
  assert.equal(schema.properties.actions.items.properties.texts.items.maxLength, 300);
  assert.equal(schema.properties.actions.maxItems, 12);
});

const known = { layouts: ['cards'], targets: ['t0', 't1', 't2'], headings: ['t0'], blocks: ['b1'], slides: ['intro', 'end'], slideCount: 2, languages: ['nl', 'fr', 'en'] };

test('finding 1-2: words that only start like a kind do not ask for it (direct, te duur, ik heb 10 minuten tijd)', () => {
  const kinds = (request, scope = 'slide') => plain(a.aiActionsFor(request, scope));
  assert.deepEqual(kinds('Rends ce texte plus direct'), ['rewrite'], '"direct" is not "dire"');
  assert.ok(!kinds('Make the direction clearer').includes('setNotes') && !kinds('Het is te duur').includes('setTime') && !kinds('Het is te duur').includes('setNotes'));
  assert.ok(!kinds('Maak het voor de directeur duidelijker').includes('setNotes'));
  assert.ok(!kinds('C’est trop long, le temps presse').includes('setTime'));
  assert.ok(kinds('Dis ce qu’il faut dire sur cette diapositive').includes('setNotes') && kinds('Write what to say').includes('setNotes'));
  assert.ok(!kinds('Maak alle dia\'s korter, ik heb maar 10 minuten tijd').includes('setTime'), 'a limit is not a time to set');
  assert.ok(kinds('Make this slide take 2 minutes').includes('setTime') && kinds('Deze dia duurt 45 seconden').includes('setTime') && kinds('Zet de geplande tijd op 1 minuut').includes('setTime'));
  assert.ok(!a.aiAsksTiming('het is te duur') && !a.aiAsksTiming('Je n’ai pas le temps') && !a.aiAsksTiming('Hoeveel tijd'));
});

test('finding 5: a timing plan is "plan … talk" or the timing words, never "tijd" alone', () => {
  assert.ok(a.aiAsksTiming('Plan a 10-minute talk') && a.aiAsksTiming('Plan een presentatie van 10 minuten') && a.aiAsksTiming('Planifie un exposé de 10 minutes') && a.aiAsksTiming('Maak een tijdsplan van 10 minuten'));
  assert.ok(!a.aiAsksTiming('Maak alle dia\'s korter, ik heb maar 10 minuten tijd'), 'not a plan: the slides are made shorter');
  assert.equal(a.aiTotalSeconds('Plan a 10-minute talk'), 600);
});

test('finding 3: ideas need a verb that asks for them', () => {
  ['Give me 5 ideas for a title', 'Geef me drie ideeën voor deze dia', 'Donne-moi des idées pour la conclusion', 'Bedenk 5 ideeën over veiligheid', 'Brainstorm titles', 'Ideas for a closing slide'].forEach(request => assert.ok(a.aiWantsIdeas(request), request));
  ['Bedenk een pakkendere titel voor deze dia', 'Make the ideas on this slide clearer', 'Turn these ideas into three short points', 'Rends ces idées plus courtes', 'Ajoute une idée reçue de plus'].forEach(request => assert.ok(!a.aiWantsIdeas(request), request));
  assert.deepEqual(plain(a.aiActionsFor('Bedenk een pakkendere titel voor deze dia', 'slide')), ['rewrite']);
  assert.deepEqual(plain(a.aiActionsFor('Turn these ideas into three short points', 'slide')).slice(0, 1), ['rewrite']);
});

test('finding 4: "make this slide clearer" is no new slide; "make a slide about" is', () => {
  assert.ok(!a.aiActionsFor('Make this slide clearer', 'slide').includes('addSlide') && !a.aiActionsFor('Make this slide clearer', 'slide').includes('suggestChart'));
  assert.deepEqual(plain(a.aiActionsFor('Maak deze dia duidelijker', 'slide')), ['rewrite']);
  assert.ok(!a.aiActionsFor('Rends cette diapositive plus claire', 'slide').includes('addSlide'));
  ['Make a slide about safety', 'Maak een nieuwe dia over veiligheid', 'Ajoute une diapositive sur la sécurité', 'Add a slide after this one', 'Fais une autre diapositive', 'Voeg een dia toe over kosten'].forEach(request => assert.ok(a.aiAsksNewSlide(request), request));
  assert.ok(!a.aiAsksNewSlide('Voeg een punt toe aan deze dia') && !a.aiAsksNewSlide('Add a point to this slide') && !a.aiAsksNewSlide('Make the slide shorter'));
});

test('finding 6: a request that starts with wat / what / where is a question only with a verb after it', () => {
  ['Wat korter graag', 'What about adding a point on safety', 'Where it says 2020, write 2024', 'Waar 2020 staat, zet 2024'].forEach(request => assert.ok(!a.aiIsQuestion(request), request));
  ['What is a layout?', 'What can I do with a theme?', 'Wat is een thema?', 'Wat voor effecten zijn er?', 'Where is the theme?', 'Where do I find the colours?', 'Waar vind ik de kleuren?', 'Où est le thème ?', 'Hoe deel ik dit?'].forEach(request => assert.ok(a.aiIsQuestion(request), request));
  assert.deepEqual(plain(a.aiActionsFor('Wat korter graag', 'slide')), ['rewrite']);
});

test('finding 7: an id in front of the words is dropped only when it is an id of this slide, in lower case', () => {
  const { ok } = a.aiValidateActions([{ type: 'rewrite', target: 't1', text: 't1: Costs rise' }, { type: 'rewrite', target: 't2', text: "T1 : chiffre d'affaires" }, { type: 'addPoint', after: 't1', text: 'B2: upper intermediate' },
    { type: 'addSlide', layout: 'cards', title: 't9: Title', texts: ['t1 [b1] (click 1, rise): Words', 'b1: Block words'] }], known);
  assert.deepEqual(plain(ok), [{ type: 'rewrite', target: 't1', text: 'Costs rise' }, { type: 'rewrite', target: 't2', text: "T1 : chiffre d'affaires" }, { type: 'addPoint', after: 't1', text: 'B2: upper intermediate' },
    { type: 'addSlide', layout: 'cards', title: 'Title', texts: ['Words', 'Block words'] }]);   // (any t-number of the context is an id: all slides send only t0 to t2)
});

test('finding 8: no point after a heading', () => {
  const { ok, rejected } = a.aiValidateActions([{ type: 'addPoint', after: 't0', text: 'Another title' }, { type: 'addPoint', after: 't1', text: 'A point' }], known);
  assert.deepEqual(plain(ok), [{ type: 'addPoint', after: 't1', text: 'A point' }]);
  assert.deepEqual(plain(rejected.map(item => item.reason)), ['ai.rejectTarget']);
});

test('finding 9: paths are taken after every insert, so a point in the middle of a list moves nothing', () => {
  const make = (name, parent) => { const node = { name, parentElement: parent, children: [] }; if (parent) parent.children.push(node); return node; };
  const scene = make('scene', null), list = make('ul', scene), first = make('li1', list), second = make('li2', list);
  const changes = [{ kind: 'rewrite', node: second, path: null }, { kind: 'time', path: null }];
  const added = { name: 'new', parentElement: list, children: [] };
  list.children.splice(1, 0, added);   // (a point added after the first one)
  changes.push({ kind: 'addPoint', node: added, path: null });
  a.aiSettlePaths(changes, scene);
  assert.deepEqual(plain(changes.map(change => change.path)), [[0, 2], null, [0, 1]]);
  assert.ok(changes.every(change => change.kind === 'time' || change.node), 'the element stays on the change: Undo finds it in any order');
  assert.equal(first.parentElement, list);
});

test('finding 11: a plan that cannot keep 5 s a slide counts in single seconds and still adds up', () => {
  const many = Array.from({ length: 30 }, (_, at) => ({ slide: 's' + at, seconds: 20 + at }));
  const scaled = a.aiScaleTimes(many, 60);
  assert.equal(scaled.reduce((sum, item) => sum + item.seconds, 0), 60);
  assert.ok(scaled.every(item => item.seconds >= 1));
  assert.equal(a.aiScaleTimes(many, 900).reduce((sum, item) => sum + item.seconds, 0), 900);
  assert.ok(a.aiScaleTimes(many, 900).every(item => item.seconds % 5 === 0 && item.seconds >= 5));
  assert.equal(a.aiScaleTimes([{ slide: 'a', seconds: 10 }, { slide: 'b', seconds: 10 }], 7).reduce((sum, item) => sum + item.seconds, 0), 7);
});

test('aiAssistantSchema: the answer may only use the request\'s kinds and the slide\'s ids', () => {
  const schema = a.aiAssistantSchema(['cards'], ['rewrite', 'setNotes'], ['t0', 't1', 'b1']);
  const item = schema.properties.actions.items.properties;
  assert.deepEqual(plain(item.type.enum), ['rewrite', 'setNotes']);
  assert.deepEqual(plain(item.target.enum), ['t0', 't1', 'b1']);
  assert.deepEqual(plain(item.after.enum), ['t0', 't1', 'b1']);
  assert.ok(item.layout.enum.includes('cards') && item.layout.enum.includes('timeline'));
  assert.deepEqual(plain(a.aiAssistantSchema([], [], []).properties.actions.items.properties.type.enum), plain(a.AI_ASSISTANT_ACTIONS), 'no kinds: every kind');
  assert.equal(a.aiAssistantSchema([], ['rewrite'], []).properties.actions.items.properties.target.enum, undefined, 'no ids: free text');
});

test('aiSlideContext: name, title, planned time, the texts with block, click and effect, and the notes', () => {
  const text = a.aiSlideContext({ name: 'intro', title: 'Why now', seconds: 40, language: 'Dutch', notes: '  Start   with\nthe bill ', texts: [{ id: 't0', text: 'Why  now', step: '', effect: '', block: '' }, { id: 't1', text: 'Old way', step: '1', effect: 'rise', block: 'b1' }, { id: 't2', text: 'New way', step: '2', effect: '', block: 'b2' }] });
  assert.ok(text.startsWith('The slide is in Dutch.\nCurrent slide "intro", title "Why now", planned time 40 s.'));
  assert.ok(text.includes('Texts ([b1]: the block a text is in, such as a column or a card):'));
  assert.ok(text.includes('t0: Why now\n') && text.includes('t1 [b1] (click 1, rise): Old way') && text.includes('t2 [b2] (click 2): New way'));
  assert.ok(text.endsWith('Notes: Start with the bill'));
  assert.ok(a.aiSlideContext({ name: 'x', title: '', seconds: 0, texts: [], notes: '' }).includes('(none)'));
});

test('aiValidateActions: the same text rewritten twice, addSlide notes, setClick on a block', () => {
  const { ok, rejected } = a.aiValidateActions([{ type: 'rewrite', target: 't1', text: 'One' }, { type: 'rewrite', target: 't1', text: 'Two' }, { type: 'rewrite', target: 't2', text: 'Three' },
    { type: 'addSlide', layout: 'template-cards', title: 'Safety', texts: ['A', 'B'], notes: '  Say this.  ' }, { type: 'addSlide', layout: 'cards', title: 'No notes', texts: ['A'] },
    { type: 'setClick', target: 'b1', step: 1, effect: 'rise' }, { type: 'setClick', target: 'b2', step: 1, effect: 'rise' }, { type: 'setClick', target: 'b1', step: 2 }], known);
  assert.deepEqual(plain(rejected.map(item => item.reason)), ['ai.rejectTwice', 'ai.rejectTarget', 'ai.rejectTwice']);
  assert.deepEqual(plain(ok.filter(item => item.type === 'rewrite')), [{ type: 'rewrite', target: 't1', text: 'One' }, { type: 'rewrite', target: 't2', text: 'Three' }]);
  assert.equal(ok.find(item => item.title === 'Safety').notes, 'Say this.');
  assert.ok(!('notes' in ok.find(item => item.title === 'No notes')));
  assert.deepEqual(plain(ok.find(item => item.type === 'setClick')), { type: 'setClick', target: 'b1', step: 1, effect: 'rise' });
});

test('aiChooseScope: the chosen scope wins; "all slides", "alle dia\'s", "toutes les diapositives" mean the deck', () => {
  assert.equal(a.aiChooseScope('slide', true, 'every slide'), 'slide');
  assert.equal(a.aiChooseScope('selection', false, 'x'), 'slide');
  assert.equal(a.aiChooseScope('selection', true, 'x'), 'selection');
  assert.equal(a.aiChooseScope(null, true, 'Shorten this'), 'selection');
  assert.equal(a.aiChooseScope(null, false, 'Shorten this'), 'slide');
  ['Make all slides shorter', 'Maak alle dia\'s korter', 'Raccourcis toutes les diapositives', 'Check every slide', 'Controleer de hele presentatie', 'Traduis chaque diapositive', 'Shorten the whole deck'].forEach(request => assert.equal(a.aiChooseScope(null, false, request), 'deck', request));
  assert.equal(a.aiChooseScope(null, false, 'Make the slide shorter'), 'slide');
});

test('aiTranslateTarget: a translation by its verbs or "make this Dutch", but not a question about how', () => {
  assert.equal(a.aiTranslateTarget('Translate this slide into Dutch'), 'nl');
  assert.equal(a.aiTranslateTarget('Vertaal naar het Frans'), 'fr');
  assert.equal(a.aiTranslateTarget('Traduis en anglais'), 'en');
  assert.equal(a.aiTranslateTarget('Make this Dutch'), 'nl');
  assert.equal(a.aiTranslateTarget('How do I translate this to Dutch?'), '');
  assert.equal(a.aiTranslateTarget('Hoe vertaal ik dit naar het Frans?'), '');
  assert.equal(a.aiTranslateTarget('Comment traduire en néerlandais ?'), '');
  assert.equal(a.aiTranslateTarget('Make this shorter'), '');
});

test('review 2: requests for new slides in en, nl and fr are new slides, not a split or a rewrite', () => {
  ['Add two slides about risks', "Voeg twee dia's toe over kosten", 'Ajoute deux diapositives sur les coûts', "Maak drie dia's over de aanpak", 'Add slides about the roadmap', 'Add a short summary slide at the end',
    'Voeg een korte samenvattende dia toe', 'Ajoute une diapo de conclusion', 'Peux-tu ajouter une diapositive sur X', 'Kun je een dia toevoegen'].forEach(request => {
    assert.ok(a.aiAsksNewSlide(request), request);
    const kinds = plain(a.aiActionsFor(request, 'slide'));
    assert.ok(kinds.includes('addSlide') && !kinds.includes('splitSlide'), request);
  });
  assert.deepEqual(plain(a.aiActionsFor('Split this slide into two slides', 'slide')), ['splitSlide']);
  assert.ok(plain(a.aiActionsFor("Maak er twee dia's van", 'slide')).includes('splitSlide') && !a.aiAsksNewSlide("Maak er twee dia's van"));
  assert.ok(!a.aiAsksNewSlide('Voeg een punt toe aan deze dia') && !a.aiAsksNewSlide('Add a point to this slide'));
});

test('review 2: a time given to this slide is a setTime; a limit ("I have 5 minutes") is not', () => {
  ['Give this slide 2 minutes', 'Geef deze dia 2 minuten', 'Donne 2 minutes à cette diapositive', 'Spend 2 minutes on this slide', 'Time this slide at 2 minutes'].forEach(request => assert.ok(a.aiActionsFor(request, 'slide').includes('setTime'), request));
  ['Make this slide shorter, I have only 5 minutes', 'Maak deze dia korter, ik heb maar 5 minuten', 'Raccourcis cette diapositive, je n’ai que 5 minutes'].forEach(request => assert.ok(!a.aiActionsFor(request, 'slide').includes('setTime'), request));
});

test('review 2: opinion questions and "do you have ideas" get an answer, not a change', () => {
  ['Wat vind je van deze dia?', 'Wat denk je van deze titel?', 'Wat ontbreekt hier?', 'Is this title too long?', 'Klopt deze tekst?', 'Que penses-tu de cette diapo ?', 'Qu’en penses-tu ?'].forEach(request => {
    assert.ok(a.aiIsQuestion(request), request);
    assert.deepEqual(plain(a.aiActionsFor(request, 'slide')), [], request);
  });
  ['Heb je ideeën voor een slot?', 'Do you have ideas for a title?', 'Tu as des idées pour la conclusion ?', 'Any ideas for a closing slide?'].forEach(request => { assert.ok(a.aiWantsIdeas(request), request); assert.deepEqual(plain(a.aiActionsFor(request, 'slide')), [], request); });
  ['Can you make this shorter?', 'Kun je dit korter maken?', 'Wat korter graag'].forEach(request => assert.ok(!a.aiIsQuestion(request), request));
  assert.ok(a.aiActionsFor('Que dois-je dire ici ?', 'slide').includes('setNotes'), 'what to say asks for notes');
});

test('review 2: the noun "plan" is no timing plan without a total; "verdeel de tijd" with one is', () => {
  ['Rewrite the plan for the talk', 'Maak het plan voor de presentatie duidelijker', 'Le plan de la présentation doit être plus clair', 'Update the project plan shown in this presentation'].forEach(request => {
    assert.ok(!a.aiAsksTiming(request), request);
    assert.ok(!a.aiActionsFor(request, 'slide').includes('setTime'), request);
  });
  ['Verdeel de tijd: 10 minuten voor de hele presentatie', 'Divide the time over a 10-minute talk', 'Répartis le temps sur 10 minutes'].forEach(request => assert.ok(a.aiAsksTiming(request), request));
  assert.ok(!a.aiActionsFor('Verdeel de tijd: 10 minuten voor de hele presentatie', 'deck').includes('splitSlide'));
});

test('review 2: Undo finds a change by its element when the others were undone first, else by its path', () => {
  const make = (parent, connected = true) => { const node = { parentElement: parent, children: [], isConnected: connected }; if (parent) parent.children.push(node); return node; };
  const scene = make(null); scene.contains = node => node.isConnected;
  const first = make(scene), second = make(scene);
  assert.equal(a.aiElementOf({ node: second, path: [0] }, scene), second);
  assert.equal(a.aiElementOf({ node: { isConnected: false }, path: [1] }, scene), second, 'a stale element: the path');
  assert.equal(a.aiElementOf({ path: [0] }, scene), first);
});

test('round 233 fix: a second setNotes and a second move of the same slide are left out', () => {
  const { ok, rejected } = a.aiValidateActions([{ type: 'setNotes', text: 'One' }, { type: 'setNotes', text: 'Two' }, { type: 'reorder', slide: 'intro', position: 2 }, { type: 'reorder', slide: 'intro', position: 1 }, { type: 'reorder', slide: 'end', position: 1 }], known);
  assert.deepEqual(plain(ok), [{ type: 'setNotes', text: 'One' }, { type: 'reorder', slide: 'intro', position: 2 }, { type: 'reorder', slide: 'end', position: 1 }]);
  assert.deepEqual(plain(rejected.map(item => item.reason)), ['ai.rejectTwice', 'ai.rejectTwice']);
});

test('round 233 fix: no new slide or point while the canvas shows a translation', () => {
  const { ok, rejected } = a.aiValidateActions([{ type: 'addPoint', after: 't1', text: 'More' }, { type: 'rewrite', target: 't1', text: 'Nieuw' }, { type: 'addSlide', layout: 'cards', title: 'T', texts: ['x'] }], Object.assign({}, known, { translated: true }));
  assert.deepEqual(plain(ok), [{ type: 'rewrite', target: 't1', text: 'Nieuw' }]);
  assert.deepEqual(plain(rejected.map(item => item.reason)), ['ai.rejectTranslated', 'ai.rejectTranslated']);
});
