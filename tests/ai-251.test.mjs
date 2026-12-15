// Round 251, AI / copies / start-up: the pure helpers behind the fixes (the browser flow is ui_flows part ai251, tests/ui_flows_ai251.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, englishUi } from './helpers.mjs';

// (AI_HELP_WORDS brings AI_HELP_SKIP, aiHelpFold, aiHelpStem, aiHelpSame, aiHelpTerms and aiHelpItems with it: sourceOf reads on to the next closing line)
const ai = load(['AI_HELP_WORDS', 'AI_HELP_ALIKE', 'aiHelpFit', 'aiMadeUpEnd', 'aiCheckMenuPaths', 'aiWithMenuPath', 'aiTotalSeconds', 'aiScaleTimes', 'aiRequestLanguage', 'aiIsQuestion', 'aiCarryObject', 'aiSplitTranslation', 'aiNewSlidePlace',
  'AI_LANGUAGE_WORDS', 'aiLanguageIn', 'AI_REWRITE_WORDS', 'aiTranslateTarget', 'aiShorterAsk', 'aiShorterPlan', 'aiShortGuide', 'aiAssistantGuide', 'AI_CLICK_EFFECTS', 'AI_OUTLINE_KINDS']);
const unescaped = (key, values) => englishUi(key, values).replace(/\\u([0-9a-f]{4})/gi, (all, hex) => String.fromCharCode(parseInt(hex, 16)));   // (the page reads the texts as JSON)
const receipt = load([['html', '20e-editor-copy-receipt.js']], { ui: unescaped, escapeHtml: text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;'), countText: (count, one, many, values) => unescaped(count === 1 ? one : many, Object.assign({ count }, values)),
  fileSizeText: bytes => Math.round(bytes / 1024) + ' KB', slideWordsHtml: text => text });

/** Menu items as helpIndex() gives them (their paths as in the menu bar of round 251). */
const ITEMS = [
  { id: 'share-export', path: 'File › Share and export…', words: 'share export send copy save print pdf' },
  { id: 'import-slides', path: 'File › Import › Add slides from another presentation file (.html)…', words: 'import merge' },
  { id: 'save', path: 'File › Save', words: '' },
  { id: 'settings', path: 'File › Theme and settings', words: 'theme settings options' },
  { id: 'theme-colours', path: 'Format › Colours and fonts…', words: 'colours fonts palette' },
  { id: 'brand-kit', path: 'Format › Theme from a brand…', words: 'brand logo' },
  { id: 'add-slide', path: 'Slide › Add a slide', words: 'new slide page' },
  { id: 'slide-transition', path: 'Slide › Transition of this slide…', words: 'transition fade wipe' },
  { id: 'slide-up', path: 'Slide › Move and overview › Move the slide up', words: '' },
  { id: 'slide-down', path: 'Slide › Move and overview › Move the slide down', words: '' },
  { id: 'overview', path: 'Slide › Move and overview › Overview of all slides', words: 'grid sorter' },
  { id: 'play-slide', path: 'Animate › Play the slide', words: 'preview test animations' },
  { id: 'insert-video', path: 'Insert › Insert a video…', words: 'movie clip mp4 youtube' },
  { id: 'timeline', path: 'View › Timeline (animation panel)', words: 'timeline animation panel keyframes movement track' },
  { id: 'transcripts', path: 'File › Share and export… › Transcripts…', words: 'transcript captions words of the talk' },
  { id: 'ai-skill', path: 'Help › Use with an AI assistant…', words: 'claude codex gemini skill' },
];
const best = text => (ai.aiHelpItems(ITEMS, text, 1)[0] || {}).id;

test('M1, M2, L4: whole words (a prefix only from 6 letters), accents folded, German words read as the menus\' English', () => {
  assert.equal(best('change the slide transition'), 'slide-transition', '"transition" is not "transcripts"');
  assert.equal(best('use the timeline'), 'timeline', '"use" is a little word, not "Use with an AI assistant…"');
  assert.equal(best('Comment ajouter une vidéo ?'), 'insert-video', '"vidéo" is "video"');
  assert.equal(best('Comment ajouter une video ?'), 'insert-video');
  assert.equal(best('Wie kann ich meine Folien teilen?'), 'share-export');
  assert.equal(best('Wie füge ich ein Video hinzu?'), 'insert-video');
  assert.equal(best('Hoe kan ik mijn dia\'s delen?'), 'share-export');
  assert.equal(best('Où est-ce que je change le thème et les couleurs ?'), 'theme-colours');
  assert.equal(best('Press the button and open it'), undefined, 'press, open: no menu item');
});

