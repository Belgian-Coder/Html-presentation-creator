// Round 251 editor: the speaker notes as lines ("2: words" only with a space after the colon, "\2: words" for words, which old line each new line keeps, the one typed change of a line),
// the name of a click in the notes' list of clicks, the link field's words (a slide's title, never "https://Add a language"), smart placement where the shape fits whole.
// node --test tests/editor-251.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo as read } from './helpers.mjs';

const { noteLinesOf, noteLinesText, noteLinesMatch, textSpliceOf } = load([['noteLinesOf', '17-editor-core.js'], ['noteLinesText', '17-editor-core.js'], ['noteLinesMatch', '17-editor-core.js'], ['textSpliceOf', '17-editor-core.js']]);
const { notesPaneStepLabel } = load([['notesPaneStepLabel', '20f-editor-notes-pane.js']]);
const { linkAddressOf } = load([['linkAddressOf', '20c-commands-menus.js']]);
const { freeSpot } = load([['freeSpot', '20e-editor-smart-place.js']]);

test('notes lines (E3): "10:30 coffee break" stays words; a click needs a space (or nothing) after the colon', () => {
  assert.deepEqual(plain(noteLinesOf('10:30 coffee break\n2: At the chart\n3:\n12 : Spaced\n9:nine\n0: not a click\n123: three digits')), [
    { step: 0, text: '10:30 coffee break' }, { step: 2, text: 'At the chart' }, { step: 3, text: '' }, { step: 12, text: 'Spaced' }, { step: 0, text: '9:nine' }, { step: 0, text: '0: not a click' }, { step: 0, text: '123: three digits' }]);
});

test('notes lines (E3): a paragraph without a click that starts like one is written with a "\\" and read back as words', () => {
  const lines = [{ step: 0, text: '2: words, not a click' }, { step: 2, text: 'At click two' }, { step: 0, text: '10:30 coffee' }, { step: 0, text: '\\3: a backslash typed' }];
  const text = noteLinesText(lines);
  assert.equal(text, '\\2: words, not a click\n2: At click two\n10:30 coffee\n\\\\3: a backslash typed');
  assert.deepEqual(plain(noteLinesOf(text)), lines);
  assert.equal(noteLinesText([{ step: 0, text: 'One' }, { step: 4, text: 'Two\nlines' }, { step: 0, text: '' }]), 'One\n4: Two lines');
});

test('notes lines (E1): an unchanged line keeps its old line; an edited one keeps the old line at its place; new lines get none', () => {
  const old = [{ step: 0, text: 'Opening with bold' }, { step: 0, text: 'List one' }, { step: 0, text: 'List two' }, { step: 2, text: 'At two' }];
  assert.deepEqual(plain(noteLinesMatch(old, old)), [0, 1, 2, 3]);
  assert.deepEqual(plain(noteLinesMatch(old, [old[0], { step: 0, text: 'List one!' }, old[2], old[3]])), [0, 1, 2, 3], 'a typed line keeps its paragraph');
  assert.deepEqual(plain(noteLinesMatch(old, [old[0], old[1], old[2], { step: 0, text: 'New' }, old[3]])), [0, 1, 2, -1, 3], 'a new line between');
  assert.deepEqual(plain(noteLinesMatch(old, [old[0], old[2], old[3]])), [0, 2, 3], 'a deleted line');
  assert.deepEqual(plain(noteLinesMatch(old, [old[0], old[1], old[2], { step: 1, text: 'At two' }])), [0, 1, 2, 3], 'a new click on the same words keeps the line');
  assert.deepEqual(plain(noteLinesMatch([], [{ step: 0, text: 'a' }])), [-1]);
});

test('notes lines (E1): the one typed change of a line', () => {
  assert.deepEqual(plain(textSpliceOf('Opening with bold words', 'Opening with bYold words')), { start: 14, end: 14, insert: 'Y' });
  assert.deepEqual(plain(textSpliceOf('abc', 'ac')), { start: 1, end: 2, insert: '' });
  assert.deepEqual(plain(textSpliceOf('aaa', 'aaaa')), { start: 3, end: 3, insert: 'a' });
  assert.deepEqual(plain(textSpliceOf('same', 'same')), { start: 4, end: 4, insert: '' });
  assert.deepEqual(plain(textSpliceOf('old words', 'new text')), { start: 0, end: 9, insert: 'new text' });
});

