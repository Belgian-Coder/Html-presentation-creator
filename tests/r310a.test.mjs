// Round 310 A: the files the product writes. The handout leaves out stage directions (isPresenterOnlyLine, 03-helpers-slide-refs.js),
// the carousel stretches the slide's backdrop to the page edges (carouselExtendEdges, 17-editor-carousel.js), and a print copy names its PDF right before printing (23-startup.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';

const t = load(['isBridgeLine', 'isPresenterHint', 'isPresenterOnlyLine', 'carouselExtendEdges']);
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('isPresenterOnlyLine: bridge lines and stage directions go, the speaker\'s words stay', () => {
  for (const line of ['→ Now the numbers', 'Press →.', 'Swipe left.', 'Click three times: the cube turns to the next side at each click.',
    'No click needed. Press ← and → to see it again.', 'Geen klik nodig. Druk op ← en → om het opnieuw te zien.', 'Aucun clic nécessaire. Appuyez sur ← puis → pour la revoir.',
    'Druk op →.', 'Veeg naar links.', 'Appuyez sur →.', 'Balayez vers la gauche.']) assert.equal(t.isPresenterOnlyLine(line), true, line);
  for (const line of ['One file, three tools.', 'No clicking around: everything is in one file.', 'Press the point home: one file is all you need.', 'Klikken is niet nodig: de dia speelt vanzelf.'])
    assert.equal(t.isPresenterOnlyLine(line), false, line);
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

test('print copies: the PDF name is set right before printing (start-up sets the deck title after printFromAddress), handout slides are centred', () => {
  const startup = read('src/js/23-startup.js');
  assert.match(startup, /const printNamed = print => \(\) => runSafely\('print', \(\) => \{/);
  assert.match(startup, /if \(fileName\) \{ const before = document\.title; document\.title = fileName;/);
  assert.equal((startup.match(/setTimeout\(printNamed\(/g) || []).length, 2, 'slides, handout, lines and the cue sheet all print through printNamed');
  assert.match(read('src/css/print.css'), /\.print-pages\.is-handout \.print-slide \{ margin: 0 auto; \}/);
  assert.match(read('src/js/01-config.js'), /portraitWidthMm: 120,/);
});

test('carousel: Share and export\'s choice of slides is never swapped for a shorter version', () => {
  assert.match(read('src/js/17-editor-carousel.js'), /if \(outputScope\.forced \|\| scope\.picked\(\)\.scenes\.length <= CAROUSEL_MAX_PAGES\) return;/);
});
