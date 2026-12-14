// Unit tests of the round 247 AI, translation and copies fixes: a translation check you can trust (A1: the target language scored too, Edit and Use the original),
// one count of texts (A2, A4, A5), the words a request asks for (A3), the same words (A6), the end line of a split run (A7), "1 translation" (A8), Try again with the
// same words (A9), bridge lines after a <br> (A10), the keyboard after Set up… (A11), the model's own name (A12) and the end line after Undo (A13).
// The browser part is ui_flows ai247.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const TEXTS = read('src/data/ui-texts.html');
const textOf = key => { const found = new RegExp('"' + key.replace(/\./g, '\\.') + '": "([^"]*)"').exec(TEXTS); return found ? found[1] : null; };
const ui = (key, values = {}) => String(textOf(key) ?? key).replace(/\{(\w+)\}/g, (whole, name) => (name in values ? values[name] : whole));
const look = load(['translationLookOf', 'TRANSLATION_WORDS', 'translationLanguageScores', 'AI_LANGUAGE_ENGLISH']);
const lookOf = (...args) => plain(look.translationLookOf(...args));

test('A1: a good German, Dutch, French, Spanish or Italian translation is never "still English"; English left in one is', () => {
  // the German rows Granite wrote in the review that were marked "It still reads as English"
  assert.equal(lookOf('The editor is inside the same file: no account, no cloud. What you save stays in this file.', 'Der Editor ist in derselben Datei: kein Konto, kein Cloud. Was du speicherst bleibt in dieser Datei.', 'en', 'de'), null);
  assert.equal(lookOf('The editor uses the AI built into Chrome and Edge: shorten a text, draft notes', 'Der Editor verwendet die in Chrome und Edge integrierte KI: verkürzen Sie einen Text, Entwurfsnotizen', 'en', 'de'), null);
  assert.equal(lookOf('Live captions put your words on the screen, and in Chrome or Edge also translate them', 'Live-Untertitel legen Ihre Worte auf den Bildschirm und übersetzen sie in Chrome oder Edge auch', 'en', 'de'), null);
  assert.equal(lookOf('This demo is in English, Dutch and French in the same file.', 'Dieses Demo ist in Englisch, Niederländisch und Französisch in derselben Datei.', 'en', 'de'), null);
  assert.equal(lookOf('Press E to edit this demo', 'Druk op E om deze demo te bewerken', 'en', 'nl'), null);
  assert.equal(lookOf('Press E to edit this demo and see the file', 'Appuyez sur E pour modifier cette démo et voir le fichier', 'en', 'fr'), null);
  assert.equal(lookOf('Press E to edit this demo and see the file', 'Pulsa E para editar esta demo y ver el archivo', 'en', 'es'), null);
  assert.equal(lookOf('Press E to edit this demo and see the file', 'Premi E per modificare questa demo e vedere il file', 'en', 'it'), null);
  // still the original: flagged, also for the new languages
  assert.deepEqual(lookOf('Press E to edit this demo and see the slides', 'Drücke E, to edit this demo and see the slides', 'en', 'de'), { key: 'editor.transLook_source', values: { language: 'English' } });
  assert.deepEqual(lookOf('Druk op E om deze demo te bewerken', 'Druk op E om deze demo te bewerken, por favor', 'nl', 'es'), { key: 'editor.transLook_source', values: { language: 'Dutch' } });
  // a language the check does not know: never "still the original" (the other checks stay)
  assert.equal(lookOf('Press E to edit this demo and see it', 'Press E to edit this demo and see it now', 'en', 'pl'), null);
  assert.deepEqual(lookOf('Press E to edit this demo', 'E', 'en', 'pl'), { key: 'editor.transLook_short', values: {} });
  const scores = plain(look.translationLanguageScores('Der Editor ist in derselben Datei'));
  assert.ok(scores.de > scores.en, 'the German little words outnumber the English ones: ' + JSON.stringify(scores));
});

