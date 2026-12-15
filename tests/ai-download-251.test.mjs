// Unit tests of Download a model (round 251, src/js/17-editor-ai-download.js): the list of files (pinned URLs, sizes, hashes), the chunk keys and what is kept,
// the answer to a range request (resume, restart, changed), the space a download needs, the time left and the progress in words, the runtime pack's script
// made from wllama's module, and the reason of a failure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { load, plain, englishUi, uiText, readRepo } from './helpers.mjs';

const fileSizeText = bytes => bytes + ' B';
const r = load(['AI_DL', 'aiDlModel', 'aiDlKey', 'aiDlKept', 'aiDlVerdict', 'aiDlSpaceNeed', 'aiDlTimeLeft', 'aiDlTimeText', 'aiDlProgressText', 'aiDlRuntimeScript', 'aiDlReason', 'aiDlError', 'aiLocalSize'], { ui: englishUi, fileSizeText });

test('AI_DL: the two models and the runtime pack come from public URLs pinned to a commit, with their sizes and the runtime\'s SHA-256', () => {
  assert.deepEqual(plain(r.AI_DL.models.map(model => [model.id, model.file, model.size])), [['granite', 'granite-4.0-1b-Q4_K_M.gguf', 1023645440], ['gemma', 'gemma-4-E2B-it-Q4_0.gguf', 2841481184]]);
  for (const model of r.AI_DL.models) {
    assert.match(model.url, /^https:\/\/huggingface\.co\/[\w.-]+\/[\w.-]+\/resolve\/[0-9a-f]{40}\/[\w.-]+\.gguf$/, 'pinned to a commit of the repository');
    assert.ok(model.url.endsWith('/' + model.file), 'the kept file has the name of the file on the server');
    assert.ok(uiText(model.strength), 'a one-line strength for ' + model.id);
  }
  assert.equal(r.aiLocalSize(r.AI_DL.models[0].size), '1.02 GB');
  assert.equal(r.aiLocalSize(r.AI_DL.models[1].size), '2.84 GB');
  for (const part of r.AI_DL.runtime.parts) {
    assert.match(part.url, /^https:\/\/cdn\.jsdelivr\.net\/npm\/@wllama\/wllama@4\.0\.0\/esm\//, 'the npm package at its pinned version');
    assert.match(part.sha256, /^[0-9a-f]{64}$/);
  }
  assert.equal(r.aiDlModel('gemma').name, 'Gemma 4 E2B-it Q4_0');
  assert.equal(r.aiDlModel('other'), null);
  assert.ok(!/1B/.test(r.AI_DL.models.map(model => model.name).join(' ')), 'one spelling: 1b, as the help says');
});

test('aiDlKey and aiDlKept: chunks sort in order; only the bytes from the start without a gap count', () => {
  assert.equal(r.aiDlKey('granite', 7), 'granite 000007');
  assert.ok(r.aiDlKey('g', 10) > r.aiDlKey('g', 9), 'the 10th chunk sorts after the 9th');
  assert.deepEqual(plain(r.aiDlKept([], 'g')), { done: 0, next: 0 });
  assert.deepEqual(plain(r.aiDlKept([['g 000000', 16], ['g 000001', 16], ['g 000002', 5]], 'g')), { done: 37, next: 3 });
  assert.deepEqual(plain(r.aiDlKept([['g 000000', 16], ['g 000002', 16]], 'g')), { done: 16, next: 1 }, 'a gap: what follows is not used');
  assert.deepEqual(plain(r.aiDlKept([['g 000001', 16]], 'g')), { done: 0, next: 0 }, 'no first chunk: nothing');
});

test('aiDlVerdict: a range answer resumes, restarts or stops', () => {
  const size = 1000;
  assert.equal(r.aiDlVerdict({ status: 206, range: 'bytes 400-999/1000' }, 400, size, ''), 'ok');
  assert.equal(r.aiDlVerdict({ status: 206, range: 'bytes 0-999/1000' }, 0, size, ''), 'ok');
  assert.equal(r.aiDlVerdict({ status: 206, range: 'bytes 400-499/1000', etag: '"a"' }, 400, size, '"a"'), 'ok', 'a server may send a shorter range');
  assert.equal(r.aiDlVerdict({ status: 206, range: 'bytes 400-999/1001' }, 400, size, ''), 'changed', 'another size: another file');
  assert.equal(r.aiDlVerdict({ status: 206, range: 'bytes 300-999/1000' }, 400, size, ''), 'changed', 'not where it was asked to start');
  assert.equal(r.aiDlVerdict({ status: 206, range: 'nonsense' }, 0, size, ''), 'changed');
  assert.equal(r.aiDlVerdict({ status: 206, range: 'bytes 400-999/1000', etag: '"b"' }, 400, size, '"a"'), 'restart', 'another version of the file: start again');
  assert.equal(r.aiDlVerdict({ status: 200, length: '1000' }, 0, size, ''), 'ok');
  assert.equal(r.aiDlVerdict({ status: 200, length: '1000' }, 400, size, ''), 'restart', 'the range was ignored: the whole file again');
  assert.equal(r.aiDlVerdict({ status: 200, length: '12' }, 0, size, ''), 'changed');
  assert.equal(r.aiDlVerdict({ status: 404 }, 0, size, ''), 'server');
  assert.equal(r.aiDlVerdict({ status: 416 }, 400, size, ''), 'server');
});

test('aiDlSpaceNeed: what is still to come, a second copy for the join, and the runtime pack', () => {
  assert.equal(r.aiDlSpaceNeed(1000, 0, 0), 2000);
  assert.equal(r.aiDlSpaceNeed(1000, 400, 30), 600 + 1000 + 30);
  assert.equal(r.aiDlSpaceNeed(1000, 1000), 1000);
});

test('aiDlTimeLeft, aiDlTimeText and aiDlProgressText: MB of GB, percent, time left in words', () => {
  assert.equal(r.aiDlTimeLeft(1000, 0), null, 'no rate yet: no time');
  assert.equal(r.aiDlTimeLeft(1000, 10), 100);
  assert.equal(r.aiDlTimeText(null), '');
  assert.equal(r.aiDlTimeText(20), 'less than a minute left');
  assert.equal(r.aiDlTimeText(170), 'about 3 min left');
  assert.equal(r.aiDlTimeText(3900), 'about 1 h 5 min left');
  assert.equal(r.aiDlProgressText(412e6, 1023645440, 170), '412 MB of 1.02 GB · 40% · about 3 min left');
  assert.equal(r.aiDlProgressText(0, 1023645440, null), '0 B of 1.02 GB · 0%');
  assert.equal(r.aiDlProgressText(1023645439, 1023645440, null), '1.02 GB of 1.02 GB · 99%', 'never 100% before the last byte');
});

test('aiDlRuntimeScript: the module becomes one classic script with a classic worker and the global LocalAiRuntime', () => {
  const module = 'class Wllama { hi() { return 1; } }\nconst make = workerURL => { return new Worker(workerURL, { type: "module" }); };\nvar other = 2;\nexport {\n  Wllama,\n  other as Other\n};\n';
  const script = r.aiDlRuntimeScript(module);
  assert.ok(!/type: "module"/.test(script) && /return new Worker\(workerURL\);/.test(script));
  const context = vm.createContext({});
  context.self = context;
  vm.runInContext(script, context);
  assert.equal(new context.LocalAiRuntime.Wllama().hi(), 1);
  assert.equal(context.LocalAiRuntime.Other, 2);
  assert.equal(context.Wllama, undefined, 'nothing else becomes global');
  assert.throws(() => r.aiDlRuntimeScript(module.replace('{ type: "module" }', '{}')), /runtime/, 'the worker line is not there: another version');
  assert.throws(() => r.aiDlRuntimeScript(module.replace(/export \{[^}]*\};\n$/, '')), /runtime/);
  assert.throws(() => r.aiDlRuntimeScript(module.replace('  Wllama,\n', '')), /runtime/, 'no Wllama');
});

