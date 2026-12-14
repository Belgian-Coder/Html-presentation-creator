// Unit tests of the round 246 AI, copies and start-up fixes: a proposal that only gives the request back starts unticked (A1), the end line of a run split by
// a change during it (A2), Share's button names what it makes (A3), Set up… comes back to its window (A4), the local model in the undo history (A5),
// the end line after Undo or Redo (A6), one count of texts (A7), the pace per letter (A8), quiet while a run goes (A9), the slide in the original language (A10),
// the local model unnamed before it has a name (A11), the Show list and the model name (A12), a slow main script (A13), and the translation check (A14).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const TEXTS = read('src/data/ui-texts.html');
const textOf = key => { const found = new RegExp('"' + key.replace(/\./g, '\\.') + '": "([^"]*)"').exec(TEXTS); return found ? found[1] : null; };
const ui = (key, values = {}) => String(key).replace(/\{(\w+)\}/g, (whole, name) => (name in values ? values[name] : whole));
const r = load(['AI_UNTICK_GOT', 'aiRowSummary', 'aiRepeatsRequest', 'aiHasIds', 'aiCopiedText', 'aiMostlyReworded', 'aiPlainWords', 'aiNotesRepeated', 'aiDiffParts', 'aiWordCount',
  'translationLookOf', 'TRANSLATION_WORDS', 'translationLanguageScores', 'aiTextLanguage', 'aiRequestLanguage', 'translatePaceOf', 'AI_LANGUAGE_ENGLISH'], { ui, escapeHtml: text => String(text) });

test('A1: a new text that is the request itself, or only its words, starts unticked as "the words of your request"', () => {
  assert.equal(r.aiRepeatsRequest('Raccourcis', 'À vous de jouer', 'Raccourcis le surtitre'), true);
  assert.equal(r.aiRepeatsRequest('Maak punt 2 krachtiger', 'File › New presentation… voor je eigen talk', 'Maak punt 2 krachtiger'), true);
  assert.equal(r.aiRepeatsRequest('Make it own talk', 'Make it your own talk', 'Make the title shorter'), false, 'a cut of the old words');
  assert.equal(r.aiRepeatsRequest('Jouw', 'Nu jij', 'Maak de bovenregel korter'), false);
  assert.equal(r.aiRepeatsRequest('Faites une copie du fichier', 'File › New presentation… pour votre présentation', 'Rends le point 2 plus percutant'), false);
  assert.equal(r.aiRepeatsRequest('Save often', 'Press Ctrl+S', 'Rewrite point 2 to say: Save often'), false, 'the words the request wants written');
  assert.equal(r.aiRepeatsRequest('Save often', 'Press Ctrl+S', 'Write “Save often” as point 2'), false, 'quoted words');
  const sum = r.aiRowSummary('punchier', 'File › New presentation… voor je eigen talk', 'Maak punt 2 krachtiger', { request: 'Maak punt 2 krachtiger' });
  assert.deepEqual(plain(sum), { asked: 'ai.askPunchier', got: ['ai.gotRequest', {}], ok: false });
  assert.ok(r.AI_UNTICK_GOT.includes('ai.gotRequest'), 'the row starts unticked');
  assert.equal(r.aiRowSummary('shorter', 'Make it your own talk', 'Your own talk', { request: 'Make the title shorter' }).ok, true, 'a good answer stays ticked');
  assert.ok(textOf('ai.gotRequest'));
  assert.match(read('src/js/17-editor-ai-assistant-point.js'), /others, request: ctx\.request \|\| '' \}\);/);
});

test('A14: the assistant status line never shows an id such as t0; the model\'s message stays when it has none', () => {
  assert.equal(r.aiHasIds('Kortere tekst t0.'), true);
  assert.equal(r.aiHasIds('Changed b2 and t11'), true);
  assert.equal(r.aiHasIds('I made the title shorter.'), false);
  assert.equal(r.aiHasIds('Use the t-shirt at 10 am'), false);
  const c = load([['doneLine', '17-editor-ai-assistant-point.js'], 'aiHasIds'], { ui, aiMissedTargets: () => [], aiNamedTargets: () => [], aiMessageNamesOther: () => false, aiEchoes: () => false, aiNamedName: x => x, countText: () => '' });
  const panel = { rows: [], result: { ctx: { point: '' } }, chapterOf: () => '' };
  assert.equal(c.doneLine.call(panel, 'Kortere tekst t0.', 'Maak de bovenregel korter'), 'ai.assistantDone');
  assert.equal(c.doneLine.call(panel, 'I made the title shorter.', 'Make the title shorter'), 'I made the title shorter.');
});

