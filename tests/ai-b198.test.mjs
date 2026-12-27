// AI helpers with controlled model responses and edits made while work is pending.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ui = key => key, view = { alive: () => true, say() {}, busy() {} };
const deck = '17-editor-ai-deck.js';

test('Alt text reads only local images, with cancellation and response checks', async () => {
  let make, prompts = 0;
  const calls = [], image = { getAttribute: () => null }, signal = new AbortController().signal;
  const r = load([['openAlt', '17-editor-ai-writing.js']], {
    ui, editor: {}, editorCanvas: { pathOf() {} }, aiPreview: { open: task => { make = task.make; } },
    aiPromptFor: () => ({}), aiCleanResult: String, onDeviceAI: { prompt() { prompts++; return 'cat'; } },
    fetch: async (src, options) => {
      calls.push([src, options?.signal]);
      return new Response('body', { status: src === 'blob:gone' ? 404 : 200, headers: { 'Content-Type': src === 'blob:html' ? 'text/html' : 'image/png' } });
    },
  });
  r.openAlt.call({ languageName: () => 'English' }, 'prompt', image);
  for (const src of ['', 'https://example.test/a', 'http://example.test/b', 'file:///other']) {
    image.src = src;
    await assert.rejects(make({ signal }));
  }
  assert.equal(calls.length, 0);
  for (const src of ['blob:gone', 'blob:html']) {
    image.src = src;
    await assert.rejects(make({ signal }));
  }
  assert.equal(prompts, 0);
  image.currentSrc = 'data:image/png;base64,AA==';
  assert.equal(await make({ signal }), 'cat');
  assert.equal(calls.length, 3);
  assert.ok(calls.every(([, seen]) => seen === signal));
});

test('the text guard removes active tags and rejects an unfinished style block', () => {
  const { aiStripTags: clean } = load(['aiStripTags']);
  assert.equal(clean('<style>body{display:none}'), null);
  assert.equal(clean('Hi <style media="all">body { color:red }'), null);
  assert.equal(clean('<svg onload=alert(1)>hi</svg><img/src=x/onerror=alert(1)>ok'), 'hiok');
  assert.equal(clean('<iframe src="x"></iframe><object><embed></object>done'), 'done');
  assert.equal(clean('Use <vector> and x < y'), 'Use <vector> and x < y');
});

test('a failed outline stream releases both the cloned turn and the guide', async () => {
  const closed = [], turn = { destroy: () => closed.push('turn'),
    promptStreaming: () => ({ getReader: () => ({ read: async () => { throw new DOMException('Stopped', 'AbortError'); } }) }) };
  const session = { clone: async () => turn, destroy: () => closed.push('guide') };
  const r = load([['makeOutline', deck]], { ui, AbortController, aiChunks: () => ['start', 'end'], outlineSlides: { MAX: 5 },
    aiDeckEngine: { available: () => 'available', create: () => session } });
  await r.makeOutline.call({ promptOptions: () => ({}), ready: () => true, nameOf: String, systemPrompt: String, errorText: String }, 'text', 'en', { ...view });
  assert.deepEqual(closed, ['turn', 'guide']);
});

/** Run the deck translator with a stand-in translator that can change the model between rows. */
async function translate(elements, translatePart) {
  const scene = {}, show = {}, list = [], stored = [];
  const editor = { model: { contains: () => true }, changedNodes: new Set(), isOpen: () => true,
    edits: 0, edit(change) { this.edits++; change(); } };
  const editorLanguages = { originalCode: () => 'en', nearCode: String, titleOf: () => 'Slide',
    rows: () => elements.map(element => ({ element, scene })), list: () => list, writeList: entries => list.push(...entries),
    store(element, code, value) { stored.push(value); element.translated = value; return true; } };
  const r = load([['translateDeck', deck], ['plan', deck], 'aiEachPart'], { editor, editorLanguages, ui, AbortController,
    editorLayers: { isLocked: () => false }, translationMarks: { status: () => 'missing' },
    deckLanguages: { readUnit: e => e.words, translationOf: e => e.translated ?? null }, countText: String,
    onDeviceAI: { usingLocal: () => true, translatorFor: () => ({}) } });
  await r.translateDeck.call({ plan: r.plan, worthTranslating: Boolean, translatePart, nameOf: String }, 'en', 'fr', false, { ...view }, { querySelector: () => show });
  return { edits: editor.edits, stored, languages: list.map(entry => entry.code), hidden: show.hidden };
}

test('whole-deck translation keeps concurrent source and translation edits, even on later rows', async () => {
  const rows = ['one', 'two', 'three'].map(words => ({ words }));
  const outcome = await translate(rows, ({ element }) => {
    if (element === rows[0]) { rows[1].words = 'changed'; rows[2].translated = 'manual'; }
    return 'auto ' + element.words;
  });
  assert.deepEqual(outcome, { edits: 1, stored: ['auto one'], languages: ['fr'], hidden: false });
  assert.equal(rows[2].translated, 'manual');
});

