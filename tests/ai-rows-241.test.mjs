// Unit tests of the AI assistant's round 241 parts: the proposal rows (17-editor-ai-rows.js: word diff, target names, the texts a request names, the check's reason),
// where formatting goes in a rewrite (aiPlaceFormatting), and the local model's idle wait, activity words and quiet answers (17-editor-ai-local.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const TEXTS = { 'ai.removed': 'removed:', 'ai.added': 'added:', 'ai.tTitle': 'Title', 'ai.tPoint': 'Point {number}', 'ai.tPointText': 'Point {number} text', 'ai.tCardText': 'Card {number} text', 'ai.tCardTitle': 'Card {number} title',
  'ai.tEyebrow': 'Eyebrow', 'ai.tSubtitle': 'Subtitle', 'ai.tText': 'Text {number}', 'ai.tNotes': 'Speaker notes', 'ai.tTwins': '{name} (keyboard and touch)', 'ai.thisText': 'this text',
  'ai.doingLoading': 'loading the model', 'ai.doingWaiting': 'waiting', 'ai.doingReading': 'reading the slide', 'ai.doingReadingShare': 'reading the slide ({percent}%)', 'ai.doingWriting': 'writing ({count} characters)', 'ai.localQuiet': 'The model stopped writing.' };
const ui = (key, values = {}) => String(TEXTS[key] || key).replace(/\{(\w+)\}/g, (whole, name) => (name in values ? values[name] : whole));
const escapeHtml = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r = load(['aiDiffParts', 'aiPlainWords', 'aiDiffHtml', 'AI_TARGET_KEYS', 'aiTargetName', 'AI_TARGET_WORDS', 'AI_ORDINALS', 'aiNamedTargets', 'aiRowAsked', 'aiFailReason', 'aiPlaceFormatting'], { ui, escapeHtml });

test('aiDiffParts: the words that stay, go and come, in order; a sentence that changes nearly all is the old line and the new line', () => {
  assert.deepEqual(plain(r.aiDiffParts('Grow faster this year', 'Grow much faster next year')), { inline: true, parts: [
    { kind: 'same', text: 'Grow', space: true }, { kind: 'ins', text: 'much', space: true }, { kind: 'same', text: 'faster', space: true }, { kind: 'del', text: 'this', space: true }, { kind: 'ins', text: 'next', space: true }, { kind: 'same', text: 'year', space: false }] });
  assert.deepEqual(plain(r.aiDiffParts('Our three goals for 2026', 'Wat we willen bereiken')), { inline: false, parts: [{ kind: 'del', text: 'Our three goals for 2026', space: false }, { kind: 'ins', text: 'Wat we willen bereiken', space: false }] });
  assert.deepEqual(plain(r.aiDiffParts('', 'A new point')), { inline: false, parts: [{ kind: 'ins', text: 'A new point', space: false }] }, 'nothing before: only added words');
  assert.deepEqual(plain(r.aiDiffParts('Same  words\n', 'Same words')), { inline: true, parts: [{ kind: 'same', text: 'Same words', space: false }] }, 'spaces do not count');
});

test('aiDiffHtml: del and ins carry a hidden word for screen readers, the slide words their language, and are escaped', () => {
  const html = r.aiDiffHtml(r.aiDiffParts('Plus <vite>', 'Plus rapide'), 'fr');
  assert.equal(html, '<span class="ai-diff-text" lang="fr">Plus <del><span class="sr-only" lang="en">removed: </span>&lt;vite&gt;</del> <ins><span class="sr-only" lang="en">added: </span>rapide</ins></span>');
  assert.match(r.aiDiffHtml(r.aiDiffParts('a b c d', 'w x y z'), 'en'), /class="ai-diff-text is-lines"/);
});

