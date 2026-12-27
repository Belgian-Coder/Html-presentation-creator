// Loads pure functions of the page's script by name from src/js (no change to the app code, no browser).
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const JS = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'js');
/** The parts of the main script: [{ name, text }] of every src/js/*.js (by file name). */
export const jsParts = readdirSync(JS).filter(name => name.endsWith('.js')).sort().map(name => {   // (the text is read on first use and kept: most tests need a few parts only)
  let text;
  return { name, get text() { return text ??= readFileSync(join(JS, name), 'utf8'); } };
});
const linesOf = new Map();   // part file name -> its lines (split once)
const sources = new Map();   // "name|file" -> the source sourceOf found

/** The chart number helpers that every chart test loads (a test adds the helpers it needs on top). */
export const CHART_NUMBER_NAMES = ['writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'numberGroupFrom', 'percentText', 'chartTypedGroup', 'numberGroupMark', 'chartNumberText', 'formatChartNumber',
  'chartLocal', 'chartCompact', 'chartCompactWords', 'chartCompactLocal', 'chartUnits', 'chartUnitScale', 'moneyText', 'chartAmountText', 'chartAmount', 'chartExactStep', 'chartTargetText'];

/** True for a one-line `function x(…) { … }` whose braces close on that line. */
function isWholeFunction(line) {
  if (!/^ *function \w+\(.*\}\s*$/.test(line)) return false;
  let depth = 0;
  for (const char of line) depth += char === '{' ? 1 : char === '}' ? -1 : 0;
  return depth === 0;
}

/** The parts in the order of src/manifest.txt (the order of the built script); a part the manifest does not list goes last, by file name. */
export const manifestOrder = (() => {
  const listed = readFileSync(join(JS, '..', 'manifest.txt'), 'utf8').split('\n').map(line => line.trim().replace(/^js\//, '')).filter(line => line.endsWith('.js'));
  const rank = name => { const at = listed.indexOf(name); return at < 0 ? listed.length : at; };
  return jsParts.slice().sort((a, b) => rank(a.name) - rank(b.name));
})();

/** An object that goes on in later parts (their header says `inside: const name = { ... }`): its text joined with those parts' lines, in manifest order; the part that says "the object ends here" is cut at the object's closing line (code after it is not the object's). */
function withContinuation(name, part, first) {
  let text = first;
  for (const next of manifestOrder.filter(candidate => candidate.name !== part)) {
    const lines = next.text.split('\n');
    if (!lines.some(line => line.startsWith('//@ inside: const ' + name + ' = '))) continue;
    const ends = lines.some(line => /^\/\/@ inside:.*the object ends here/.test(line));
    let body = lines.filter(line => !line.startsWith('//@'));
    if (ends) { const close = body.findIndex(line => /^ {2}\}\)?;\s*$/.test(line)); if (close >= 0) body = body.slice(0, close + 1); }
    text += '\n' + body.join('\n').replace(/\n+$/, '');
    if (ends) break;
  }
  return text;
}

/** The source of `name` in the script: a function, a const, or a method of an object (also an async one) (found by its indentation: it ends at the first line that closes at the same indentation; a one-line method is that line).
    `file` (a part's file name, "17-editor-core.js"): only that part is searched (for a method name several objects have). */
export function sourceOf(name, file) {
  const key = name + '|' + (typeof file === 'string' ? file : '');
  if (!sources.has(key)) sources.set(key, findSource(name, file));
  return sources.get(key);
}

/** sourceOf without the memo. */
function findSource(name, file) {
  const start = new RegExp('^( *)(?:(?:async )?function ' + name + '\\(|const ' + name + ' =|(?:async )?' + name + '\\([^)]*\\) \\{$)');
  const oneLine = new RegExp('^ *' + name + '\\([^)]*\\) \\{ .* \\},?$');
  for (const { name: part, text } of jsParts) {
    if (typeof file === 'string' && part !== file) continue;   // (not a number: .map(sourceOf) passes the index)
    if (!linesOf.has(part)) linesOf.set(part, text.split('\n'));
    const lines = linesOf.get(part);
    const at = lines.findIndex(line => start.test(line) || oneLine.test(line));
    if (at < 0) continue;
    if (/^ *const .*;\s*(\/\/.*)?$/.test(lines[at]) || oneLine.test(lines[at]) || isWholeFunction(lines[at])) return lines[at];   // a one-line const (also with a comment after it), method or function
    if (/^ *const .*(&&|\|\||[?:+])\s*$/.test(lines[at])) {   // a const whose expression goes on over lines (a line that ends in && || ? : +): up to its line that ends in ;
      const last = lines.findIndex((line, k) => k > at && /;\s*$/.test(line));
      if (last > at) return lines.slice(at, last + 1).join('\n');
    }
    const indent = start.exec(lines[at])[1];
    const end = lines.findIndex((line, k) => k > at && new RegExp('^' + indent + '[}\\]][;,)]*$').test(line));
    if (end < 0) return withContinuation(name, part, lines.slice(at).join('\n'));
    return lines.slice(at, end + 1).join('\n');
  }
  throw new Error('not found in src/js' + (typeof file === 'string' ? '/' + file : '') + ': ' + name);
}