test('whole-deck translation skips a temporary edit undone before Apply', async () => {
  const rows = ['one', 'two', 'three'].map(words => ({ words }));
  const result = await translate(rows, ({ element }) => {
    if (element === rows[0]) rows[1].words = 'temporary';
    if (element === rows[2]) rows[1].words = 'two';
    return element.words;
  });
  assert.deepEqual(result.stored, ['one', 'three']);
});

test('Translations skips an edit during the slide context request', async () => {
  const { machineTranslation } = load(['machineTranslation'], {
    deckLanguages: { readUnit: e => e.words, translationOf: () => null },
  });
  const element = { words: 'one' }, job = { before: new Map(), controller: new AbortController(), translator: {} };
  machineTranslation.primeSlide = () => Promise.resolve(element.words = 'temporary');
  machineTranslation.part = row => row.element.words;
  const { done } = await machineTranslation.run(job, [{ element }]);
  assert.equal(done.length, 0);
});

test('failed or empty translation creates no undo step, language or Show button', async () => {
  for (const work of [() => { throw new Error('failed'); }, () => '']) {
    assert.deepEqual(await translate([{ words: 'one' }], work), { edits: 0, stored: [], languages: [], hidden: true });
  }
});

test('assistant translation remembers later rows as they were when the run started', async () => {
  const scene = { getAttribute: () => 'slide' }, rows = ['one', 'two', 'three', 'four'].map(words => ({ scene, element: { words } }));
  const host = { readModel: () => ({}), context: () => ({}), drawActions() {} };
  const { translate } = load([['translate', '17-editor-ai-assistant-answer.js']], {
    ui, AI_LANGUAGE_ENGLISH: { fr: 'French' }, countText: String, aiPickRows: all => all, aiPathIn: () => [0],
    editorLanguages: { originalCode: () => 'en', nearCode: String, rows: () => rows, headingOf: () => 'Slide' },
    deckLanguages: { readUnit: e => e.words, translationOf: e => e.translated ?? null }, translationMarks: { status: () => 'missing' },
    onDeviceAI: { usingLocal: () => false, has: () => true },
    machineTranslation: { part: row => {
      rows[1].element.translated = 'manual';
      if (row === rows[0]) rows[2].element.words = 'temporary';
      if (row === rows[3]) rows[2].element.words = 'three';
      return row.element.words;
    } },
  });
  await translate.call(host, 'fr', 'deck', { say() {}, signal: new AbortController().signal });
  const later = host.result.actions[0].items.find(item => item.words === 'two');
  assert.ok(!later || !later.old, 'Apply must not treat a later manual edit as the original translation');
  assert.ok(!host.result.actions[0].items.some(item => item.words === 'three'));
});

test('assistant translation records only stored values and can undo the normalized value', () => {
  const attrs = new Map(), element = { getAttribute: name => attrs.get(name) ?? null, removeAttribute: name => attrs.delete(name) };
  let languages = [], change;
  const host = { sceneNamed: () => ({}), applied: [], withLabel: (_, work) => work() };
  const run = { skipped: 0, addedNow: new Set(), record(kind, action, target, extra) { change = extra; } };
  const { AI_CHANGE_KINDS: kinds } = load(['AI_CHANGE_KINDS', 'aiPutAttribute'], {
    aiDeck: { nameOf: String }, aiAtPath: () => element, aiPutState() {}, translationMarks: { ATTRIBUTE: 'state' },
    editor: { edit: work => work(), model: { querySelector: () => null } },
    deckLanguages: { readUnit: () => 'hello', translationOf: () => null },
    editorLanguages: { originalCode: () => 'en', list: () => languages, writeList: entries => { languages = entries; },
      store(e, code, value) { if (value === 'invalid') return false; attrs.set('data-tr-fr', value.trim()); return true; } },
  });
  const apply = value => kinds.translate.apply.call(host, { slide: 'a', language: 'fr', items: [{ path: [0], words: 'hello', value }] }, run);
  apply('invalid');
  assert.equal(languages.length, 0);
  assert.equal(change, undefined);
  apply(' bonjour ');
  assert.equal(change.items[0].after, 'bonjour');
  assert.equal(kinds.translate.undo.call(host, change, {}, 'Undo'), '');
  assert.equal(attrs.size, 0);
  assert.equal(languages.length, 0);
});

