// Unit test of the local AI model helpers (17-editor-ai-local.js): the provider choice, the kinds of picked files, the model info shape, the GPU to CPU fallback decision.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until } from './helpers.mjs';

const ctx = load(['aiProviderChoice', 'aiLocalFileKind', 'aiLocalMissing', 'aiLocalModelName', 'aiShouldFallBackToCpu', 'aiLocalTokens', 'aiModelInfoOf', 'aiLocalBytes', 'aiLocalTooLong', 'aiStopped'], { atob });

test('the provider is the built-in model unless the local one was chosen', () => {
  assert.equal(ctx.aiProviderChoice('local'), 'local');
  for (const stored of ['', 'builtin', 'x', null, undefined]) assert.equal(ctx.aiProviderChoice(stored), 'builtin');
});

test('a picked file is a model, the runtime pack or nothing, by its name', () => {
  assert.equal(ctx.aiLocalFileKind('gemma-4-E2B-it-Q4_0.gguf'), 'model');
  assert.equal(ctx.aiLocalFileKind('MODEL.GGUF'), 'model');
  assert.equal(ctx.aiLocalFileKind('local-ai-runtime.js'), 'runtime');
  assert.equal(ctx.aiLocalFileKind('notes.txt'), '');
  assert.equal(ctx.aiLocalFileKind(undefined), '');
});

test('what is missing is listed runtime first', () => {
  assert.deepEqual(plain(ctx.aiLocalMissing({})), ['runtime', 'model']);
  assert.deepEqual(plain(ctx.aiLocalMissing({ runtime: {} })), ['model']);
  assert.deepEqual(plain(ctx.aiLocalMissing({ runtime: {}, model: {} })), []);
  assert.deepEqual(plain(ctx.aiLocalMissing(null)), ['runtime', 'model']);
});

test('the model name is the metadata name, else the file name without .gguf', () => {
  assert.equal(ctx.aiLocalModelName('Gemma 4 E2B', 'x.gguf'), 'Gemma 4 E2B');
  assert.equal(ctx.aiLocalModelName('', 'gemma-4-E2B-it-Q4_0.gguf'), 'gemma-4-E2B-it-Q4_0');
  assert.equal(ctx.aiLocalModelName(undefined, undefined), '');
});

test('only a GPU run that was not stopped, and failed in the device or its memory, falls back to the CPU', () => {
  assert.equal(ctx.aiShouldFallBackToCpu(new Error('device lost'), 'gpu'), true);
  assert.equal(ctx.aiShouldFallBackToCpu(new Error('Failed to allocate buffer: out of memory'), 'gpu'), true);
  assert.equal(ctx.aiShouldFallBackToCpu({ name: 'AbortError' }, 'gpu'), false);
  assert.equal(ctx.aiShouldFallBackToCpu(new Error('the request exceeds the available context size'), 'gpu'), false);
  assert.equal(ctx.aiShouldFallBackToCpu(new Error('grammar: failed to parse the schema'), 'gpu'), false);
  assert.equal(ctx.aiShouldFallBackToCpu(new Error('x'), 'gpu'), false);
  assert.equal(ctx.aiShouldFallBackToCpu(new Error('device lost'), 'cpu'), false);
  assert.equal(ctx.aiShouldFallBackToCpu(new Error('device lost'), null), false);
});

test('a prompt longer than the model reads is caught before loading', () => {
  const big = load(['aiLocalTokens', 'aiLocalTooLong']);
  assert.equal(big.aiLocalTooLong([{ content: 'a'.repeat(350) }, { content: 'b'.repeat(350) }], 199), true);
  assert.equal(big.aiLocalTooLong([{ content: 'a'.repeat(350) }], 100), false);
  assert.equal(big.aiLocalTooLong(undefined, 1), false);
});

test('the model info always has the shared shape', () => {
  assert.deepEqual(plain(ctx.aiModelInfoOf({ provider: 'builtin', name: 'Gemini Nano (Chrome)', state: 'ready' })),
    { provider: 'builtin', name: 'Gemini Nano (Chrome)', device: null, state: 'ready', progress: null, reason: null });
  assert.deepEqual(plain(ctx.aiModelInfoOf({ provider: 'local', name: 'm', device: 'gpu', state: 'warming', progress: 2, reason: 'r' })),
    { provider: 'local', name: 'm', device: 'gpu', state: 'warming', progress: 1, reason: 'r' });
  const odd = plain(ctx.aiModelInfoOf({ provider: 'other', device: 'tpu', state: 'sleeping', progress: NaN }));
  assert.deepEqual(odd, { provider: null, name: '', device: null, state: 'unavailable', progress: null, reason: null });
  assert.deepEqual(plain(ctx.aiModelInfoOf(undefined)).state, 'unavailable');
});

