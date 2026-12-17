// Unit tests of the + Slide search order: a layout whose name the search covers whole comes before a longer, more special name.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { jsParts, sourceOf } from './helpers.mjs';

const FILE = '17-editor-layout-finder.js';
const part = jsParts.find(p => p.name === FILE).text;
const table = part.match(/FOREIGN_WORDS: (\{[\s\S]*?\n {4}\}),/)[1];
const stops = part.match(/STOP_WORDS: (new Set\(\[[\s\S]*?\]\)),/)[1];
const finder = vm.runInNewContext('({ STOP_WORDS: ' + stops + ', FOREIGN_WORDS: ' + table + ', ' + ['wordsOf', 'alternatives', 'singulars', 'fits', 'oneTypo', 'scoreWords'].map(name => sourceOf(name, FILE).trim().replace(/,$/, '')).join(',\n') + ' })');
/** The points of a layout for a search, from its name, task words and category as written. */
const points = (name, keywords, category, query) => finder.scoreWords(finder.wordsOf(name), finder.wordsOf(keywords), finder.wordsOf(category), finder.wordsOf(query).filter(word => !finder.STOP_WORDS.has(word)));

const CHART = ['Chart chart', 'chart bars graph data trend growth excel spreadsheet csv table kpi', 'Numbers numbers'];
const RACE = ['Race over the years race-years', 'bar chart race story steps over time ranking change race years', 'Numbers numbers'];

test('layout rank: "bar chart" puts Chart before Race over the years', () => {
  const chart = points(...CHART, 'bar chart'), race = points(...RACE, 'bar chart');
  assert.equal(chart.matched, 2);
  assert.equal(race.matched, 2);
  assert.ok(chart.points > race.points, chart.points + ' > ' + race.points);
});

test('layout rank: "bar chart race" still puts Race over the years first', () => {
  const chart = points(...CHART, 'bar chart race'), race = points(...RACE, 'bar chart race');
  assert.ok(race.matched > chart.matched);
});

test('layout rank: a name match stays above a task word only', () => {
  const named = points('Big quote with photo big-quote-photo', '', 'Text text', 'quote');
  const tagged = points('Statement statement', 'quote saying', 'Text text', 'quote');
  assert.ok(named.points >= tagged.points, named.points + ' >= ' + tagged.points);
});

test('layout rank: no name match, no bonus', () => {
  assert.deepEqual({ ...points('Timeline timeline', 'steps history', 'Diagrams diagrams', 'history') }, { matched: 1, points: 2.25 });
});

// Round 250 (E3): a whole word before a word's start, no start of one or two letters, one typo forgiven in a long word, new task words.
const AGENDA = ['Clickable agenda agenda', 'agenda contents overview topics menu agenda inhoud overzicht programma sommaire programme', 'Basics basics'];
const BALANCE = ['Balance balance', 'balance scale pros cons pour contre avantages inconvénients weegschaal voor tegen voordelen nadelen', 'Compare compare'];
const QUOTE = ['Quote quote', 'quote statement saying testimonial citaat uitspraak citation', 'Text text'];
const QUESTION = ['Question question', 'question answer qa faq quiz ask vraag antwoord toets', 'Audience audience'];

test('layout rank 250: "pros cons" puts Balance before the agenda (whole words before starts of words)', () => {
  const balance = points(...BALANCE, 'pros cons'), agenda = points(...AGENDA, 'pros cons');
  assert.equal(balance.matched, 2);
  assert.ok(balance.points > agenda.points, balance.points + ' > ' + agenda.points);
});

test('layout rank 250: "q&a" is one word and finds the question layout, not Quote', () => {
  assert.deepEqual([...finder.wordsOf('Q&A')], ['qa']);
  assert.equal(points(...QUOTE, 'q&a').matched, 0);
  assert.equal(points(...QUESTION, 'q&a').matched, 1);
});

test('layout rank 250: a start of one or two letters finds nothing, of three it does', () => {
  assert.equal(finder.fits('q', 'quote'), 0);
  assert.equal(finder.fits('qu', 'quote'), 0);
  assert.equal(finder.fits('quo', 'quote'), 0.5);
  assert.equal(finder.fits('quote', 'quote'), 1);
});

test('layout rank 250: one typo in a word of five letters or more still finds it, a lower rank than the word itself', () => {
  for (const [typo, word] of [['chrat', 'chart'], ['timline', 'timeline'], ['qoute', 'quote'], ['raodmap', 'roadmap'], ['tmeline', 'timeline']])
    assert.equal(finder.fits(typo, word, true), 0.25, typo);
  for (const [typo, word] of [['cart', 'chart'], ['chrta', 'chart'], ['tmline', 'timeline-x']]) { assert.equal(finder.fits(typo, word, true), 0, typo); }
  assert.equal(finder.fits('chrat', 'chart'), 0, 'typos only when asked');
  assert.ok(points('Chart chart', 'chart bars graph', 'Numbers numbers', 'chrat').points < points('Chart chart', 'chart bars graph', 'Numbers numbers', 'chart').points);
});

test('layout rank 250: swot, risk, gantt and q&a are task words of a layout', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const dir = new URL('../src/templates/', import.meta.url);
  const keywords = Object.fromEntries(readdirSync(dir).flatMap(file => [...readFileSync(new URL(file, dir), 'utf8').matchAll(/data-name="template-([^"]+)"[^>]*data-keywords="([^"]*)"/g)]).map(([, name, words]) => [name, finder.wordsOf(words)]));
  for (const [word, layout] of [['swot', 'matrix'], ['risk', 'matrix'], ['gantt', 'roadmap'], ['qa', 'question']]) assert.ok(keywords[layout].includes(word), word + ' → ' + layout);
});

// Round 292 B (w4): "bar chart" ranks the bar-based chart layouts before the uncertainty layout (read from the real templates).
import { readFileSync } from 'node:fs';
const template = (file, slug) => {
  const html = readFileSync(new URL('../src/templates/' + file, import.meta.url), 'utf8');
  const tag = html.match(new RegExp('<section[^>]*data-name="template-' + slug + '"[^>]*>'))[0];
  const attr = key => (tag.match(new RegExp(key + '="([^"]*)"')) || [])[1] || '';
  return [attr('data-title').replace(/^Template: /, '') + ' ' + slug, attr('data-keywords'), 'Charts charts'];
};
test('layout rank 292: "bar chart" puts Chart, Stacked and Waterfall before the uncertainty layout', () => {
  const score = (file, slug) => points(...template(file, slug), 'bar chart').points;
  const uncertainty = score('layouts-4b.html', 'uncertainty');
  ['layouts-1b.html:chart', 'layouts-1b.html:stacked', 'layouts-3b.html:waterfall'].forEach(entry => {
    const [file, slug] = entry.split(':');
    assert.ok(score(file, slug) > uncertainty, slug + ' ' + score(file, slug) + ' > ' + uncertainty);
  });
});