test('A1, A9: a flagged row offers Keep, Edit, Use the original and Try again; Try again with the same words stores nothing and says so', () => {
  const review = (read('src/js/17-editor-translate-review.js') + read('src/js/17-editor-translate-all.js'));
  assert.match(review, /edit\.hidden = !look;/);
  assert.match(review, /copy\.textContent = ui\(look \? 'editor\.transUseOriginal' : 'editor\.transCopy'\)/);
  assert.match(review, /else if \(name === 'use-original' && row\) this\.useOriginal\(editorLanguages\.withTwins\(row\), line\);/);
  assert.match(read('src/js/17-editor-languages-3.js'), /else if \(name === 'copy' && button\.closest\('\.trans-row'\)\.dataset\.look\) translationReview\.onClick\(button, 'use-original'\);/);
  assert.match(review, /!all && !count && job\.same && !result\.stopped && !result\.failed\.length \? ui\('editor\.transMachineSame'\)/);
  for (const key of ['editor.transEdit', 'editor.transEditTip', 'editor.transUseOriginal', 'editor.transUseOriginalTip', 'editor.transUsedOriginal', 'editor.transMachineSame']) assert.ok(textOf(key), key);
  // storeLive: the same words back for a text still To check: no store, no undo step
  const editor = { history: [], changedNodes: new Set(), model: { contains: () => true }, edit(change) { this.history.push({ id: this.history.length + 1 }); change(); }, changed() {} };
  const element = { words: 'Hello there', de: 'Hallo  da' };
  const c = load(['machineTranslation'], { editor, deckLanguages: { readUnit: el => el.words, translationOf: el => el.de ?? null },
    translationMarks: { status: () => 'machine' }, translateDecode: text => text, editorLanguages: { store: () => { throw new Error('nothing to store'); } } });
  const job = { code: 'de', stepId: 0, steps: [], before: new Map([[element, 'Hallo  da']]) };
  assert.equal(c.machineTranslation.storeLive(job, { element, scene: {} }, 'Hallo da', 'Hello there', 'label'), false);
  assert.equal(job.same, 1);
  assert.equal(editor.history.length, 0, 'no empty undo step');
});

test('A2, A4, A5: one count everywhere: a group of the same words counts once, found by element after a refresh', () => {
  const c = load([['once', '17-editor-languages-3.js'], ['withTwins', '17-editor-languages-3.js']]);
  const [a, b, d] = [{}, {}, {}];
  const self = { twinFollowers: new Set([b]), twinGroups: new Map([[a, [b]]]), rowList: [{ element: a }, { element: b }, { element: d }] };
  assert.equal(c.once.call(self, self.rowList).length, 2);
  const elements = rows => Array.from(rows, row => row.element);
  const found = elements(c.withTwins.call(self, { element: a }));
  assert.ok(found.length === 2 && found[0] === a && found[1] === b, 'a new row object (a refresh) still finds its twins');
  const alone = elements(c.withTwins.call(self, { element: d }));
  assert.ok(alone.length === 1 && alone[0] === d);
  assert.equal(c.once.call({}, self.rowList).length, 3, 'no window drawn yet: every row');
  const three = read('src/js/17-editor-languages-3.js'), review = (read('src/js/17-editor-translate-review.js') + read('src/js/17-editor-translate-all.js')), run = read('src/js/17-editor-translate-run.js');
  assert.match(three, /const shown = this\.once\(rows\), \{ done, total \} = this\.progress\(code, shown\)/, 'the cards count once');
  assert.match(three, /translationReview\.lookRows\(shown\)\.length/, 'A2: Look at N counts the rows Show lists');
  assert.match(review, /editorLanguages\.once\(this\.openRows\(\)\)\.length/, 'A4: the texts to translate count once');
  assert.match(review, /if \(run\) editorLanguages\.renderCard\(\);/, 'A5: the card redraws with the note');
  assert.match(run, /!\(editorLanguages\.twinFollowers && editorLanguages\.twinFollowers\.has\(element\)\); \}\)\.length;/, 'the end line counts once');
  assert.doesNotMatch(review + three, /twins\.get\(row\)/, 'no twin lookup by a row object that a refresh replaced');
});

