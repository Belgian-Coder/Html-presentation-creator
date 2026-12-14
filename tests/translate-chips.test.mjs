// The Translations window's chip field (round 197): a translation's tags as chips, and its HTML back byte for byte when nothing changed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const t = load(['translateEncode', 'TRANSLATE_VOID', 'splitFormatting', 'formattingChipLabel', 'formattingChipLabels', 'joinFormatting', 'isPresenterHint']);
/** A small HTML decoder for the test (the page uses the browser's). */
const decode = raw => raw.replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
/** The tokens a chip field holds when it shows `parts` untouched. */
const shown = parts => parts.map((part, at) => (part.tag ? { part: at } : { text: decode(part.raw) }));

test('splitFormatting: tags and comments apart from the words, joined again the same HTML', () => {
  const html = 'Een <b class="x">vette</b> en <a href="#numbers">link</a>&nbsp;&amp; <br>regel<!-- c -->.';
  const parts = t.splitFormatting(html);
  assert.equal(parts.map(part => part.raw).join(''), html);
  assert.deepEqual(JSON.parse(JSON.stringify(parts.filter(part => part.tag).map(part => part.raw))), ['<b class="x">', '</b>', '<a href="#numbers">', '</a>', '<br>', '<!-- c -->']);
});

test('formattingChipLabel: short names on the chips', () => {
  assert.deepEqual(['<b class="x">', '</b>', '<a href="#n">', '<br>', '<!-- c -->', '<SPAN style="--x:1">', "<span class='highlight big'>"].map(t.formattingChipLabel), ['b', '/b', 'a', '↵', '…', 'span', 'highlight']);
});

test('formattingChipLabels: a closing chip is named after its opening one', () => {
  const parts = t.splitFormatting('<span class="highlight">a <b>b</b><br>c</span> d<!-- x -->');
  assert.deepEqual(JSON.parse(JSON.stringify(t.formattingChipLabels(parts))), ['highlight', '', 'b', '', '/b', '↵', '', '/highlight', '', '…']);
});

test('joinFormatting: an untouched field gives its HTML back byte for byte', () => {
  for (const html of ['Een <b class="x">vette</b> tekst', '<i>Begin</i> en &nbsp;&amp; eind', 'a&quot;b <span style="--text-gradient: x">c</span>', '<b>alles</b>', 'Woord<br>woord']) {
    const parts = t.splitFormatting(html);
    assert.equal(t.joinFormatting(parts, shown(parts), decode), html);
  }
});

test('joinFormatting: typed words are written as HTML, the chips keep their tags, unchanged parts keep their own HTML', () => {
  const html = 'Een <b class="x">vette</b> &amp; tekst';
  const parts = t.splitFormatting(html);
  const tokens = shown(parts);
  tokens[2] = { text: 'zware <maar> korte' };   // (the words inside the pair typed again)
  assert.equal(t.joinFormatting(parts, tokens, decode), 'Een <b class="x">zware &lt;maar&gt; korte</b> &amp; tekst');
  assert.equal(t.joinFormatting(parts, [{ text: 'Alles weg ' }, { part: 1 }, { text: 'vet' }, { part: 3 }], decode), 'Alles weg <b class="x">vet</b>');   // (the last words gone)
});

test('isPresenterHint: a note line that starts with a key to press is for the presenter only', () => {
  assert.equal(t.isPresenterHint('Press → to start, or P for the presenter view with these notes.'), true);
  assert.equal(t.isPresenterHint('Druk op Spatie om verder te gaan.'), true);
  assert.equal(t.isPresenterHint('Appuyez sur E pour modifier.'), true);
  assert.equal(t.isPresenterHint('In the presenter view you see the next slide.'), false);
  assert.equal(t.isPresenterHint('Pressure on prices grew 4% last year.'), false);
  assert.equal(t.isPresenterHint('Press the point home: one file is all you need.'), false);
});

test('review 1: Edit on a formatted row puts the caret at the end of the chip field without setSelectionRange (a div has none); a textarea keeps its selection', () => {
  const placed = [];
  const ctx = load([['editField', '17-editor-translate-review.js']], { placeTextCaret: (host, offset) => placed.push([host, offset]) });
  const chips = { matches: () => false, focus() { throw new Error('placeTextCaret focuses it'); } };
  assert.doesNotThrow(() => ctx.editField(chips));
  assert.equal(placed.length, 1);
  assert.equal(placed[0][0], chips);
  assert.equal(placed[0][1], Infinity, 'past the last letter: the end');
  let range = null, focused = false;
  const area = { matches: selector => selector === 'textarea', value: 'Hallo', focus() { focused = true; }, setSelectionRange(a, b) { range = [a, b]; } };
  ctx.editField(area);
  assert.ok(focused);
  assert.deepEqual(range, [5, 5]);
  assert.equal(placed.length, 1, 'a textarea is not given a range');
  assert.doesNotThrow(() => ctx.editField(null), 'a row without a field');
});
