// Round 250, AI and copies: the pure helpers behind the fixes (the browser flow is ui_flows part ai250, tests/ui_flows_ai250.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, englishUi, readRepo, DATA_BLOCK_PIECES } from './helpers.mjs';

// (AI_HELP_WORDS brings AI_HELP_SKIP and aiHelpItems with it: sourceOf reads on to the next closing line)
const ai = load(['AI_HELP_WORDS', 'aiCheckMenuPaths', 'aiWithMenuPath', 'AI_LANGUAGE_WORDS', 'aiLanguageIn', 'aiTranslateTarget', 'AI_ASSISTANT_ACTIONS', 'AI_ORIGINAL_ONLY', 'aiValidateActions', 'AI_CLICK_EFFECTS', 'AI_OUTLINE_KINDS', 'aiAssistantGuide', 'aiShortGuide'],
  { aiIsQuestion: text => /\?\s*$/.test(text) || /^(how|hoe|comment)\b/i.test(text) });
const base = load(['parseJsonOr', 'keptNamesOf', 'namesOf']);
const policy = load([...DATA_BLOCK_PIECES, 'COPY_POLICY', 'copyDestinations', 'applyCopyPolicy', 'COPY_RECEIPT_KEYS', 'COPY_RECEIPT_EDITOR_PARTS', 'copyReceiptKey', 'copyReceiptOut'],
  { parseJsonOr: base.parseJsonOr, rehearsalAudio: { keptNamesOf: base.keptNamesOf } });

/** A few menu items as helpIndex() gives them. */
const ITEMS = [
  { id: 'share-export', path: 'File › Share and export…', words: 'share export send copy save print pdf' },
  { id: 'import-slides', path: 'File › Import › Add slides from another presentation file (.html)…', words: 'import merge' },
  { id: 'save', path: 'File › Save', words: '' },
  { id: 'add-slide', path: 'Slide › Add a slide', words: 'new slide page' },
  { id: 'language-add', path: 'Slide › Add a language…', words: 'translate language' },
  { id: 'print', path: 'File › Share and export… › Print or save as PDF…', words: 'print pdf handout paper' },
];

test('A2: Dutch and French words of a how-to question find the menu item ("ajouter une diapositive", "dia toevoegen", "hand-out afdrukken", "dia\'s delen")', () => {
  const best = text => (ai.aiHelpItems(ITEMS, text, 1)[0] || {}).id;
  assert.equal(best('Comment ajouter une diapositive ?'), 'add-slide', 'a tie goes to the item whose name the question covers most');
  assert.equal(best('Hoe kan ik een dia toevoegen?'), 'add-slide');
  assert.equal(best('Hoe druk ik een hand-out af?'), 'print');
  assert.equal(best("Hoe kan ik mijn dia's delen?"), 'share-export');
});

test('A2 and Show me: a made-up menu path becomes the best real one (once) or goes; a real path stays and is listed', () => {
  const check = (answer, best) => plain(ai.aiCheckMenuPaths(answer, ITEMS, best || null));
  const fr = check('Choisissez Fichier › Ajouter une diapositive.', ITEMS[3]);
  assert.equal(fr.text, 'Choisissez Slide › Add a slide.');
  assert.deepEqual(fr.paths.map(item => item.id), ['add-slide']);
  assert.equal(check('Kies File › Add Slide om een dia toe te voegen.', ITEMS[3]).text, 'Kies Slide › Add a slide om een dia toe te voegen.', 'only the made-up item\'s words go, not the sentence after it');
  const real = check('Kies File > Share and export... en kies daar hoe je deelt.', ITEMS[3]);
  assert.equal(real.text, 'Kies File › Share and export… en kies daar hoe je deelt.');
  assert.deepEqual(real.paths.map(item => item.id), ['share-export'], 'a real path is never replaced');
  assert.deepEqual(check('Use File › Share and export… › Print or save as PDF… for a handout.').paths.map(item => item.id), ['print'], 'the longest real path wins');
  assert.equal(check('Use File › Save, then File › Nope.', null).text, 'Use File › Save, then.', 'no best item: the made-up path goes');
  assert.equal(check('Allez dans « Slide › Add a slide ».').text, 'Allez dans « Slide › Add a slide ».');
  assert.deepEqual(check('No path here > really', ITEMS[3]), { text: 'No path here > really', paths: [] }, 'a lower-case word is no menu');
  assert.equal(ai.aiWithMenuPath(fr.text, [ITEMS[3]]), fr.text, 'the best item is not added twice');
});

