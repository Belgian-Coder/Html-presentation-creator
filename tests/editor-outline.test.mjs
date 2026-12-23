// Unit test of the editor's Slides from an outline: how typed lines become slides (outlineSlides.parse, 17-editor-outline-pictures.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';

const PART = '17-editor-outline-pictures.js';
const ctx = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', 'dataParse', 'dataFormula', 'dataBody', 'dataNumber', 'dataDecimalMark', 'dataHasHeader', 'dataBlankCorner', 'tableMarkOf', 'tableRuleLine', 'tableCellsOf', 'tableOfCells', 'tableRunsOf', 'notesBulletOf', 'notesInCapitals', 'notesCalm', 'notesPrepass', 'outlineWhenOf', 'outlineLooseFigure', 'OUTLINE_COMPARE_WORDS', 'OUTLINE_COLUMN_HEADS', 'OUTLINE_THANKS', 'outlineAutoKind', 'outlineVary', ['parse', PART], ['skipper', PART], ['addLine', PART], ['clean', PART], ['numberOf', PART], ['decide', PART]], { ...pageStub('en'), MAX: 60 });
const parse = text => plain(ctx.parse(text));
const kinds = result => result.slides.map(slide => slide.kind + ':' + slide.title);

test('# makes a chapter, ## a slide in it, - its points', () => {
  const result = parse('# Start\n## Why\n- one\n- two\n## How\n- a long point that is well over sixty letters long, so no cards here at all\n- b');
  assert.deepEqual(kinds(result), ['chapter:Start', 'points:Why', 'points:How']);
  assert.equal(result.slides[0].number, 1);
  assert.deepEqual(result.slides[1].points, ['one', 'two']);
  assert.equal(result.slides[1].chapter, 'Start');
  assert.equal(result.total, 3);
  assert.equal(result.capped, false);
});
test('three to five short points become cards; a title alone is a statement', () => {
  assert.deepEqual(kinds(parse('## Plan\n- a\n- b\n- c')), ['cards:Plan']);
  assert.deepEqual(kinds(parse('## Just this')), ['statement:Just this']);
});
test('a numbered line is a point, and the marks of the words go', () => {
  const result = parse('## Steps\n1. **first** step\n2) [second](https://example.com) step');
  assert.deepEqual(result.slides[0].points, ['first step', 'second step']);
});
test('> makes a quote with its source; the quote takes the title just before it', () => {
  const result = parse('## Said\n> Less is more\n> said twice\n— Mies');
  assert.equal(result.slides.length, 1);
  assert.equal(result.slides[0].kind, 'quote');
  assert.equal(result.slides[0].title, 'Said');
  assert.equal(result.slides[0].quote, 'Less is more said twice');
  assert.equal(result.slides[0].source, 'Mies');
});
test('a line that starts with a number and a unit is a key number', () => {
  const result = parse('## Results\n42% fewer errors\n$1.2M saved');
  assert.equal(result.slides[0].kind, 'numbers');
  assert.deepEqual(result.slides[0].numbers.map(number => [number.prefix, number.value, number.suffix, number.label]), [['', '42', '%', 'fewer errors'], ['$', '1.2', 'M', 'saved']]);
  const sentence = parse('## Plan\n2024 goals').slides[0];   // a whole number with words and no unit is a sentence: a point
  assert.deepEqual([sentence.kind, sentence.points, sentence.numbers], ['points', ['2024 goals'], []]);
});
test('notes: go to the slide just made, or to the next one when there is none yet', () => {
  const result = parse('notes: before\n## One\nNote: after one\n## Two');
  assert.deepEqual(result.slides.map(slide => slide.notes), [['before', 'after one'], []]);
});
test('code fences and HTML comments are left out as a whole and counted as skipped', () => {
  const result = parse('## Code\n```js\n## not a slide\n```\n<!--\n## hidden\n-->\n- shown');
  assert.deepEqual(kinds(result), ['points:Code']);
  assert.deepEqual(result.slides[0].points, ['shown']);
  assert.equal(result.skipped, 6);
});
test('lines with only signs and pictures are skipped; a rule starts a new slide', () => {
  const result = parse('## A\n- x\n- y\n---\n- z\n***\n![a picture](p.png)');
  assert.equal(result.slides.length, 2);
  assert.equal(result.skipped, 1);
});
test('at most 60 slides; the total and capped say how many there were', () => {
  const result = parse(Array.from({ length: 65 }, (_, at) => '## Slide ' + (at + 1)).join('\n'));
  assert.equal(result.slides.length, 60);
  assert.equal(result.total, 65);
  assert.equal(result.capped, true);
});
