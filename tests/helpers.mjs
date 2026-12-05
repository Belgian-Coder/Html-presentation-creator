// Loads pure functions of the page's script by name from src/js (no change to the app code, no browser).
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const JS = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'js');
/** The parts of the main script: [{ name, text }] of every src/js/*.js (by file name). */
export const jsParts = readdirSync(JS).filter(name => name.endsWith('.js')).sort().map(name => ({ name, text: readFileSync(join(JS, name), 'utf8') }));
const files = jsParts.map(part => part.text);

/** The chart number helpers that every chart test loads (a test adds the helpers it needs on top). */
export const CHART_NUMBER_NAMES = ['writtenDecimalSign', 'numberLanguage', 'percentText', 'chartTypedGroup', 'chartGroupMark', 'chartNumberText', 'formatChartNumber',
  'chartLocal', 'chartCompact', 'chartCompactWords', 'chartCompactLocal', 'chartUnits', 'chartUnitScale', 'chartAmount', 'chartExactStep', 'chartTargetText'];

/** The source of `name` in the script: a function, a const, or a method of an object (found by its indentation: it ends at the first line that closes at the same indentation). */
export function sourceOf(name) {
  const start = new RegExp('^( *)(?:function ' + name + '\\(|const ' + name + ' =|' + name + '\\([^)]*\\) \\{$|' + name + '\\([^)]*\\) \\{ .* \\},?$)');
  for (const text of files) {
    const lines = text.split('\n');
    const at = lines.findIndex(line => start.test(line));
    if (at < 0) continue;
    if (/^ *const .*;\s*$/.test(lines[at])) return lines[at];   // a one-line const
    if (/\) \{ .* \},?$/.test(lines[at]) && !/^ *(?:function|const) /.test(lines[at])) return lines[at];   // a one-line method
    const indent = start.exec(lines[at])[1];
    const end = lines.findIndex((line, k) => k > at && new RegExp('^' + indent + '[}\\]][;,)]*$').test(line));
    return lines.slice(at, end + 1).join('\n');
  }
  throw new Error('not found in src/js: ' + name);
}

/** A context holding the named pieces (methods of objects are wrapped as { name(…) {…} }) and the stubs; returns its globals. */
export function load(names, stubs = {}) {
  const code = names.map(name => {
    const text = sourceOf(name);
    return /^ *(?:function|const) /.test(text) ? text : 'globalThis.' + name + ' = ({ ' + text.trim().replace(/,$/, '') + ' }).' + name + ';';
  }).join('\n');
  const context = vm.createContext({ ...stubs });
  vm.runInContext(code + '\n' + names.map(name => 'globalThis.' + name + ' = ' + name + ';').join('\n'), context);
  return context;
}

/** Plain data from a value made inside the context (so deepStrictEqual compares it). */
export const plain = value => JSON.parse(JSON.stringify(value === undefined ? null : value));

/** A page stub whose language and decimal mark can be set. */
export function pageStub(lang = 'en') {
  return { document: { getElementById: () => null, documentElement: { lang } } };
}
