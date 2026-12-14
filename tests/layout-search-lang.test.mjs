// Unit tests of the + Slide search in Dutch and French: the words find the layouts by their English task words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { jsParts, sourceOf } from './helpers.mjs';

const FILE = '17-editor-layout-finder.js';
const part = jsParts.find(p => p.name === FILE).text;
const table = part.match(/FOREIGN_WORDS: (\{[\s\S]*?\n {4}\}),/)[1];
const finder = vm.runInNewContext('({ FOREIGN_WORDS: ' + table + ', ' + ['wordsOf', 'alternatives', 'singulars', 'fits', 'oneTypo'].map(name => sourceOf(name, FILE).trim().replace(/,$/, '')).join(',\n') + ' })');
const DIR = new URL('../src/templates/', import.meta.url);
const layouts = readdirSync(DIR).flatMap(file => [...readFileSync(new URL(file, DIR), 'utf8').matchAll(/data-name="template-([^"]+)"[^>]*data-keywords="([^"]*)"/g)]).map(([, name, words]) => ({ name, keywords: finder.wordsOf(words) }));
/** The layouts whose task words a search word fits (through its English words). */
const found = query => { const words = finder.wordsOf(query); return layouts.filter(layout => words.every(word => finder.alternatives(word).some(alt => layout.keywords.some(other => finder.fits(alt, other))))).map(layout => layout.name); };

test('layout search: Dutch and French words find layouts', () => {
  for (const word of ['grafiek', 'tijdlijn', 'citaat', 'cijfers', 'stappen', 'bedankt', 'hoofdstuk', 'citation', 'équipe', 'equipe', 'chiffres', 'sondage', 'merci', 'chronologie', 'comparer'])
    assert.ok(found(word).length > 0, word + ' finds nothing');
});

test('layout search: Dutch and French plurals find what the singular finds', () => {
  for (const [plural, singular] of [['citaten', 'citaat'], ['prijzen', 'prijs'], ['staven', 'staaf'], ['grafieken', 'grafiek'], ['tabellen', 'tabel'], ['stappen', 'stap'], ['tableaux', 'tableau'], ['citations', 'citation']]) {
    assert.ok(found(singular).length > 0, singular + ' finds nothing');
    assert.deepEqual(found(plural), found(singular), plural);
  }
});

test('layout search: the foreign word finds the same layouts as its English word', () => {
  assert.deepEqual(found('tijdlijn'), found('timeline'));
  assert.deepEqual(found('citaat'), found('quote'));
  assert.ok(found('grafiek').some(name => found('chart').includes(name)));
});

test('layout search: an English word keeps only its own meaning', () => {
  assert.deepEqual([...finder.alternatives('chart')], ['chart']);
  assert.deepEqual([...finder.alternatives('team')], ['team']);
});

test('layout search: Dutch and French words for pictures, quizzes, exercises and breaks find layouts', () => {
  for (const word of ['foto', 'beeld', 'meerkeuze', 'meerkeuzevraag', 'oefening', 'pauze', 'opdracht', 'staafdiagram', 'photo', 'image', 'exercice', 'pause', 'consigne', 'histogramme'])
    assert.ok(found(word).length > 0, word + ' finds nothing');
  assert.ok(found('meerkeuzevraag').some(name => found('quiz').includes(name)));
  assert.ok(found('pauze').some(name => found('break').includes(name)));
});

test('layout search: the French and Dutch task words (round 186) and the words a French presenter tried find layouts', () => {
  const texts = readFileSync(new URL('../src/data/ui-texts.html', import.meta.url), 'utf8');
  for (const key of ['editor.layoutTaskWordsFr', 'editor.layoutTaskWordsNl']) {
    const words = new RegExp('"' + key.replace('.', '\\.') + '": "([^"]+)"').exec(texts)[1].split(/,\s*/);
    for (const word of words) assert.ok(found(word).length > 0, key + ': ' + word + ' finds nothing');
  }
  for (const word of ['témoignage', 'tarifs', 'problème', 'solution', 'appel', 'organigramme', 'entonnoir', 'tijdlijn', 'organogram', 'prijzen', 'oplossing'])
    assert.ok(found(word).length > 0, word + ' finds nothing');
  assert.ok(found('témoignage').includes('quote'));
  assert.ok(found('tarifs').includes('plans'));
});
