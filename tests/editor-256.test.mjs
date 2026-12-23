// Round 256, Paste your notes: the pure pre-pass that reads plain notes and Word or Outlook lists as an outline (notesPrepass, notesBulletOf), the layout rules
// (outlineAutoKind, outlineVary) and the times spread over a talk length (outlineSpread), with Slides from an outline's parse (17-editor-outline-pictures.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, plain, pageStub } from './helpers.mjs';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const PART = '17-editor-outline-pictures.js';
const NOTES = ['notesBulletOf', 'notesInCapitals', 'notesCalm', 'notesPrepass', 'outlineWhenOf', 'outlineLooseFigure', 'OUTLINE_COMPARE_WORDS', 'OUTLINE_COLUMN_HEADS', 'OUTLINE_THANKS', 'outlineAutoKind', 'outlineVary', 'fitEstimates', 'outlineSpread'];
const ctx = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'dataParse', 'dataFormula', 'dataBody', 'dataNumber', 'dataDecimalMark', 'dataHasHeader', 'dataBlankCorner',
  'tableMarkOf', 'tableRuleLine', 'tableCellsOf', 'tableOfCells', 'tableRunsOf', ...NOTES, ['parse', PART], ['skipper', PART], ['addLine', PART], ['clean', PART], ['numberOf', PART], ['decide', PART], ['fitLayout', PART]],
{ ...pageStub('en'), MAX: 60, LAYOUTS: ['chapter', 'statement', 'quote', 'numbers', 'bignumber', 'cards', 'points', 'steps', 'timeline', 'agenda', 'compare', 'chart'] });
const notes = name => readFileSync(join(FIXTURES, name), 'utf8');
const parse = text => plain(ctx.parse(text));
const kinds = text => parse(text).slides.map(slide => slide.kind);
const prepass = text => plain(ctx.notesPrepass(text.split(/\r?\n/)));
const numberOf = text => ctx.numberOf(text);

test('Word and Outlook list marks: their level, a numbered point stays numbered, a plain line has none', () => {
  const read = line => plain(ctx.notesBulletOf(line));
  assert.deepEqual(read('·\tOne'), { level: 0, mark: '- ', words: 'One', ordered: false });
  assert.deepEqual(read('●\tOne'), { level: 0, mark: '- ', words: 'One', ordered: false });
  assert.equal(read('o\tSub').level, 1);
  assert.equal(read('○\tSub').level, 1);
  assert.equal(read('▪\tDeeper').level, 2);
  assert.equal(read('\t●\tIndented').level, 1);
  assert.deepEqual(read('1.\tHire two people'), { level: 0, mark: '1. ', words: 'Hire two people', ordered: true });
  assert.equal(read('2)\tOpen').mark, '2. ');
  assert.equal(read('– A dash point').mark, '- ');
  assert.equal(read('·  Word HTML').words, 'Word HTML');
  assert.equal(read('Plain line'), null);
  assert.equal(read('only words: here'), null);
});

test('English notes: the first line is the title slide, lines in capitals chapters, short lines over a block slide titles; one line for one line', () => {
  const text = notes('notes-en.txt'), lines = prepass(text);
  assert.equal(lines.length, text.split(/\r?\n/).length);
  assert.equal(lines[0], 'title: Faster onboarding for new customers');
  assert.equal(lines[1], 'Team Support · March 2026');
  assert.ok(lines.includes('# Why we are here') && lines.includes('# What we found'));
  assert.ok(lines.includes('## The problem today') && lines.includes('## Questions?'));
  const result = parse(text);
  assert.deepEqual(result.slides.map(slide => slide.kind), ['title', 'chapter', 'points', 'cards', 'chapter', 'numbers', 'steps', 'timeline', 'compare', 'thanks']);
  assert.equal(result.slides[0].subtitle, 'Team Support · March 2026');
  assert.equal(result.slides[2].chapter, 'Why we are here');
  assert.deepEqual(result.slides[5].numbers.map(number => number.value + number.suffix), ['60%', '3x', '2']);
  assert.deepEqual(result.slides[7].points, ['Q1 2026: pilot with ten customers', 'Q2 2026: all new customers', 'Q3 2026: measure and adjust']);
});

test('Dutch notes: the same reading (chapters, steps, months as a timeline, Bedankt! as the closing slide)', () => {
  const result = parse(notes('notes-nl.txt'));
  assert.deepEqual(result.slides.map(slide => slide.kind), ['title', 'chapter', 'points', 'cards', 'chapter', 'numbers', 'steps', 'timeline', 'thanks']);
  assert.deepEqual(result.slides.filter(slide => slide.kind === 'chapter').map(slide => slide.title), ['Waarom we hier zijn', 'Wat we vonden']);
  assert.deepEqual(result.slides[7].points, ['januari: proef met tien klanten', 'april: alle nieuwe klanten', 'september: meten en bijsturen']);
  assert.equal(result.slides[8].title, 'Bedankt!');
});

