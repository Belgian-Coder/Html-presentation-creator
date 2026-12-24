// F3: the OBS link's login and which scene a place in the talk asks for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { load } from './helpers.mjs';

const { obsAuth, obsSceneAt } = load(['obsAuth', 'obsSceneAt'], { crypto: webcrypto, TextEncoder, btoa });
const sha = text => createHash('sha256').update(text).digest('base64');

test('the login is the protocol\'s two SHA-256 steps', async () => {
  assert.equal(await obsAuth('pass word', 'salt', 'challenge'), sha(sha('pass wordsalt') + 'challenge'));
});

test('the last OBS cue gone by wins; a backup slide\'s own cue shows while it does', () => {
  const item = (text, goAt, extra) => ({ cue: { obs: true, text }, goAt, solo: false, index: goAt, step: 0, ...extra });
  const items = [item('Wide', 0), { cue: { obs: false, text: 'Music' }, goAt: 1 }, item('Close', 2), item('Demo', -1, { solo: true, index: 9 })];
  assert.equal(obsSceneAt(items, 1, 1, 0), 'Wide');
  assert.equal(obsSceneAt(items, 5, 5, 0), 'Close');
  assert.equal(obsSceneAt(items, 0, 0, 0), 'Wide');   // (back again)
  assert.equal(obsSceneAt(items, 2, 9, 0), 'Demo');
  assert.equal(obsSceneAt([], 3, 3, 0), '');
});
