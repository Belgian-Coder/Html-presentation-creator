// Unit tests of the on-device AI helpers (17-editor-ai.js): availability words, browser names, create() options, streamed chunks, text in pieces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ai = load(['aiAvailabilityState', 'aiUsableState', 'aiBrowserOf', 'aiBaseLanguage', 'aiOptionsFor', 'aiJoinChunk', 'aiChunks', 'aiShrinkToFit', 'aiLettersThatFit', 'aiNetKind', 'aiErrorKey', 'aiEachPart']);

test('aiAvailabilityState: the four words of the spec, the older names, anything else unavailable', () => {
  for (const word of ['available', 'downloadable', 'downloading', 'unavailable']) assert.equal(ai.aiAvailabilityState(word), word);
  assert.equal(ai.aiAvailabilityState('readily'), 'available');
  assert.equal(ai.aiAvailabilityState('after-download'), 'downloadable');
  assert.equal(ai.aiAvailabilityState('no'), 'unavailable');
  assert.equal(ai.aiAvailabilityState(undefined), 'unavailable');
  assert.equal(ai.aiAvailabilityState(' Available '), 'available');
  assert.equal(ai.aiUsableState('downloading'), true);
  assert.equal(ai.aiUsableState('unavailable'), false);
  assert.equal(ai.aiUsableState('missing'), false);
});

test('aiBrowserOf: Edge before Chrome, the major version, phones', () => {
  const edge = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.3000.1';
  const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36';
  const android = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36';
  assert.deepEqual(plain(ai.aiBrowserOf(edge)), { name: 'Edge', version: '158', mobile: false });
  assert.deepEqual(plain(ai.aiBrowserOf(chrome)), { name: 'Chrome', version: '148', mobile: false });
  assert.equal(ai.aiBrowserOf(android).mobile, true);
  assert.equal(ai.aiBrowserOf('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0').name, 'Firefox');
  assert.equal(ai.aiBrowserOf('').name, '');
});

test('aiBaseLanguage: region and case dropped, empty is English', () => {
  assert.equal(ai.aiBaseLanguage('nl-BE'), 'nl');
  assert.equal(ai.aiBaseLanguage('FR_ca'), 'fr');
  assert.equal(ai.aiBaseLanguage(''), 'en');
});

test('aiOptionsFor: each API gets its own option names', () => {
  assert.deepEqual(plain(ai.aiOptionsFor('prompt', 'nl', { image: true })), {
    expectedInputs: [{ type: 'text', languages: ['nl', 'en'] }, { type: 'image' }], expectedOutputs: [{ type: 'text', languages: ['nl'] }] });
  assert.deepEqual(plain(ai.aiOptionsFor('prompt', 'en')), { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] });
  assert.deepEqual(plain(ai.aiOptionsFor('rewriter', 'fr-BE', { tone: 'more-formal', context: 'A slide' })), {
    expectedInputLanguages: ['fr'], expectedContextLanguages: ['fr', 'en'], outputLanguage: 'fr', tone: 'more-formal', length: 'as-is', format: 'plain-text', sharedContext: 'A slide' });
  assert.equal(ai.aiOptionsFor('summarizer', 'en', { type: 'headline' }).type, 'headline');
  assert.equal(ai.aiOptionsFor('writer', 'en').tone, 'neutral');
  assert.deepEqual(plain(ai.aiOptionsFor('translator', 'nl', { source: 'nl', target: 'fr-FR' })), { sourceLanguage: 'nl', targetLanguage: 'fr' });
  assert.deepEqual(plain(ai.aiOptionsFor('proofreader', 'nl')), { expectedInputLanguages: ['nl'], includeCorrectionTypes: true, includeCorrectionExplanations: true, correctionExplanationLanguage: 'nl' });
  assert.deepEqual(plain(ai.aiOptionsFor('detector', 'en')), {});
});

test('aiJoinChunk: new parts are added, a chunk that repeats the text so far replaces it', () => {
  let text = '';
  for (const chunk of ['Hello', ' wor', 'ld']) text = ai.aiJoinChunk(text, chunk);
  assert.equal(text, 'Hello world');
  text = '';
  for (const chunk of ['Hello', 'Hello wor', 'Hello world']) text = ai.aiJoinChunk(text, chunk);
  assert.equal(text, 'Hello world');
  assert.equal(ai.aiJoinChunk('a', null), 'a');
});

