// Round 244 slides, presenting and start-up: the presenter's next words (firstNoteLine), and the source of the fixes a browser part (ui_flows present244) proves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { load, sourceOf, readRepo as read } from './helpers.mjs';

const { firstNoteLine } = load(['firstNoteLine'], {});
const texts = read('src/data/ui-texts.html');

test('the next words: the first sentence of the notes, at most about a line', () => {
  assert.equal(firstNoteLine('  This is the start.  And more words.'), 'This is the start.');
  assert.equal(firstNoteLine('Ceci est une vraie présentation : tout tourne ici. Ensuite…'), 'Ceci est une vraie présentation : tout tourne ici.');
  assert.equal(firstNoteLine('No stop at all'), 'No stop at all');
  assert.equal(firstNoteLine('Version 2.5 is out. Next.'), 'Version 2.5 is out.');   // (a point inside a number does not end the sentence)
  assert.equal(firstNoteLine(''), '');
  const long = firstNoteLine('word '.repeat(60));
  assert.ok(long.length <= 141 && long.endsWith('…') && !/\s…$/.test(long), long);
});

test('the next words sit under the cue and name the chapter plan in English interface words', () => {
  assert.match(sourceOf('presenterNextHtml'), /'<div class="presenter-cue"><\/div>' \+\s+'<div class="presenter-next-words"><\/div>'/);
  assert.match(sourceOf('drawNextCue'), /drawNextWords\(panel, index, left\);/);
  for (const key of ['presenter.chapterLeft', 'presenter.nextChapter', 'presenter.heldSays', 'presenter.heldNoMessage', 'qa.foundOne', 'qa.foundMany', 'toast.noPresenterEditable']) assert.ok(texts.includes('"' + key + '"'), key);
  assert.match((read('src/css/presenter-phone-qa.css') + read('src/css/presenter-phone-tablet.css')), /\.deck\.is-presenter \.presenter-next-words \{ display: none; \}/);   // (a phone keeps its one Next line)
});

test('the private search is a combobox: aria-controls, aria-activedescendant, a status with the count, the slide heading in every match', () => {
  const preview = read('src/js/11b-private-preview.js');
  assert.match(preview, /class="qa-input" type="search" role="combobox" aria-expanded="true" aria-controls="qaResults" aria-autocomplete="list"/);
  assert.match(preview, /<p class="qa-status sr-only" role="status"><\/p>/);
  assert.match(sourceOf('highlight', '11b-private-preview.js'), /input\.setAttribute\('aria-activedescendant', buttons\[this\.active\]\.id\)/);
  assert.ok(!/slideLabel\(match\.index\)/.test(sourceOf('renderResults', '11b-private-preview.js')), 'typed matches name the chapter title');
  assert.match(sourceOf('renderResults', '11b-private-preview.js'), /slideHeadingOf\(scene\)/);
});

test('Esc in the presenter view also asks twice while an audience window is open (round 245: connecting, not responding or on another slide too)', () => {
  assert.match(read('src/js/09-controls-keys.js'), /running\(\) \{ return \([^\n]*\) \|\| rehearsals\.rehearsing \|\| audienceWindowOpen\(\); \}/);
  assert.match(read('src/js/10-presenter-bridges.js'), /function audienceWindowOpen\(\) \{ return hasPresenterView\(\) && audienceConnection\.status\(\) !== 'closed'; \}/);
});

test('P in an editable copy without the presenter view does not say "viewing only"', () => {
  assert.match(read('src/js/09-controls-keys.js'), /showToast\(ui\(hasEditor\(\) \? 'toast\.noPresenterEditable' : 'toast\.noPresenter'\)\)/);
  assert.match(texts, /"toast\.noPresenterEditable": "This copy has no presenter view\."/);
});

