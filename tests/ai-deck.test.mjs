// Unit test of the built-in AI helpers (17-editor-ai-deck.js, 17-editor-outline-layouts.js): the AI's JSON as an outline, the layout a "layout:" line asks for, notes in parts, translation batches.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';

const AI = '17-editor-ai-deck.js', OUTLINE_LAYOUTS = '17-editor-outline-layouts.js', OUTLINE = '17-editor-outline-pictures.js';
const LAYOUTS = ['chapter', 'statement', 'quote', 'numbers', 'bignumber', 'cards', 'points', 'steps', 'timeline', 'agenda', 'compare', 'chart'];
const ctx = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'dataParse', 'dataFormula', 'dataBody', 'dataNumber', 'dataDecimalMark', 'dataHasHeader', 'dataBlankCorner', 'tableMarkOf', 'tableRuleLine', 'tableCellsOf', 'tableOfCells', 'tableRunsOf', 'notesBulletOf', 'notesInCapitals', 'notesCalm', 'notesPrepass', 'outlineWhenOf', 'outlineLooseFigure', 'OUTLINE_COMPARE_WORDS', 'OUTLINE_COLUMN_HEADS', 'OUTLINE_THANKS', 'outlineAutoKind', 'outlineVary', ['parse', OUTLINE], ['skipper', OUTLINE], ['addLine', OUTLINE], ['clean', OUTLINE], ['numberOf', OUTLINE], ['decide', OUTLINE], ['fitLayout', OUTLINE],
  ['toOutline', AI], 'aiStripTags', 'aiChunks', 'aiJoinChunk', 'aiParseJson', ['countSoFar', AI], ['readAnswer', AI], ['pickLanguage', AI], ['worthTranslating', AI], ['plan', AI], ['tagsOf', AI], ['split', OUTLINE_LAYOUTS], ['columns', OUTLINE_LAYOUTS], ['chartRow', OUTLINE_LAYOUTS]],
{ ...pageStub('en'), MAX: 60, LAYOUTS, CHUNK: 3500, outlineSlides: { MAX: 60, LAYOUTS } });
const slidesOf = data => plain(ctx.parse(ctx.toOutline(data))).slides;

test('the AI slides become an outline whose slides keep the chosen layouts', () => {
  const slides = slidesOf({ slides: [
    { layout: 'chapter', title: 'Why' },
    { layout: 'agenda', title: 'Today', points: ['Why', 'How', 'Next'] },
    { layout: 'bignumber', title: 'Errors', numbers: [{ value: '87%', label: 'fewer errors' }], points: ['in the first month'] },
    { layout: 'timeline', title: 'Plan', points: ['Q1: Pilot', 'Q2: Launch'] },
    { layout: 'steps', title: 'How', points: ['Ask: what is the need', 'Build: a first version'] },
    { layout: 'compare', title: 'Old and new', left: { heading: 'Before', points: ['Manual'] }, right: { heading: 'After', points: ['Automatic'] } },
    { layout: 'chart', title: 'Growth', points: ['2024: 34', '2025: 51'] },
    { layout: 'quote', title: 'Said', quote: '"Less is more"', source: 'Mies' },
    { layout: 'statement', title: 'Start small', notes: 'Pause here.\nThen go on.' },
  ] });
  assert.deepEqual(slides.map(slide => slide.kind), ['chapter', 'agenda', 'bignumber', 'timeline', 'steps', 'compare', 'chart', 'quote', 'statement']);
  assert.deepEqual(slides[2].numbers.map(number => [number.value, number.suffix, number.label]), [['87', '%', 'fewer errors']]);
  assert.deepEqual(slides[2].points, ['in the first month']);
  assert.deepEqual(slides[5].points, ['Before: Manual', 'After: Automatic']);
  assert.equal(slides[7].quote, 'Less is more');
  assert.equal(slides[7].source, 'Mies');
  assert.deepEqual(slides[8].notes, ['Pause here.', 'Then go on.']);
});

test('a layout that does not fit what the slide holds falls back to the automatic choice', () => {
  const slides = slidesOf({ slides: [
    { layout: 'chart', title: 'No numbers', points: ['one', 'two', 'three'] },   // chart rows need "Label: number"
    { layout: 'statement', title: 'Has points', points: ['a long point that is well over sixty letters long so these are no cards', 'b'] },
    { layout: 'unknown', title: 'Odd', points: ['x'] },
  ] });
  assert.deepEqual(slides.map(slide => slide.kind), ['cards', 'points', 'points']);
});

