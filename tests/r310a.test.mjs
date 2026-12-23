// Round 310 A: the files the product writes. The handout leaves out stage directions (isPresenterOnlyLine, 03-helpers-slide-refs.js),
// the carousel stretches the slide's backdrop to the page edges (carouselExtendEdges, 17-editor-carousel.js), and a print copy names its PDF right before printing (23-startup.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';

const t = load(['isBridgeLine', 'isPresenterHint', 'isStageDirection', 'isPresenterOnlyLine', 'carouselEdgeSpread', 'carouselExtendEdges']);
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('isPresenterOnlyLine: bridge lines and stage directions go, the speaker\'s words stay', () => {
  for (const line of ['→ Now the numbers', 'Press →.', 'Swipe left.', 'Click three times: the cube turns to the next side at each click.',
    'No click needed. Press ← and → to see it again.', 'Geen klik nodig. Druk op ← en → om het opnieuw te zien.', 'Aucun clic nécessaire. Appuyez sur ← puis → pour la revoir.',
    'Druk op →.', 'Veeg naar links.', 'Appuyez sur →.', 'Balayez vers la gauche.']) assert.equal(t.isPresenterOnlyLine(line), true, line);
  for (const line of ['One file, three tools.', 'No clicking around: everything is in one file.', 'Press the point home: one file is all you need.', 'Klikken is niet nodig: de dia speelt vanzelf.'])
    assert.equal(t.isPresenterOnlyLine(line), false, line);
});

test('isPresenterOnlyLine (final fixes): the handout drops only a line that is nothing but a direction; a content line that starts with the same verb stays', () => {
  for (const line of ['Press →', 'Click three times.', 'Swipe left.', 'Druk op →.', 'Appuyez sur Espace.', 'No click needed.', 'Click again.', 'Tap anywhere to go on.', 'Klik twee keer.', 'Cliquez trois fois : le cube tourne.',
    'Press \'P\' for the presenter view.', 'Veeg naar rechts om verder te gaan.', 'Tap the screen.', 'Click to continue.', 'Click.', 'Cliquez sur l’écran.', 'Click once more.', 'Klik nog eens.', 'Cliquez de nouveau.', 'Click to reveal.', 'Swipe for more.', 'Klik door.', 'Klik tweemaal.', 'Klik om verder te gaan.', 'Tap the screen to continue.', 'Cliquez pour commencer.']) assert.equal(t.isPresenterOnlyLine(line), true, line);
  for (const line of ['Tap the potential of AI before your competitors do.', 'Tap a new market with this product.', 'Swipe right culture changed dating.', 'Click here to vote in the poll.',
    'Klik op de link in de chat om mee te stemmen.', 'Tik een woord in en kijk wat er gebeurt.', 'Cliquez ici pour voter.', 'Press F to pay respects.', 'Press releases go out at 9 A.M. sharp.',
    'Click the link in the chat: menti.com, code 1234.', 'Click Save.', 'Tap OK.', 'Click Next.', 'Klik op Opslaan.', 'Cliquez sur Envoyer.']) assert.equal(t.isPresenterOnlyLine(line), false, line);
  const kbd = { querySelector: name => (name === 'kbd' ? { textContent: 'P' } : null) };
  assert.equal(t.isPresenterOnlyLine('Press P for the presenter view.', kbd), true, 'a key in <kbd> is a real key');
  assert.equal(t.isPresenterOnlyLine('Press P for the presenter view.'), false, 'a bare capital is not');
});

test('isPresenterHint: the narrated transcript leaves out "No click needed." (its test is unchanged by the handout\'s stricter one)', () => {
  for (const line of ['No click needed.', 'Geen klik nodig.', 'Aucun clic nécessaire.', 'Click a chapter to jump to it.']) assert.equal(t.isPresenterHint(line), true, line);
});

test('carouselExtendEdges: the slide\'s outer line of pixels, smoothed through a 24-pixel strip, is stretched to all four page edges', () => {
  const calls = [], small = [];
  const context = { canvas: { width: 1080, height: 1080 }, drawImage: (...args) => calls.push(args.slice(1)) };
  const strip = { getContext: () => ({ clearRect() {}, drawImage: (...args) => small.push(args.slice(1)) }) };
  t.carouselExtendEdges(context, { x: 54, y: 300, width: 972, height: 547 }, 1, strip);
  assert.deepEqual(small, [[55, 300, 1, 547, 0, 0, 1, 24], [1024, 300, 1, 547, 0, 0, 1, 24], [0, 301, 1080, 1, 0, 0, 24, 1], [0, 845, 1080, 1, 0, 0, 24, 1]]);
  assert.deepEqual(calls, [[0, 0, 1, 24, 0, 300, 54, 547], [0, 0, 1, 24, 1026, 300, 54, 547], [0, 0, 24, 1, 0, 0, 1080, 300], [0, 0, 24, 1, 0, 847, 1080, 233]]);
  calls.length = 0;
  t.carouselExtendEdges(context, { x: 0, y: 0, width: 1080, height: 1080 }, 1, strip);
  assert.equal(calls.length, 0, 'a slide that fills the page needs nothing');
});

