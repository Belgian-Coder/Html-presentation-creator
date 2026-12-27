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

// F19: the demo scene. A stand-in OBS answers when the test lets it.
function linkedObs({ choice = 'Demo app', current = 'Slides', hold = { on: false } } = {}) {
  const demoMode = { on: false, look: { paused: false } }, audienceHold = hold, state = { blank: false, toasts: [], sent: [], pending: [] };
  const socket = { OPEN: 1, readyState: 1, send: text => { if (socket.readyState === 3) return; const { d } = JSON.parse(text); state.sent.push(d.requestData ? d.requestData.sceneName : d.requestType); state.pending.push(d); }, close() {} };
  const setup = {};
  const desk = { spot: '', cues: [], plan: () => ({ items: [] }), check() { obsLink.follow(desk.cues, 0, 0, 0); } };
  const { obsLink } = load(['obsLink'], { obsSetup: setup, demoMode, operatorDesk: desk, WebSocket: function () { return socket; }, audienceHold, isBlank: () => state.blank, DECK_ID: 'x', ui: key => key, presenter: {}, obsSceneAt: (items, pos) => items[pos],
    showToast: text => state.toasts.push(text), localStorage: { getItem: () => (state.chosen !== undefined ? state.chosen : typeof choice === 'function' ? choice() : choice), setItem: (key, value) => { state.chosen = value; } }, clearInterval() {} });
  obsLink.link(4455, '');   // (sets the socket's handlers)
  Object.assign(obsLink, { linked: true, known: new Set(['Slides', 'Demo app', 'Close']), current });
  const demo = (on, extra) => { demoMode.on = on; if (extra) extra(); obsLink.demo(); };
  /** OBS answers the oldest open request. */
  const answer = async (ok = true, responseData = {}) => {
    const d = state.pending.shift();
    await obsLink.receive(socket, { op: 7, d: { requestId: d.requestId, requestStatus: { result: ok }, responseData } });
    await new Promise(done => setImmediate(done));
  };
  const event = sceneName => obsLink.receive(socket, { op: 5, d: { eventType: 'CurrentProgramSceneChanged', eventData: { sceneName } } });
  const scenes = (eventType, eventData) => obsLink.receive(socket, { op: 5, d: { eventType, eventData } });
  /** The connection drops: OBS stays on what it shows. */
  const lose = () => { socket.readyState = 3; socket.onclose({ code: 1006 }); socket.readyState = 1; state.pending.length = 0; state.sent.length = 0; };
  /** Link pressed again, with OBS showing `shows`: OBS answers all that is asked. */
  const relink = async shows => {
    obsLink.link(4455, '');
    const linked = obsLink.receive(socket, { op: 2 }, '');
    while (state.pending.length) await answer(true, state.pending[0].requestType === 'GetSceneList' ? { scenes: ['Slides', 'Demo app', 'Close'].map(sceneName => ({ sceneName })), currentProgramSceneName: shows } : {});
    await linked;
    while (state.pending.length) await answer();
    return state.sent.filter(name => !name.startsWith('Get'));
  };
  return { setup, obsLink, demoMode, audienceHold, state, desk, demo, answer, event, scenes, lose, relink };
}

test('a demo shows the demo scene and gives the scene before back', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer();
  obs.demo(true);   // (the same state again: nothing)
  obs.demo(false); await obs.answer();
  assert.deepEqual(obs.state.sent, ['Demo app', 'Slides']);
});

test('a cue switch still waiting when Hold starts is not sent; the release asks for it', async () => {
  const obs = linkedObs();
  obs.desk.cues = ['Demo app'];
  obs.desk.check();
  obs.desk.cues = ['Close'];
  obs.desk.check();   // (queued: OBS has not answered the first)
  obs.audienceHold.on = true;
  obs.obsLink.hurry();
  await obs.answer();
  assert.deepEqual(obs.state.sent, ['Demo app']);
  obs.audienceHold.on = false;
  obs.desk.check();
  assert.deepEqual(obs.state.sent, ['Demo app', 'Close']);
});

