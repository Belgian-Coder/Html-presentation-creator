// build_ai_runtime.mjs: makes the runtime pack `local-ai-runtime.js` for the editor's local AI model (On-device AI window).
// One classic script: the wllama 4.0.0 glue (llama.cpp as WASM, CPU and WebGPU) with its worker made classic (a file:// page cannot
// start a module worker from a blob URL), plus the wasm as base64. It sets ONE global, window.LocalAiRuntime = { Wllama, wasmBase64 }.
// It is NOT part of Presentation.html and not of build.py or test.py: the person picks the pack once in the editor.
//
//   node D:\Projects\Html-presentation-creator\tools\build_ai_runtime.mjs [--modules DIR] [--out FILE]
//
// --modules  a folder whose node_modules holds @wllama/wllama 4.0.0 and esbuild
//            (default D:\Projects\Html-presentation-creator\.work\ai-runtime-build; install there with
//             npm install --prefix D:\Projects\Html-presentation-creator\.work\ai-runtime-build @wllama/wllama@4.0.0 esbuild)
// --out      the pack to write (default D:\Projects\Html-presentation-creator\.work\ai-runtime\local-ai-runtime.js, a folder git ignores)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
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

const root = projectRoot(dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const modules = flagValue(args, '--modules', join(root, '.work', 'ai-runtime-build'));
const out = flagValue(args, '--out', join(root, '.work', 'ai-runtime', 'local-ai-runtime.js'));
const need = createRequire(join(modules, 'package.json'));
const { build } = need('esbuild');
const version = JSON.parse(readFileSync(need.resolve('@wllama/wllama/package.json'), 'utf8')).version;
if (version !== '4.0.0') throw new Error('@wllama/wllama 4.0.0 is needed, found ' + version);
const result = await build({
  stdin: { contents: "import { Wllama } from '@wllama/wllama'; window.LocalAiRuntime = { Wllama };", resolveDir: modules, loader: 'js' },
  bundle: true, format: 'iife', platform: 'browser', target: 'chrome120', write: false, logLevel: 'warning',
});
const glue = patchWorker(result.outputFiles[0].text);
const wasm = readFileSync(join(dirname(need.resolve('@wllama/wllama/package.json')), 'esm', 'wasm', 'wllama.wasm'));
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, glue + '\nwindow.LocalAiRuntime.wasmBase64 = "' + wasm.toString('base64') + '";\n');
console.log('wrote ' + out + ' (' + (readFileSync(out).length / 1e6).toFixed(1) + ' MB)');