test('H2: a made-up menu path is read step by step and replaced whole, or its sentence goes; the output reads well', () => {
  const by = id => ITEMS.find(item => item.id === id) || null;
  const TABLE = [   // [answer, best item id, the text that comes out, the Show me items]
    ['Choose Slide › Move and overview › Move up to move it.', '', 'Choose Slide › Move and overview › Move the slide up to move it.', ['slide-up']],
    ['Choisissez Format › Thème et couleurs puis choisissez une couleur.', 'settings', 'Choisissez Format › Colours and fonts… puis choisissez une couleur.', ['theme-colours']],
    ['Then press Slide › Play to test.', 'play-slide', 'Then press Animate › Play the slide to test.', ['play-slide']],
    ['Then press Slide › Play to test.', '', 'Then press Animate › Play the slide to test.', ['play-slide']],
    ['Kies File › Add Slide om een dia toe te voegen.', 'add-slide', 'Kies Slide › Add a slide om een dia toe te voegen.', ['add-slide']],
    ['Choisissez Fichier › Ajouter une diapositive.', 'add-slide', 'Choisissez Slide › Add a slide.', ['add-slide']],
    ['Go to Insert › Video and pick a file. Then press Slide › Play to test.', 'insert-video', 'Go to Insert › Insert a video… and pick a file. Then press Animate › Play the slide to test.', ['insert-video', 'play-slide']],
    ['Use File › Save, then File › Nope.', '', 'Use File › Save.', ['save']],
    ['Use File › Nope. Then save the file.', '', 'Then save the file.', []],
    ['Kies Bestand › Delen en kies een kaart. Daarna File › Save.', 'share-export', 'Kies File › Share and export… en kies een kaart. Daarna File › Save.', ['share-export', 'save']],
    ['Open File › Share and export… and pick a card.', '', 'Open File › Share and export… and pick a card.', ['share-export']],
    ['Use File > Share and export... > Transcripts... to read it.', '', 'Use File › Share and export… › Transcripts… to read it.', ['transcripts']],
    ['Wähle Datei › Teilen und dann eine Karte.', 'share-export', 'Wähle File › Share and export… und dann eine Karte.', ['share-export']],
    ['Allez dans « Slide › Add a slide ».', '', 'Allez dans « Slide › Add a slide ».', ['add-slide']],
    ['Keep growth > 5% and costs -> Down', '', 'Keep growth > 5% and costs -> Down', []],
    ['Pour changer le thème et les couleurs, utilisez Format › Thème de marque et Format › Couleur de mise en évidence.', 'theme-colours', 'Pour changer le thème et les couleurs, utilisez Format › Theme from a brand… et Format › Colours and fonts…', ['brand-kit', 'theme-colours']],   // (Granite's answer, round 251)
  ];
  const rows = TABLE.map(([answer, id, want, shown]) => { const got = plain(ai.aiCheckMenuPaths(answer, ITEMS, by(id))); return { answer, got: got.text, want, paths: got.paths.map(item => item.id), shown }; });
  rows.forEach(row => {
    assert.equal(row.got, row.want, row.answer);
    assert.deepEqual(row.paths, row.shown, row.answer);
    assert.doesNotMatch(row.got, /› [a-zà-ÿ]|\s[,.]|^\s|\s$| {2}|›\s*$/u, 'a broken path or a loose mark: ' + row.got);
  });
});

test('H1: the short guide (local model on the processor) has the Dutch question example', () => {
  const guide = ai.aiShortGuide({ language: 'English' });
  assert.match(guide, /Request: Hoe deel ik mijn dia.s\?/);
  assert.match(guide, /"answer":"Kies File › Share and export… en kies hoe je deelt\."/);
  assert.ok(guide.length * 3 < ai.aiAssistantGuide({ language: 'English', layouts: [], themes: [] }).length * 1.2, 'still short');
});

