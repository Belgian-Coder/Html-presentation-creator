// Round 279 (fixer B): the model's text is cleaned in aiGuardText (A1: markdown, one wrapping quote pair, emoji tails; A2: tags) and in the outline path (A2).
// The browser flow is ui_flows part r279b (tests/ui_flows_r279b.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const r = load(['aiGuardText', 'aiStripTags']);
const text = (value, old) => r.aiGuardText(value, 'text', ['t0'], old);
const o = load([['toOutline', '17-editor-ai-deck.js'], 'aiStripTags'], { outlineSlides: { MAX: 60, LAYOUTS: ['points', 'chapter', 'quote', 'numbers', 'bignumber', 'compare'] } });

test('A1: paired bold, underline and backticks go; a marker, a quote pair and emoji the old text lacks go', () => {
  assert.equal(text('**Faster** checkout', ''), 'Faster checkout');
  assert.equal(text('__Faster__ checkout `now`', ''), 'Faster checkout now');
  assert.equal(text('# Faster checkout', ''), 'Faster checkout');
  assert.equal(text('- Faster checkout', ''), 'Faster checkout');
  assert.equal(text('* Faster checkout', ''), 'Faster checkout');
  assert.equal(text('1. Faster checkout', ''), 'Faster checkout');
  assert.equal(text('"Faster checkout"', ''), 'Faster checkout');
  assert.equal(text('“Faster checkout”', ''), 'Faster checkout');
  assert.equal(text('Faster checkout 🚀', ''), 'Faster checkout');
});

test('A1: what the old text had is kept', () => {
  assert.equal(text('1. Plan the launch', '1. Plan the launch'), '1. Plan the launch', 'a numbered point stays numbered');
  assert.equal(text('"Less is more"', '"Less is more"'), '"Less is more"', 'a quote the old text had stays');
  assert.equal(text('Launch 🚀', 'Old 🚀'), 'Launch 🚀', 'an emoji the old text had stays');
  assert.equal(text('**Bold** move', '**Bold** idea'), '**Bold** move');
  assert.equal(text('Say "yes" to "no"', ''), 'Say "yes" to "no"', 'quotes inside are no wrapping pair');
  assert.equal(text('2024 results', ''), '2024 results');
  assert.equal(text('3 reasons to act', ''), '3 reasons to act');
});

test('A2: tags go and their words stay; a script is refused; "x < y" stays', () => {
  assert.equal(text('Faster <b>checkout</b>', ''), 'Faster checkout');
  assert.equal(text('<h1>Key figures</h1>', ''), 'Key figures');
  assert.equal(text('Fig <script>window.x=1</script>', ''), 'Fig', 'a closed script element goes with its content');
  assert.equal(text('Fig <script>window.x=1', ''), '', 'an unclosed script is refused');
  assert.equal(text('<img src=x onerror="alert(1)">Fig', ''), 'Fig');
  assert.equal(text('x < y and y > z', ''), 'x < y and y > z');
  assert.equal(text('<title>', ''), '');
  assert.equal(r.aiGuardText('Press <kbd>Ctrl</kbd> now', 'notes', [], ''), 'Press Ctrl now');
});

test('A2: the outline path drops tags and refuses a script', () => {
  const out = o.toOutline({ slides: [{ layout: 'points', title: 'Fig <b>one</b>', points: ['<i>a</i> point', 'bad <script>x</script>', 'x < y'] }] });
  assert.match(out, /^## Fig one$/m);
  assert.match(out, /^- a point$/m);
  assert.match(out, /^- x < y$/m);
  assert.doesNotMatch(out, /script|<i>|<b>/);
});

test('G1: (c), (R) and (TM) signs are no emoji tail', () => {
  assert.equal(text('Built by Acme\u00ae', ''), 'Built by Acme\u00ae');
  assert.equal(text('Acme\u2122 \u00a9', ''), 'Acme\u2122 \u00a9');
  assert.equal(text('Launch \u{1F680}', ''), 'Launch');
});

test('G2: only known tags go; angle brackets in words stay', () => {
  assert.equal(text('if a <b and c> d', ''), 'if a <b and c> d');
  assert.equal(text('Use <vector> in C++', ''), 'Use <vector> in C++');
  assert.equal(text('<b>bold</b>', ''), 'bold');
  assert.equal(o.toOutline({ slides: [{ layout: 'points', title: 'T', points: ['Use <vector> in C++', '<b>bold</b>'] }] }).includes('- Use <vector> in C++'), true);
});

test('G3: only a script or style element is dropped, not any text that names one', () => {
  assert.equal(text('The <style> guide', ''), 'The <style> guide');
  assert.equal(text('<script>x</script>Hi', ''), 'Hi');
  assert.equal(text('Hi <style>p{color:red}</style>there', ''), 'Hi there');
});

test('G4: markers glued to letters or digits stay; a stand-alone pair goes', () => {
  assert.equal(text('2**10 and 3**2', ''), '2**10 and 3**2');
  assert.equal(text('Call __init__ first', ''), 'Call __init__ first');
  assert.equal(text('**Hard facts**', ''), 'Hard facts');
  assert.equal(text('A **hard** fact', ''), 'A hard fact');
});
