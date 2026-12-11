// Unit test of the local AI model helpers (17-editor-ai-local.js): the provider choice, the kinds of picked files, the model info shape, the GPU to CPU fallback decision.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['aiProviderChoice', 'aiLocalFileKind', 'aiLocalMissing', 'aiLocalModelName', 'aiShouldFallBackToCpu', 'aiLocalTokens', 'aiModelInfoOf', 'aiLocalBytes'], { atob });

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

test('only a GPU run that was not stopped falls back to the CPU', () => {
  assert.equal(ctx.aiShouldFallBackToCpu(new Error('device lost'), 'gpu'), true);
  assert.equal(ctx.aiShouldFallBackToCpu({ name: 'AbortError' }, 'gpu'), false);
  assert.equal(ctx.aiShouldFallBackToCpu(new Error('x'), 'cpu'), false);
  assert.equal(ctx.aiShouldFallBackToCpu(new Error('x'), null), false);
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