test('A14: the translation check: a code, the same words, still the original language, a length far off', () => {
  const look = (...args) => plain(r.translationLookOf(...args));
  assert.deepEqual(look('Make it your own talk', 'Maak er t0 van', 'en', 'nl'), { key: 'editor.transLook_ids', values: { id: 't0' } });
  assert.equal(look('Step t0 of the plan', 'Stap t0 van het plan', 'en', 'nl'), null, 'the original has that code too');
  assert.deepEqual(look('Save it often', 'Save it often', 'en', 'nl'), { key: 'editor.transLook_same', values: {} });
  assert.equal(look('Save often', 'Save often', 'en', 'nl'), null, 'round 247 A6: one or two words ("Live demo") often stay the same');
  assert.equal(look('PowerPoint', 'PowerPoint', 'en', 'nl'), null, 'one word (a name) may stay');
  assert.deepEqual(look('Press E to edit this demo and the slides', 'Press E to edit this demo and the dia', 'en', 'nl'), { key: 'editor.transLook_source', values: { language: 'English' } });
  assert.deepEqual(look('Press E to edit this demo', 'E', 'en', 'nl'), { key: 'editor.transLook_short', values: {} });
  assert.deepEqual(look('Save often', 'Sla je werk heel vaak op, want anders ben je alles kwijt als de computer vastloopt', 'en', 'nl'), { key: 'editor.transLook_long', values: {} });
  assert.equal(look('Press E to edit this demo', 'Druk op E om deze demo te bewerken', 'en', 'nl'), null, 'a good translation');
  assert.equal(look('Welcome', 'Bienvenue', 'nl', 'fr'), null);
  assert.equal(look('Hello', 'Hello', 'en', 'en'), null, 'the same language: nothing to say');
  for (const key of ['editor.transLook_ids', 'editor.transLook_same', 'editor.transLook_source', 'editor.transLook_short', 'editor.transLook_long', 'editor.transLookChip', 'editor.transLookTip', 'editor.transFilter_look', 'editor.transCountLook', 'editor.transLookFirst', 'editor.transLookFirstOne', 'editor.transKeep']) assert.ok(textOf(key), key);
});