test('FEATURE and H3: "N minutes shorter" and "fit in N minutes" in English, Dutch, French and German', () => {
  const ask = text => plain(ai.aiShorterAsk(text));
  assert.deepEqual(ask('make this talk 10 minutes shorter'), { by: 600 });
  assert.deepEqual(ask('Make it 5 min shorter'), { by: 300 });
  assert.deepEqual(ask('Maak de presentatie 5 minuten korter'), { by: 300 });
  assert.deepEqual(ask('Rends la présentation plus courte de 5 minutes'), { by: 300 });
  assert.deepEqual(ask('Fais-la 5 minutes plus court'), { by: 300 });
  assert.deepEqual(ask('Raccourcis-la de 5 minutes'), { by: 300 });
  assert.deepEqual(ask('Shorten the talk by 90 seconds'), { by: 90 });
  assert.deepEqual(ask('Mach den Vortrag 5 Minuten kürzer'), { by: 300 });
  assert.deepEqual(ask('fit in 10 minutes'), { fit: 600 });
  assert.deepEqual(ask('Make the talk fit into 10 minutes'), { fit: 600 });
  assert.deepEqual(ask('Laat het passen in 10 minuten'), { fit: 600 });
  assert.deepEqual(ask('Fais-la tenir en 10 minutes'), { fit: 600 });
  assert.deepEqual(ask('Bring it down to 12 minutes'), { fit: 720 });
  assert.equal(ask('Make this slide 10 seconds shorter'), null, 'one slide: a planned time of that slide');
  assert.equal(ask('Plan a 10-minute talk'), null, 'a timing plan');
  assert.equal(ask('Make the title shorter'), null);
  assert.equal(ask('Maak de titel korter'), null);
});

test('FEATURE: the plan leaves out optional chapters first, never more than needed, then scales the rest to the exact total', () => {
  const chapter = (title, optional, ...seconds) => ({ title, key: title, optional, slides: seconds.map((value, at) => ({ name: title + at, seconds: value })) });
  const deck = [chapter('Intro', false, 60, 60), chapter('Race', true, 130), chapter('Numbers', false, 120, 120, 120), chapter('Local AI', true, 100), chapter('End', false, 60, 30)];   // (15:00)
  const total = deck.reduce((all, item) => all + item.slides.reduce((sum, slide) => sum + slide.seconds, 0), 0);
  assert.equal(total, 800);
  const plan = plain(ai.aiShorterPlan(deck, 300));
  assert.equal(plan.kept.reduce((sum, item) => sum + item.seconds, 0), 300, 'the exact total');
  assert.deepEqual(plan.cuts.map(cut => cut.title), ['Race', 'Local AI'], 'both optional chapters go');
  assert.ok(plan.exact && plan.saved === 230 && plan.percent === -47, JSON.stringify(plan));
  assert.ok(plan.kept.every(item => item.seconds >= 5 && item.seconds % 5 === 0), 'steps of 5 s, at least 5 s');
  const small = plain(ai.aiShorterPlan(deck, 660));   // (2:20 shorter: Race (130 s) or Local AI (100 s) alone fits, both together would go under)
  assert.deepEqual(small.cuts.map(cut => cut.title), ['Race'], 'the optional chapter that saves the most without going under the target');
  assert.equal(small.kept.reduce((sum, item) => sum + item.seconds, 0), 660);
  assert.deepEqual(plain(ai.aiShorterPlan(deck, 680)).cuts.map(cut => cut.title), ['Local AI'], '2:00 shorter: Race (2:10) would go under the target');
  const none = plain(ai.aiShorterPlan(deck.map(item => Object.assign({}, item, { optional: false })), 600));
  assert.deepEqual(none.cuts, [], 'no chapter marked: every slide stays, shorter');
  assert.equal(none.kept.length, 9);
  assert.equal(none.kept.reduce((sum, item) => sum + item.seconds, 0), 600);
  assert.ok(!plain(ai.aiShorterPlan([chapter('One', false, 60, 60, 60)], 2)).exact, 'too short for its slides: not exact');
});

