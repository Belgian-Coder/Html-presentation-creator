// Unit tests of Record a take (20e-editor-take.js): the joined take (pieces, slide visits and their times) and Retake from a slide.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['takeJoinPlan', 'takeRetakeCut', 'takeIsWhole']);
const first = { id: 'a', ms: 30000, cut: null, cues: [['title', 0, 40], ['title', 1, 5000], ['agenda', 0, 12000], ['numbers', 0, 20000], ['numbers', 2, 25000]] };

test('plan: one whole segment: one piece, one visit per slide (clicks do not add one), times end to end', () => {
  const plan = plain(ctx.takeJoinPlan([first]));
  assert.deepEqual(plan.pieces, [{ id: 'a', to: 30000, start: 0 }]);
  assert.deepEqual(plan.slides.map(visit => [visit.name, visit.start, visit.length]), [['title', 0, 12000], ['agenda', 12000, 8000], ['numbers', 20000, 10000]]);
  assert.equal(plan.total, 30000);
  assert.equal(ctx.takeIsWhole([first]), true);
});

test('retake from a slide: the segment ends where that slide began, later segments go', () => {
  const second = { id: 'b', ms: 9000, cut: null, cues: [['numbers', 0, 30], ['thanks', 0, 6000]] };
  const visit = plain(ctx.takeJoinPlan([first, second])).slides.find(item => item.name === 'agenda');
  assert.deepEqual([visit.segment, visit.at], [0, 12000]);
  const cut = plain(ctx.takeRetakeCut([first, second], visit));
  assert.deepEqual(cut.drop, ['b']);
  assert.equal(cut.keep.length, 1);
  assert.equal(cut.keep[0].cut, 12000);
  assert.equal(first.cut, null, 'the segments given are not changed');
  assert.equal(ctx.takeIsWhole(cut.keep), false);
});

test('plan of a cut take: the cut piece, then the new segment; visits after the cut are left out', () => {
  const cutFirst = Object.assign({}, first, { cut: 12000 });
  const retake = { id: 'c', ms: 20000, cut: null, cues: [['agenda', 0, 25], ['numbers', 0, 9000], ['numbers', 1, 15000]] };
  const plan = plain(ctx.takeJoinPlan([cutFirst, retake]));
  assert.deepEqual(plan.pieces, [{ id: 'a', to: 12000, start: 0 }, { id: 'c', to: 20000, start: 12000 }]);
  assert.deepEqual(plan.slides.map(visit => [visit.name, visit.segment, visit.at, visit.start, visit.length]), [['title', 0, 0, 0, 12000], ['agenda', 1, 0, 12000, 9000], ['numbers', 1, 9000, 21000, 11000]]);
  assert.equal(plan.total, 32000);
});

test('retake from the first slide of a segment: the whole segment goes', () => {
  const second = { id: 'b', ms: 9000, cut: null, cues: [['numbers', 0, 30], ['thanks', 0, 6000]] };
  const visit = plain(ctx.takeJoinPlan([first, second])).slides.find(item => item.name === 'numbers' && item.segment === 1);
  const cut = plain(ctx.takeRetakeCut([first, second], visit));
  assert.deepEqual(cut.keep.map(segment => segment.id), ['a']);
  assert.deepEqual(cut.drop, ['b']);
  assert.equal(plain(ctx.takeRetakeCut([first], { segment: 0, at: 0 })).keep.length, 0);
});

test('plan: an empty or fully cut segment adds nothing; a slide seen twice is two visits', () => {
  const back = { id: 'd', ms: 10000, cut: null, cues: [['a', 0, 0], ['b', 0, 3000], ['a', 0, 6000]] };
  const plan = plain(ctx.takeJoinPlan([{ id: 'x', ms: 0, cues: [] }, back, { id: 'y', ms: 5000, cut: 0, cues: [['z', 0, 0]] }]));
  assert.deepEqual(plan.pieces.map(piece => piece.id), ['d']);
  assert.deepEqual(plan.slides.map(visit => [visit.name, visit.length]), [['a', 3000], ['b', 3000], ['a', 4000]]);
});

test('a take is kept under the deck that opened the tab (deck= in the address), else under the tab\'s own id', () => {
  const { takeDeckOf } = load(['takeDeckOf']);
  assert.equal(takeDeckOf('#?take=1080&format=auto&camera=&deck=my-talk', 'my-talk-copy-x1'), 'my-talk');
  assert.equal(takeDeckOf('#?take=1080', 'own'), 'own');
  assert.equal(takeDeckOf('', 'own'), 'own');
});