test('A3: a request that puts a text in another language is a translation, with up to five words between', () => {
  const target = text => ai.aiTranslateTarget(text);
  assert.equal(target('Zet de titel van deze dia in het Frans'), 'fr');
  assert.equal(target('Schrijf de titel in het Frans'), 'fr');
  assert.equal(target('Mets ce titre en anglais'), 'en');
  assert.equal(target('Put the title in Dutch'), 'nl');
  assert.equal(target('Make the notes French'), 'fr');
  assert.equal(target('Maak dit Nederlands'), 'nl');
  assert.equal(target('Write notes in French'), '', 'new notes in French are new words');
  assert.equal(target('Schrijf een nieuwe titel in het Frans'), '');
  assert.equal(target('Make the title shorter and add French notes'), '', 'two requests');
  assert.equal(target('Mets le titre en gras'), '');
  assert.equal(target('How do I translate to French?'), '', 'a question asks for the way');
});

test('A15: a setNotes loses the label a model puts in front', () => {
  const notes = text => (ai.aiValidateActions([{ type: 'setNotes', text }], { targets: [], layouts: [] }).ok[0] || {}).text;
  assert.equal(notes('Sprekersnotities: Begin met de kosten.'), 'Begin met de kosten.');
  assert.equal(notes('Speaker notes: Start here.'), 'Start here.');
  assert.equal(notes('Notes : Commencez ici.'), 'Commencez ici.');
  assert.equal(notes('**Notes:** Start'), 'Start');
  assert.equal(notes('Notes are important here.'), 'Notes are important here.', 'a sentence that starts with the word stays');
});

test('A7: the local model on the processor reads a short guide (under a third of the full one) that still names every action', () => {
  const info = { language: 'Nederlands', layouts: [], themes: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'] };
  const full = ai.aiAssistantGuide(info), short = ai.aiAssistantGuide(Object.assign({ short: true }, info));
  assert.ok(short.length * 3 < full.length, short.length + ' of ' + full.length + ' characters');
  for (const kind of ['rewrite', 'addPoint', 'setNotes', 'setTime', 'setClick', 'addSlide', 'reorder', 'splitSlide', 'suggestChart', 'translate']) assert.ok(short.includes(kind), kind);
  assert.ok(short.includes('Nederlands') && /"answer"/.test(short));
  assert.ok(/this\.base && this\.base\.short \? 5 : 12/.test(readRepo('src/js/17-editor-ai-assistant-ask.js')), 'fewer menu items on the processor');
  assert.match(englishUi('ai.deviceCpu'), /1 to 3 minutes/);
});

test('A6: the local model\'s time-out says the seconds it took, not the browser model\'s 90', () => {
  assert.equal(englishUi('ai.localTimedOut', { seconds: 201 }), 'The local model stopped after 201 seconds without an answer. Ask again, or ask for less at once.');
  assert.ok(/base\.provider === 'local' \? ui\('ai\.localTimedOut'/.test(readRepo('src/js/17-editor-ai-assistant-ask-2.js')));
});

test('A1, A4, A5, A13: the receipt names a language baked in, the other themes, the notes kept as a transcript, and folds the editor\'s own parts', () => {
  const notesRow = policy.COPY_POLICY.find(row => row[2] === '.speaker-notes'), stateRow = policy.COPY_POLICY.find(row => row[2].startsWith('data-trans-state'));
  const out = plain(policy.copyReceiptOut([{ row: notesRow, count: 26 }, { row: stateRow, count: 219 }], { translations: 218, languages: ['nl', 'fr'], themes: 8, faces: 15, transcripts: 26 }));
  assert.deepEqual(out, [{ key: 'copy.receipt.transState', count: 219, own: false }, { key: 'copy.receipt.translations', count: 218, names: ['nl', 'fr'], own: true }, { key: 'copy.receipt.themes', count: 8, own: true }],
    'notes kept as transcripts on every slide are not left out; machine-translation marks are the editor\'s');
  assert.equal(plain(policy.copyReceiptOut([{ row: notesRow, count: 26 }], { transcripts: 1 }))[0].count, 25);
  assert.equal(englishUi('copy.receipt.translations', { count: 218, list: 'Nederlands, Français' }), 'translations into Nederlands, Français (218 texts)');
  assert.equal(englishUi('copy.receipt.themes', { count: 8 }), 'other themes (8) and their fonts');
  for (const key of policy.COPY_RECEIPT_EDITOR_PARTS) assert.ok(Object.values(policy.COPY_RECEIPT_KEYS).includes(key), key + ' is a receipt line');
});