test('a cue scene made in OBS after the cue asked for it is switched to at once', async () => {
  const obs = linkedObs();
  obs.desk.cues = ['New'];
  obs.desk.check();
  await obs.answer(false);
  while (obs.state.pending.length) await obs.answer(true, { currentProgramSceneName: 'Slides' });
  obs.scenes('SceneCreated', { sceneName: 'New' });
  assert.equal(obs.state.sent.filter(name => name === 'New').length, 2);
});

test('a scene a press of Set up OBS is making is not switched to for the cue', async () => {
  const obs = linkedObs();
  obs.desk.cues = ['New'];
  obs.desk.check();
  await obs.answer(false);
  while (obs.state.pending.length) await obs.answer(true, { currentProgramSceneName: 'Slides' });
  obs.setup.busy = true;
  obs.scenes('SceneCreated', { sceneName: 'New' });
  assert.equal(obs.state.sent.filter(name => name === 'New').length, 1);
});

test('pause, Hold and black take the demo scene off, and the demo brings it back', async () => {
  for (const [start, end] of [[o => { o.demoMode.look.paused = true; }, o => { o.demoMode.look.paused = false; }], [o => { o.audienceHold.on = true; }, o => { o.audienceHold.on = false; }], [o => { o.state.blank = true; }, o => { o.state.blank = false; }]]) {
    const obs = linkedObs();
    obs.demo(true); await obs.answer();
    obs.demo(true, () => start(obs)); await obs.answer();
    obs.demo(true, () => end(obs)); await obs.answer();
    obs.demo(false); await obs.answer();
    assert.deepEqual(obs.state.sent, ['Demo app', 'Slides', 'Demo app', 'Slides']);
  }
});

test('a scene picked by hand in OBS stays after the demo', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer();
  await obs.event('Close');
  obs.demo(false);
  assert.deepEqual(obs.state.sent, ['Demo app']);
});

test('off and on before OBS answered: one request at a time, the last one wins', async () => {
  const obs = linkedObs();
  obs.demo(true);
  obs.demo(false);
  obs.demo(true);
  obs.demo(false);
  assert.deepEqual(obs.state.sent, ['Demo app']);
  await obs.event('Demo app');   // (late: what was asked since counts)
  await obs.answer(); await obs.answer();
  assert.deepEqual(obs.state.sent, ['Demo app', 'Slides']);
  assert.equal(obs.obsLink.current, 'Slides');
});

test('an OBS cue that goes during a demo is what comes back', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer();
  obs.obsLink.follow(['Close'], 0, 0, 0);
  obs.demo(false); await obs.answer();
  assert.deepEqual(obs.state.sent, ['Demo app', 'Close']);
});

test('no demo scene chosen changes nothing; a link closed mid-change does not block the next one', async () => {
  const none = linkedObs({ choice: '' });
  none.demo(true); none.demo(false);
  assert.deepEqual(none.state.sent, []);
  const obs = linkedObs();
  obs.demo(true);
  const { socket, known } = obs.obsLink;
  socket.readyState = 3;   // (closed: what is sent goes nowhere)
  obs.obsLink.unlink();
  socket.readyState = 1;
  assert.equal(obs.obsLink.session, null);
  Object.assign(obs.obsLink, { socket, linked: true, known, current: 'Slides' });
  obs.demo(true);
  assert.deepEqual(obs.state.sent, ['Demo app', 'Demo app']);
});

test('a demo scene OBS refuses is named once, and nothing is switched back', async () => {
  const obs = linkedObs();
  obs.demo(true);
  await obs.answer(false); await obs.answer(true, { currentProgramSceneName: 'Slides' });
  obs.demo(false);
  assert.deepEqual(obs.state.toasts, ['obslink.missing']);
  assert.deepEqual(obs.state.sent, ['Demo app', 'GetCurrentProgramScene']);
});

test('Unlink during a demo gives the scene before back, also while an answer is awaited', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer();
  obs.obsLink.unlink();
  assert.deepEqual(obs.state.sent, ['Demo app', 'Slides']);
});

