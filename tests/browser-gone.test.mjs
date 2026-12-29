import test from 'node:test';
import assert from 'node:assert/strict';
import { flowRunner } from './flow_runner.mjs';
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

test('a crash stays the reported reason when detach and socket close follow', async () => {
  const socket = { send() {} };
  const link = browser.connect(socket);
  link.watch('T', 'S');
  socket.onmessage({ data: JSON.stringify({ method: 'Target.targetCrashed', params: { targetId: 'T' } }) });
  socket.onmessage({ data: JSON.stringify({ method: 'Target.detachedFromTarget', params: { sessionId: 'S' } }) });
  socket.onclose();
  assert.equal(link.gone, 'the page crashed');
  assert.equal((await link.send('Runtime.evaluate', {}, 'S')).error.message, 'the page crashed');
});

test('A disconnect during browser reset fails the named step and retires its worker', async () => {
  const socket = { send() { socket.onclose(); } };
  const link = browser.connect(socket);
  link.watch('T', 'S');
  const runner = flowRunner({ label: 'ui_flows', problems: [], errors: [], browser: link.call });
  const lap = await runner.runOne({ name: 'save', body: async () => {} });
  assert.equal(lap.ok, false);
  assert.equal(lap.browserGone, true);
  assert.deepEqual(lap.problems, ['save: the browser closed the connection']);
});
