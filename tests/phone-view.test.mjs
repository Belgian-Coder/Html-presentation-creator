// Unit tests of the phone view (16c-phone-view.js): when a phone held upright gets the slide at the top and its words below.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { phoneViewApplies } = load(['phoneViewApplies']);
const phone = { coarse: true, width: 390, height: 844 };

test('phoneViewApplies: a phone held upright', () => {
  assert.equal(phoneViewApplies(phone), true);
});

test('phoneViewApplies: a phone lying down, a tablet, a mouse keep the full-screen slide', () => {
  assert.equal(phoneViewApplies({ ...phone, width: 844, height: 390 }), false);
  assert.equal(phoneViewApplies({ ...phone, width: 820, height: 1180 }), false);
  assert.equal(phoneViewApplies({ ...phone, coarse: false }), false);
});

test('phoneViewApplies: not for the presenter view, extra windows, narrated or review copies', () => {
  for (const own of ['presenter', 'follows', 'narrated', 'review']) assert.equal(phoneViewApplies({ ...phone, [own]: true }), false, own);
});