test('marks in the AI words do not become outline marks', () => {
  const text = ctx.toOutline({ slides: [{ layout: 'points', title: '## Title', points: ['- one', '# two', '3. three', ''] }] });
  assert.equal(text, '## Title\nlayout: points\n- one\n- two\n- three');
});

test('a compare, timeline and chart split their points', () => {
  assert.deepEqual(plain(ctx.split('Q1 2026: Pilot', 20)), ['Q1 2026', 'Pilot']);
  assert.deepEqual(plain(ctx.split('Just words', 20)), ['Just words', '']);
  assert.deepEqual(plain(ctx.columns(['Old: a', 'New: b', 'Old: c'])), [{ heading: 'Old', points: ['a', 'c'] }, { heading: 'New', points: ['b'] }]);
  assert.deepEqual(plain(ctx.columns(['a', 'b', 'c'])), [{ heading: '', points: ['a', 'b'] }, { heading: '', points: ['c'] }]);
  assert.deepEqual(plain(ctx.chartRow('2025: 12,5%')), { label: '2025', value: '12.5', unit: '%' });
  assert.equal(ctx.chartRow('no number here'), null);
});

test('long notes are read in parts at empty lines, a long paragraph at its sentences', () => {
  const parts = plain(ctx.aiChunks('a'.repeat(30) + '\n\n' + 'b'.repeat(30) + '\n\n' + 'c'.repeat(10), 70));
  assert.deepEqual(parts.map(part => part.length), [62, 10]);
  const long = plain(ctx.aiChunks('One sentence here. Another one here. A third one.', 20));
  assert.ok(long.length >= 3 && long.every(part => part.length <= 20), JSON.stringify(long));
  assert.deepEqual(plain(ctx.aiChunks('  \n\n ', 50)), []);
});

test('a streamed answer grows by parts or by whole texts; a broken-off one keeps its complete slides', () => {
  assert.equal(ctx.aiJoinChunk(ctx.aiJoinChunk('', '{"sl'), 'ides"'), '{"slides"');
  assert.equal(ctx.aiJoinChunk('{"sl', '{"slides"'), '{"slides"');
  assert.equal(ctx.countSoFar('{"slides":[{"layout":"points"},{"layout" : "quote"'), 2);
  assert.deepEqual(plain(ctx.readAnswer('{"slides":[{"layout":"points","title":"A"},{"layout":"quo')).slides, [{ layout: 'points', title: 'A' }]);
  assert.deepEqual(plain(ctx.readAnswer('nonsense')).slides, []);
});

test('the detected language: sure enough, main code, else the fallback', () => {
  assert.equal(ctx.pickLanguage([{ detectedLanguage: 'nl-BE', confidence: 0.9 }], 'en'), 'nl');
  assert.equal(ctx.pickLanguage([{ detectedLanguage: 'und', confidence: 0.9 }, { detectedLanguage: 'fr', confidence: 0.3 }], 'en'), 'en');
  assert.equal(ctx.pickLanguage([{ detectedLanguage: 'fr', confidence: 0.55 }], 'en', 0.6), 'en');
});

test('translation work: by slide in order, without numbers, addresses or what is translated already', () => {
  assert.equal(ctx.worthTranslating('42 %'), false);
  assert.equal(ctx.worthTranslating('https://example.com'), false);
  assert.equal(ctx.worthTranslating('<b>Hello</b>'), true);
  const work = plain(ctx.plan([{ slide: 1, text: 'Title' }, { slide: 1, text: '2025' }, { slide: 2, text: 'Hi there', done: true }, { slide: 2, text: 'Words' }, { slide: 1, text: 'Late' }], true));
  assert.deepEqual(work.batches, [{ slide: 1, rows: [0] }, { slide: 2, rows: [3] }, { slide: 1, rows: [4] }]);
  assert.deepEqual([work.skipped, work.kept, work.total], [1, 1, 3]);
  assert.equal(ctx.tagsOf('a <b>x</b> <a href="#y">z</a>'), '<b </b <a </a');
});