test('aiChunks: pieces cut between lines, never longer than the maximum', () => {
  const pieces = ai.aiChunks('one two\n\nthree four five\nsix', 12);
  assert.deepEqual(plain(pieces), ['one two', 'three four', 'five\nsix']);
  const long = ai.aiChunks('word '.repeat(50), 40);
  assert.ok(long.every(piece => piece.length <= 40));
  assert.equal(long.join(' ').split(' ').length, 50);
  assert.deepEqual(plain(ai.aiChunks('', 10)), []);
});

test('aiShrinkToFit: summaries of pieces, again until the whole fits', async () => {
  const deck = Array.from({ length: 150 }, (_, i) => 'Slide ' + i + '\n' + 'word '.repeat(50)).join('\n\n');
  const asked = [];
  const result = await ai.aiShrinkToFit(deck, 2000, async piece => { asked.push(piece.length); return '- ' + 'point '.repeat(60); });
  assert.ok(result.length <= 2000);
  assert.ok(asked.every(length => length <= 2000));
  assert.ok(asked.length > 20);   // (two rounds: the first summaries together were still too long)
  assert.equal(await ai.aiShrinkToFit('short', 2000, async () => { throw new Error('not asked'); }), 'short');
  assert.equal((await ai.aiShrinkToFit('x '.repeat(3000), 100, async piece => piece, 2)).length <= 100, true);   // (no progress: cut off after the rounds)
});

test('aiLettersThatFit: the free units at the letters per unit, with a margin; a guess when the browser does not say', () => {
  assert.equal(ai.aiLettersThatFit(4000, 0, 1000, 1000, 3500), 3000);
  assert.equal(ai.aiLettersThatFit(1024, 24, 4000, 1000, 3500), 3000);
  assert.equal(ai.aiLettersThatFit(undefined, 0, 1000, 250, 3500), 3500);
  assert.equal(ai.aiLettersThatFit(Infinity, 0, 1000, 250, 3500), 3500);
  assert.equal(ai.aiLettersThatFit(4000, 0, 1000, 0, 3500), 3500);
});

test('aiNetKind and aiErrorKey: one Needs internet rule; own words for errors a person can act on', () => {
  assert.equal(ai.aiNetKind('downloadable'), 'first');
  assert.equal(ai.aiNetKind('downloading'), 'first');
  assert.equal(ai.aiNetKind('available'), '');
  assert.equal(ai.aiNetKind('missing'), '');
  assert.equal(ai.aiErrorKey({ name: 'QuotaExceededError' }), 'ai.tooMuch');
  assert.equal(ai.aiErrorKey({ name: 'NotAllowedError' }), 'ai.needsClick');
  assert.equal(ai.aiErrorKey({ name: 'NotSupportedError' }), 'ai.notSupported');
  assert.equal(ai.aiErrorKey(new Error('x')), '');
});

test('aiEachPart: a failing part is skipped and counted, the rest kept; a stop ends it all', async () => {
  const outcome = await ai.aiEachPart([1, 2, 3, 4, 5], async n => { if (n === 2 || n === 4) throw new Error('too large'); return n === 5 ? '' : 'T' + n; });
  assert.deepEqual(plain(outcome), { done: [[1, 'T1'], [3, 'T3']], failed: 2 });
  const stop = Object.assign(new Error('stopped'), { name: 'AbortError' });
  await assert.rejects(ai.aiEachPart([1, 2], async n => { if (n === 1) throw stop; return 'x'; }), error => error === stop);
});

const w = load(['aiCleanResult', 'aiBulletsOf', 'aiPromptFor', 'aiProofItems', 'aiChangesToCorrections', 'aiApplyCorrections', 'aiSplitCorrections']);

test('aiCleanResult: openings, quotes and markdown go; a line stays one line', () => {
  assert.equal(w.aiCleanResult('Here is a shorter version:\n"Fewer words, more impact."'), 'Fewer words, more impact.');
  assert.equal(w.aiCleanResult('Title: **Growth in 2026**.\nMore text', 'line'), 'Growth in 2026');
  assert.equal(w.aiCleanResult('« Bonjour »', 'line'), 'Bonjour');
  assert.equal(w.aiCleanResult('- A point', 'line'), 'A point');
  assert.equal(w.aiCleanResult('One.\n\n\n\nTwo.', 'notes'), 'One.\n\nTwo.');
  assert.equal(w.aiCleanResult(''), '');
});