test('aiDlRuntimeScript on the real wllama 4.0.0 module (when the build folder has it)', { skip: !existsSync(wllamaModule()) && 'no .work/ai-runtime-build' }, () => {
  const script = r.aiDlRuntimeScript(readFileSync(wllamaModule(), 'utf8'));
  assert.doesNotThrow(() => new vm.Script(script), 'a classic script');
  assert.match(script, /self\.LocalAiRuntime = \{[^}]*Wllama: Wllama/);
});

test('aiDlReason: one plain reason per way a download ends', () => {
  assert.equal(r.aiDlReason(r.aiDlError('space')), 'ai.dlNeedSpace');
  assert.equal(r.aiDlReason(r.aiDlError('server', { status: 503 })), 'ai.dlServer');
  assert.equal(r.aiDlReason(r.aiDlError('changed')), 'ai.dlChanged');
  assert.equal(r.aiDlReason(r.aiDlError('runtime')), 'ai.dlBadRuntime');
  assert.equal(r.aiDlReason(Object.assign(new Error('x'), { name: 'QuotaExceededError' })), 'ai.dlNoSpace');
  assert.equal(r.aiDlReason(new TypeError('Failed to fetch')), 'ai.dlOffline');
  assert.equal(r.aiDlReason(new Error('?')), 'ai.dlFailed');
  for (const key of ['ai.dlNeedSpace', 'ai.dlServer', 'ai.dlChanged', 'ai.dlBadRuntime', 'ai.dlNoSpace', 'ai.dlOffline', 'ai.dlFailed', 'ai.dlNotSaved']) assert.ok(uiText(key), key + ' is an interface text');
});