test('notes pane (feature): a click in the list is named by its first words, cut at 40 characters', () => {
  assert.equal(notesPaneStepLabel(1, '  First   click ', 'Click 1'), 'Click 1 · First click');
  assert.equal(notesPaneStepLabel(2, '', 'Click 2'), 'Click 2');
  const long = notesPaneStepLabel(3, 'A'.repeat(60), 'Click 3');
  assert.ok(long.endsWith('…') && long.length === 'Click 3 · '.length + 40, long);
});

test('link field (E10): words with a space or without a dot are no web address; a slide title links to the slide', () => {
  const slides = [{ name: 'languages', title: 'Add a language' }, { name: 'end', title: 'Thank you' }];
  assert.deepEqual(plain(linkAddressOf('Add a language', slides)), { href: '#languages' });
  assert.deepEqual(plain(linkAddressOf('thank you', slides)), { href: '#end' });
  assert.deepEqual(plain(linkAddressOf('Some words here', slides)), { refused: 'words' });
  assert.deepEqual(plain(linkAddressOf('words', slides)), { refused: 'words' });
  assert.deepEqual(plain(linkAddressOf('example.com', slides)), { href: 'https://example.com' });
  assert.deepEqual(plain(linkAddressOf('localhost:8080/x', slides)), { href: 'https://localhost:8080/x' });
  assert.deepEqual(plain(linkAddressOf('https://a.org/x y', slides)), { href: 'https://a.org/x y' });
  assert.deepEqual(plain(linkAddressOf('mailto:a@b.org', slides)), { href: 'mailto:a@b.org' });
  assert.deepEqual(plain(linkAddressOf('javascript:alert(1)', slides)), { refused: 'scheme' });
  assert.deepEqual(plain(linkAddressOf('#end', slides)), { href: '#end' });
});

test('freeSpot (E8): a free part where the block fits whole is room, though smaller than 12 % of the slide', () => {
  const boxes = [{ left: 0, top: 0, width: 1600, height: 520 }, { left: 0, top: 0, width: 1220, height: 900 }];   // (a free corner of about 324 x 324 px: 7 % of the safe zone)
  const spot = freeSpot({ width: 1600, height: 900 }, boxes, { width: 200, height: 200 }, { share: 0.12, minScale: 0.35 });
  assert.equal(spot.room, true, JSON.stringify(spot));
  assert.deepEqual([spot.width, spot.height], [200, 200]);
  assert.ok(spot.x >= 1236 && spot.y >= 536, JSON.stringify(spot));
  assert.equal(freeSpot({ width: 1600, height: 900 }, boxes, { width: 600, height: 600 }, { share: 0.12, minScale: 0.35 }).room, false, 'made smaller in so small a part: still no room');
});

test('E6 E11 E14 E15: the main New presentation card has its own class; the starter tiles\' "Aa" sits in the tile; contact finds Thank you; chapter names wrap', () => {
  const css = read('src/css/editor-find-share.css') + read('src/css/editor-new-presentation.css'), js = read('src/js/17-editor-new-2.js');
  assert.ok(/classList\.add\('is-main'\)/.test(js) && !/new-how-card\.is-primary/.test(css) && /new-how-card\.is-main:hover \{[^}]*background-color/.test(css));
  assert.ok(/\.starter-swatch \.gallery-demo\.gallery-theme > b \{ position: static;/.test(css));
  assert.ok(/data-name="template-thanks"[^>]*data-keywords="thank you contact email/.test(read('src/templates/layouts-1b.html')));
  assert.ok(/\.editor-chapter-label \{[^}]*-webkit-line-clamp: 2/.test((read('src/css/editor-core.css') + read('src/css/editor-core-docks.css')) + read('src/css/editor-core-slides.css')));
});
