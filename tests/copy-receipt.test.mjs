// Round 249: the "What leaves with this copy" receipt (src/js/20e-editor-copy-receipt.js) reads COPY_POLICY's own answer, so it can never
// disagree with what is written; plus the round's start-up and AI fixes that can be checked without a browser (the rest: ui_flows part fixes249).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, uiText, englishUi, readRepo, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const base = load(['parseJsonOr', 'keptNamesOf', 'namesOf']);
const policy = load([...DATA_BLOCK_PIECES, 'COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'isEmptyData', 'applyCopyPolicy', 'COPY_RECEIPT_KEYS', 'COPY_RECEIPT_EDITOR_PARTS', 'copyReceiptKey', 'copyReceiptOut'],
  { parseJsonOr: base.parseJsonOr, rehearsalAudio: { keptNamesOf: base.keptNamesOf } });

const FIXTURE = `
<div id="deck" data-routes='[{"name":"Short"}]' data-glossary="GLOSSARY">
  <div id="stage">
    <section class="scene" data-name="a" data-speaker="Anna"><h1 data-sample="x">Title</h1><aside class="speaker-notes"><p>One</p></aside></section>
    <section class="scene" data-name="b"><p data-needs="editor">Press E</p><aside class="speaker-notes"><p>Two</p></aside></section>
    <section class="scene" data-name="c"><p>No notes</p></section>
  </div>
  <template id="slideTemplates"><section data-name="template-x"><h1 data-sample="y">Layout</h1><aside class="speaker-notes"><p>Layout tip</p></aside></section></template>
  <script id="deckTables">{"t":1}</script>
  <script id="deckBlocks">{}</script>
  <script id="deckUiTexts">{"editor.save":"Save","cmd.x":"x","nav.next":"Next"}</script>
</div>`;
const counted = options => { const doc = parseDocument(FIXTURE); return { doc, removed: policy.applyCopyPolicy(doc, policy.copyDestinations(options)) }; };
const out = options => plain(policy.copyReceiptOut(counted(options).removed));

test('copy receipt: every COPY_POLICY row a file copy reaches has its own interface text, and every text names a row', () => {
  const used = new Set();
  for (const row of policy.COPY_POLICY) {
    const fileCopy = row[0].split(' ').some(name => name !== 'all' && name !== 'slideCopy'), key = policy.copyReceiptKey(row);
    if (!fileCopy) { assert.equal(key, null, 'a row no file copy reaches has no line: ' + row.join(' / ')); continue; }
    assert.ok(key, 'no receipt text for the COPY_POLICY row ' + row.join(' / '));
    assert.ok(uiText(key), key + ' is not in src/data/ui-texts.html');
    used.add(key);
  }
  for (const key of Object.values(policy.COPY_RECEIPT_KEYS)) assert.ok(used.has(key), key + ' names no COPY_POLICY row');
});

test('copy receipt: applyCopyPolicy says what each row took out of the copy itself, not out of the layouts it keeps', () => {
  assert.deepEqual(out({ withoutNotes: true }), [{ key: 'copy.receipt.routes', count: 1, own: true }, { key: 'copy.receipt.sampleMarks', count: 1, own: false }, { key: 'copy.receipt.speakers', count: 1, own: false }, { key: 'copy.receipt.notes', count: 2, own: true }]);
  const view = out({ withoutEditor: true });
  assert.deepEqual(view.map(item => item.key), ['copy.receipt.glossary', 'copy.receipt.sampleMarks', 'copy.receipt.tables', 'copy.receipt.layouts', 'copy.receipt.editorHints', 'copy.receipt.editorTexts']);
  assert.equal(view.find(item => item.key === 'copy.receipt.tables').count, 1, 'an empty block ({}) is not counted');
  assert.equal(view.find(item => item.key === 'copy.receipt.editorTexts').count, 2, 'editor. and cmd. texts');
  assert.deepEqual(out({}), [], 'the author\'s own save leaves nothing out');
});

test('copy receipt: what the receipt counts is what left: the policy applied again to the written copy finds nothing more', () => {
  for (const options of [{}, { withoutEditor: true }, { withoutNotes: true }, { review: true }, { narrated: true }, { withoutPresenter: true }, { previewCopy: true, withoutNotes: true }]) {
    const { doc } = counted(options);
    assert.deepEqual(plain(policy.applyCopyPolicy(doc, policy.copyDestinations(options))), [], JSON.stringify(options));
  }
});

test('copy receipt: the receipt names each line in plain English, with its count', () => {
  assert.equal(englishUi('copy.receipt.notes', { count: 2 }), 'speaker notes (2 slides)');
  assert.equal(englishUi('copy.receipt.title'), 'What leaves with this copy');
});

test('serialize and the receipt share one rule for the language a copy opens in and the one it is written in', () => {
  const methods = load(['bakedLanguageOf', 'openLanguageOf'], { editorLanguages: { code: () => 'nl' } });
  const editor = { bakedLanguageOf: methods.bakedLanguageOf, openLanguageOf: methods.openLanguageOf };
  const opens = options => editor.openLanguageOf(options, policy.copyDestinations(options));
  assert.equal(opens({ withoutEditor: true }), 'nl', 'a copy for someone else opens in the language shown');
  assert.equal(opens({ review: true }), 'nl');
  assert.equal(opens({}), '', 'Save: the own file');
  assert.equal(opens({ newFile: true }), '', 'Save as: the own file');
  assert.equal(opens({ withoutEditor: true, savedAt: '1' }), '');
  assert.equal(opens({ withoutEditor: true, language: 'fr' }), '', 'a one-language copy is written in that language');
  assert.equal(opens({ withoutEditor: true, openLanguage: 'de' }), 'de', 'the show pack names its own');
  assert.equal(editor.bakedLanguageOf({ language: 'fr' }), 'fr');
  assert.equal(editor.bakedLanguageOf({ previewCopy: true }), 'nl', 'a preview, a PDF: the language shown');
  assert.equal(editor.bakedLanguageOf({ withoutEditor: true }), '');
  const save = readRepo('src/js/17-editor-save.js');
  assert.ok(/this\.bakedLanguageOf\(options\)[^\n]*\n[^]*this\.openLanguageOf\(options, destinations\)/.test(save.slice(save.indexOf('finishCopy(options) {'))), 'serialize uses the shared rule');
});

test('A1: the chapter bar waits for the first slide, then (round 250 A8) names a slide at a time in free moments; once ready it reads every name before it writes one', () => {
  const log = [], later = [], idle = [];
  const button = index => ({ isConnected: true, setAttribute: name => log.push('write ' + name + ' ' + index), querySelector: () => ({ set textContent(value) { log.push('tip ' + index); }, replaceChildren() {} }) });
  let ready = false;
  const buttons = [button(0), button(1), button(2)];
  const bar = load(['chapterTitles', 'updateChapterBarTitles', 'writeChapterBarTitlesSoon', 'writeChapterBarTitles'], {
    root: { hasAttribute: () => ready }, chapterBarButtons: () => buttons, scenes: ['s0', 's1', 's2'], slideNumberText: index => String(index + 1),
    slideSpokenName: scene => { log.push('read ' + scene); return scene; }, slidesNotEnglish: () => false, shownLanguage: () => 'en', titleOf: scene => scene, afterFirstSlide: work => later.push(work), whenIdle: work => idle.push(work) });
  bar.updateChapterBarTitles(); bar.updateChapterBarTitles();
  assert.equal(log.length, 0, 'nothing is read before the first slide shows');
  assert.equal(later.length, 1, 'one deferred task for two calls');
  later[0]();
  assert.equal(log.length, 0, 'after the first slide: still nothing until a free moment');
  let left = 9;   // (a free moment with room for about one slide: timeRemaining falls under 6 ms after the first)
  idle.shift()({ timeRemaining: () => (left -= 4) });
  assert.deepEqual(log.filter(line => line.startsWith('read')), ['read s0'], 'one slide in a short free moment: ' + log.join(', '));
  assert.ok(log.indexOf('read s0') < log.indexOf('write aria-label 0'), 'its name read, then written');
  assert.equal(idle.length, 1, 'the rest waits for the next free moment');
  idle.shift()({ timeRemaining: () => 40 });
  assert.deepEqual(log.filter(line => line.startsWith('write aria-label')), ['write aria-label 0', 'write aria-label 1', 'write aria-label 2'], 'every slide named once, in order');
  assert.equal(idle.length, 0, 'done: no more free moments asked for');
  log.length = 0; ready = true; bar.updateChapterBarTitles();
  const firstWrite = log.findIndex(line => !line.startsWith('read'));
  assert.equal(log.slice(0, firstWrite).length, 3, 'once the page is ready all three names are read first, then written at once: ' + log.join(', '));
  assert.ok(later.length === 1 && idle.length === 0, 'once the page is ready nothing waits');
});

test('A1: the time plan rows are made from the slide names, without reading a heading', () => {
  const panel = load([['planNames', '13-settings-panel-2.js']], { editorIsOpen: () => false, scenes: [{ dataset: { name: 'a' } }, { dataset: { name: 'b' } }, { dataset: { name: 'x' } }], mainSlideCount: 2 });
  assert.deepEqual(plain(panel.planNames()), ['a', 'b']);
  assert.ok(/buildEstimateFields\(\) \{\n\s*const slides = this\.planNames\(\)/.test(readRepo('src/js/13-settings-panel-2.js')), 'buildEstimateFields reads the names only');
});

test('A4: the AI assistant status line follows Undo of single changes', () => {
  const { countText } = load([['countText', '17-editor-core.js']], { ui: englishUi });
  const { sayApplied } = load([['sayApplied', '17-editor-ai-assistant-apply.js']], { countText, ui: englishUi });
  const line = { textContent: '' }, panel = { applied: [{}, {}], appliedSkipped: 0, panel: { querySelector: () => line } };
  sayApplied.call(panel);
  assert.equal(line.textContent, '2 changes made. Ctrl+Z takes them all back.');
  panel.applied[1].undone = true; sayApplied.call(panel);
  assert.equal(line.textContent, '1 of 2 changes undone.');
  panel.applied[0].undone = true; sayApplied.call(panel);
  assert.equal(line.textContent, '2 of 2 changes undone.');
  const one = { applied: [{ undone: true }], appliedSkipped: 1, panel: { querySelector: () => line } };
  sayApplied.call(one);
  assert.match(line.textContent, /^The change is undone\. /, 'one change, and the skipped one still said');
});