test('A3: the words after "to", "about", "naar", "sur" are asked for, never a copy of the request', () => {
  const r = load(['aiRepeatsRequest']);
  assert.equal(r.aiRepeatsRequest('Welcome everyone', 'Hello', 'Change the title to Welcome everyone'), false);
  assert.equal(r.aiRepeatsRequest('Faster growth', 'Our growth', 'Make the title about faster growth'), false);
  assert.equal(r.aiRepeatsRequest('Welkom allemaal', 'Hallo', 'Verander de titel naar Welkom allemaal'), false);
  assert.equal(r.aiRepeatsRequest('La croissance', 'Bonjour', 'Fais un titre sur la croissance'), false);
  assert.equal(r.aiRepeatsRequest('Raccourcis', 'À vous de jouer', 'Raccourcis le surtitre'), true, 'the request itself still starts unticked');
  assert.equal(r.aiRepeatsRequest('Make the title shorter', 'Make it your own talk', 'Make the title shorter'), true);
  assert.equal(r.aiRepeatsRequest('Korter en duidelijker', 'Welkom bij ons', 'Maak de titel korter en duidelijker'), true, 'review 4: Dutch "en" is "and": the words after it are still the request');
});

test('review 3: a run step that holds only twin rows (0 texts) is never "the last 0 texts"', () => {
  const r = load(['runStepCounts']);
  assert.deepEqual(plain(r.runStepCounts([32, 0])), [32], 'a last step of twins only: merged into the step before');
  assert.deepEqual(plain(r.runStepCounts([0, 185])), [185], 'a first step of twins only: merged into the next');
  assert.deepEqual(plain(r.runStepCounts([32, 0, 185])), [32, 185]);
  assert.deepEqual(plain(r.runStepCounts(undefined)), []);
  assert.match(read('src/js/17-editor-translate-all.js'), /const steps = runStepCounts\(job\.steps\);/, 'the end line counts the steps through it');
});

test('A6: the same words: letter case kept, one or two words left alone', () => {
  assert.equal(lookOf('E-mail', 'E-Mail', 'en', 'de'), null);
  assert.equal(lookOf('Live demo', 'Live demo', 'en', 'nl'), null);
  assert.equal(lookOf('Q&A', 'Q&A', 'en', 'de'), null);
  assert.deepEqual(lookOf('Pause the big screen', 'Pause the big screen', 'en', 'de'), { key: 'editor.transLook_same', values: {} });
  assert.notEqual((lookOf('Tools in the room', 'Tools In The Room', 'en', 'de') || {}).key, 'editor.transLook_same', 'other letter case: not the same words');
});

test('A7, A8: the split end line names its noun and the order of the steps; one translation checked is singular', () => {
  assert.equal(ui('editor.transLastOne'), 'the last text');
  assert.equal(ui('editor.transLast', { count: 185 }), 'the last 185 texts');
  assert.match(ui('editor.transMachineDoneSteps', { count: 217, name: 'Deutsch', steps: 2, last: ui('editor.transLast', { count: 185 }) }), /: the first Ctrl\+Z takes back the last 185 texts, the next one your own change before it\.$/);
  assert.equal(ui('editor.transApprovedOne'), '1 translation marked as checked.');
  assert.match(read('src/js/17-editor-translate-review.js'), /countText\(editorLanguages\.once\(todo\)\.length, 'editor\.transApprovedOne', 'editor\.transApproved'\)/);
});

test('A10: a bridge line after a <br> inside a paragraph stays out of what others read, and out of captions and narration', () => {
  const doc = parseDocument('');
  const r = load(['isBridgeLine', 'dropBridgeLines', 'ownNoteText'], { document: doc });
  const notes = doc.createElement('aside');
  notes.innerHTML = '<p>First line.</p><p>Last own line<br>→ Now the numbers</p><p>-&gt; only a bridge</p><li>Keep <b>this</b><br>-> next<br>and this</li>';
  notes.querySelectorAll('p').forEach(p => { if (p.textContent === '-&gt; only a bridge') p.textContent = '-> only a bridge'; });
  r.dropBridgeLines(notes);
  assert.equal(notes.innerHTML, '<p>First line.</p><p>Last own line</p><li>Keep <b>this</b><br>and this</li>');
  const line = doc.createElement('p');
  line.innerHTML = 'Thanks.<br>→ Next: the demo';
  assert.equal(r.ownNoteText(line), 'Thanks.');
  assert.equal(line.innerHTML, 'Thanks.<br>→ Next: the demo', 'the slide itself keeps its notes');
  const both = doc.createElement('p');
  both.innerHTML = 'One<br>two';
  assert.equal(r.ownNoteText(both), 'One two', 'a <br> reads as a space');
  assert.match(read('src/js/17-editor-narration.js'), /text: ownNoteText\(item\)/);
});

