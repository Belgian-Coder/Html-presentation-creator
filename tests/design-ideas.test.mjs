// Unit tests of the Design ideas rules (17-editor-design-ideas): the number a big number shows (designNumberOf), the shape of a
// slide's words (designShapeOf) and the ranking of the layouts for it (rankDesignIdeas).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { designNumberOf, designShapeOf, rankDesignIdeas } = load(['DESIGN_HINT_WORDS', 'designNumberOf', 'designShapeOf', 'rankDesignIdeas']);

/** The layouts as the editor measures them (room for points, a list that takes more). */
const LAYOUTS = [
  { name: 'template-cards', family: 'cards', slots: 3, extendable: false },
  { name: 'template-process', family: 'steps', slots: 4, extendable: true },
  { name: 'template-stats', family: 'numbers', slots: 3, extendable: false },
  { name: 'template-big-number', family: 'bigNumber', slots: 1, extendable: false },
  { name: 'template-image', family: 'picture', slots: 3, extendable: true },
  { name: 'template-title-bullets', family: 'list', slots: 3, extendable: true },
  { name: 'template-checklist', family: 'checklist', slots: 5, extendable: true },
  { name: 'template-pyramid', family: 'pyramid', slots: 5, extendable: true },
  { name: 'template-title', family: 'cover', slots: 1, extendable: false },
];
const families = (slide, limit) => plain(rankDesignIdeas(designShapeOf(slide), LAYOUTS, limit)).map(idea => idea.family);

test('designNumberOf: percentages, money, decimals and thousands in English, Dutch and French', () => {
  assert.deepEqual(plain(designNumberOf('87% of users stay')), { value: 87, decimals: 0, unit: '%', text: '87%' });
  assert.deepEqual(plain(designNumberOf('Omzet steeg met 3,5 %')), { value: 3.5, decimals: 1, unit: '%', text: '3,5 %' });
  assert.deepEqual(plain(designNumberOf('Budget €1,200 a month')), { value: 1200, decimals: 0, unit: '€', text: '€1,200' });
  assert.deepEqual(plain(designNumberOf('1.250.000 bezoekers')), { value: 1250000, decimals: 0, unit: '', text: '1.250.000' });
  assert.equal(designNumberOf('Uptime 99.95').value, 99.95);
});

test('designNumberOf: a year, a quarter or a number glued to letters is no figure', () => {
  assert.equal(designNumberOf('Launch in 2026'), null);
  assert.equal(designNumberOf('Q1 and Q2'), null);
  assert.equal(designNumberOf('3x faster'), null);
  assert.equal(designNumberOf('No numbers here'), null);
  assert.equal(designNumberOf('In 2026 we reached 40%').value, 40);
});

test('designShapeOf: counts points, parts and words, finds numbers and hint words', () => {
  const shape = plain(designShapeOf({ heading: 'How it works', points: [['Sign up', 'in one minute'], ['Pick a plan'], ['Start']], pictures: 1, clicks: true, current: 'list' }));
  assert.equal(shape.points, 3);
  assert.equal(shape.parts, 2);
  assert.equal(shape.longest, 5);
  assert.equal(shape.words, 3 + 5 + 3 + 1);
  assert.equal(shape.pictures, 1);
  assert.equal(shape.sequence, true);   // ("how")
  assert.equal(shape.numbers, 0);
  assert.equal(shape.current, 'list');
  assert.equal(designShapeOf({ heading: 'Étapes du projet', points: [] }).sequence, true);   // (French, with an accent)
  assert.equal(designShapeOf({ heading: 'Klaar voor de start?', points: [['a'], ['b']] }).tasks, true);
});

test('rankDesignIdeas: three short points get cards first, never the layout the slide has, one idea per family', () => {
  const list = families({ heading: 'Why teams choose us', points: [['Fast setup'], ['Fair price'], ['Friendly support']], current: 'list' });
  assert.equal(list[0], 'cards');
  assert.ok(!list.includes('list'));
  assert.equal(new Set(list).size, list.length);
  assert.ok(list.length >= 3 && list.length <= 6, list.join());
});

test('rankDesignIdeas: numbers in every point lead to Numbers; one number to One big number', () => {
  assert.equal(families({ heading: 'This year', points: [['42 new clients'], ['98.5% uptime'], ['3 offices']] })[0], 'numbers');
  assert.equal(families({ heading: 'Customer satisfaction', points: [['87% rate us 4 or 5 stars']] })[0], 'bigNumber');
  assert.ok(!families({ heading: 'This year', points: [['42 new clients'], ['Happy staff'], ['3 offices']] }).includes('numbers'));   // (a point without a number: no Numbers)
});

test('rankDesignIdeas: a picture leads to Picture and text; step words to Steps; a heading alone to a title slide', () => {
  assert.equal(families({ heading: 'Our new office', points: [['Opened in May'], ['Room for 80 people']], pictures: 1 })[0], 'picture');
  assert.equal(families({ heading: 'How it works', points: [['Sign up'], ['Pick a plan'], ['Invite the team'], ['Start']] })[0], 'steps');
  assert.deepEqual(families({ heading: 'Thank you', points: [] }), ['cover']);
});

test('rankDesignIdeas: points that need more room than a layout has are not offered there; long points get a list', () => {
  const five = families({ heading: 'Agenda', points: [['One'], ['Two'], ['Three'], ['Four'], ['Five']], current: 'list' });
  assert.ok(!five.includes('cards'));   // (three cards: two points would go to the notes)
  const long = 'This point is a long sentence of more than twelve words that would crowd a small card';
  assert.equal(families({ heading: 'Notes', points: [[long], [long], [long]], current: 'steps' })[0], 'list');
  assert.equal(families({ heading: 'x', points: [] , current: 'cover' }).length, 0);
  assert.equal(families({ heading: 'Why', points: [['a'], ['b'], ['c']] }, 2).length, 2);   // (the limit)
});

test('rankDesignIdeas: a slide with counting numbers or a title slide gets none; a chart or a picture never becomes a title slide', () => {
  assert.deepEqual(families({ heading: 'The numbers', points: [['clients'], ['uptime']], counted: 2 }), []);
  assert.deepEqual(families({ heading: 'Welcome', points: [['A talk about us']], current: 'cover' }), []);
  assert.ok(!families({ heading: 'Sales', points: [], media: 1 }).includes('cover'));
  assert.ok(!families({ heading: 'Our office', points: [['Opened in May']], pictures: 1 }).includes('cover'));
});