test('slides: the cover tagline wraps inside the hero padding; High contrast has no kinetic glow; the narrow hold chip hides its own Release', () => {
  assert.match((read('src/css/slides-design-pass.css') + read('src/css/slides-design-hero.css') + read('src/css/slides-design-layouts.css')), /\.scene\.hero-art > \.hero h1 \+ \.tagline \{ max-width: 100%; \}/);
  assert.match((read('src/css/slides-design-pass.css') + read('src/css/slides-design-hero.css') + read('src/css/slides-design-layouts.css')), /\.scene\.hero-art > \.hero \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.match((read('src/css/effects-text-compare.css') + read('src/css/effects-before-after-versus.css')), /:root\[data-theme="High contrast"\] \.fx-kinetic \.key \{ text-shadow: none; animation: none; \}/);
  const tablet = (read('src/css/presenter-phone-qa.css') + read('src/css/presenter-phone-tablet.css')).split('@media (min-width: 700px) and (max-width: 1100px) and (min-height: 521px) and (orientation: portrait) and (pointer: fine) {')[1].split('\n}\n')[0];
  assert.match(tablet, /\.presenter-state\[data-state="hold"\] \.presenter-state-stop\[data-stop="hold"\] \{ display: none; \}/);
});

test('start-up: the main script loads from a blob URL (compiled off the main thread), in place when a blob cannot load; the hold goes in the script\'s own task', () => {
  const unpack = read('src/shell/unpack.js');
  assert.match(unpack, /url = URL\.createObjectURL\(new Blob\(\[head\]\.concat\(blobs, \[tail\]\), \{ type: 'text\/javascript' \}\)\)/);   // (round 256: the pieces' Blobs as they are, no string in between)
  assert.match(unpack, /Promise\.all\(\[unpackAll\(jsPieces, true\), unpackAll\(blocks\), styled\]\)/);
  assert.match(unpack, /script\.onerror = function \(\) \{ done = true; window\.removeEventListener\('error', listen\); URL\.revokeObjectURL\(url\); script\.remove\(\); run\(blobs, unpacked, last, true\); \}/);
  assert.match(unpack, /script\.deckRun = function \(\) \{ begun = true; hold\.remove\(\); \}/);
  assert.match(unpack, /setTimeout\(function \(\) \{ if \(!done\) fail\(new Error\('The main script did not load within 15 s\.'\), 'slow'\); \}, 15000\);/);   // (review 244: a load that never ends gets the message; round 246: "Still starting…", which a late start takes away)
  assert.match(unpack, /\(url && event\.filename === url\) \|\| \/presentation-main\\\.js\$\/\.test\(event\.filename/);   // (review 244: a syntax error in the script is named)
  assert.match(unpack, /var head = 'document\.currentScript\.deckRun\(\);'/);
  assert.match(unpack, /if \(!url\) \{[^\n]*\n\s+new Blob\(blobs\)\.text\(\)\.then\(function \(code\) \{ script\.text = head \+ code \+ tail; last\.after\(script\); finish\(\); \}/);   // (in place: the code runs from the element)
});

test('start-up (round 245): after the main script ran, its element keeps only a short marker; 15 s without an answer says "Still starting"', () => {
  const unpack = read('src/shell/unpack.js');
  const marker = /var MARKER = '([^']*)';/.exec(unpack);
  assert.ok(marker && marker[1].length < 200 && /presentation-main\.js/.test(marker[1]));
  assert.match(unpack, /done = true;\n\s+window\.removeEventListener\('error', listen\);\n\s+script\.text = MARKER;/);   // (finish: once, in place and from the blob)
  assert.match(unpack, /script\.text = MARKER;\s+\/\/ \(the browser runs the blob/);
  assert.match(unpack, /slow: 'Still starting… /);
  assert.match(unpack, /within 15 s of the page being read\.'\), 'slow'\)/);
  assert.match(unpack, /if \(failed && \(failedKind !== 'slow' \|\| kind === 'slow'\)\) return;/);   // (a real failure replaces the slow note)
  assert.match(read('src/shell/script-open.html'), /originalTree\.querySelectorAll\('\[data-deck-unpacked\]'\)\.forEach\(element => element\.remove\(\)\)/);   // (the marker is never part of a copy)
});

test('every style sheet part stays under 38 KB', () => {
  const dir = new URL('../src/css/', import.meta.url);
  for (const name of readdirSync(dir)) assert.ok(statSync(new URL(name, dir)).size < 38000, name + ' is ' + statSync(new URL(name, dir)).size + ' bytes');
});

test('N2 (final review 245): the unpacked main script carries its sourceURL, so the developer tools name it', () => {
  const unpack = read('src/shell/unpack.js');
  assert.match(unpack, /tail = '\\n\/\/# sourceURL=presentation-main\.js\\n';/);
  assert.match(unpack, /run\(done\[0\], unpacked, jsPieces\[jsPieces\.length - 1\]\);/);
});
