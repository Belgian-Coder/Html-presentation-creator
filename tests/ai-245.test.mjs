// Unit tests of the round 245 AI fixes: a named text the slide does not have (aiAbsentTargets, aiAbsentName), the word diff with ' for ’ (aiDiffParts),
// one word or one text said in the singular, a short punchier text cut by half, the start of another text that is a good short text (aiCopiedText),
// the time of a run of translations (translateEtaOf), Translate only with the local model set up (canTranslate), the done line after point and ask (doneLine),
// and the Share card's choice named (choiceName).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

const ui = (key, values = {}) => String(key).replace(/\{(\w+)\}/g, (whole, name) => (name in values ? values[name] : whole));
const r = load(['AI_UNTICK_GOT', 'aiAskedOf', 'aiRowSummary', 'aiCopiedText', 'aiMostlyReworded', 'aiPlainWords', 'aiNotesRepeated', 'aiNamedTargets', 'aiRowAsked', 'aiAbsentTargets', 'aiAbsentName',
  'aiTargetName', 'AI_TARGET_KEYS', 'aiDiffParts', 'aiWordCount', 'aiWantsShorter', 'AI_TARGET_WORDS', 'AI_ORDINALS', 'translateEtaOf'], { ui, escapeHtml: text => String(text) });
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const TEXTS = read('src/data/ui-texts.html');
const hasKey = key => TEXTS.includes('"' + key + '":');
const realUi = (key, values = {}) => { const found = new RegExp('"' + key.replace(/\./g, '\\.') + '": "([^"]*)"').exec(TEXTS); return ui(found ? found[1] : key, values); };   // (the English words of a key)
const named = load(['aiAbsentName', 'aiTargetName', 'AI_TARGET_KEYS'], { ui: realUi });

