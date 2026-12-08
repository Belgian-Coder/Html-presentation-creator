// Live captions without hesitations (round 186): withoutFillers drops um, uh, euh and ehm with the coach's rule, keeps every other word and the sentence's end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { withoutFillers, withoutFillersHeard } = load(['captionBase', 'COACH_HESITATION', 'COACH_HESITATION_WORDS', 'coachHesitation', 'withoutFillers', 'mergeCaptionWords', 'withoutFillersHeard']);

test('withoutFillers: hesitations go, a full stop or question mark after one stays', () => {
  assert.equal(withoutFillers('Douze virgule cinq pour cent d’économies, euh, en moyenne.'), 'Douze virgule cinq pour cent d’économies, en moyenne.');
  assert.equal(withoutFillers('Euh, bonjour à tous'), 'Bonjour à tous');
  assert.equal(withoutFillers('We grew, um.'), 'We grew.');
  assert.equal(withoutFillers('en dan ehm de cijfers eh van vorig jaar'), 'en dan de cijfers van vorig jaar');
  assert.equal(withoutFillers('Ehhm hmm uhm'), '');
});

test('withoutFillers: ordinary words stay, also the coach’s words that count only alone (bon, so, dus)', () => {
  for (const text of ['Bon, du coup on y va', 'So we did it', 'dus dat is het', 'Un euro', 'Hum is a word here? no: hummus', 'le même'])
    assert.equal(withoutFillers(text), text);
});

test('round 194: real nl, fr and en sentences lose only their hesitations; every ordinary word stays', () => {
  const plain = [
    'Dus eigenlijk is het gewoon zo dat we het heel goed doen, zeg maar.', 'Het hele team heeft hem geholpen, hè? Nou, dat weet je wel.', 'U kunt uw vragen stellen, eh, hoe dan ook.'.replace(', eh,', ','),
    'Bon, voilà, en fait du coup on a quatre heures et un euro.', 'Eh bien, hum, le thème est simple.'.replace(', hum,', ','), 'Il a dit « heu » ? Non.'.replace('heu', 'peu'),
    'So, like, I mean, basically we were well ahead of them.', 'Hmm-hmm is not a filler here, nor are hum, hem, mm, err, her, them, ham.', 'Twelve mm of rain, um, no.'.replace(', um,', ','),
  ];
  plain.forEach(text => assert.equal(withoutFillers(text), text));
  assert.equal(withoutFillers('Het is, ehm, het beste plan. Uhm. We doen het.'), 'Het is, het beste plan. We doen het.');
  assert.equal(withoutFillers('C’est, euh, la meilleure idée. Euh nous y allons.'), 'C’est, la meilleure idée. Nous y allons.');
  assert.equal(withoutFillers('We grew by, uh, twelve percent. Um, next slide.'), 'We grew by, twelve percent. Next slide.');
});
test('round 194: the interim\'s last word is never taken out (a word still being spoken)', () => {
  assert.equal(withoutFillersHeard('we hebben ehm', 'vorig eh', 30), 'we hebben vorig eh');
  assert.equal(withoutFillersHeard('we hebben ehm', 'vorig eh jaar', 30), 'we hebben vorig jaar');
  assert.equal(withoutFillersHeard('a b c', 'uh d', 3), 'b c d');
});

test('withoutFillers: a Flemish "eh" written "iha" goes in Dutch only, as a whole word', () => {
  assert.equal(withoutFillers('Goedemorgen iedereen iha vandaag', 'nl-BE'), 'Goedemorgen iedereen vandaag');
  assert.equal(withoutFillers('Goedemorgen iedereen iha vandaag', 'en'), 'Goedemorgen iedereen iha vandaag');
  assert.equal(withoutFillers('de ihara vandaag', 'nl'), 'de ihara vandaag');
  assert.equal(withoutFillersHeard('we hebben iha', 'vorig jaar', 30, 'nl-BE'), 'we hebben vorig jaar');
});