/** Small helpers that many pieces call (src/js/03-helpers.js, 04-texts.js, 07-chart-helpers.js, 05b-numbers.js, 07-components-charts-3.js) and the constants they read; load() adds one when a piece uses it and the test has no stub of it. */
const SHARED_HELPERS = ['markEnglish', 'fileSlug', 'headingElementOf', 'slugWords', 'foldAccents', 'chartLocal', 'formatChartNumber', 'documentDecimalMark', 'hasOwn', 'parseJsonOr', 'singular', 'ONE_VERBS', 'COUNTED', 'COUNTED_NOUNS', 'addressFileName', 'chartEscape', 'chartCells', 'chartWords', 'cleanCssAttribute'];

/** A context holding the named pieces (methods of objects are wrapped as { name(…) {…} }) and the stubs; returns its globals.
    A piece is a name, or [name, file] to take it from that part (see sourceOf). */
export function load(requested, stubs = {}) {
  const pieces = [...requested];
  for (let at = 0; at < pieces.length + SHARED_HELPERS.length; at++) {   // (the shared text helpers a piece calls come along, as in the built script: fileSlug calls slugWords, which calls foldAccents)
    const have = pieces.map(piece => (Array.isArray(piece) ? piece[0] : piece));
    const missing = SHARED_HELPERS.find(word => !have.includes(word) && !(word in stubs) && pieces.some(piece => new RegExp('\\b' + word + (/^[A-Z]/.test(word) ? '\\b' : '\\(')).test(sourceOf(...[].concat(piece)))));
    if (!missing) break;
    if (/^[A-Z]/.test(missing)) pieces.unshift(missing); else pieces.push(missing);   // (a constant before the ones made from it)
  }
  const names = pieces.map(piece => (Array.isArray(piece) ? piece[0] : piece));
  const code = pieces.map(piece => {
    const [name, file] = Array.isArray(piece) ? piece : [piece];
    const text = sourceOf(name, file);
    return /^ *(?:(?:async )?function|const) /.test(text) ? text : 'globalThis.' + name + ' = ({ ' + text.trim().replace(/,$/, '') + ' }).' + name + ';';
  }).join('\n');
  const context = vm.createContext({ runSafely: (what, run) => run(), demoHoldsSlide: () => false, hasPresenterView: () => false, shownLanguage: {}, deckLanguages: {}, ...(names.includes('documentDecimalMark') ? pageStub() : {}), ...stubs });   // (runSafely: a mistake shows in the test)   // (its language: English, unless the test says another)
  vm.runInContext(code + '\n' + names.map(name => 'globalThis.' + name + ' = ' + name + ';').join('\n'), context);
  return context;
}

/** The one rule of the JSON data blocks (src/js/01b-data-blocks.js): load these with parseJsonOr; dataBlocks reads the page through `document`. */
export const DATA_BLOCK_PIECES = ['DATA_BLOCK_IDS', 'DATA_BLOCK_NAMES', 'DATA_BLOCK_LINES', 'salvageJsonLines', 'dataBlocks'];

/** A slide stub for the talk tests: its name, and the `attributes` that getAttribute and hasAttribute read. */
export function slideStub(name, attributes = {}) {
  return { dataset: { name }, getAttribute: key => (key in attributes ? attributes[key] : null), hasAttribute: key => key in attributes };
}

/** Plain data from a value made inside the context (so deepStrictEqual compares it). */
/** Waits until `ready()` is true, at most `ms`: use it before a check that something HAS happened, never a fixed pause (a busy machine makes that one too short). */
export async function until(ready, ms = 10000) {
  for (const end = Date.now() + ms; !ready() && Date.now() < end;) await new Promise(done => setTimeout(done, 5));
}
export const plain = value => JSON.parse(JSON.stringify(value === undefined ? null : value));

/** A page stub whose language and decimal mark can be set. */
export function pageStub(lang = 'en') {
  return { document: { getElementById: () => null, documentElement: { lang } } };
}

const ROOT = join(JS, '..', '..');
/** A file of the repository as text (`path` from the repository root, e.g. "src/js/01-config.js"). */
export const readRepo = path => readFileSync(join(ROOT, path), 'utf8');

/** `text` with its {name} places filled from `values` (a place without a value stays as written). */
export const fillIn = (text, values = {}) => String(text).replace(/\{(\w+)\}/g, (whole, name) => (name in values ? values[name] : whole));
/** A `ui` stub: the words `texts` gives a key (else the key itself), with its places filled in. */
export const uiStub = (texts = {}) => (key, values = {}) => fillIn(texts[key] || key, values);

/** The interface texts (src/data/ui-texts.html) as written. */
export const UI_TEXTS = readRepo('src/data/ui-texts.html');
/** The English words of interface text `key`, or null when there is no such key. */
export const uiText = key => { const found = new RegExp('"' + key.replace(/\./g, '\\.') + '": ("(?:[^"\\\\]|\\\\.)*")').exec(UI_TEXTS); return found ? JSON.parse(found[1]) : null; };
/** A `ui` stub with the real English words (a key that is not there answers itself), places filled in. */
export const englishUi = (key, values = {}) => fillIn(uiText(key) ?? key, values);

/** A helper that opens a page or a view for a flow part: a false answer is a problem of the part, so the checks behind it are never skipped in silence. */
export const opened = (problems, what, open) => async (...args) => {
  const ok = await open(...args);
  if (!ok) problems.push(`${what}: did not open (${args.map(a => JSON.stringify(a)).join(', ')})`);
  return ok;
};

/** Takes out of the shared error list only the errors a broken-file case makes on purpose: those after `from` that match `pattern`. */
export const dropExpected = (errors, from, pattern) => { for (let i = errors.length - 1; i >= from; i--) if (pattern.test(errors[i])) errors.splice(i, 1); };
