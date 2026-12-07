// Live captions without hesitations (round 186): withoutFillers drops um, uh, euh and ehm with the coach's rule, keeps every other word and the sentence's end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { withoutFillers } = load(['COACH_HESITATION', 'withoutFillers']);

test('withoutFillers: hesitations go, a full stop or question mark after one stays', () => {
  assert.equal(withoutFillers('Douze virgule cinq pour cent d’économies, euh, en moyenne.'), 'Douze virgule cinq pour cent d’économies, en moyenne.');
  assert.equal(withoutFillers('Euh, bonjour à tous'), 'bonjour à tous');
  assert.equal(withoutFillers('We grew, um.'), 'We grew.');
  assert.equal(withoutFillers('en dan ehm de cijfers eh van vorig jaar'), 'en dan de cijfers van vorig jaar');
  assert.equal(withoutFillers('Ehhm hmm uhm'), '');
});

test('withoutFillers: ordinary words stay, also the coach’s words that count only alone (bon, so, dus)', () => {
  for (const text of ['Bon, du coup on y va', 'So we did it', 'dus dat is het', 'Un euro', 'Hum is a word here? no: hummus', 'le même'])
    assert.equal(withoutFillers(text), text);
});