test('aiTargetName: a person reads which text a change goes to', () => {
  assert.equal(r.aiTargetName({ kind: 'title' }), 'Title');
  assert.equal(r.aiTargetName({ kind: 'point', number: 2 }), 'Point 2');
  assert.equal(r.aiTargetName({ kind: 'point', number: 2, part: 'text' }), 'Point 2 text');
  assert.equal(r.aiTargetName({ kind: 'card', number: 3, part: 'text' }), 'Card 3 text');
  assert.equal(r.aiTargetName({ kind: 'subtitle', twin: {} }), 'Subtitle (keyboard and touch)');
  assert.equal(r.aiTargetName({ kind: 'text', number: 4 }), 'Text 4');
  assert.equal(r.aiTargetName(null), '');
});

test('aiNamedTargets: the texts a request names, in English, Dutch and French, with their numbers', () => {
  assert.deepEqual(plain(r.aiNamedTargets('Make the title shorter')), [{ kind: 'title', number: 0 }]);
  assert.deepEqual(plain(r.aiNamedTargets('rewrite the second point and add speaker notes')), [{ kind: 'notes', number: 0 }, { kind: 'point', number: 2 }]);
  assert.deepEqual(plain(r.aiNamedTargets('Herschrijf punt 3')), [{ kind: 'point', number: 3 }]);
  assert.deepEqual(plain(r.aiNamedTargets('Raccourcis le sous-titre')), [{ kind: 'subtitle', number: 0 }], '"sous-titre" is not also a title');
  assert.deepEqual(plain(r.aiNamedTargets('maak de laatste kaart korter')), [{ kind: 'card', number: -1 }]);
  assert.deepEqual(plain(r.aiNamedTargets('Make this slide shorter')), [], 'no text named');
});

test('aiRowAsked: a row is asked for when the request named its text, or named none', () => {
  const named = r.aiNamedTargets('rewrite the second point');
  assert.equal(r.aiRowAsked(named, { kind: 'point', number: 2 }), true);
  assert.equal(r.aiRowAsked(named, { kind: 'point', number: 3 }), false);
  assert.equal(r.aiRowAsked(named, { kind: 'title' }), false);
  assert.equal(r.aiRowAsked(r.aiNamedTargets('the last point'), { kind: 'point', number: 5, last: true }), true);
  assert.equal(r.aiRowAsked([], { kind: 'title' }), true);
  assert.equal(r.aiRowAsked(named, null), true, 'a row without a text of its own (a planned time) is never marked');
});

test('aiFailReason: the check\'s words for the model become words for a person', () => {
  assert.equal(r.aiFailReason('the new text of t2 has 40 letters, the old one 20: make it shorter, at most 3 words'), 'The new text of this text has 40 letters, the old one 20');
  assert.equal(r.aiFailReason('a text does not fit its place on the slide: make it shorter'), 'A text does not fit its place on the slide');
  assert.equal(r.aiFailReason(''), '');
});

test('aiPlaceFormatting: an accent at the end stays at the end, at the start at the start, its share of the words kept', () => {
  assert.deepEqual(plain(r.aiPlaceFormatting(2, 2, [{ start: 1, count: 1 }])), [{ from: 1, count: 1, index: 0 }], '"Grow <accent>faster</accent>" -> the last word');
  assert.deepEqual(plain(r.aiPlaceFormatting(3, 5, [{ start: 0, count: 1 }])), [{ from: 0, count: 2, index: 0 }]);
  assert.deepEqual(plain(r.aiPlaceFormatting(4, 4, [{ start: 0, count: 4 }])), [{ from: 0, count: 4, index: 0 }], 'all words in the accent: all new words in it');
  assert.deepEqual(plain(r.aiPlaceFormatting(4, 1, [{ start: 0, count: 1 }, { start: 3, count: 1 }])), [{ from: 0, count: 1, index: 0 }], 'two spans, one word: never overlapping');
  assert.deepEqual(plain(r.aiPlaceFormatting(0, 3, [{ start: 0, count: 1 }])), []);
});