test('carouselExtendEdges: an edge line that varies a lot (a picture at the edge) is blended into the theme\'s background; a calm one is not', () => {
  const pixels = values => Uint8ClampedArray.from(values.flatMap(v => [v, v, v, 255]));
  assert.equal(t.carouselEdgeSpread(pixels([20, 30, 40, 50, 60, 70])), 0, 'a gradient of 50: the slide\'s own backdrop');
  assert.equal(t.carouselEdgeSpread(pixels([0, 200, 10, 180])), 1, 'a picture: the theme background');
  assert.equal(t.carouselEdgeSpread(pixels([0, 100])), 0.5);
  const fills = [], edge = [0, 220, 15, 240, 30, 200];
  const context = { canvas: { width: 1080, height: 1080 }, drawImage() {}, save() {}, restore() {}, fillRect: (...box) => fills.push([context.globalAlpha, context.fillStyle, ...box]), globalAlpha: 1, fillStyle: '' };
  const strip = { getContext: () => ({ clearRect() {}, drawImage() {}, getImageData: () => ({ data: pixels(edge) }) }) };
  t.carouselExtendEdges(context, { x: 54, y: 300, width: 972, height: 547 }, 1, strip, '#102030');
  assert.deepEqual(fills, [[1, '#102030', 0, 300, 54, 547], [1, '#102030', 1026, 300, 54, 547], [1, '#102030', 0, 0, 1080, 300], [1, '#102030', 0, 847, 1080, 233]]);
  fills.length = 0; edge.splice(0, edge.length, 40, 42, 44);
  t.carouselExtendEdges(context, { x: 54, y: 300, width: 972, height: 547 }, 1, strip, '#102030');
  assert.equal(fills.length, 0, 'a calm edge keeps its stretched band');
});

test('print copies: the title comes back also when printing never starts (a framed page, print() refused)', () => {
  const startup = read('src/js/23-startup.js');
  assert.match(startup, /media = matchMedia\('print'\), restore = \(\) => \{ document\.title = before; window\.removeEventListener\('afterprint', restore\); media\.removeEventListener\('change', left\); \}/);
  assert.match(startup, /Promise\.resolve\(printed\)\.then\(done => \{ if \(done === false\) restore\(\); \}\);/);
  assert.match(startup, /try \{ printed = print\(\); \} catch \(e\) \{ restore\(\); throw e; \}/);
  const print = read('src/js/10-stills-print.js');
  assert.match(print, /showToast\(ui\('toast\.printNeedsFile'\)\);\s+return false;/);
  assert.match(print, /cleanUp\(\);\s+showToast\(ui\('toast\.printNotAllowed'\)\);\s+done\(false\);/);
});

test('print copies: the PDF name is set right before printing (start-up sets the deck title after printFromAddress), handout slides are centred', () => {
  const startup = read('src/js/23-startup.js');
  assert.match(startup, /const printNamed = print => \(\) => runSafely\('print', \(\) => \{/);
  assert.match(startup, /if \(!fileName\) \{ print\(\); return; \}\n\s+const before = document\.title; document\.title = fileName;/);
  assert.equal((startup.match(/setTimeout\(printNamed\(/g) || []).length, 2, 'slides, handout, lines and the cue sheet all print through printNamed');
  assert.match(read('src/css/print.css'), /\.print-pages\.is-handout \.print-slide \{ margin: 0 auto; \}/);
  assert.match(read('src/js/01-config.js'), /portraitWidthMm: 120,/);
});

test('carousel: Share and export\'s choice of slides is never swapped for a shorter version', () => {
  assert.match(read('src/js/17-editor-carousel.js'), /if \(outputScope\.forced \|\| scope\.picked\(\)\.scenes\.length <= CAROUSEL_MAX_PAGES\) return;/);
});

test('talkRoutes.startIndex: a peek (the first-visit Next of js 21b) leaves the version\'s start from the hash for start-up', () => {
  const routes = load(['talkRoutes', 'firstSlideOfTalk', 'nextSlideIndex'], { mainSlideCount: 10, scenes: Array.from({ length: 10 }, () => ({})), showToast: () => {}, ui: key => key }).talkRoutes;
  Object.assign(routes, { fromHash: true, sequence: [2, 3], positions: new Map([[2, 0], [3, 1]]), isLeftOut: index => index === 5 });   // (a version of slides 3 and 4; the address names slide 6, left out)
  assert.equal(routes.startIndex(5, true), 2);
  assert.equal(routes.fromHash, true);
  assert.equal(routes.startIndex(5), 2);
  assert.equal(routes.fromHash, false);
  assert.equal(routes.startIndex(5), 5);
});