test('A14: Translations: a machine translation that seems off is marked, Show lists those first after a run, Ctrl+Shift+Enter tries it again', () => {
  const review = (read('src/js/17-editor-translate-review.js') + read('src/js/17-editor-translate-all.js'));
  assert.match(review, /FILTERS: \['all', 'open', 'look', 'missing', 'machine', 'outdated'\]/);
  assert.match(review, /if \(filter === 'look'\) return status === 'machine' && !!line\.dataset\.look;/);
  assert.match(review, /if \(looks\) \{ words \+= ' ' \+ countText\(looks, 'editor\.transLookFirstOne', 'editor\.transLookFirst'\); editorLanguages\.filter = 'look';/);
  assert.match(review, /event\.shiftKey && event\.key === 'Enter'\) \{/);
  const c = load([['lookOf', '17-editor-translate-review.js'], 'translationLookOf', 'TRANSLATION_WORDS', 'translationLanguageScores', 'AI_LANGUAGE_ENGLISH'], {
    deckLanguages: { readUnit: element => element.words, translationOf: element => element.nl },
    machineTranslation: { plainOf: html => String(html), glossary: () => ({}) }, editorLanguages: { originalCode: () => 'en' }, glossaryRules: () => ({}), TRANSLATE_PLACEHOLDER: /\uE000\d+\uE001/g,
    protectForTranslation: text => ({ text: String(text).replace('PowerPoint Keynote', '\uE0000\uE001') }), aiDeck: { worthTranslating: text => (String(text).match(/\p{L}/gu) || []).length >= 2 } });
  const self = { target: () => 'nl', statusOf: row => row.status, looks: new WeakMap() };
  assert.equal(plain(c.lookOf.call(self, { element: { words: 'Save it often', nl: 'Save it often' }, status: 'machine' })).key, 'editor.transLook_same');
  assert.equal(c.lookOf.call(self, { element: { words: 'Save it often', nl: 'Save it often' }, status: 'done' }), null, 'a checked translation is not looked at');
  assert.equal(c.lookOf.call(self, { element: { words: 'PowerPoint Keynote', nl: 'PowerPoint Keynote' }, status: 'machine' }), null, 'only names kept as they are: right to stay the same');
});

test('A8: the pace of a run: per letter of the texts left, blended with the guess until about ten are done', () => {
  assert.equal(r.translatePaceOf({ done: 2, first: 1 }, 5000, 800), 800, 'a guess until three are done');
  const live = { done: 11, total: 21, first: 1000, charsSince: 1000, charsLeft: 400 };   // (1000 letters in 10 s: 10 ms a letter; 10 texts left of 40 letters)
  assert.equal(r.translatePaceOf(live, 11000, 800), 400, 'the short texts left take less than the long ones done');
  const early = { done: 3, total: 30, first: 1000, charsSince: 200, charsLeft: 2700 };   // (2 texts of 100 letters in 4 s; the 27 left are 100 letters each)
  const pace = r.translatePaceOf(early, 5000, 800);
  assert.ok(pace > 800 && pace < 2000, 'two texts measured move the guess a little: ' + pace);
  assert.match(read('src/js/17-editor-translate-all.js'), /if \(!run\.live\.first\) run\.live\.first = Date\.now\(\); else run\.live\.charsSince \+= letters;/);
});

test('A2: a run split into several undo steps by a change during it says so and how many texts the last Ctrl+Z takes back', () => {
  const editor = { history: [], changedNodes: new Set(), model: { contains: () => true }, edit(change) { this.history.push({ id: this.history.length + 1 }); change(); }, changed() {} };
  const translations = new Map();
  const c = load([['storeLive', '17-editor-translate-run.js']], { editor, deckLanguages: { readUnit: element => element.words, translationOf: element => translations.get(element) ?? null },
    editorLanguages: { store: (element, code, value) => { translations.set(element, value); return true; } } });
  const rows = [1, 2, 3, 4, 5].map(n => ({ element: { words: 'w' + n }, scene: {} }));
  const job = { code: 'fr', stepId: 0, steps: [], before: new Map(rows.map(row => [row.element, null])) };
  rows.slice(0, 3).forEach((row, at) => c.storeLive(job, row, 'fr' + at, row.element.words, 'label'));
  editor.history.push({ id: 99 });   // (the person changed something during the run)
  rows.slice(3).forEach((row, at) => c.storeLive(job, row, 'fr' + at, row.element.words, 'label'));
  assert.deepEqual(job.steps, [3, 2]);
  assert.equal(textOf('editor.transMachineDoneSteps'), '{count} texts translated into {name}, marked To check. Your changes during the run split them into {steps} undo steps: the first Ctrl+Z takes back {last}, the next one your own change before it.');   // (round 247 A7: the noun and the order of the steps)
  assert.match(read('src/js/17-editor-translate-all.js'), /const last = countText\(steps\[steps\.length - 1\], 'editor\.transLastOne', 'editor\.transLast'\);/);
  assert.match(read('src/js/17-editor-translate-all.js'), /ui\('editor\.transMachineDoneSteps', \{ count, name, steps: steps\.length, last \}\)/);
});

test('A6: after a run\'s end line, an Undo or Redo makes the status line count the run\'s texts in the slides again', () => {
  let counted = 0;
  const said = [];
  const c = load([['afterRestore', '17-editor-translate-review.js'], ['tell', '17-editor-translate-review.js']], { ui, machineTranslation: { keptOf: () => { counted++; return 6; } }, editorLanguages: { say: words => said.push(words) } });   // (round 247 A13: worked out in the Undo and Redo path, editor.restore)
  const self = { message: 'Stopped… still in the slides: 0.' };
  self.ended = { job: {}, words: self.message };
  c.afterRestore.call(self);   // (Ctrl+Y)
  assert.equal(self.message, 'editor.transMachineNow');
  assert.equal(counted, 1);
  assert.ok(/\{count\}/.test(textOf('editor.transMachineNow')));
  c.tell.call(self, 'editor.transMachineNow');   // (a newer message, even with the same words as the end line)
  assert.equal(self.ended, null, 'a plain tell() ends the run\'s end line');
  assert.deepEqual(said, ['editor.transMachineNow']);
  c.afterRestore.call(self);
  assert.equal(counted, 1, 'nothing changed since the newer message: afterRestore leaves it alone and counts nothing');
  assert.equal(self.message, 'editor.transMachineNow');
  self.ended = { job: {}, words: 'Done: 6.' };
  self.message = 'Something else';
  c.afterRestore.call(self);
  assert.equal(self.message, 'Something else', 'a newer message stays');
  assert.equal(counted, 1);
  assert.match(read('src/js/17-editor-undo.js'), /translationReview\.afterRestore\(\)/);
});

test('A7, A9, A10: one count of texts; the status line quiet while a run goes; the slide named in the original language', () => {
  assert.equal(textOf('editor.transMachineProgress'), 'Slide {slide} of {slides}: {title}', 'no second count in the status line');
  const review = (read('src/js/17-editor-translate-review.js') + read('src/js/17-editor-translate-all.js')), three = read('src/js/17-editor-languages-3.js');
  assert.match(review, /const counted = run \? editorLanguages\.progress\(this\.target\(\), editorLanguages\.once\(editorLanguages\.rowList\)\) : null;/, 'the chip counts as the language card does');
  assert.match(three, /if \(machineTranslation\.job\) quiet = true;/);
  assert.match(three, /this\.say\(translationReview\.message \|\| ui\('editor\.transShown'/, 'a message alone, without "N texts shown"');
  assert.match(review, /const titleOf = scene => scene\.getAttribute\('data-title'\) \|\| scene\.getAttribute\('data-name'\);/);
  assert.doesNotMatch(review, /editorLanguages\.titleOf\(row\.scene\)/);
});

test('A3, A5, A11, A12: Make names what it makes; the local model in the undo history; no "(Local model (…))"; the Show list and the model name whole', () => {
  assert.equal(textOf('share.againAs'), 'Make: {name}');
  assert.equal(textOf('share.again'), 'Make it again');
  assert.equal(textOf('editor.transMachineHistoryLocal'), 'Translate into {name} with {model}');
  const review = (read('src/js/17-editor-translate-review.js') + read('src/js/17-editor-translate-all.js'));
  assert.match(review, /local \? ui\('editor\.transMachineHistoryLocal', \{ name, model: onDeviceAI\.modelInfo\(\)\.name \|\| ui\('ai\.theLocalModel'\) \}\)/);
  assert.doesNotMatch(review + read('src/js/17-editor-ai-deck.js'), /\|\| ui\('ai\.providerLocal'\)/);
  assert.match(textOf('editor.aiTranslateIntroLocalNoName'), /^The local model writes/);
  assert.match(read('src/js/17-editor-ai-deck.js'), /setup\.classList\.toggle\('is-primary', !!need\);/);
  assert.match(review, /\.replace\(\/ \/g, '\\u00a0'\)/, 'the model name on one line');
  assert.match(read('src/css/editor-translate.css'), /\.trans-bar \.trans-only select \{ width: auto; min-width: 8em; max-width: 24em; field-sizing: content; \}/);
});

test('A4: Set up… opens On-device AI with a way back, the keyboard on Choose files, and returns once the files are kept', () => {
  const ai = read('src/js/17-editor-ai.js');
  assert.match(ai, /openStatus\(options = \{\}\) \{/);
  assert.match(ai, /if \(back\) \{ setTimeout\(\(\) => \{ if \(editor\.element && editor\.element\.isConnected && dialog\.hidden\) back\.open\(\); \}, 0\); return null; \}/);
  assert.match(ai, /picker\.focus\(\{ preventScroll: true \}\)/);
  assert.match(ai, /!this\.localSetUpNeeded\(\)\) editor\.closeDialog\(\);/);
  assert.match(read('src/js/17-editor-translate-review.js'), /onDeviceAI\.openStatus\(\{ back: \{ label: ui\('editor\.transTitle'\), open: \(\) => \{ editorLanguages\.openWindow\(\); this\.focusMain\(\); \} \} \}\)/);
});