test('aiBulletsOf: list marks and markdown dropped, headings ending in a colon left out', () => {
  assert.deepEqual(plain(w.aiBulletsOf('Key points:\n- **Fast** start\n* Low cost\n2. Happy users\n\n')), ['Fast start', 'Low cost', 'Happy users']);
});

test('aiPromptFor: the language and the task are in the instructions; the text is the request', () => {
  const rewrite = w.aiPromptFor('rewrite', { how: 'shorter', language: 'Dutch', text: 'Een lange zin' });
  assert.match(rewrite.system, /Dutch/);
  assert.match(rewrite.system, /shorter/);
  assert.equal(rewrite.user, 'Een lange zin');
  assert.match(w.aiPromptFor('notes', { slide: 'Growth', title: 'Q3' }).user, /^Title: Q3\nGrowth/);
  assert.match(w.aiPromptFor('alt', { language: 'French' }).system, /125 characters/);
  assert.match(w.aiPromptFor('summary', { how: 'points', text: 'x' }).system, /key points/);
});

test('aiProofItems: corrections that fit the text, in order, without overlaps', () => {
  const text = 'Teh cat sat on teh mat';
  const items = w.aiProofItems(text, { correctedInput: 'The cat sat on the mat', corrections: [
    { startIndex: 15, endIndex: 18, correction: 'the', types: ['spelling'], explanation: 'Typo' },
    { startIndex: 0, endIndex: 3, correction: 'The' },
    { startIndex: 1, endIndex: 2, correction: 'x' },   // (overlaps the first)
    { startIndex: 50, endIndex: 60, correction: 'out of range' },
  ] });
  assert.deepEqual(plain(items.map(item => [item.start, item.from, item.to, item.type])), [[0, 'Teh', 'The', ''], [15, 'teh', 'the', 'spelling']]);
  assert.equal(w.aiApplyCorrections(text, items), 'The cat sat on the mat');
  assert.deepEqual(plain(w.aiProofItems(text, null)), []);
});

test('aiChangesToCorrections: the Prompt API changes found where they are written', () => {
  const text = 'their is a problem with there plan';
  const items = w.aiChangesToCorrections(text, [{ wrong: 'their', right: 'there', why: 'place' }, { wrong: 'there', right: 'their' }, { wrong: 'missing', right: 'x' }, { wrong: 'a', right: 'a' }]);
  assert.deepEqual(plain(items.map(item => [item.start, item.to])), [[0, 'there'], [24, 'their']]);
  assert.equal(w.aiApplyCorrections(text, items), 'there is a problem with their plan');
});

test('aiSplitCorrections: corrections of joined texts go back to their own text', () => {
  const split = w.aiSplitCorrections([3, 5], [{ start: 0, end: 1, to: 'A' }, { start: 4, end: 6, to: 'B' }, { start: 2, end: 5, to: 'across' }]);
  assert.deepEqual(plain(split), [[{ start: 0, end: 1, to: 'A' }], [{ start: 0, end: 2, to: 'B' }]]);
});

const a = load(['AI_ASSISTANT_ACTIONS', 'AI_OUTLINE_KINDS', 'aiAssistantGuide', 'aiAssistantSchema', 'aiSlideContext', 'aiOutlineContext', 'aiParseJson', 'aiValidateActions', 'aiProblemsPrompt']);

test('aiAssistantGuide: the layouts, the language, the rules and an example are in the guide', () => {
  const guide = a.aiAssistantGuide({ language: 'Dutch', layouts: [{ name: 'timeline', category: 'diagrams', keywords: 'trend time' }], themes: ['Calm'], slideCount: 12 });
  assert.match(guide, /12 slides/);
  assert.match(guide, /- timeline \(diagrams\): trend time/);
  assert.match(guide, /write slide texts in Dutch/);
  assert.match(guide, /Example\./);
  assert.match(guide, /Themes of the deck: Calm/);
});

