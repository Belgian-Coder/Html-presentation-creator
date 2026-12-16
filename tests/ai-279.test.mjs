// Round 279 (fixer B): the model's text is cleaned in aiGuardText (A1: markdown, one wrapping quote pair, emoji tails; A2: tags) and in the outline path (A2).
// The browser flow is ui_flows part r279b (tests/ui_flows_r279b.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const r = load(['aiGuardText']);
const text = (value, old) => r.aiGuardText(value, 'text', ['t0'], old);
const o = load([['toOutline', '17-editor-ai-deck.js']], { outlineSlides: { MAX: 60, LAYOUTS: ['points', 'chapter', 'quote', 'numbers', 'bignumber', 'compare'] } });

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
  assert.equal(text('Fig <script>window.x=1</script>', ''), '');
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