test('tokens are guessed from the letters and base64 gives bytes', () => {
  assert.equal(ctx.aiLocalTokens('a'.repeat(35)), 10);
  assert.equal(ctx.aiLocalTokens(''), 0);
  assert.deepEqual(Array.from(ctx.aiLocalBytes('AQID')), [1, 2, 3]);
});

/** A localAI with stubs for the browser: a runtime whose model takes `ms` to load and counts its exits. */
function engine({ ms = 20 } = {}) {
  const log = { exits: 0, loads: [] };
  class Wllama {
    constructor() { this.id = log.loads.length; }
    async loadModel(files) { log.loads.push(files[0].name); await new Promise(resolve => setTimeout(resolve, ms)); }
    exit() { log.exits++; return Promise.resolve(); }
    getLoadedContextInfo() { return { metadata: {} }; }
  }
  const stubs = { atob, setTimeout, Promise, console: { info() {}, error() {} }, performance: { now: () => Date.now() }, escapeHtml: String, showToast() {}, runSafely: (name, fn) => fn(),
    ui: key => key, onDeviceAI: { changed() {}, usingLocal: () => true }, openIdb: () => Promise.resolve({}), idbRun: () => Promise.resolve(undefined),
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob: class { constructor(parts) { this.parts = parts; } }, File: class { constructor(parts, name) { this.name = name; } },
    navigator: {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, DOMException, AbortController };
  const context = load(['AI_LOCAL', 'aiLocalFileKind', 'aiLocalMissing', 'aiLocalModelName', 'aiShouldFallBackToCpu', 'aiLocalTokens', 'aiLocalTooLong', 'aiModelInfoOf', 'aiLocalBytes', 'aiStopped', 'aiLocalSetting', 'aiLocalSave', 'localAI'], stubs);
  context.self = context;
  context.LocalAiRuntime = { Wllama, wasmBase64: 'AQID' };
  const ai = context.localAI;
  ai.files = { runtime: { blob: {}, name: 'local-ai-runtime.js' }, model: { blob: {}, name: 'a.gguf', size: 1 } };
  ai.restoring = Promise.resolve();
  return { ai, log, context };
}

test('Stop returns immediately but the next completion waits for the single slot to drain', async () => {
  const { ai } = engine(), stop = new AbortController(), order = [];
  const gate = Promise.withResolvers(), started = Promise.withResolvers();
  ai.ensure = async () => ({});
  ai.answer = async (_, { id }) => {
    order.push(id);
    if (id === 1) { started.resolve(); await gate.promise; order.push('drained'); throw new DOMException('Stopped', 'AbortError'); }
    return 'ok';
  };
  const first = ai.complete({ id: 1, messages: [], signal: stop.signal });
  await started.promise;
  stop.abort();
  await assert.rejects(first, { name: 'AbortError' });
  const second = ai.complete({ id: 2, messages: [] });
  await new Promise(resolve => setImmediate(resolve));
  gate.resolve();
  assert.equal(await second, 'ok');
  assert.deepEqual(order, [1, 'drained', 2]);
});

test('changing guides waits until the previous warm-up leaves the same slot', async () => {
  const { ai } = engine(), order = [], gate = Promise.withResolvers(), started = Promise.withResolvers();
  ai.ensure = async () => ({});
  ai.restoreGuide = async () => false;
  ai.keepGuide = async () => {};
  ai.answer = async (_, { messages }) => {
    const guide = messages[0].content;
    order.push(guide);
    if (guide === 'first') { started.resolve(); await gate.promise; order.push('drained'); }
  };
  ai.warm('first');
  await started.promise;
  ai.warm('next');
  await new Promise(resolve => setImmediate(resolve));
  gate.resolve();
  await ai.warmJob;
  assert.deepEqual(order, ['first', 'drained', 'next']);
});

test('Forget during a load lets that load\'s model go and shows no false error', async () => {
  const { ai, log } = engine();
  const loading = ai.ensure();
  loading.catch(() => {});
  await new Promise(resolve => setTimeout(resolve, 5));
  await ai.forget();
  await assert.rejects(loading, error => error.name === 'AbortError');
  assert.equal(log.exits, 1, 'the stale model is freed');
  assert.equal(ai.wllama, null);
  assert.equal(ai.lastError, '');
});

test('a new pick during a load is loaded under its own name, once the old one has ended', async () => {
  const { ai, log } = engine();
  const first = ai.ensure();
  first.catch(() => {});
  await new Promise(resolve => setTimeout(resolve, 5));
  ai.files.model = { blob: {}, name: 'b.gguf', size: 1 };
  ai.unload();
  const second = await ai.ensure();
  assert.ok(second);
  assert.deepEqual(Array.from(log.loads), ['a.gguf', 'b.gguf']);
  assert.equal(ai.modelName, 'b');
  assert.equal(log.exits, 1);
});

test('a prompt error is no GPU failure: the model stays and the CPU is not forced', async () => {
  const { ai, log } = engine();
  await ai.ensure();
  ai.device = 'gpu';
  ai.answer = async () => { throw new Error('the request exceeds the available context size'); };
  await assert.rejects(ai.completeNow({ messages: [{ role: 'user', content: 'x' }] }), /context/);
  assert.equal(ai.cpuForced, false);
  assert.equal(log.exits, 0);
  assert.ok(ai.wllama);
});

test('the CPU is forced only once the CPU retry works', async () => {
  const { ai } = engine();
  await ai.ensure();
  ai.device = 'gpu';
  let tries = 0;
  ai.answer = async () => { tries++; if (tries === 1) throw new Error('WebGPU device lost'); return 'ok'; };
  assert.equal(await ai.completeNow({ messages: [{ role: 'user', content: 'x' }] }), 'ok');
  assert.equal(ai.cpuForced, true);
  ai.cpuForced = false; tries = 0; ai.device = 'gpu';
  ai.answer = async () => { tries++; throw new Error('WebGPU device lost'); };
  await assert.rejects(ai.completeNow({ messages: [{ role: 'user', content: 'x' }] }), /device lost/);
  assert.equal(ai.cpuForced, false);
});

test('a request longer than the model reads says "too much text" without loading anything', async () => {
  const { ai, log } = engine();
  await assert.rejects(ai.completeNow({ messages: [{ role: 'user', content: 'a'.repeat(40000) }] }), error => error.name === 'QuotaExceededError');
  assert.equal(log.loads.length, 0);
});

test('a file that cannot be stored is used for now and reported as unsaved; the old runtime script is let go', async () => {
  const { ai, context } = engine();
  ai.db = () => Promise.resolve({});
  context.idbRun = () => Promise.reject(new Error('quota'));
  const result = await ai.choose([{ name: 'local-ai-runtime.js', size: 3 }, { name: 'x.txt', size: 1 }]);
  assert.deepEqual(Array.from(result.kept), ['runtime']);
  assert.deepEqual(Array.from(result.unsaved), ['local-ai-runtime.js']);
  assert.deepEqual(Array.from(result.ignored), ['x.txt']);
  assert.equal(context.LocalAiRuntime, undefined);
  assert.equal(ai.saving, false);
});

test('round 233: a failed load does not block later requests; retry clears the reason and the next request loads again', async () => {
  const { ai, log, context } = engine();
  context.LocalAiRuntime.Wllama.prototype.loadModel = async function () { throw new Error('out of memory'); };
  await assert.rejects(ai.ensure(), /localLoadFailed/);
  assert.equal(ai.status, 'unavailable');
  ai.retry();
  assert.equal(ai.lastError, '');
  assert.notEqual(ai.status, 'unavailable');
  context.LocalAiRuntime.Wllama.prototype.loadModel = async function (files) { log.loads.push(files[0].name); };
  assert.ok(await ai.ensure(), 'loaded on the next try');
});

test('round 233: an unload during the warm-up stops it; its late progress does not show "warming" again', async () => {
  const { ai } = engine();
  let late = null, seen = null;
  ai.answer = (wllama, request) => new Promise((resolve, reject) => { late = request.onProgress; seen = request.signal; request.signal.addEventListener('abort', () => reject(new DOMException('Stopped', 'AbortError'))); });
  ai.warm('guide');
  await until(() => late && seen);
  assert.ok(late && seen, 'the warm-up asks the model with a signal');
  ai.setCpuOnly(true);   // (unloads the model)
  assert.ok(seen.aborted, 'unload calls the warm-up off');
  assert.notEqual(ai.status, 'warming');
  late(0.5);
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.notEqual(ai.status, 'warming');
  assert.equal(ai.warmingNow, false);
});
