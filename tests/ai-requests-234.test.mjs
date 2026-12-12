// Unit tests of the AI assistant's request reading (17-editor-ai-requests.js), round 233 fixes: questions, polite requests, ideas, new slides, times, totals and the request's language.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const a = load(['aiTotalSeconds', 'aiRequestLanguage', 'aiIsQuestion', 'aiWantsIdeas', 'aiAsksTiming', 'aiPlansTalk', 'aiActionsFor', 'aiAsksNewSlide']);

test('a how-to question with "give" in it is still a question', () => {
  ['How do I give a slide a planned time?', 'How do I give every slide a title?'].forEach(request => {
    assert.ok(a.aiIsQuestion(request), request);
    assert.deepEqual(plain(a.aiActionsFor(request, 'slide')), [], request);
  });
});

test('polite requests are commands, not questions', () => {
  ['Est-ce que tu peux raccourcir ce texte ?', 'Wil je dit korter maken?', 'Will you shorten this?'].forEach(request => {
    assert.ok(!a.aiIsQuestion(request), request);
    assert.ok(a.aiActionsFor(request, 'slide').includes('rewrite'), request);
  });
  assert.ok(a.aiIsQuestion('Can you tell me how to share my slides?'), 'a polite question about how stays a question');
});

test('"Shorten the list of ideas" is no request for ideas', () => {
  assert.ok(!a.aiWantsIdeas('Shorten the list of ideas'));
  assert.ok(a.aiActionsFor('Shorten the list of ideas', 'slide').includes('rewrite'));
  assert.ok(a.aiWantsIdeas('List ideas for a closing slide'), 'the verb "list" still asks');
});

test('"Add a note to slide 3" is no new slide', () => {
  assert.ok(!a.aiAsksNewSlide('Add a note to slide 3'));
  assert.ok(!a.aiActionsFor('Add a note to slide 3', 'slide').includes('addSlide'));
  assert.ok(a.aiActionsFor('Add a note to slide 3', 'slide').includes('setNotes'));
  assert.ok(a.aiAsksNewSlide('Add a short slide about costs'), 'an adjective before "slide" still counts');
});

test('a time "only for this slide" is a setTime', () => {
  assert.ok(a.aiActionsFor('Set the time to 90 seconds, but only for this slide', 'slide').includes('setTime'));
});

test('aiTotalSeconds: hours, minutes and seconds together, short and singular units, seconds under a minute', () => {
  assert.equal(a.aiTotalSeconds('Plan a 1 hour talk'), 3600);
  assert.equal(a.aiTotalSeconds('een lezing van 1 uur'), 3600);
  assert.equal(a.aiTotalSeconds('un exposé de 2 heures'), 7200);
  assert.equal(a.aiTotalSeconds('1 minute 30 seconds'), 90);
  assert.equal(a.aiTotalSeconds('a talk of 10 mins'), 600);
  assert.equal(a.aiTotalSeconds('1 second'), 1);
  assert.equal(a.aiTotalSeconds('a 45-second presentation'), 45);
  assert.equal(a.aiTotalSeconds('Plan a 10-minute talk'), 600);
  assert.equal(a.aiTotalSeconds('give each slide 30 seconds'), 0, 'a time per slide is no total');
  assert.equal(a.aiTotalSeconds('30 seconds per slide'), 0);
  assert.equal(a.aiTotalSeconds('make it shorter'), 0);
});

test('"Plan a 10-minute talk" is a plan of the whole talk, whatever the scope; a time for this slide is not', () => {
  assert.ok(a.aiPlansTalk('Plan a 10-minute talk'));
  assert.ok(a.aiPlansTalk('Verdeel de tijd: 10 minuten voor de hele presentatie'));
  assert.ok(!a.aiPlansTalk('Set the planned time of this slide to 90 seconds'));
  assert.ok(!a.aiPlansTalk('Make it shorter'));
});

test('"language" is not "lang": no rewrite for it; long, lang, kort and court as whole words do ask for one', () => {
  assert.ok(!a.aiActionsFor('Show the language list on click 1', 'slide').includes('rewrite'));
  assert.ok(a.aiActionsFor('Te lang, maak er twee kliks van', 'slide').includes('rewrite'));
  assert.ok(a.aiActionsFor('Too long, show it on click 2', 'slide').includes('rewrite'));
  assert.ok(a.aiActionsFor('Plus court et sur deux clics', 'slide').includes('rewrite'));
});

test('aiRequestLanguage: "en" is no Dutch word ("Résume en trois points" is French)', () => {
  assert.equal(a.aiRequestLanguage('Résume en trois points'), 'fr');
  assert.equal(a.aiRequestLanguage('Maak deze tekst korter en vriendelijker.'), 'nl');
});

const lang = load(['AI_LANGUAGE_WORDS', 'aiLanguageIn']);
test('aiLanguageIn: the language after to / naar / en / vers, else the last one named', () => {
  assert.equal(lang.aiLanguageIn('Translate from Dutch to French'), 'fr');
  assert.equal(lang.aiLanguageIn('Vertaal van het Frans naar het Nederlands'), 'nl');
  assert.equal(lang.aiLanguageIn('Traduis du néerlandais en anglais'), 'en');
  assert.equal(lang.aiLanguageIn('French, not English'), 'en');
  assert.equal(lang.aiLanguageIn('make this Dutch'), 'nl');
  assert.equal(lang.aiLanguageIn('make it shorter'), '');
});

test('aiFailedText: "offline" only for a download or availability error of the browser\'s model', () => {
  const make = (offline, local) => load(['aiErrorKey', 'aiIsDownloadError', 'aiFailedText'], { isOffline: () => offline, onDeviceAI: { usingLocal: () => local }, ui: (key, values) => key + (values ? ':' + values.reason : '') });
  const net = Object.assign(new Error('Failed to download the model'), { name: 'NetworkError' }), plainError = new Error('The model returned bad JSON');
  assert.equal(make(true, false).aiFailedText(net), 'ai.offline');
  assert.equal(make(true, false).aiFailedText(plainError), 'ai.failed:The model returned bad JSON', 'offline, but not a download error: the reason');
  assert.equal(make(true, true).aiFailedText(Object.assign(new Error('Failed to download the model'), { name: 'NetworkError', local: true })), 'ai.failed:Failed to download the model', 'the local model never downloads');
  assert.equal(make(false, false).aiFailedText(net), 'ai.failed:Failed to download the model');
  assert.equal(make(true, false).aiFailedText(Object.assign(new Error('x'), { name: 'QuotaExceededError' })), 'ai.tooMuch');
});
