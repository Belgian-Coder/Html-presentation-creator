// isTabStop: which controls Tab may reach in a window (trapTab's filter): closed folds, hidden, inert, display none, visibility hidden.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** A small element stub: the selectors isTabStop asks (`[hidden], [inert]`, `details:not([open])`, `summary`). */
function el(tag, attrs = {}, parent = null, extra = {}) {
  const node = { tag, attrs, parentElement: parent, disabled: !!extra.disabled, tabIndex: extra.tabIndex ?? 0, shown: extra.shown ?? true, visibility: extra.visibility || 'visible' };
  node.matches = selector => selector.split(',').map(part => part.trim()).some(part =>
    part === tag || (part === '[hidden]' && 'hidden' in node.attrs) || (part === '[inert]' && 'inert' in node.attrs) || (part === 'details:not([open])' && tag === 'details' && !('open' in node.attrs)));
  node.closest = selector => { for (let at = node; at; at = at.parentElement) if (at.matches(selector)) return at; return null; };
  node.getClientRects = () => {
    for (let at = node; at; at = at.parentElement) if (!at.shown) return [];
    return [{}];
  };
  return node;
}
const { isTabStop } = load(['isTabStop']);
const style = element => ({ visibility: element.visibility });
const stop = element => isTabStop(element, style);

test('a plain button is a stop; disabled or tabindex -1 is not', () => {
  const panel = el('div');
  assert.equal(stop(el('button', {}, panel)), true);
  assert.equal(stop(el('button', {}, panel, { disabled: true })), false);
  assert.equal(stop(el('div', {}, panel, { tabIndex: -1 })), false);
});

test('hidden, inert, display none and visibility hidden are left out', () => {
  assert.equal(stop(el('button', {}, el('div', { hidden: '' }))), false);
  assert.equal(stop(el('button', {}, el('div', { inert: '' }))), false);
  assert.equal(stop(el('button', {}, el('div', {}, null, { shown: false }))), false);
  assert.equal(stop(el('button', {}, el('div'), { visibility: 'hidden' })), false);
});

test('a closed fold keeps only its own summary', () => {
  const fold = el('details');
  assert.equal(stop(el('summary', {}, fold)), true);
  assert.equal(stop(el('button', {}, fold)), false);
  const open = el('details', { open: '' });
  assert.equal(stop(el('button', {}, open)), true);
});

test('a fold inside a closed fold: its summary is not a stop', () => {
  const outer = el('details'), inner = el('details', {}, outer), innerOpen = el('details', { open: '' }, outer);
  assert.equal(stop(el('summary', {}, inner)), false);
  assert.equal(stop(el('summary', {}, innerOpen)), false);
  assert.equal(stop(el('button', {}, innerOpen)), false);
});

test('checkVisibility, when the browser has it, has the last word', () => {
  const button = el('button', {}, el('div'));
  button.checkVisibility = () => false;
  assert.equal(stop(button), false);
});
