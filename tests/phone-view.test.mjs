// Unit tests of the phone view (16c-phone-view.js): when a phone held upright gets the slide at the top and its words below.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { phoneViewApplies } = load(['phoneViewApplies']);
const phone = { coarse: true, width: 390, height: 844 };

test('phoneViewApplies: a phone held upright', () => {
  assert.equal(phoneViewApplies(phone), true);
});

test('phoneViewApplies: a tablet held upright too (no wide empty bands over and under the slide)', () => {
  assert.equal(phoneViewApplies({ ...phone, width: 768, height: 1024 }), true);
  assert.equal(phoneViewApplies({ ...phone, width: 1024, height: 1366 }), true);
});

test('phoneViewApplies: a phone or tablet lying down, a big touch screen, a mouse keep the full-screen slide', () => {
  assert.equal(phoneViewApplies({ ...phone, width: 844, height: 390 }), false);
  assert.equal(phoneViewApplies({ ...phone, width: 1180, height: 820 }), false);
  assert.equal(phoneViewApplies({ ...phone, width: 1080, height: 1920 }), false);
  assert.equal(phoneViewApplies({ ...phone, coarse: false }), false);
});

test('phoneViewApplies: not for the presenter view, extra windows, narrated or review copies', () => {
  for (const own of ['presenter', 'follows', 'narrated', 'review']) assert.equal(phoneViewApplies({ ...phone, [own]: true }), false, own);
});

const { answerStripApplies } = load(['answerStripApplies']);
const lying = { coarse: true, width: 844, height: 390 };

test('answerStripApplies: a phone lying down shows the answer strip', () => {
  assert.equal(answerStripApplies(lying), true);
});

test('answerStripApplies: not upright, not tall, not with a mouse', () => {
  assert.equal(answerStripApplies(phone), false);
  assert.equal(answerStripApplies({ ...lying, height: 600 }), false);
  assert.equal(answerStripApplies({ ...lying, coarse: false }), false);
});

test('answerStripApplies: not in the presenter view, extra windows, narrated, review copies or the editor', () => {
  for (const key of ['follows', 'presenter', 'narrated', 'review', 'editing']) assert.equal(answerStripApplies({ ...lying, [key]: true }), false, key);
});