test('fetchOnline: no cookies, no referrer; no time limit and no HTTP cache for a big range download', () => {
  const source = readRepo('src/js/03c-interface.js');
  assert.match(source, /credentials: 'omit', referrerPolicy: 'no-referrer'/);
  assert.match(source, /ms === 0 \? 0 : setTimeout/);
  assert.match(readRepo('src/js/17-editor-ai-download.js'), /fetchOnline\(model\.url, 'response', 0, \{ signal: job\.stop\.signal, range: /);
  assert.ok(!/\bfetch\(/.test(readRepo('src/js/17-editor-ai-download.js').replace(/fetchOnline\(/g, '')), 'every request goes through fetchOnline');
});

/** The wllama module of the build folder (the main checkout's .work, also from a worktree). */
function wllamaModule() {
  const here = join(dirname(fileURLToPath(import.meta.url)), '..');
  const root = /[\\/]\.wt[\\/][^\\/]+$/.test(here) ? join(here, '..', '..') : here;
  return join(root, '.work', 'ai-runtime-build', 'node_modules', '@wllama', 'wllama', 'esm', 'index.js');
}

test('fetchModel (round 251 review): another version on resume (a new ETag in a 206 from the old offset) starts again from byte 0; the old offset\'s bytes are never kept as the start', async () => {
  const SERVER = Uint8Array.from({ length: 16 }, (v, i) => 100 + i), OLD = Uint8Array.from({ length: 8 }, (v, i) => i);
  const chunks = new Map(), jobs = new Map(), asked = [];
  const inRange = (map, range) => [...map.keys()].filter(key => typeof key === 'string' && key > range.low && key < range.high).sort();
  const store = map => ({ getAllKeys: range => inRange(map, range), getAll: range => inRange(map, range).map(key => map.get(key)), get: key => map.get(key), put: (value, key) => map.set(key, value), delete: range => inRange(map, range).forEach(key => map.delete(key)) });
  const stores = { chunks: store(chunks), jobs: { get: key => jobs.get(key), put: (value, key) => jobs.set(key, value), delete: key => jobs.delete(key) } };
  const idbRun = (db, names, mode, work) => Promise.resolve(work(...[].concat(names).map(name => stores[name])));
  const fetchOnline = (url, kind, ms, options) => {
    asked.push(options.range);
    const from = Number(/bytes=(\d+)-/.exec(options.range)[1]);
    return Promise.resolve(new Response(SERVER.slice(from), { status: 206, headers: { 'Content-Range': 'bytes ' + from + '-15/16', 'Content-Length': String(16 - from), ETag: '"new"' } }));
  };
  const f = load(['AI_DL', 'AI_DL_EMPTY_TRIES', 'aiDlChunks', 'aiDlKey', 'aiDlKept', 'aiDlVerdict', 'aiDlError', 'fetchModel'], { IDBKeyRange: { bound: (low, high) => ({ low, high }) }, idbRun, fetchOnline, Blob, Response });
  f.AI_DL.chunk = 4;
  const model = { id: 'g', url: 'https://example.test/g.gguf', size: 16 };
  chunks.set('g 000000', new Blob([OLD.slice(0, 4)])); chunks.set('g 000001', new Blob([OLD.slice(4)]));
  jobs.set('g', { etag: '"old"', size: 16 });
  const host = { sources: f.AI_DL, db: async () => ({}), tick() {}, async discard(id) { jobs.delete(id); stores.chunks.delete({ low: id + ' ', high: id + ' ￿' }); } };
  const job = { stop: { signal: null }, done: 8, from: 0 };
  await f.fetchModel.call(host, model, job, 0);
  assert.deepEqual(asked, ['bytes=8-', 'bytes=0-'], 'the new version is asked again from its first byte');
  const kept = new Uint8Array(await new Blob(inRange(chunks, { low: 'g ', high: 'g ￿' }).map(key => chunks.get(key))).arrayBuffer());
  assert.deepEqual([...kept], [...SERVER], 'the kept chunks are the new file, byte for byte');
  assert.equal(jobs.get('g').etag, '"new"');
  assert.equal(job.done, 16);
});
