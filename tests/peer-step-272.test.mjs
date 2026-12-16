// Round 272 final fixes: a click that comes from the other window stops Listen to this slide (G1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** followPeerStep with stubs; `calls` counts what it did. */
const run = (step, payload) => {
  const calls = { stop: 0 };
  const scene = { dataset: { name: 'a' } };
  const c = load(['followPeerStep'], {
    state: { step }, revealStepsBehaviour: { quiet: false }, showRevealSteps() {}, selfRunning: { schedule() {} }, slideSettle: { moved() {} },
    readAloud: { onStep() { calls.stop++; } },
  });
  c.followPeerStep(scene, payload);
  return calls.stop;
};

test('G1: a click from the other window stops Listen', () => assert.equal(run(0, { slideName: 'a', step: 1 }), 1));
test('G1: the same click again, a quiet resync and another slide leave it alone', () => {
  assert.equal(run(1, { slideName: 'a', step: 1 }), 0);
  assert.equal(run(0, { slideName: 'a', step: 2, quiet: true }), 0);
  assert.equal(run(0, { slideName: 'b', step: 1 }), 0);
});
