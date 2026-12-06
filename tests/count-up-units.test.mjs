// Count-ups (round 176): a unit typed beside the number is read as its data-unit at draw time; a big end number shrinks to fit its card with room to spare.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { adoptCountUpUnit, fittedFontPx } = load(['adoptCountUpUnit', 'fittedFontPx']);
/** A count-up between `before` and `after` (a text node, a <small> element, or null): its attributes and its neighbours. */
function numberBetween(before, after) {
  const attributes = {}, small = { nodeType: 1, removed: false, remove() { this.removed = true; } };
  const node = side => (side === null ? null : typeof side === 'string' ? { nodeType: 3, nodeValue: side } : Object.assign(Object.create(small), { textContent: side.small }));
  return { attributes, previousSibling: node(before), nextSibling: node(after), setAttribute(name, value) { attributes[name] = value; } };
}

test('adoptCountUpUnit: "%" or a currency sign beside the number becomes its data-unit and leaves the text', () => {
  const percent = numberBetween(null, { small: '%' });
  adoptCountUpUnit(percent);
  assert.equal(percent.attributes['data-unit'], '%');
  assert.equal(percent.nextSibling.removed, true);   // (95<small>%</small>)
  const euro = numberBetween('Revenue: € ', null);
  adoptCountUpUnit(euro);
  assert.equal(euro.attributes['data-unit'], '€');
  assert.equal(euro.previousSibling.nodeValue, 'Revenue: ');
  const after = numberBetween(null, '% growth');
  adoptCountUpUnit(after);
  assert.equal(after.attributes['data-unit'], '%');
  assert.equal(after.nextSibling.nodeValue, ' growth');
  const days = numberBetween(null, { small: 'days' });
  adoptCountUpUnit(days);
  assert.equal(days.attributes['data-unit'], undefined);
  assert.equal(days.nextSibling.removed, false);
});

test('fittedFontPx: the number ends inside the card, 2 px to spare, rounded down', () => {
  assert.equal(fittedFontPx(100, 300, 400), 74.5);
  [[96, 287, 291], [120, 431, 436], [88.5, 250, 251]].forEach(([font, room, wide]) => {
    const size = fittedFontPx(font, room, wide);
    assert.ok(wide * size / font <= room - 2 + 1e-9, font + ' ' + room + ' ' + wide);
  });
});