test('a link lost during a demo: linking again still knows the scene to come back to', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer();
  obs.lose();
  assert.deepEqual(await obs.relink('Demo app'), []);
  obs.demo(false);
  assert.deepEqual(obs.state.sent.filter(name => !name.startsWith('Get')), ['Slides']);
});

test('a scene picked by hand during a demo stays through Hold and after it', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer();
  await obs.event('Close');
  obs.demo(true, () => { obs.audienceHold.on = true; });
  obs.demo(true, () => { obs.audienceHold.on = false; });
  obs.demo(false);
  assert.deepEqual(obs.state.sent, ['Demo app']);
});

test('a demo scene chosen during a demo counts from the next one', async () => {
  let choice = '';
  const obs = linkedObs({ choice: () => choice });
  obs.demo(true);
  choice = 'Demo app';
  obs.demo(true);
  assert.deepEqual(obs.state.sent, []);
  obs.demo(false);
  obs.demo(true);
  assert.deepEqual(obs.state.sent, ['Demo app']);
});

test('a refused demo scene leaves OBS cues working', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer(false); await obs.answer(true, { currentProgramSceneName: 'Slides' });
  obs.obsLink.follow(['Close'], 0, 0, 0);
  assert.deepEqual(obs.state.sent, ['Demo app', 'GetCurrentProgramScene', 'Close']);
});

test('the shared screen going while OBS has not answered asks the scene before at once', () => {
  const obs = linkedObs();
  obs.demo(true);
  obs.demo(false);
  obs.obsLink.hurry();
  assert.deepEqual(obs.state.sent, ['Demo app', 'Slides']);
});

test('linked again after a lost link: a demo that ended or is paused meanwhile does not stay on the demo scene', async () => {
  for (const ended of [true, false]) {
    const obs = linkedObs();
    obs.demo(true); await obs.answer();
    obs.lose();
    if (ended) obs.demoMode.on = false; else obs.demoMode.look.paused = true;
    assert.deepEqual(await obs.relink('Demo app'), ['Slides']);
  }
});

test('linked again during a demo: the cue of the place does not take the demo scene off', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer();
  obs.lose();
  obs.desk.cues = ['Close'];
  assert.deepEqual(await obs.relink('Demo app'), []);
  obs.demo(false);
  assert.deepEqual(obs.state.sent.filter(name => !name.startsWith('Get')), ['Close']);
});

test('linked again with another demo scene chosen: this demo keeps its scene and the way back', async () => {
  for (const choice of ['', 'Close']) {
    let chosen = 'Demo app';
    const obs = linkedObs({ choice: () => chosen });
    obs.demo(true); await obs.answer();
    obs.lose();
    chosen = choice;
    assert.deepEqual(await obs.relink('Demo app'), []);
    obs.demo(false);
    assert.deepEqual(obs.state.sent.filter(name => !name.startsWith('Get')), ['Slides']);
  }
});

test('after Unlink a later Link leaves a scene picked by hand alone', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer();
  obs.obsLink.unlink();
  obs.demoMode.on = false;
  obs.state.pending.length = 0;
  obs.state.sent.length = 0;
  assert.deepEqual(await obs.relink('Demo app'), []);
});

test('a cue that goes while a scene picked by hand shows during a demo switches OBS', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer();
  await obs.event('Close');
  obs.obsLink.follow(['Slides'], 0, 0, 0);
  assert.deepEqual(obs.state.sent, ['Demo app', 'Slides']);
});

test('OBS already on the demo scene by its cue: Pause goes back to the scene before it', async () => {
  const obs = linkedObs();
  obs.obsLink.follow(['Demo app'], 0, 0, 0); await obs.answer();
  obs.demo(true); await obs.answer();
  obs.demo(true, () => { obs.demoMode.look.paused = true; });
  assert.deepEqual(obs.state.sent, ['Demo app', 'Demo app', 'Slides']);
});

test('a demo scene that was on before the link: no way back is known, and a message says so', async () => {
  const obs = linkedObs({ current: 'Demo app' });
  obs.demo(true); await obs.answer();
  assert.deepEqual(obs.state.toasts, ['obslink.noBack']);
});

