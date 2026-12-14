// Round 250 slides and presenting: the counter's room (longestText), the translated default title (shownPageTitle), the cue sheet's chapter line (cueRowsOf, cueTableHtml),
// the Run of show strip (runShowLayout, runShowPlace, cueSpotInSlide), the cover title's guess (heroTitleGuess) and the start-up's safety net (afterFirstSlide).
// node --test tests/present-250.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf, uiText } from './helpers.mjs';

const { longestText, shownPageTitle, runShowLayout, runShowPlace, cueSpotInSlide, runShowOrder, heroTitleGuess } = load(['longestText', 'outputTitle', 'shownPageTitle', 'runShowLayout', 'runShowPlace', 'cueSpotInSlide', 'runShowOrder', 'heroTitleGuess']);

test('longestText: the counter keeps the room of its longest text, so 9 to 10 moves nothing', () => {
  assert.equal(longestText(['1 / 26', '9 / 26', '10 / 26', '26 / 26']), 7);
  assert.equal(longestText([]), 0);
  assert.equal(longestText(['é / 3']), 5, 'characters, not bytes');
});

test('shownPageTitle: a translated default title ("Presentatie", "Présentation") is no title of its own; a real one shows in the language shown', () => {
  assert.equal(shownPageTitle('Presentation', 'Presentatie'), '');
  assert.equal(shownPageTitle('Presentation', 'Présentation'), '');
  assert.equal(shownPageTitle(' Presentation ', 'Presentation'), '');
  assert.equal(shownPageTitle('Quarterly review', 'Kwartaaloverzicht'), 'Kwartaaloverzicht');
  assert.equal(shownPageTitle('Quarterly review', 'Quarterly review'), 'Quarterly review');
  assert.equal(shownPageTitle('', 'Presentatie'), '');
});

test('cueRowsOf and cueTableHtml: the slide\'s own heading, its chapter once under the first row of that chapter', () => {
  const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const { cueRowsOf, cueTableHtml } = load(['cueRowsOf', 'cueTableHtml'], {
    ui: key => key, escapeHtml: escape, slideWordsHtml: escape, slidesNotEnglish: () => false, shownLanguage: () => 'en',
    formatMinutesSeconds: seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'),
    productionCues: { of: () => [], sheetHtml: () => '' },
  });
  const talk = [{ h: 'Welcome', c: 'Welcome' }, { h: 'Key numbers', c: 'Results' }, { h: 'Per region', c: 'Results' }, { h: 'Thanks', c: 'End' }];
  const rows = cueRowsOf(talk, { number: (scene, at) => String(at + 1), title: scene => scene.h, chapter: scene => scene.c, speaker: () => '', seconds: () => 30, by: done => String(done), clicks: () => [], notes: () => '' });
  assert.deepEqual(plain(rows.map(row => [row.title, row.chapter])), [['Welcome', ''], ['Key numbers', 'Results'], ['Per region', ''], ['Thanks', 'End']], 'a chapter named like its slide needs no second line');
  const html = cueTableHtml(rows, false);
  assert.match(html, /<td class="cue-title">Key numbers<small class="cue-chapter">Results<\/small><\/td>/);
  assert.match(html, /<td class="cue-title">Per region<\/td>/);
  const old = cueRowsOf(talk, { number: (scene, at) => String(at + 1), title: scene => scene.c, speaker: () => '', seconds: () => 30, by: String, clicks: () => [], notes: () => '' });
  assert.ok(old.every(row => row.chapter === ''), 'a source without chapter (the show pack) writes the rows as before');
});

test('runShowLayout: each chapter as wide as its planned time, a short one still wide enough to press, together the whole strip', () => {
  const places = plain(runShowLayout([60000, 120000, 60000, 0]));
  assert.equal(places.length, 4);
  assert.ok(Math.abs(places.reduce((sum, place) => sum + place.width, 0) - 1) < 1e-9);
  assert.ok(Math.abs(places[1].width - 2 * places[0].width) < 1e-9, 'twice the time, twice the width');
  assert.ok(places[3].width >= .012 - 1e-9, 'a chapter without a plan keeps a sliver');
  places.slice(1).forEach((place, at) => assert.ok(Math.abs(place.left - places[at].left - places[at].width) < 1e-9, 'side by side, no gap'));
  assert.deepEqual(plain(runShowLayout([0, 0])), [{ left: 0, width: .5 }, { left: .5, width: .5 }], 'no plan at all: equal shares');
  assert.deepEqual(plain(runShowLayout([])), []);
});

