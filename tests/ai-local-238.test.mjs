// Unit tests of the local AI model's round 238 parts (17-editor-ai-local.js): the packed wasm of a new runtime pack (unpacked once), and the guide kept in this browser and put back on the next load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** A localAI with stubs: a runtime that logs its loads, answers and slot states, and a store in memory for IndexedDB. */
function engine(library = {}) {
  const log = { options: [], answers: 0, saved: 0, restored: [], blobs: [] }, kept = new Map();
  class Wllama {
    async loadModel(files, options) { log.options.push(options); }
    exit() { return Promise.resolve(); }
    getLoadedContextInfo() { return { metadata: {} }; }
    async *createChatCompletion() { log.answers++; yield { choices: [{ delta: { content: 'x' } }] }; }
    async saveSlotState(slot) { log.saved++; return new Uint8Array([slot, 7, 7]); }
    async restoreSlotState(data, slot) { log.restored.push([Array.from(data), slot]); return 3; }
  }
  const store = { get: key => ({ result: kept.get(key) }), put: (value, key) => { kept.set(key, value); return { result: key }; }, delete: key => kept.delete(key), getAll(range) { if (!range) log.wholeStore = true; return { result: Array.from(kept.entries()).filter(([key]) => !range || range.includes(key)).map(([, value]) => value) }; }, getAllKeys(range) { const request = { result: Array.from(kept.keys()).filter(key => !range || range.includes(key)) }; setTimeout(() => request.onsuccess && request.onsuccess()); return request; } };   // (round 241: a range keeps the model file out of the read)
  class Blob { constructor(parts) { this.parts = parts; log.blobs.push(parts); } async arrayBuffer() { return this.parts[0].buffer || this.parts[0]; } }
  const stubs = { atob, setTimeout, Promise, console: { info() {}, error() {} }, escapeHtml: String, showToast() {}, runSafely: (name, fn) => fn(),
    ui: key => key, onDeviceAI: { changed() {}, usingLocal: () => true }, openIdb: () => Promise.resolve({}), idbRun: (db, name, mode, work) => new Promise(resolve => { const request = work(store); setTimeout(() => resolve(request && request.result), 5); }),
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob, File: class { constructor(parts, name) { this.name = name; } },
    navigator: {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, DOMException, AbortController, Uint8Array, clearTimeout,
    IDBKeyRange: { bound: (lower, upper) => ({ includes: key => String(key) >= lower && String(key) <= upper }) } };
  const context = load(['AI_LOCAL', 'aiLocalFileKind', 'aiLocalMissing', 'aiLocalModelName', 'aiShouldFallBackToCpu', 'aiLocalTokens', 'aiLocalTooLong', 'aiModelInfoOf', 'aiLocalBytes', 'aiStopped', 'aiLocalSetting', 'aiLocalSave', 'localAI'], stubs);
  context.self = context;
  context.LocalAiRuntime = Object.assign({ Wllama }, library);
  const ai = context.localAI;
  ai.files = { runtime: { blob: {}, name: 'local-ai-runtime.js', size: 10 }, model: { blob: {}, name: 'a.gguf', size: 1 } };
  ai.restoring = Promise.resolve();
  ai.hasGpu = async () => false;
  return { ai, log, kept };
}
/** Resolves when the warm-up has ended. */
const warmed = ai => new Promise(resolve => { const wait = () => (ai.warmingNow ? setTimeout(wait, 5) : resolve()); setTimeout(wait, 5); });

test('a runtime pack with a packed wasm is unpacked by the pack itself; one slot is asked for', async () => {
  let unpacked = 0;
  const { ai, log } = engine({ wasm: async () => { unpacked++; return new Uint8Array([0, 97, 115, 109]); } });
  await ai.ensure();
  assert.equal(unpacked, 1);
  assert.deepEqual(Array.from(log.blobs[0][0]), [0, 97, 115, 109]);
  assert.equal(log.options[0].n_parallel, 1);
});

test('an older pack still gives its wasm as base64', async () => {
  const { ai, log } = engine({ wasmBase64: 'AQID' });
  await ai.ensure();
  assert.deepEqual(Array.from(log.blobs[0][0]), [1, 2, 3]);
});

test('the guide read once is kept, and put back on the next load in place of reading it again; two guides stay', async () => {
  const { ai, log, kept } = engine({ wasmBase64: 'AQID' });
  ai.warm('GUIDE');
  await warmed(ai);
  assert.equal(log.answers, 1, 'the guide was read');
  assert.equal(log.saved, 1, 'and kept');
  const key = Array.from(kept.keys())[0];
  assert.match(key, /^guide a\.gguf 1 10 cpu 8192 1 \w+$/);
  assert.equal(kept.get(key).system, 'GUIDE');
  ai.unload();
  ai.warm('GUIDE');
  await warmed(ai);
  assert.equal(log.answers, 1, 'not read again');
  assert.deepEqual(log.restored, [[[0, 7, 7], 0]]);
  ai.unload();
  ai.warm('OTHER GUIDE');
  await warmed(ai);
  assert.equal(log.answers, 2, 'another guide is read');
  assert.equal(log.restored.length, 1);
  assert.equal(kept.size, 2, 'a guide per language of the slides');
  kept.set('guide old.gguf 5 10 cpu 8192 1 x', { system: 'S', at: 1 });
  for (const guide of ['THIRD', 'FOURTH']) { ai.unload(); ai.warm(guide); await warmed(ai); }
  assert.equal(kept.size, 2, 'the two used last, none of another model');
  assert.ok(Array.from(kept.values()).every(item => item.system !== 'GUIDE' && item.system !== 'S'));
  assert.ok(!log.wholeStore, 'round 241: keeping a guide never reads the whole store (the model file is in it)');
});

test('a translation that used the one slot: the next question puts the kept guide back, not read again', async () => {
  const { ai, log } = engine({ wasmBase64: 'AQID' });
  ai.warm('GUIDE');
  await warmed(ai);
  assert.equal(log.answers, 1);
  await ai.complete({ messages: [{ role: 'system', content: 'TRANSLATE' }, { role: 'user', content: 'Hallo' }] });
  assert.equal(ai.slotSystem, 'TRANSLATE');
  ai.warm('GUIDE');   // (a new session of the assistant)
  await warmed(ai);
  assert.equal(log.restored.length, 1, 'the guide is put back after the translation');
  await ai.complete({ messages: [{ role: 'system', content: 'TRANSLATE' }, { role: 'user', content: 'Hallo' }] });
  await ai.complete({ messages: [{ role: 'system', content: 'GUIDE' }, { role: 'user', content: 'A question' }] });
  assert.equal(log.restored.length, 2, 'a question after a translation puts it back too');
  await ai.complete({ messages: [{ role: 'system', content: 'GUIDE' }, { role: 'user', content: 'Another one' }] });
  assert.equal(log.restored.length, 2, 'the slot holds the guide already');
});

test('the wasm is unpacked once per pack, also when the GPU load fails and the CPU is tried', async () => {
  let unpacked = 0;
  const { ai, log } = engine({ wasm: async () => { unpacked++; await new Promise(resolve => setTimeout(resolve, 10)); return new Uint8Array([1]); } });
  ai.hasGpu = async () => true;
  const context = { calls: 0 };
  const start = ai.start.bind(ai);
  ai.start = async (library, layers, file) => { context.calls++; if (layers) { await ai.wasmOf(library); throw new Error('no GPU memory'); } return start(library, layers, file); };
  await ai.ensure();
  assert.equal(context.calls, 2);
  assert.equal(unpacked, 1);
  assert.equal(log.options.length, 1);
});

test('an unpack of a pack replaced meanwhile keeps no URL', async () => {
  const { ai } = engine();
  let release;
  const first = { wasm: () => new Promise(resolve => { release = resolve; }) }, second = { wasm: async () => new Uint8Array([2]) };
  const old = ai.wasmOf(first);
  ai.forgetRuntime();
  const url = await ai.wasmOf(second);
  release(new Uint8Array([1]));
  await assert.rejects(old, error => error.name === 'AbortError');
  assert.equal(ai.wasmUrl, url);
  assert.equal(ai.wasmLibrary, second);
});