test('M3: a translation and more is cut in two; "en anglais" is no joining word', () => {
  const split = text => plain(ai.aiSplitTranslation(text));
  assert.deepEqual(split('Translate the notes to Dutch and make the title shorter'), { translation: 'Translate the notes to Dutch', rest: 'make the title shorter', restFirst: false });
  assert.deepEqual(split('Vertaal de notities naar het Frans en maak de titel korter'), { translation: 'Vertaal de notities naar het Frans', rest: 'maak de titel korter', restFirst: false });
  assert.deepEqual(split('Traduis les notes en anglais et raccourcis le titre'), { translation: 'Traduis les notes en anglais', rest: 'raccourcis le titre', restFirst: false });
  assert.deepEqual(split('Make the title shorter, then translate the notes to French'), { translation: 'translate the notes to French', rest: 'Make the title shorter', restFirst: true });
  assert.deepEqual(split('Translate the title and the notes to French'), { translation: 'Translate the title and the notes to French', rest: '', restFirst: false });
  assert.deepEqual(split('Übersetze die Notizen ins Französische und kürze den Titel'), { translation: 'Übersetze die Notizen ins Französische', rest: 'kürze den Titel', restFirst: false });
});

test('M4: "after slide 3" in English, Dutch, French and German', () => {
  assert.deepEqual(plain(ai.aiNewSlidePlace('add a slide about pricing after slide 3')), { after: 3, slide: 3 });
  assert.deepEqual(plain(ai.aiNewSlidePlace('voeg een dia over prijzen toe na dia 3')), { after: 3, slide: 3 });
  assert.deepEqual(plain(ai.aiNewSlidePlace('ajoute une diapositive sur les prix après la diapositive 3')), { after: 3, slide: 3 });
  assert.deepEqual(plain(ai.aiNewSlidePlace('Füge nach Folie 3 eine Folie hinzu')), { after: 3, slide: 3 });
  assert.deepEqual(plain(ai.aiNewSlidePlace('add a slide before slide 4')), { after: 3, slide: 4 });
  assert.equal(ai.aiNewSlidePlace('add a slide about pricing'), null);
  assert.equal(ai.aiNewSlidePlace('add a slide after this one'), null);
});

test('L4: German requests: their language, the language they name, a translation', () => {
  assert.equal(ai.aiRequestLanguage('Wie kann ich meine Folien teilen?'), 'de');
  assert.equal(ai.aiRequestLanguage('Mach den Titel kürzer, bitte'), 'de');
  assert.equal(ai.aiRequestLanguage('Hoe kan ik mijn dia\'s delen?'), 'nl', 'Dutch stays Dutch');
  assert.equal(ai.aiLanguageIn('Übersetze die Notizen ins Französische'), 'fr');
  assert.equal(ai.aiTranslateTarget('Übersetze die Notizen ins Englische'), 'en');
  assert.equal(ai.aiTranslateTarget('Übersetze den Titel auf Niederländisch'), 'nl');
  assert.ok(ai.aiIsQuestion('Wie kann ich meine Folien teilen'), 'a German question without "?"');
});

test('L2 and L3: the receipt says whether the copy can be edited and has the presenter view, and that a narrated copy asks about the notes at Save', () => {
  const base = { slides: [{ number: 1, title: 'Hi', lang: 'en' }], files: { kept: 0, total: 0, size: 0 }, languages: ['English'], opens: 'English', out: [], transcripts: 0 };
  const view = receipt.html(Object.assign({}, base, { editing: false, presenter: true }));
  assert.match(view, /<li>Editing: no · Presenter view: yes<\/li>/);
  assert.match(view, /<summary>Show the slides<\/summary>/);
  assert.doesNotMatch(view, /you choose when you save/);
  const narrated = receipt.html(Object.assign({}, base, { editing: false, presenter: false, notesChoice: true }));
  assert.match(narrated, /<li>Speaker notes: you choose when you save<\/li>/);
  assert.match(narrated, /Editing: no · Presenter view: no/);
});
