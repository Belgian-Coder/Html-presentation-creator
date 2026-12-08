// Presenter Coach (src/js/10-rehearsal-coach.js): words, filler words per language, words a minute, pace band, slide read aloud.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const h = load(['captionBase', 'COACH_HESITATION', 'COACH_HESITATION_WORDS', 'coachHesitation', 'COACH_FILLERS', 'coachWords', 'coachFillers', 'coachWpm', 'coachPace', 'coachOverlap', 'coachFillerList']);

test('words: lower case, no accents or signs, apostrophes kept', () => {
  assert.deepEqual(plain(h.coachWords('Voilà, l’idée! En 2026...')), ['voila', "l'idee", 'en', '2026']);
  assert.deepEqual(plain(h.coachWords('')), []);
});
test('hesitations always count; ordinary filler words only alone between pauses', () => {
  assert.deepEqual(plain(h.coachFillers('Eh, eh dus... dat is zeg maar gewoon goed, weet je.', 'nl-BE')), { eh: 2, dus: 1, 'weet je': 1 });
  assert.deepEqual(plain(h.coachFillers('Euh, du coup, en fait voilà.', 'fr')), { euh: 1, 'du coup': 1 });
  assert.deepEqual(plain(h.coachFillers('So, um, you know, it is basically like this.', 'en-US')), { so: 1, um: 1, 'you know': 1 });
  assert.deepEqual(plain(h.coachFillers('so we start\nso\nlike\nI like this', 'en')), { so: 1, like: 1 });   // (a line is a phrase of the recognition)
  assert.deepEqual(plain(h.coachFillers('dus we beginnen eigenlijk hier\nehhm dus\nuhm', 'nl')), { ehm: 1, dus: 1, uhm: 1 });
  assert.deepEqual(plain(h.coachFillers('ehm, the word ehm is not eh in English, hmmm', 'en')), { ehm: 2, eh: 1, hm: 1 });
  assert.deepEqual(plain(h.coachFillers('Het ligt er niet aan, hem en hum', 'nl')), {});   // (er, hem, hum are words)
  assert.deepEqual(plain(h.coachFillers('Ähm also', 'de')), {});
  assert.deepEqual(plain(h.coachFillers('', 'en')), {});
  assert.deepEqual(plain(h.coachFillers('goedemorgen iha vandaag', 'nl-BE')), { iha: 1 });   // (Chrome's Flemish "eh")
  assert.deepEqual(plain(h.coachFillers('goedemorgen iha vandaag', 'fr')), {});
  assert.equal(h.coachFillerList({ dus: 1, eh: 3 }), 'eh 3, dus 1');
  assert.equal(h.coachFillerList({}), '');
});
test('words a minute leave out the long pauses', () => {
  assert.equal(h.coachWpm(140, 60000, 0), 140);
  assert.equal(h.coachWpm(140, 80000, 20000), 140);
  assert.equal(h.coachWpm(0, 60000, 0), 0);
  assert.equal(h.coachWpm(5, 2000, 5000), 300);   // (talk time is at least a second)
});
test('pace against the calm band; too few words are not judged', () => {
  const band = [120, 160];
  assert.equal(h.coachPace(100, 50, band, 20), 'slow');
  assert.equal(h.coachPace(140, 50, band, 20), 'calm');
  assert.equal(h.coachPace(190, 50, band, 20), 'fast');
  assert.equal(h.coachPace(300, 10, band, 20), '');
});
test('read aloud: the share of the slide text said, in runs of three words', () => {
  const slide = 'Our sales grew by twelve percent in the north region this year';
  assert.equal(h.coachOverlap(slide, 'so, our sales grew by twelve percent in the north region this year, great'), 1);
  assert.ok(h.coachOverlap(slide, 'we sold more, mainly up north, about a tenth more than last year') < 0.2);
  assert.ok(h.coachOverlap(slide, 'our sales grew by twelve percent, that is the headline') >= 0.4);
  assert.equal(h.coachOverlap('Thank you', 'thank you all for coming'), 0);   // (a slide of a few words is never "read aloud")
});
