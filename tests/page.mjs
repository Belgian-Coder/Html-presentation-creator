// The built Presentation.html as src/ holds it: the style sheet and the main script that build.py packed, unpacked with the
// page's own decoder (fromBase85 of src/shell/unpack.js) and gzip, put back as one <style> and one <script> (as build.py --extract does).
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import vm from 'node:vm';

const UNPACK = readFileSync(new URL('../src/shell/unpack.js', import.meta.url), 'utf8');

/** The unpack script's own function `name`, taken out of its source and run in node:vm. */
export function unpackFunction(name) {
  const start = UNPACK.indexOf('  function ' + name + '(');
  const end = UNPACK.indexOf('\n  }\n', start);
  if (start < 0 || end < 0) throw new Error('no function ' + name + ' in src/shell/unpack.js');
  return vm.runInNewContext('(' + UNPACK.slice(start, end + 4) + ')', { Uint8Array, Math, atob });
}

const fromBase85 = unpackFunction('fromBase85');
const PIECE = /<script type="application\/x-gzip-base85" data-pack="(css|js)">([^<]*)<\/script>/g;

/** The text of one packed piece. */
export function unpackPiece(packed) {
  return gunzipSync(fromBase85(packed.replace(/\s+/g, ''))).toString('utf8');
}

/** `html` with its packed style sheet and main script plain again (a plain page is returned as it is). */
export function plainPage(html) {
  const loader = /<script data-deck-unpack(?:="")?>[\s\S]*?<\/script>/.exec(html);
  if (!loader) return html;
  const run = name => `(?:<!-- (?:EDITOR|PRESENTER)-ONLY-(?:START|END) -->|<script type="application/x-gzip-base85" data-pack="${name}">[^<]*</script>)+`;
  const joined = text => [...text.matchAll(PIECE)].map(match => unpackPiece(match[2])).join('');
  const cssRun = new RegExp(run('css') + '(?=<script data-deck-unpack)').exec(html);
  html = html.slice(0, cssRun.index) + '<style>' + joined(cssRun[0]) + '</style>' + html.slice(loader.index + loader[0].length);
  const banner = '<!-- ==================== MAIN SCRIPT ==================== -->\n';
  const js = new RegExp(run('js'), 'y'); js.lastIndex = html.indexOf(banner) + banner.length;
  const jsRun = js.exec(html);
  return html.slice(0, jsRun.index) + '<script>' + joined(jsRun[0]) + '</script>' + html.slice(js.lastIndex);
}

/** Presentation.html, packed as built. */
export const builtPage = readFileSync(new URL('../Presentation.html', import.meta.url), 'utf8');
