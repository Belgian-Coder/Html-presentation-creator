// build_ai_runtime.mjs: makes the runtime pack `local-ai-runtime.js` for the editor's local AI model (On-device AI window).
// One classic script: the wllama 4.0.0 glue (llama.cpp as WASM, CPU and WebGPU) with its worker made classic (a file:// page cannot
// start a module worker from a blob URL), minified, plus the wasm packed as the app packs its own script: gzip, then base85 (about 4 MB
// in place of 14.5 MB as base64). It sets ONE global, window.LocalAiRuntime = { Wllama, wasm } (wasm(): a promise of the wasm's bytes,
// unpacked by the browser's DecompressionStream). The app still reads an older pack's wasmBase64.
// It is NOT part of Presentation.html and not of build.py or test.py: the person picks the pack once in the editor.
//
//   node D:\Projects\Html-presentation-creator\tools\build_ai_runtime.mjs [--modules DIR] [--out FILE]
//
// --modules  a folder whose node_modules holds @wllama/wllama 4.0.0 and esbuild
//            (default D:\Projects\Html-presentation-creator\.work\ai-runtime-build; install there with
//             npm install --prefix D:\Projects\Html-presentation-creator\.work\ai-runtime-build @wllama/wllama@4.0.0 esbuild)
// --out      the pack to write (default D:\Projects\Html-presentation-creator\.work\ai-runtime\local-ai-runtime.js, a folder git ignores)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The main checkout's folder (the one that holds .work), also when this file sits in a worktree under .wt. */
function projectRoot(here) {
  const root = resolve(here, '..');
  return basename(dirname(root)) === '.wt' ? resolve(root, '..', '..') : root;
}
/** The value after a flag in an argument list, or `fallback`. */
function flagValue(args, name, fallback) {
  const at = args.indexOf(name);
  return at >= 0 && args[at + 1] ? resolve(args[at + 1]) : fallback;
}
/** The worker patch: a classic worker in place of a module worker. Throws when the glue no longer holds the line. */
function patchWorker(code) {
  const patched = code.replace(/return new Worker\(workerURL, \{ type: "module" \}\);/, 'return new Worker(workerURL);');
  if (patched === code) throw new Error('the worker patch did not apply: is this @wllama/wllama 4.0.0?');
  return patched;
}

/** The alphabet of the packed wasm: Python's base85 with "." for "<" (build.py PACK_ALPHABET: no "</script", no quote, no backslash). */
const PACK_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;.=>?@^_`{|}~';
/** `bytes` as base85 text (4 bytes to 5 letters; a short last group as Python's b85encode writes it). */
function toBase85(bytes) {
  const out = [];
  for (let at = 0; at < bytes.length; at += 4) {
    const size = Math.min(4, bytes.length - at);
    let value = 0;
    for (let k = 0; k < 4; k++) value = value * 256 + (k < size ? bytes[at + k] : 0);
    const group = [];
    for (let k = 0; k < 5; k++) { group.unshift(PACK_ALPHABET[value % 85]); value = Math.floor(value / 85); }
    out.push(group.slice(0, size + 1).join(''));
  }
  return out.join('');
}
/** The pack's own unpacker (runs in the page): the wasm's bytes from the base85 text, then gunzipped by the browser. */
const UNPACKER = `window.LocalAiRuntime.wasm = function () {
  var text = window.LocalAiRuntime.wasmPacked, letters = ${JSON.stringify(PACK_ALPHABET)}, table = new Uint8Array(128), i, k, value;
  for (i = 0; i < 85; i++) table[letters.charCodeAt(i)] = i;
  var full = Math.floor(text.length / 5), rest = text.length % 5, bytes = new Uint8Array(full * 4 + (rest ? rest - 1 : 0)), at = 0;
  for (i = 0; i < full * 5; i += 5) {
    value = (((table[text.charCodeAt(i)] * 85 + table[text.charCodeAt(i + 1)]) * 85 + table[text.charCodeAt(i + 2)]) * 85 + table[text.charCodeAt(i + 3)]) * 85 + table[text.charCodeAt(i + 4)];
    bytes[at++] = value / 16777216; bytes[at++] = value >>> 16; bytes[at++] = value >>> 8; bytes[at++] = value;
  }
  if (rest) {
    for (value = 0, k = 0; k < 5; k++) value = value * 85 + (k < rest ? table[text.charCodeAt(i + k)] : 84);
    for (k = 0; k < rest - 1; k++) bytes[at++] = value >>> (24 - 8 * k);
  }
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(function (buffer) { return new Uint8Array(buffer); });
};
`;

const root = projectRoot(dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const modules = flagValue(args, '--modules', join(root, '.work', 'ai-runtime-build'));
const out = flagValue(args, '--out', join(root, '.work', 'ai-runtime', 'local-ai-runtime.js'));
const need = createRequire(join(modules, 'package.json'));
const { build, transform } = need('esbuild');
const version = JSON.parse(readFileSync(need.resolve('@wllama/wllama/package.json'), 'utf8')).version;
if (version !== '4.0.0') throw new Error('@wllama/wllama 4.0.0 is needed, found ' + version);
const result = await build({
  stdin: { contents: "import { Wllama } from '@wllama/wllama'; window.LocalAiRuntime = { Wllama };", resolveDir: modules, loader: 'js' },
  bundle: true, format: 'iife', platform: 'browser', target: 'chrome120', write: false, logLevel: 'warning',
});
const glue = (await transform(patchWorker(result.outputFiles[0].text), { minify: true, target: 'chrome120', legalComments: 'inline' })).code;   // (patched first: the patch reads the glue as written)
const wasm = readFileSync(join(dirname(need.resolve('@wllama/wllama/package.json')), 'esm', 'wasm', 'wllama.wasm'));
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, glue + '\nwindow.LocalAiRuntime.wasmPacked = "' + toBase85(gzipSync(wasm, { level: 9 })) + '";\n' + UNPACKER);
console.log('wrote ' + out + ' (' + (readFileSync(out).length / 1e6).toFixed(1) + ' MB)');