test('runShowPlace: planned time along the strip, a chapter left out passed over', () => {
  const places = [{ left: 0, width: .25 }, { left: .25, width: .5 }, { left: .75, width: .25 }], planned = [60000, 120000, 60000];
  assert.equal(runShowPlace(places, planned, [false, false, false], 0), 0);
  assert.equal(runShowPlace(places, planned, [false, false, false], 30000), .125);
  assert.equal(runShowPlace(places, planned, [false, false, false], 120000), .5);
  assert.equal(runShowPlace(places, planned, [false, false, false], 999999), 1, 'past the plan: the end');
  assert.equal(runShowPlace(places, planned, [false, true, false], 90000), .875, 'the middle chapter left out: the time goes on in the last one');
  assert.equal(runShowPlace(places, planned, [false, false, true], 999999), .75, 'the last chapter left out: the talk ends where the one before ends');
});

test('cueSpotInSlide: a cue at the start, at a click or at the end of its slide', () => {
  assert.equal(cueSpotInSlide('start', 3), 0);
  assert.equal(cueSpotInSlide('end', 3), 1);
  assert.equal(cueSpotInSlide(2, 3), .5);
  assert.equal(cueSpotInSlide(9, 3), 1, 'a click past the last one: the end');
  assert.equal(cueSpotInSlide(1, 0), 1, 'a slide without clicks: its end');
});

test('heroTitleGuess: the size at which the measured words just fit the lines, the room capping it', () => {
  const measure = { words: [100, 50, 100], space: 10 };   // (at size 100: "aaaa bb aaaa" is 270 px on one line)
  assert.equal(heroTitleGuess(measure, 100, 270, 9999, 1, 1), 100, 'one line exactly as wide as the column');
  const two = heroTitleGuess(measure, 100, 160, 9999, 1, 2);   // (best split 160 | 100: the size that makes 160 fit 160 px)
  assert.ok(Math.abs(two - 100) < .1, String(two));
  assert.equal(heroTitleGuess(measure, 100, 270, 150, 1, 2), 75, 'two lines of 1.0 line height in 150 px: 75 px at most');
  assert.equal(heroTitleGuess(measure, 100, 80, 9999, 1, 3), 80, 'the widest word sets the size when every word has a line of its own');
  assert.equal(heroTitleGuess(null, 100, 270, 500, 1, 2), 0, 'no words measured: no guess');
});

test('fitHeroTitleNow: every answer is remembered (a size that fits means every smaller one does) and the guess is looked at first', () => {
  const fit = sourceOf('fitHeroTitleNow');
  assert.match(fit, /const atSize = test =>/);
  assert.match(fit, /if \(size <= pass\) return true;\s*if \(size >= fail\) return false;/);
  assert.match(fit, /fitsAt\(Math\.floor\(guess\)\); fitsAt\(Math\.floor\(guess\) \+ 1\);/);
  assert.match(fit, /for \(let round = 0; round < 9 && high - low > 1; round\+\+\)/, 'the very same halving: the same size as before');
});

test('afterFirstSlide: a safety net when no frame comes; the chapter bar\'s names come a few slides per free moment', () => {
  assert.match(sourceOf('afterFirstSlide'), /setTimeout\(run, 1000\)/);
  const soon = sourceOf('writeChapterBarTitlesSoon');
  assert.match(soon, /deadline\.timeRemaining\(\) > 6/);
  assert.match(soon, /whenIdle\(next, 1000\)/);
});

test('round 250 interface texts: the last Next says Show all slides; the rehearsal sheet no longer offers a plan it calls too short', () => {
  assert.equal(uiText('presenter.phoneShowAll'), 'Show all slides');
  assert.equal(uiText('presenter.clicksEnd'), null, 'the chip says Show all slides, not End');
  assert.doesNotMatch(uiText('rehearse.sheetPartial'), /too short/);
  assert.match(uiText('runshow.leaveOut'), /\{time\}/);
});

test('runShowOrder: a chapter left out for this run keeps its place in a talk version too (only Skip in the file drops a slide)', () => {
  const names = ['a', 'b', 'c', 'd', 'e'], skip = [false, false, true, false, false];
  assert.deepEqual(plain(runShowOrder(names, skip, null)), [0, 1, 3, 4], 'the full talk without the slide marked Skip');
  assert.deepEqual(plain(runShowOrder(names, skip, { slides: ['e', 'a', 'c', 'd', 'a', 'gone'] })), [0, 3, 4], 'a version in file order: no Skip slide, no unknown name, each once');
  assert.deepEqual(plain(runShowOrder(names, skip, { slides: ['e', 'a', 'd'], order: true })), [4, 0, 3], 'a version with its own order');
  assert.match(sourceOf('collect', '10b-presenter-runshow.js'), /runShowOrder\(.*talkRoutes\.active\);/, 'the strip reads the version, not talkRoutes.sequence (which drops the run\'s skips)');
  assert.doesNotMatch(sourceOf('collect', '10b-presenter-runshow.js'), /talkRoutes\.sequence/);
});
