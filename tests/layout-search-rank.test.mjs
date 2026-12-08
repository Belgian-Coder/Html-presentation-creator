// Unit tests of the + Slide search order: a layout whose name the search covers whole comes before a longer, more special name.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { jsParts, sourceOf } from './helpers.mjs';

const FILE = '17-editor-layout-finder.js';
const part = jsParts.find(p => p.name === FILE).text;
const table = part.match(/FOREIGN_WORDS: (\{[\s\S]*?\n {4}\}),/)[1];
const stops = part.match(/STOP_WORDS: (new Set\(\[[\s\S]*?\]\)),/)[1];
const finder = vm.runInNewContext('({ STOP_WORDS: ' + stops + ', FOREIGN_WORDS: ' + table + ', ' + ['wordsOf', 'alternatives', 'singulars', 'fits', 'scoreWords'].map(name => sourceOf(name, FILE).trim().replace(/,$/, '')).join(',\n') + ' })');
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