test('A2: "make point 2 shorter" on a slide with one point names point 2 as missing; the model is not asked and no Try again is offered for it', () => {
  const facts = [{ kind: 'title', number: 0 }, { kind: 'point', number: 1, last: true }];
  assert.deepEqual(plain(r.aiAbsentTargets(r.aiNamedTargets('Make point 2 shorter'), facts)), [{ kind: 'point', number: 2 }]);
  assert.deepEqual(plain(r.aiAbsentTargets(r.aiNamedTargets('Maak punt 2 korter'), facts)), [{ kind: 'point', number: 2 }]);
  assert.deepEqual(plain(r.aiAbsentTargets(r.aiNamedTargets('Make point 1 shorter'), facts)), [], 'point 1 is there');
  assert.deepEqual(plain(r.aiAbsentTargets(r.aiNamedTargets('Make the last point shorter'), facts)), []);
  assert.deepEqual(plain(r.aiAbsentTargets(r.aiNamedTargets('Make the subtitle shorter'), facts)), [{ kind: 'subtitle', number: 0 }]);
  assert.deepEqual(plain(r.aiAbsentTargets(r.aiNamedTargets('Make the title shorter'), [{ kind: 'heading', number: 1 }])), [], 'a title without a number is left to the model');
  assert.deepEqual(plain(r.aiAbsentTargets(r.aiNamedTargets('Make this slide punchier'), facts)), [], 'no text named');
  assert.equal(named.aiAbsentName({ kind: 'point', number: 2 }), 'point 2');
  assert.equal(named.aiAbsentName({ kind: 'point', number: 0 }), 'points');
  assert.equal(named.aiAbsentName({ kind: 'point', number: -1 }), 'points');
  assert.equal(named.aiAbsentName({ kind: 'subtitle', number: 0 }), 'subtitle');
  assert.equal(realUi('ai.noSuchText', { name: 'point 2' }).split('.')[0], 'This slide has no point 2');
  assert.ok(hasKey('ai.noSuchText') && hasKey('ai.tPointsNone') && hasKey('ai.tCardsNone'));
  const ask = read('src/js/17-editor-ai-assistant-ask-2.js');
  assert.match(ask, /const absent = kinds\.length === 1 && kinds\[0\] === 'rewrite' \? this\.absentNamed\(ctx\) : \[\];\n\s+if \(absent\.length\) \{ say\(ui\('ai\.noSuchText'/, 'said before the model is asked');
  assert.match(read('src/js/17-editor-ai-assistant-point.js'), /aiMissedTargets\(named, rows\)\.filter\(here\)/, 'Try … again only for a text the slide has');
});

test('A3: a new question started from the named Try again keeps the keyboard in the ask field', () => {
  assert.match(read('src/js/17-editor-ai-assistant-ask.js'), /document\.activeElement\.matches\('\[data-ai-point\], \[data-ai="retry-named"\]'\)\)\) box\.querySelector\('textarea'\)\.focus/);
});

test('A4: after point and ask the status line is the done line, never the model\'s paraphrase of the English request', () => {
  const c = load([['doneLine', '17-editor-ai-assistant-point.js'], 'aiHasIds'], { ui, aiMissedTargets: () => [], aiNamedTargets: () => [], aiMessageNamesOther: () => false, aiEchoes: () => false, aiNamedName: x => x, countText: () => '' });
  const panel = point => ({ rows: [], result: { ctx: { point } }, chapterOf: () => '' });
  assert.equal(c.doneLine.call(panel('notes'), 'Write speaker notes in Dutch for this text', 'Write speaker notes for exactly this text'), 'ai.assistantDone');
  assert.equal(c.doneLine.call(panel(''), 'I made the title shorter.', 'Make the title shorter'), 'I made the title shorter.', 'a typed request keeps the model\'s own message');
});

test('A8: one word of notes and one text translated are said in the singular', () => {
  const notes = r.aiRowSummary('notes', 'Say hello to the room now.', 'Say hello to the room now. Smile.', {});
  assert.deepEqual(plain(notes.got), ['ai.gotNotesMoreOne', { count: 7, added: 1, seconds: 5 }]);
  assert.equal(r.aiRowSummary('notes', 'Say hello to the room now.', 'Say hello to the room now. Smile and wave.', {}).got[0], 'ai.gotNotesMore', 'three more words');
  assert.equal(r.aiRowSummary('notes', '', 'Smile.', {}).got[0], 'ai.gotNotesOne');
  for (const key of ['ai.gotNotesOne', 'ai.gotNotesMoreOne', 'ai.gotNotesRewordedOne', 'editor.aiTranslateDoneOne', 'editor.aiTranslateStoppedOne', 'editor.transMachineDoneOne', 'editor.transMachineStoppedOne', 'editor.transMachineFailedOne']) assert.ok(hasKey(key), key);
  assert.match(read('src/js/17-editor-ai-deck.js'), /countText\(count, stopped \? 'editor\.aiTranslateStoppedOne' : 'editor\.aiTranslateDoneOne'/);
  assert.match(read('src/js/17-editor-translate-review.js'), /countText\(count, result\.stopped \? 'editor\.transMachineStoppedOne' : 'editor\.transMachineDoneOne'/);
});

test('A9: the word diff reads C’est and C\'est as the same word, as the summary does', () => {
  const diff = r.aiDiffParts('C’est votre tour, à vous.', "C'est votre tour, à vous.");
  assert.equal(diff.inline, true);
  assert.deepEqual(plain(diff.parts.map(part => part.kind)), ['same']);
  assert.equal(diff.parts[0].text, "C'est votre tour, à vous.", 'the new words are shown');
  assert.deepEqual(plain(r.aiDiffParts('Grow fast', 'Grow faster').parts.map(part => part.kind)), ['same', 'del', 'ins']);
});

test('A10: a 2- or 3-word text that a punchier version cuts by half is unticked', () => {
  const unticks = (...args) => r.AI_UNTICK_GOT.includes(r.aiRowSummary(...args).got[0]);
  assert.equal(unticks('punchier', 'Nu jij', 'Nu', {}), true);
  assert.equal(unticks('punchier', 'À vous maintenant', 'À', {}), true);
  assert.equal(unticks('punchier', 'Your turn now', 'Your turn', {}), false, '3 words to 2 keeps most of it');
  assert.equal(unticks('shorter', 'Nu jij', 'Nu', {}), false, 'shorter may cut');
});

test('A11: a short correct text that is the start of another text is not a copy (under 3 words and under 6 in 10 of it)', () => {
  assert.equal(r.aiCopiedText('The key numbers of this year', 'Key numbers', ['Key numbers for 2026']), false);
  assert.equal(r.aiCopiedText('The key numbers of this year', 'Key numbers for', ['Key numbers for 2026']), true, '3 words: a copy');
  assert.equal(r.aiCopiedText('Our growth this year', 'Key numbers', ['Key numbers today']), true, '2 of 3 words: a copy');
  assert.equal(r.aiCopiedText('The key numbers of this year', 'Key numbers for 2026', ['Key numbers for 2026']), true, 'the whole other text');
});

test('A6: Translate everything says how long the texts left take (0.8 s a text with the local model)', () => {
  assert.deepEqual(plain(r.translateEtaOf(218, 800)), ['editor.transEtaMinutes', { minutes: 3 }]);
  assert.deepEqual(plain(r.translateEtaOf(40, 800)), ['editor.transEtaSeconds', { seconds: 30 }]);
  assert.deepEqual(plain(r.translateEtaOf(5, 800)), ['editor.transEtaFew', {}]);
  assert.deepEqual(plain(r.translateEtaOf(0, 800)), ['editor.transEtaFew', {}]);
  const config = read('src/js/01-config.js');
  assert.match(config, /translateLocalMs: 800, translateBrowserMs: 250/);
  for (const key of ['editor.transEtaFew', 'editor.transEtaSeconds', 'editor.transEtaMinutes', 'editor.transLeft', 'editor.transLeftOne', 'editor.transRunLeft', 'editor.transPair', 'editor.transProgressMachine', 'editor.transLocalNotSetUp']) assert.ok(hasKey(key), key);
  assert.match(TEXTS, /"editor\.transMachine": "Translate everything",/);
  const bar = read('src/js/17-editor-languages-2.js');
  assert.ok(bar.indexOf('data-trans="machine"') < bar.indexOf('trans-io-menu'), 'Translate everything is in the bar, before the More list');
  const run = read('src/js/17-editor-translate-run.js');
  assert.match(run, /if \(value\) \{ done\.push\(\[row, value, original\]\); if \(finished\) finished\(row, value, original\); \}/, 'each text as it finishes');
  assert.match(run, /if \(job\.stepId && last && last\.id === job\.stepId\) \{ change\(\);/, 'the run joins its own undo step');
});

test('A6: storeLive makes the run ONE undo step while it is the last step, a new one after another change, and leaves a text typed meanwhile', () => {
  const stored = [];
  const editor = { history: [], changedNodes: new Set(), model: { contains: () => true }, listPictures: 1, nextLabel: null, changes: 0,
    edit(change) { this.history.push({ id: this.history.length + 1 }); change(); }, changed() { this.changes++; } };
  const translations = new Map();
  const c = load([['storeLive', '17-editor-translate-run.js']], { editor,
    deckLanguages: { readUnit: element => element.words, translationOf: (element, code) => translations.get(element) ?? null },
    editorLanguages: { store: (element, code, value) => { translations.set(element, value); stored.push(value); return true; } } });
  const rows = [1, 2, 3, 4].map(n => ({ element: { words: 'w' + n }, scene: {} }));
  const job = { code: 'fr', stepId: 0, before: new Map(rows.map(row => [row.element, null])) };
  assert.equal(c.storeLive(job, rows[0], 'fr1', 'w1', 'label'), true);
  assert.equal(c.storeLive(job, rows[1], 'fr2', 'w2', 'label'), true);
  assert.equal(editor.history.length, 1, 'two texts, one undo step');
  editor.history.push({ id: 99 });   // (the person changed something meanwhile)
  assert.equal(c.storeLive(job, rows[2], 'fr3', 'w3', 'label'), true);
  assert.equal(editor.history.length, 3, 'a new step after the person\'s change');
  translations.set(rows[3].element, 'typed');
  assert.equal(c.storeLive(job, rows[3], 'fr4', 'w4', 'label'), false, 'a translation typed since the run began is kept');
  assert.equal(c.storeLive(job, rows[0], 'fr1b', 'changed words', 'label'), false, 'an original changed since: left out');
  assert.deepEqual(stored, ['fr1', 'fr2', 'fr3']);
});

test('A1: with the local model chosen but no files kept, a run of translations cannot start (Set up instead)', async () => {
  const c = load([['canTranslate', '17-editor-ai.js'], ['translatorFor', '17-editor-ai.js']], { localAI: { init: async () => {} } });   // (final review: the kept files are read first, localPending)
  const notSetUp = { usingLocal: () => true, localPending: () => false, localSetUpNeeded: () => 'Pick the runtime pack (local-ai-runtime.js) and a .gguf model file.', has: () => true };
  assert.equal(c.canTranslate.call(notSetUp), false);
  await assert.rejects(() => c.translatorFor.call(notSetUp, { sourceLanguage: 'en', targetLanguage: 'fr' }), error => error.notSetUp === true && /runtime pack/.test(error.message));
  assert.equal(c.canTranslate.call({ usingLocal: () => true, localPending: () => false, localSetUpNeeded: () => '', has: () => false }), true);
  const s = load([['localSetUpNeeded', '17-editor-ai.js']], { ui, localAI: { init() {}, restored: true, status: 'not-set-up', reason: 'Pick a .gguf model file.' } });   // (final review: once the kept files are read)
  assert.equal(s.localSetUpNeeded.call({ usingLocal: () => true, localPending: () => false, localState: () => 'unavailable' }), 'Pick a .gguf model file.');
  assert.equal(s.localSetUpNeeded.call({ usingLocal: () => true, localPending: () => false, localState: () => 'available' }), '');
  assert.equal(s.localSetUpNeeded.call({ usingLocal: () => false, localPending: () => false, localState: () => 'unavailable' }), '');
  assert.match(read('src/js/17-editor-ai-deck.js'), /gateTranslate\(box, view\) \{/);
  assert.ok(hasKey('editor.aiLocalNotSetUp') && hasKey('editor.aiSetUpLocal'));
});

test('A7: Translate the whole deck with the local model chosen says the local model translates', () => {
  assert.match(TEXTS, /"editor\.aiTranslateIntroLocal": "The local model \(\{name\}\) writes/);
  assert.match(read('src/js/17-editor-ai-deck.js'), /!onDeviceAI\.usingLocal\(\) \? ui\('editor\.aiTranslateIntro'\) : name \? ui\('editor\.aiTranslateIntroLocal', \{ name \}\)/);   // (round 246: the local model named only when it has a name)
});

test('A5: Share names the choice made last and Make it again makes the choice shown now', () => {
  const c = load([['choiceName', '20e-editor-share.js']], { ui, editorLanguages: { nameOf: code => ({ nl: 'Nederlands' })[code] || code, originalName: () => 'English' } });
  const card = { variants: [['slides', 'share.audience.slides'], ['notes', 'share.audience.notes']] }, self = { variantsOf: item => item.variants };
  assert.equal(c.choiceName.call(self, card, { variant: 'notes' }), 'share.audience.notes');
  assert.equal(c.choiceName.call(self, { language: true, variants: [['one', '']] }, { variant: 'one', language: 'nl' }), 'Nederlands');
  const share = read('src/js/20e-editor-share.js');
  assert.match(share, /else if \(button\.dataset\.again\) this\.run\(card\);/);
  assert.match(share, /ui\('share\.againAs', \{ name: this\.choiceName\(card, sel\) \}\)/);
  assert.ok(hasKey('share.lastMadeAs') && hasKey('share.againAs') && hasKey('share.lastDownloadedAs'));
});

test('A12: the On-device AI window: Forget is off without files, and the spoken state line is not a second copy of the State fact', () => {
  const panel = read('src/js/17-editor-ai-local-panel.js');
  assert.match(panel, /if \(forget && forget\.disabled !== !kept\.length\) forget\.disabled = !kept\.length;/);
  assert.match(panel, /live\.textContent = first \? '' : this\.stateText\(info\.state, info\);/);
  assert.match(panel, /setTimeout\(\(\) => \{ if \(live\.dataset\.said === say\) live\.textContent = ''; \}, CONFIG\.models\.liveClearMs\)/);
});