test('linked again during a demo: a scene picked by hand before it stays the way back', async () => {
  const obs = linkedObs();
  obs.desk.cues = ['Slides'];
  obs.obsLink.follow(['Slides'], 0, 0, 0);
  obs.state.pending.length = 0; obs.obsLink.sending = false; obs.state.sent.length = 0;
  await obs.event('Close');
  obs.demo(true); await obs.answer();
  obs.lose();
  assert.deepEqual(await obs.relink('Demo app'), []);
  obs.demo(false);
  assert.deepEqual(obs.state.sent.filter(name => !name.startsWith('Get')), ['Close']);
});

test('a cue scene OBS lacks never becomes the way back from the demo scene', async () => {
  const obs = linkedObs();
  obs.obsLink.follow(['Demo app'], 0, 0, 0); await obs.answer();
  obs.obsLink.follow(['Typo'], 0, 0, 0); await obs.answer(false); await obs.answer(true, { currentProgramSceneName: 'Demo app' });
  obs.state.sent.length = 0;
  obs.demo(true); await obs.answer();
  obs.demo(true, () => { obs.audienceHold.on = true; });
  assert.deepEqual(obs.state.sent, ['Demo app', 'Slides']);
});

test('a scene made in OBS after the link can be the way back', async () => {
  const obs = linkedObs();
  await obs.event('New');
  obs.demo(true); await obs.answer();
  obs.demo(false);
  assert.deepEqual(obs.state.sent, ['Demo app', 'New']);
});

test('a scene renamed in OBS stays the way back, and the demo scene keeps its choice', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer();
  await obs.scenes('SceneNameChanged', { oldSceneName: 'Slides', sceneName: 'Deck' });
  await obs.scenes('SceneNameChanged', { oldSceneName: 'Demo app', sceneName: 'App' });
  obs.demo(false); await obs.answer();
  assert.deepEqual(obs.state.sent, ['Demo app', 'Deck']);
  assert.equal(obs.state.chosen, 'App');
  obs.demo(true);
  assert.equal(obs.state.sent.at(-1), 'App');
});

test('a group is not a scene, a removed scene is gone, and the window is drawn again', async () => {
  const obs = linkedObs();
  let drawn = 0;
  obs.obsLink.show = () => drawn++;
  await obs.scenes('SceneCreated', { sceneName: 'Group', isGroup: true });
  await obs.scenes('SceneNameChanged', { oldSceneName: 'Group', sceneName: 'Group 2' });
  assert.equal(obs.obsLink.known.has('Group') || obs.obsLink.known.has('Group 2'), false);
  assert.equal(drawn, 0);
  await obs.scenes('SceneCreated', { sceneName: 'New', isGroup: false });
  assert.equal(obs.obsLink.known.has('New'), true);
  assert.ok(drawn > 0);
  await obs.scenes('SceneRemoved', { sceneName: 'Close', isGroup: false });
  assert.equal(obs.obsLink.known.has('Close'), false);
});

test('the way-back scene removed during a demo: the scene before takes its place, else it is said at once', async () => {
  const obs = linkedObs();
  obs.demo(true);
  await obs.answer();
  assert.equal(obs.obsLink.session.back, 'Slides');
  obs.obsLink.prior = 'Close';
  await obs.scenes('SceneRemoved', { sceneName: 'Slides' });
  assert.equal(obs.obsLink.session.back, 'Close');
  obs.obsLink.prior = '';
  await obs.scenes('SceneRemoved', { sceneName: 'Close' });
  assert.ok(obs.state.toasts.includes('obslink.noBack'));
});

test('a scene removed while its switch waits: OBS is never asked for a scene with no name', async () => {
  const obs = linkedObs();
  obs.demo(true);
  await obs.scenes('SceneRemoved', { sceneName: 'Demo app' });
  obs.obsLink.hurry();
  await obs.answer(false);
  assert.deepEqual(obs.state.sent, ['Demo app', 'GetCurrentProgramScene']);
  await obs.answer(true, { currentProgramSceneName: 'Slides' });
  assert.equal(obs.obsLink.current, 'Slides');
});