test('a pasted Word list: glyphs and tabs become points with their level, "1.<tab>" steps, never a table', () => {
  const text = notes('notes-word.txt');
  assert.deepEqual(plain(ctx.tableRunsOf(text.split(/\r?\n/))), []);
  assert.equal(ctx.tableMarkOf('1.\tHire two people'), '');
  assert.equal(ctx.tableMarkOf('·\tNorth grew'), '');
  assert.equal(ctx.tableMarkOf('North\t12\t14'), '\t');
  const result = parse(text);
  assert.deepEqual(result.slides.map(slide => slide.kind + ':' + slide.title), ['title:Quarterly review', 'chapter:Results', 'points:Sales', 'steps:Next steps', 'points:Risks', 'thanks:Thank you']);
  assert.deepEqual(result.slides[2].levels, [0, 0, 1, 0]);
  assert.deepEqual(result.slides[4].points.slice(-2), ['One dash point', 'Another dash point']);
});

test('notes that start with a title over points: that line is a slide title, not the title slide', () => {
  const result = parse('Why we are here\n- customers wait\n- support costs grow\n\nWhat we found\n- one\n- two');
  assert.deepEqual(result.slides.map(slide => slide.kind + ':' + slide.title), ['points:Why we are here', 'points:What we found']);
});

test('an outline with # titles, a short list and a quote with its source are read as before', () => {
  assert.deepEqual(prepass('# A\n## B\n·\tpoint'), ['# A', '## B', '- point']);
  assert.deepEqual(prepass('- a\n- b'), ['- a', '- b']);
  assert.deepEqual(prepass('Line one\nLine two'), ['Line one', 'Line two']);
  const quote = parse('## Said\n> Less is more\n– Mies');
  assert.equal(quote.slides[0].kind, 'quote');
  assert.equal(quote.slides[0].source, 'Mies');
});

test('layout rules: numbered points are steps, figures numbers, one figure a big number, rows a chart, "vs" a comparison, dates a timeline, short points cards, sentences points', () => {
  assert.deepEqual(kinds('## How\n1. Plan\n2. Build\n3. Ship'), ['steps']);
  assert.deepEqual(kinds('## Results\n- 42% fewer errors\n- 3x faster answers\n- 12 new customers'), ['numbers']);
  assert.deepEqual(kinds('## Errors\n87% fewer errors\nin the first month'), ['bignumber']);
  assert.deepEqual(kinds('## Sales\n- North: 12\n- South: 18\n- East: 9'), ['chart']);
  assert.deepEqual(kinds('## Cloud vs on site\n- Cost\n- Speed'), ['compare']);
  assert.deepEqual(kinds('## Pros and cons\n- Pros: cheap\n- Cons: slow'), ['compare']);
  assert.deepEqual(kinds('## Voor en na\n- Voor: drie teams\n- Na: één team'), ['compare']);
  assert.deepEqual(kinds('## Plan\n- 2025 pilot\n- 2026 launch'), ['timeline']);
  assert.deepEqual(parse('## Plan\n- 2025 pilot\n- 2026 launch').slides[0].points, ['2025: pilot', '2026: launch']);
  assert.deepEqual(kinds('## Calendrier\n- mars : test\n- juin : lancement'), ['timeline']);
  assert.deepEqual(kinds('## Why\n- Fast\n- Cheap\n- Simple'), ['cards']);
  assert.deepEqual(kinds('## Why\n- It is fast.\n- It is cheap.\n- It is simple.'), ['points']);
  assert.deepEqual(kinds('## Just this'), ['statement']);
  const slide = { title: 'Mixed', points: ['42% fewer errors', '3x faster', 'a line of words'], numbers: [], notes: [] };
  assert.equal(ctx.outlineAutoKind(slide, numberOf), 'numbers');
  assert.deepEqual([slide.numbers.length, slide.notes], [2, ['a line of words']]);
});

test('never one layout three times in a row; a last thank-you or questions slide closes; a layout asked for stays', () => {
  const result = parse('## A\n- one\n- two\n- three\n## B\n- one\n- two\n- three\n## C\n- one\n- two\n- three\n## Any questions?');
  assert.deepEqual(result.slides.map(slide => slide.kind), ['cards', 'cards', 'points', 'thanks']);
  const asked = parse('## A\nlayout: cards\n- one\n- two\n- three\n## B\nlayout: cards\n- one\n- two\n- three\n## C\nlayout: cards\n- one\n- two\n- three');
  assert.deepEqual(asked.slides.map(slide => slide.kind), ['cards', 'cards', 'cards']);
  assert.deepEqual(kinds('## Questions?\n## More'), ['statement', 'statement']);   // (only the last slide closes)
  assert.deepEqual(kinds('## Merci beaucoup !'), ['thanks']);
});

test('the planned times are spread over the talk length by layout, in steps of 5 seconds', () => {
  const slides = parse(notes('notes-en.txt')).slides, SECONDS = { chapter: 15, statement: 20, numbers: 30, cards: 40, points: 40, steps: 45, timeline: 40, compare: 45, title: 30, thanks: 20 };
  const ten = plain(ctx.outlineSpread(slides, SECONDS, 10));
  assert.equal(ten.reduce((sum, value) => sum + value, 0), 600);
  assert.ok(ten.every(value => value % 5 === 0 && value > 0));
  assert.ok(ten[1] < ten[6], 'a chapter divider gets less time than a slide of steps');
  assert.deepEqual(plain(ctx.outlineSpread(slides, SECONDS, 0)), slides.map(slide => SECONDS[slide.kind]));
});
