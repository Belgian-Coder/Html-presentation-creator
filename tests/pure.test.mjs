// Unit tests of pure helpers of the script (node --test tests/). Fast: no browser, no build.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub, sourceOf } from './helpers.mjs';

const numbers = lang => load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'parseWrittenNumber', 'formatWrittenNumber'], pageStub(lang));
const read = (context, text) => { const { value, decimals, ok } = plain(context.parseWrittenNumber(text)); return { value, decimals, ok }; };

test('parseWrittenNumber: English numbers', () => {
  const en = numbers('en');
  assert.deepEqual(read(en, '12.5'), { value: 12.5, decimals: 1, ok: true });
  assert.deepEqual(read(en, '12,500'), { value: 12500, decimals: 0, ok: true });
  assert.deepEqual(read(en, '1.250.000'), { value: 1250000, decimals: 0, ok: true });
  assert.deepEqual(read(en, '1,250.75'), { value: 1250.75, decimals: 2, ok: true });
  assert.deepEqual(read(en, '12 500'), { value: 12500, decimals: 0, ok: true });
  assert.deepEqual(read(en, '€ 1,200'), { value: 1200, decimals: 0, ok: true });
  assert.deepEqual(read(en, '45 %'), { value: 45, decimals: 0, ok: true });
  assert.deepEqual(read(en, '.5'), { value: 0.5, decimals: 1, ok: true });
  assert.deepEqual(read(en, 'Q1 2024'), { value: 1, decimals: 0, ok: true });
});

test('parseWrittenNumber: minus signs, including the unicode minus', () => {
  const en = numbers('en');
  assert.equal(read(en, '-5').value, -5);
  assert.equal(read(en, '−5').value, -5);
  assert.equal(read(en, '– 5').value, -5);
  assert.equal(read(en, 'COVID-19').value, 19);
  assert.equal(read(en, '2020-2024').value, 2020);
  assert.equal(read(en, '-0').value, 0);
});

test('parseWrittenNumber: no number, and a decimal comma language', () => {
  assert.equal(read(numbers('en'), 'no digits here').ok, false);
  const de = numbers('de');
  assert.equal(read(de, '1.500').value, 1500);
  assert.equal(read(de, '12,5').value, 12.5);
});

test('formatWrittenNumber writes a number the way another was written', () => {
  const en = numbers('en');
  assert.equal(en.formatWrittenNumber(1234.5, en.parseWrittenNumber('1,200.0')), '1,234.5');
  assert.equal(en.formatWrittenNumber(-3, null), '\u22123');
});

