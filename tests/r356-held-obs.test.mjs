// Set up OBS during a hold: the OBS window still takes its two words, or its corner marks stay on the picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

test('a held OBS window takes setup and marks, and nothing else of obs', () => {
  const { ignoresPeerMessage } = load(['ignoresPeerMessage'], { sync: { isAudience: true, waitingForSnapshot: false }, audienceIsHeld: () => true });
  assert.equal(ignoresPeerMessage('obs', { cmd: 'setup' }), false);
  assert.equal(ignoresPeerMessage('obs', { cmd: 'marks' }), false);
  assert.equal(ignoresPeerMessage('obs', { cmd: 'end' }), true);
  assert.equal(ignoresPeerMessage('go', {}), true);
});
