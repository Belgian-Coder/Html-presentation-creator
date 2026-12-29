import test from 'node:test';
import assert from 'node:assert/strict';
import * as browser from '../.claude/skills/animated-presentation/scripts/browser.mjs';

for (const [why, lose] of [
  ['the page crashed', socket => socket.onmessage({ data: JSON.stringify({ method: 'Target.targetCrashed', params: { targetId: 'T' } }) })],
  ['the page closed', socket => socket.onmessage({ data: JSON.stringify({ method: 'Target.detachedFromTarget', params: { sessionId: 'S' } }) })],
  ['the browser closed the connection', socket => socket.onclose()],
]) test('a waiting and a later call end with an error when ' + why, async () => {
  const sent = [], socket = { send: text => sent.push(text) };
  const link = browser.connect(socket);
  link.watch('T', 'S');
  const waiting = link.send('Runtime.evaluate', {}, 'S');
  lose(socket);
  assert.equal((await waiting).error.message, why);
  assert.equal((await link.send('Runtime.evaluate', {}, 'S')).error.message, why);
  assert.equal(sent.length, 1);
});