/** A localAI with a runtime whose answer the test drives. */
function engine(createChatCompletion) {
  class Wllama { async loadModel() {} exit() { return Promise.resolve(); } getLoadedContextInfo() { return { metadata: {} }; } }
  Wllama.prototype.createChatCompletion = createChatCompletion;
  const stubs = { setTimeout, clearTimeout, Promise, console: { info() {}, error() {} }, escapeHtml: String, runSafely: (name, fn) => fn(), ui,
    onDeviceAI: { changed() {}, usingLocal: () => true }, openIdb: () => Promise.reject(new Error('none')), idbRun: () => Promise.reject(new Error('none')),
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob: class {}, File: class { constructor(parts, name) { this.name = name; } },
    navigator: {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, DOMException, AbortController, Uint8Array };
  const context = load(['AI_LOCAL', 'aiLocalFileKind', 'aiLocalMissing', 'aiLocalModelName', 'aiShouldFallBackToCpu', 'aiLocalTokens', 'aiLocalTooLong', 'aiModelInfoOf', 'aiLocalBytes', 'aiStopped', 'aiLocalSetting', 'aiLocalSave', 'localAI'], stubs);
  context.self = context;
  context.LocalAiRuntime = { Wllama, wasm: async () => new Uint8Array([1]) };
  const ai = context.localAI;
  ai.files = { runtime: { blob: {}, name: 'local-ai-runtime.js', size: 10 }, model: { blob: {}, name: 'a.gguf', size: 1 } };
  ai.restoring = Promise.resolve();
  ai.hasGpu = async () => false;
  return { ai, context };
}

test('localAI.idle: a stopped request still in the worker keeps Ask waiting until it has ended', async () => {
  let release;
  const { ai } = engine(async function* () { await new Promise(done => { release = done; }); yield { choices: [{ delta: { content: '{}' } }] }; });
  const stop = new AbortController(), asked = ai.complete({ messages: [{ role: 'user', content: 'Hi' }], signal: stop.signal });
  await new Promise(done => setTimeout(done, 20));
  stop.abort();
  await assert.rejects(asked, error => error.name === 'AbortError', 'Stop answers at once');
  assert.equal(ai.active, 1, 'the worker is still on it');
  let idle = false;
  ai.idle().then(() => { idle = true; });
  await new Promise(done => setTimeout(done, 10));
  assert.equal(idle, false, 'not idle while the worker is on it');
  release();
  await new Promise(done => setTimeout(done, 20));
  assert.equal(idle, true, 'idle once the request has left the worker');
  assert.equal(ai.active, 0);
});

test('localAI.answer: activity words while it reads and writes; an answer that goes quiet ends as a time-out', async () => {
  let seen = '';
  const { ai, context } = engine(async function* () { yield { prompt_progress: { processed: 1, total: 4 } }; seen = ai.activityText(); yield { choices: [{ delta: { content: 'abc' } }] }; seen += ' | ' + ai.activityText(); });
  context.AI_LOCAL.quietMs = 30;
  ai.active = 1;
  assert.equal(await ai.answer(new context.LocalAiRuntime.Wllama(), { messages: [{ role: 'user', content: 'x' }] }), 'abc');
  assert.equal(seen, 'reading the slide (25%) | writing (3 characters)');
  assert.equal(ai.activity, null, 'nothing running: no activity');
  const quiet = engine(async function* (options) { yield { choices: [{ delta: { content: '{' } }] }; await new Promise((done, fail) => options.abortSignal.addEventListener('abort', () => fail(new Error('aborted')))); });
  quiet.context.AI_LOCAL.quietMs = 30;
  await assert.rejects(quiet.ai.answer(new quiet.context.LocalAiRuntime.Wllama(), { messages: [{ role: 'user', content: 'x' }] }), error => error.name === 'TimeoutError' && /stopped writing/.test(error.message));
  ai.active = 0;
});