test('parseChartNumber: rows of a table', () => {
  const { parseChartNumber } = load(['CHART_SCALE', 'documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'parseChartNumber'], pageStub('en'));
  assert.equal(parseChartNumber('1,234.5'), 1234.5);
  assert.equal(parseChartNumber('1.234,5'), 1234.5);
  assert.equal(parseChartNumber('1,200'), 1200);
  assert.equal(parseChartNumber('42%'), 42);
  assert.equal(parseChartNumber('−3'), -3);
  assert.equal(parseChartNumber('n/a'), 0);
});

test('chartRowsOf reads label, value and highlight of every table row', () => {
  const cell = text => ({ textContent: text, getAttribute: () => null });
  const row = (label, value, highlight) => ({ querySelector: () => (value === undefined ? null : cell(value)), querySelectorAll: () => (value === undefined ? [cell(label)] : [cell(label), cell(value)]), classList: { contains: name => name === 'is-highlight' && !!highlight } });
  const figure = { querySelectorAll: () => [row(' Q1 ', '34'), row('Q2', '1,500', true), row('Q3', '34%'), row('Q4', '1.234,5'), row('', '')] };
  const { chartRowsOf } = load(['CHART_SCALE', 'documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'parseChartNumber', 'chartHeaderRow', 'chartRowsOf', 'chartTextDecimals', 'chartGroupFor', 'chartGroupAdd', 'chartTypedGroup', 'chartUnits', 'chartUnitScale'], { chartGroupFrom: 5, ...pageStub('en') });
  assert.deepEqual(plain(chartRowsOf(figure)), [
    { label: 'Q1', valueText: '34', value: 34, values: [{ valueText: '34', value: 34, note: '', noteStep: 0, decimals: 1 }], highlight: false, decimals: 1 },
    { label: 'Q2', valueText: '1,500', value: 1500, values: [{ valueText: '1,500', value: 1500, note: '', noteStep: 0, decimals: 1 }], highlight: true, decimals: 1 },
    { label: 'Q3', valueText: '34%', value: 34, values: [{ valueText: '34%', value: 34, note: '', noteStep: 0, decimals: 1 }], highlight: false, decimals: 1 },
    { label: 'Q4', valueText: '1.234,5', value: 1234.5, values: [{ valueText: '1.234,5', value: 1234.5, note: '', noteStep: 0, decimals: 1 }], highlight: false, decimals: 1 },
  ]);
});

const whatIf = () => load(['clamp', 'formulaTokens', 'formulaParse', 'formulaRun', 'whatIfSlider', 'whatIfModel', 'whatIfSeries']);

test('formula parser: precedence, brackets, unicode signs, refusals', () => {
  const { formulaParse, formulaRun } = whatIf();
  const run = (text, values = {}) => formulaRun(formulaParse(text).tree, new Map(Object.entries(values)));
  assert.equal(run('2 + 3 * 4'), 14);
  assert.equal(run('(2 + 3) * 4'), 20);
  assert.equal(run('10 ÷ 4 − 1'), 1.5);
  assert.equal(run('-price * 2', { price: 5 }), -10);
  assert.ok(Number.isNaN(run('1 / 0')));
  assert.deepEqual([...formulaParse('a + b * a').names].sort(), ['a', 'b']);
  assert.equal(formulaParse('2 +'), null);
  assert.equal(formulaParse('(2 + 3'), null);
  assert.equal(formulaParse('alert(1); 2'), null);
  assert.equal(formulaParse('2 ^ 3'), null);
});

test('what-if model: slider, measures and problems', () => {
  const { whatIfModel, whatIfSeries } = whatIf();
  const model = whatIfModel('price = 10..50 step 10 base 30; revenue = price * (100 - price); cost = nothing * 2; broken');
  assert.equal(model.slider.name, 'price');
  assert.equal(model.slider.count, 4);
  assert.equal(model.slider.at(2), 30);
  assert.equal(model.slider.baseIndex, 2);
  assert.deepEqual(plain(model.measures.map(measure => measure.name)), ['revenue']);
  assert.deepEqual(plain(model.problems).map(problem => problem.kind), ['unknown', 'line']);
  assert.deepEqual(plain(whatIfSeries(model).get('revenue')), [900, 1600, 2100, 2400, 2500]);
  assert.equal(whatIfModel('a = 1..2; b = 3..4').problems[0].kind, 'slider');
});

test('what-if slider: a round step when none is written, a short last step', () => {
  const { whatIfSlider } = whatIf();
  const auto = whatIfSlider('x', 0, 100, 0);
  assert.equal(auto.step, 5);
  assert.equal(auto.at(auto.count), 100);
  const short = whatIfSlider('x', 0, 10, 4);
  assert.deepEqual([0, 1, 2, 3].map(short.at), [0, 4, 8, 10]);
  assert.equal(whatIfSlider('x', 5, 5, 1).hi, 6);
});

test('productionCues.parse: kind, text, when and stand by', () => {
  const { productionCues } = load(['productionCues']);
  const [sound, light, bare, overlay] = plain(productionCues.parse('Sound: intro music | at click 2 | stand by 1 slide before\nLights: dim | at end | no stand by\nplain words\nLower third: Anna / Head | at start'));
  assert.deepEqual([sound.kind, sound.text, sound.click, sound.standN, sound.standUnit], ['Sound', 'intro music', 2, 1, 'slide']);
  assert.deepEqual([light.kind, light.click, light.standN], ['Lights', 'end', 0]);
  assert.deepEqual([bare.kind, bare.text, bare.click, bare.standN, bare.standUnit], ['Cue', 'plain words', 'start', 1, 'click']);
  assert.equal(overlay.overlay, true);
  assert.equal(productionCues.parse('|||').length, 0);
  assert.equal(plain(productionCues.parse('Sound: x | at tomorrow'))[0].problems[0].key, 'cues.problemUnknown');
  assert.equal(plain(productionCues.parse('Sound:'))[0].problems[0].key, 'cues.problemNoText');
});

test('multiplesCells: spaces, semicolons, gaps and keyed periods', () => {
  const { multiplesCells } = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'parseWrittenNumber', 'multiplesCells'], pageStub('en'));
  assert.deepEqual(plain(multiplesCells('12 15 18').values), [12, 15, 18]);
  assert.deepEqual(plain(multiplesCells('12; ; 18').values), [12, null, 18]);
  assert.deepEqual(plain(multiplesCells('12 – 18').values), [12, null, 18]);
  assert.deepEqual(plain(multiplesCells('12; 15;').values), [12, 15]);
  assert.deepEqual(plain(multiplesCells('30 · 28 · 31').values), [30, 28, 31]);
  assert.deepEqual(plain(multiplesCells('Jan: 12; Mar: 18', ['Jan', 'Feb', 'Mar']).values), [12, null, 18]);
  assert.deepEqual(plain(multiplesCells('12 15 units').tokens), ['12', '15']);
  assert.deepEqual(plain(multiplesCells('').values), []);
});

test('translations CSV: quotes, line breaks inside quotes, separator by the first line', () => {
  const { parseCsv } = load(['parseCsv']);
  assert.deepEqual(plain(parseCsv('id,text\n1,"Hello, ""world"""\n2,"two\nlines"\n')), [['id', 'text'], ['1', 'Hello, "world"'], ['2', 'two\nlines']]);
  assert.deepEqual(plain(parseCsv('id;text\r\n1;a,b\r\n\r\n')), [['id', 'text'], ['1', 'a,b']]);
  assert.deepEqual(plain(parseCsv('﻿a\tb\n1\t2')), [['a', 'b'], ['1', '2']]);
});

test('sourceOf finds the named piece', () => {
  assert.match(sourceOf('clamp'), /Math\.min\(max/);
});

test('parseMinutesSeconds: m:ss or seconds, nothing else', () => {
  const { parseMinutesSeconds } = load(['parseMinutesSeconds']);
  assert.equal(parseMinutesSeconds('1:30'), 90);
  assert.equal(parseMinutesSeconds(' 90 '), 90);
  assert.equal(parseMinutesSeconds('0:05'), 5);
  assert.equal(parseMinutesSeconds('1:75'), null);
  assert.equal(parseMinutesSeconds(''), null);
  assert.equal(parseMinutesSeconds('1:2:3'), null);
  assert.equal(parseMinutesSeconds('abc'), null);
});

test('parseCountUpValue: whole numbers, decimals and negatives as written', () => {
  const pieces = ['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'parseWrittenNumber', 'parseCountUpValue'];
  const { parseCountUpValue } = load(pieces, pageStub('en'));
  assert.equal(parseCountUpValue('49'), '49');
  assert.equal(parseCountUpValue(' 0.47 '), '0.47');
  assert.equal(parseCountUpValue('-3'), '-3');
  assert.equal(parseCountUpValue('1,2'), '1.2');
  assert.equal(parseCountUpValue('12 500'), '12500');
  assert.equal(parseCountUpValue('12 500,5'), '12500.5');
  assert.equal(parseCountUpValue('12,500'), '12500');
  for (const text of ['', '12%', '1.', '.5', 'x', '1 2', '1,5x']) assert.equal(parseCountUpValue(text), null);
  const dutch = load(pieces, pageStub('nl'));
  assert.equal(dutch.parseCountUpValue('1,500'), '1.500');
  assert.equal(dutch.parseCountUpValue('1.500'), '1500');
});

test('particlesWrap: even lines, never a last word alone', () => {
  const { particlesWrap } = load(['particlesWrap']);
  const context = { measureText: text => ({ width: text.length * 10 }) };   // (10 px a letter)
  assert.deepEqual(plain(particlesWrap(context, 'Ideas that move people', 160)), ['Ideas that', 'move people']);
  assert.deepEqual(plain(particlesWrap(context, 'Short', 160)), ['Short']);
  assert.deepEqual(plain(particlesWrap(context, 'one two three four five six seven', 120)), ['one two', 'three', 'four five', 'six seven']);
});

test('whatIfTitleWords: a plain capitalised first word starts small, a name with more capitals stays', () => {
  const { whatIfTitleWords } = load(['whatIfTitleWords']);
  assert.equal(whatIfTitleWords('Seconds per slide'), 'seconds per slide');
  assert.equal(whatIfTitleWords('PowerPoint users'), 'PowerPoint users');
  assert.equal(whatIfTitleWords('USD'), 'USD');
  assert.equal(whatIfTitleWords('Éléments'), 'éléments');
  assert.equal(whatIfTitleWords('price'), 'price');
});