test('deleting the starting slide leaves a ticked timing for another slide applicable', () => {
  let stale = false, seconds;
  const target = { getAttribute: () => null, setAttribute: (_, value) => { seconds = value; } };
  const editor = { history: [], changedNodes: new Set(), asOneStep: (_, work) => work(), edit: work => work(), renderAll() {} };
  const { apply } = load([['apply', '17-editor-ai-assistant-apply.js'], 'AI_CHANGE_KINDS', 'aiSettlePaths'],
    { ui, showToast() {}, editor, editorLanguages: { headingOf: () => 'Other' }, document: {} });
  const ctx = { scene: { isConnected: false } };
  const panel = { querySelectorAll: key => key === '[data-ai-pick]' ? [{ checked: true, dataset: { aiPick: '0' } }] : [], querySelector: () => ({ contains: () => false }) };
  const host = { panel, routeChanged: () => false, markStale() { stale = true; }, sceneNamed: () => target, isOpen: () => true,
    describe() {}, describeHtml() {}, outlineRow() {}, drawApply() {}, drawChanges() {}, sayApplied() {} };
  host.result = { ctx, actions: [{ type: 'setTime', slide: 'other', seconds: 45 }] };
  apply.call(host);
  assert.equal(seconds, '45');
  assert.equal(stale, false);
  host.result = { ctx, actions: [{ type: 'setTime', seconds: 60 }] };
  apply.call(host);
  assert.equal(stale, true);
});

test('proofreading skips an oversized slide and still proposes the following correction', async () => {
  const notes = [], slides = ['long', 'short'].map(name => ({ getAttribute: () => name }));
  const aiAssistant = { readModel: () => ({}), languageOf: () => 'en', readySession: () => ({}), drawActions() {},
    context: () => ({ known: {}, texts: ['typo'], elements: [{}], steps: [] }) };
  const { aiProofDeck } = load(['aiProofDeck', 'AI_PROOF_LINE', 'aiSlideLimit'], { ui, aiAssistant, aiAskedOf: String, aiRequestLanguage: String,
    editor: { modelScenes: () => slides, presentedScenes: all => all } });
  let calls = 0;
  aiProofDeck.askOne = () => {
    if (!calls++) throw new DOMException('Too long', 'QuotaExceededError');
    return { ok: [{ type: 'rewrite', target: 't0' }], failing: new Map() };
  };
  await aiProofDeck.write('proofread', { signal: new AbortController().signal, say() {}, note: text => notes.push(text) });
  assert.deepEqual(plain(aiAssistant.result.actions.map(a => a.slide)), ['short']);
  assert.deepEqual(notes, ['ai.proofNoAnswer']);
});

test('Check my slides also continues after a slide exceeds the quota', async () => {
  const seen = [];
  const { proofDeck } = load(['proofDeck', 'aiSlideLimit'], { ui, AbortController, aiBaseLanguage: String, aiFailedText: String,
    editor: { modelScenes: () => ['long', 'short'], renderPanel() {} }, editorLanguages: { originalCode: () => 'en' },
    aiProofUnit: text => ({ text }), aiSplitCorrections: () => [] });
  const host = { apiFor: () => 'prompt', proofUnits: scene => [scene],
    proofread(text) { seen.push(text); if (text === 'long') throw new DOMException('Too long', 'QuotaExceededError'); return []; } };
  await proofDeck.call(host);
  assert.deepEqual(seen, ['long', 'short']);
  assert.equal(host.proof.error, 'ai.proofNoAnswer');
});

test('an assistant question releases its clone even when the guide was dropped first', async () => {
  let destroyed = 0;
  const { readySession, endAsk } = load(['readySession', 'endAsk']);
  const base = { session: { clone: () => ({ destroy() { destroyed++; } }) } };
  const host = { base, baseSession: () => base, panel: { querySelector() {} }, drawModel() {}, drawPoint() {} };
  const run = { signal: new AbortController().signal, mine: 1 };
  await readySession.call(host, {}, run);
  host.base = null;
  endAsk.call(host, run);
  assert.equal(destroyed, 1);
});

test('a per-slide run has no extra clone before its guarded slide loop', async () => {
  const { readySession } = load(['readySession']);
  const base = { session: { clone() { throw new DOMException('clone', 'QuotaExceededError'); } } };
  const host = { base, baseSession: () => base };
  const run = { signal: new AbortController().signal };
  assert.equal(await readySession.call(host, {}, run, { perSlide: true }), base);
  assert.equal(run.session, undefined);
});

test('a recoverable notes clone failure skips only that slide and keeps the base session', async () => {
  const { aiNotesDeck } = load(['aiNotesDeck', 'aiSlideLimit'], { AbortSignal });
  for (const name of ['QuotaExceededError', 'AbortError']) {
    const session = { clone() { throw new DOMException('clone', name); }, destroy: () => assert.fail('base destroyed') };
    assert.equal(await aiNotesDeck.askOne({ session }, 'slide', {}, new AbortController().signal, '', [], 'builtin'), null);
  }
});