test('the way-back scene removed while a scene picked by hand shows: no warning', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer();
  await obs.event('Close');
  obs.obsLink.prior = '';
  await obs.scenes('SceneRemoved', { sceneName: 'Slides' });
  assert.ok(!obs.state.toasts.includes('obslink.noBack'));
});

test('a scene renamed while its switch waits: the new name is asked for, without a message about the old one', async () => {
  const obs = linkedObs();
  obs.demo(true);
  await obs.scenes('SceneNameChanged', { oldSceneName: 'Demo app', sceneName: 'App' });
  await obs.answer(false);
  assert.deepEqual(obs.state.sent, ['Demo app', 'App']);
  assert.deepEqual(obs.state.toasts, []);
});

// B120: the audience sees Hold, so OBS keeps its scene until the release (the real audienceHold.set does it).
test('a slide changed on Hold does not switch OBS; the release switches to its scene', async () => {
  let obs, spot = 0;
  const { audienceHold } = load(['audienceHold'], { sync: { isAudience: false }, presenter: { panel: {} }, sendToPeer() {}, sendSnapshot() {}, logPresenterEvent() {}, peerWindow: () => ({}), showToast() {},
    operatorDesk: { set spot(value) { obs.desk.spot = value; } }, updatePresenterView: () => obs.desk.check() });
  audienceHold.render = () => {};
  obs = linkedObs({ choice: '', hold: audienceHold });
  obs.desk.check = () => { if (obs.desk.spot === spot) return; obs.desk.spot = spot; obs.obsLink.follow(['Slides', 'Close'], spot, 0, 0); };   // (as operatorDesk: only a new place is looked at)
  obs.desk.check();
  obs.state.pending.length = 0; obs.obsLink.sending = false; obs.state.sent.length = 0;
  audienceHold.set(true);
  spot = 1;
  obs.desk.check();
  assert.deepEqual(obs.state.sent, []);
  audienceHold.set(false);
  assert.deepEqual(obs.state.sent, ['Close']);
});

test('a demo scene removed during a demo is not asked for on Pause and resume, and is used again when made again', async () => {
  const obs = linkedObs();
  obs.demo(true); await obs.answer();
  await obs.scenes('SceneRemoved', { sceneName: 'Demo app' });
  obs.state.sent.length = 0;
  obs.demo(true, () => { obs.demoMode.look.paused = true; });
  obs.demo(true, () => { obs.demoMode.look.paused = false; });
  assert.deepEqual(obs.state.sent, []);
  await obs.scenes('SceneCreated', { sceneName: 'Demo app' });
  obs.demo(true, () => { obs.demoMode.look.paused = true; });
  obs.demo(true, () => { obs.demoMode.look.paused = false; });
  assert.deepEqual(obs.state.sent, ['Demo app']);
});

test('a cue scene renamed and made again is switched to', async () => {
  const obs = linkedObs({ current: 'Slides' });
  obs.desk.cues = ['Close'];
  obs.desk.check(); await obs.answer();
  await obs.scenes('SceneNameChanged', { oldSceneName: 'Close', sceneName: 'Close old' });
  obs.state.sent.length = 0;
  await obs.scenes('SceneCreated', { sceneName: 'Close' });   // (at once, without a step in the talk)
  assert.deepEqual(obs.state.sent, ['Close']);
});

test('B130: a link lost during Set up OBS still shows the line about it', () => {
  const obsSetup = { busy: true, note: '', cameras: null, camera: () => '' };
  const { obsLink } = load(['obsLink'], { obsSetup, navigator: { platform: 'Win32' }, DECK_ID: 'x' });
  const found = {};
  const part = { querySelector: selector => (found[selector] = found[selector] || { dataset: {} }) };
  Object.assign(obsLink, { linked: false });
  obsSetup.note = 'obslink.setup.lost';
  obsLink.showSetUp(part);
  assert.equal(part.hidden, false);
  assert.equal(found['.obslink-setup-state'].textContent, 'obslink.setup.lost');
  assert.equal(found['.obslink-setup-run'].disabled, true);
  obsSetup.note = '';
  obsSetup.busy = false;
  obsLink.showSetUp(part);
  assert.equal(part.hidden, true);
});