test('review 5: the presenter reads a line after a <br> as a line of its own, so the bridge after it is found and kept out of the Next words', () => {
  const doc = parseDocument('');
  const r = load(['notesLinesOf'], { document: doc });
  const notes = doc.createElement('aside');
  notes.innerHTML = '<p>First line.</p><p>Own line<br>→ Now the numbers</p><p data-sample="">Tip</p>';
  assert.deepEqual(plain(r.notesLinesOf(notes)), ['First line.', 'Own line', '→ Now the numbers']);
  const bare = doc.createElement('aside');
  bare.innerHTML = 'Just words<br>→ next';
  assert.deepEqual(plain(r.notesLinesOf(bare)), ['Just words', '→ next'], 'notes without paragraphs too');
  assert.deepEqual(plain(r.notesLinesOf(null)), []);
});

test('A11, A12: back from Set up… the keyboard is on the main button; the intro names the model only by its own name', () => {
  assert.match(read('src/js/17-editor-translate-review.js'), /open: \(\) => \{ editorLanguages\.openWindow\(\); this\.focusMain\(\); \}/);
  const deckPart = read('src/js/17-editor-ai-deck.js');
  assert.match(deckPart, /open: \(\) => this\.openTranslate\(\{ back: true \}\)/);
  assert.match(deckPart, /\(!go\.disabled \? go : !setup\.hidden \? setup : go\)\.focus\(\);/);
  const localAI = { ownName: '' };
  const onDeviceAI = { usingLocal: () => true };
  const c = load([['introText', '17-editor-ai-deck.js']], { ui, localAI, onDeviceAI });
  assert.doesNotMatch(c.introText(), /granite/i, 'before the name is read: no file name');
  assert.equal(c.introText(), textOf('editor.aiTranslateIntroLocalNoName'));
  localAI.ownName = 'Granite 4.0 1b';
  assert.match(c.introText(), /Granite 4\.0 1b/);
  const local = read('src/js/17-editor-ai-local.js');
  assert.match(local, /this\.modelName = aiLocalModelName\(name, file\.name\); this\.ownName = this\.modelName;/);
  assert.match(local, /if \(kept\.includes\('model'\)\) this\.ownName = '';/);
});

test('A13: the status line is read without side effects; Undo and Redo work out the end line', () => {
  const review = (read('src/js/17-editor-translate-review.js') + read('src/js/17-editor-translate-all.js'));
  assert.doesNotMatch(review, /statusWords|historyMark/);
  assert.match(read('src/js/17-editor-languages-3.js'), /this\.say\(translationReview\.message \|\| /);
});

test('A14: start-up: no second fit when the fonts come again with nothing new; the other slides and the Settings warm-up wait a few seconds', () => {
  const { loadedFontFaces } = load(['loadedFontFaces'], { document: { fonts: [{ status: 'loaded' }, { status: 'loading' }, { status: 'loaded' }] } });
  assert.equal(loadedFontFaces(), '2');
  let faces = '3', resumed = 0;
  const c = load([['measureAgain', '07-cover-title.js']], { loadedFontFaces: () => faces, fontsStillComing: () => false, scenes: ['a', 'b'] });
  const self = { measuredFaces: '', resume() { resumed++; } };
  c.measureAgain.call(self, true);
  c.measureAgain.call(self, true);
  assert.equal(resumed, 1, 'the fonts came again with the same faces: no second measure');
  faces = '4';
  c.measureAgain.call(self, true);
  assert.equal(resumed, 2, 'a new face loaded: measured again');
  c.measureAgain.call(self);
  assert.equal(resumed, 3, 'a theme change always measures again');
  assert.match(read('src/js/07-cover-title.js'), /setTimeout\(\(\) => whenIdle\(next\), Math\.max\(0, CONFIG\.startUpQuietMs - since\)\);/);
  const panel = read('src/js/13-settings-panel.js');
  assert.match(panel, /setTimeout\(\(\) => whenIdle\(start\), CONFIG\.settingsWarmMs\);/);
  assert.match(panel, /types\.forEach\(type => button\.addEventListener\(type, start, \{ passive: true \}\)\);/);
  const config = read('src/js/01-config.js');
  assert.match(config, /settingsWarmMs: 8000,/);
  assert.match(config, /startUpQuietMs: 4000,/);
});