test('aiAssistantSchema: the action kinds and the layouts (plus the outline kinds) are the only choices', () => {
  const schema = a.aiAssistantSchema(['timeline-x']);
  const item = schema.properties.actions.items.properties;
  assert.deepEqual(plain(item.type.enum), plain(a.AI_ASSISTANT_ACTIONS));
  assert.ok(item.layout.enum.includes('timeline-x') && item.layout.enum.includes('points'));
});

test('aiSlideContext and aiOutlineContext: ids, click steps, the current slide marked', () => {
  const text = a.aiSlideContext({ name: 'intro', title: 'Why', texts: [{ id: 't0', text: 'Why  now' }, { id: 't1', text: 'Point', step: '2' }], notes: 'Say hi' });
  assert.equal(text, 'Current slide "intro", title "Why".\nTexts:\nt0: Why now\nt1 (click 2): Point\nNotes: Say hi');
  assert.match(a.aiOutlineContext([{ name: 'a', title: 'A' }, { name: 'b', title: 'B' }], 'b'), /2\. b: B {2}<- current/);
});

test('aiParseJson: plain, in ``` marks, with words around it, or null', () => {
  assert.deepEqual(plain(a.aiParseJson('{"a":1}')), { a: 1 });
  assert.deepEqual(plain(a.aiParseJson('```json\n{"a":2}\n```')), { a: 2 });
  assert.deepEqual(plain(a.aiParseJson('Sure: {"a":3} done')), { a: 3 });
  assert.equal(a.aiParseJson('no json'), null);
});

test('aiValidateActions: actions checked against the deck, with a reason for each one left out', () => {
  const known = { layouts: ['timeline'], targets: ['t0', 't1'], slides: ['intro', 'end'], slideCount: 2, languages: ['nl', 'fr', 'en'] };
  const { ok, rejected } = a.aiValidateActions([
    { type: 'addSlide', layout: 'template-timeline', title: ' Plan ', texts: ['2025: start', ''] },
    { type: 'addSlide', layout: 'nope', title: 'x' },
    { type: 'rewrite', target: 't1', text: 'Shorter' }, { type: 'rewrite', target: 't9', text: 'x' },
    { type: 'reorder', slide: 'end', position: 1 }, { type: 'reorder', slide: 'end', position: 5 },
    { type: 'splitSlide' }, { type: 'splitSlide' },
    { type: 'suggestChart', title: 'Sales', data: [{ label: 'Q1', value: 3 }, { label: 'Q2', value: '4' }] }, { type: 'suggestChart', data: [{ label: 'Q1', value: 1 }] },
    { type: 'translate', language: 'fr' }, { type: 'translate', language: 'de' }, { type: 'delete everything' }, { type: 'setNotes', text: '  ' },
  ], known);
  assert.deepEqual(plain(ok.map(item => item.type)), ['addSlide', 'rewrite', 'reorder', 'splitSlide', 'suggestChart', 'translate']);
  assert.deepEqual(plain(ok[0]), { type: 'addSlide', layout: 'timeline', title: 'Plan', texts: ['2025: start'] });
  assert.deepEqual(plain(rejected.map(item => item.reason)), ['ai.rejectLayout', 'ai.rejectTarget', 'ai.rejectPosition', 'ai.rejectTwice', 'ai.rejectData', 'ai.rejectLanguage', 'ai.rejectType', 'ai.rejectEmpty']);
});

test('aiProblemsPrompt: each problem with its action number', () => {
  assert.match(a.aiProblemsPrompt([{ action: 2, text: 'too long' }]), /- action 2: too long\nGive the whole answer again/);
});

test('aiNodePoint: a typo that is a whole bold word starts inside the bold node; the very end is the end of the last node', () => {
  const { aiNodePoint } = load(['aiNodePoint']);
  const lengths = [4, 3, 6];   // "Fix " + <b>teh</b> + " later"
  assert.deepEqual(plain(aiNodePoint(lengths, 4, true)), { node: 1, at: 0 });
  assert.deepEqual(plain(aiNodePoint(lengths, 7, false)), { node: 1, at: 3 });
  assert.deepEqual(plain(aiNodePoint(lengths, 13, true)), { node: 2, at: 6 });
  assert.deepEqual(plain(aiNodePoint(lengths, 0, true)), { node: 0, at: 0 });
  assert.equal(aiNodePoint([], 0, true), null);
});
