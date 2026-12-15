// The built Presentation.html unpacked: the style sheet and the main script that build.py packed, unpacked with the page's own
// decoder (fromBase85 of src/shell/unpack.js) and gzip, put back as one <style> and one <script> (as packed: without comments, the
// marks kept), and the packed data blocks plain again (as build.py unpack_page does for --extract and --check). sourcePage: the page
// as src/ holds it, comments and all.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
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
const MARK = '<!-- (?:EDITOR|PRESENTER)-ONLY-(?:START|END) -->';
const pieceOf = name => `<script type="application/x-gzip-base85" data-pack="${name}"(?: data-fx="[a-z0-9-]+")?>([^<]*)</script>`;   // (round 256: an effect's own piece of the style sheet carries data-fx)
const PACKED_IDS = ['deckStarters', 'deckSampleWords', 'deckIconLibrary', 'deckUiTexts'];   // (build.py PACKED_IDS)
const PACKED_BLOCK = new RegExp(`<script type="application/x-gzip-base64" id="(${PACKED_IDS.join('|')})">([A-Za-z0-9+/=\\s]*)</script>`, 'g');

/** The text of one packed piece. */
export function unpackPiece(packed) {
  return gunzipSync(fromBase85(packed.replace(/\s+/g, ''))).toString('utf8');
}

/** The text of a run of packed pieces `name`, joined in order with the white space between them (build.py joined_pieces). */
function joined(run, name) {
  return [...run.matchAll(new RegExp(`${MARK}|${pieceOf(name)}|(\\s+)`, 'g'))].map(m => (m[1] !== undefined ? unpackPiece(m[1]) : m[2] || '')).join('');
}

/** `html` with its packed style sheet, main script and data blocks plain again (a plain page is returned as it is). */
export function plainPage(html) {
  const loader = /<script data-deck-unpack(?:="")?>[\s\S]*?<\/script>/.exec(html);
  if (loader) {
    const run = name => `(?:${MARK}|${pieceOf(name)})(?:\\s*(?:${MARK}|${pieceOf(name)}))*`;   // (build.py pieces_run)
    const cssRun = new RegExp(run('css') + '\\s*(?=<script data-deck-unpack)').exec(html);
    const cssAt = cssRun ? cssRun.index : loader.index;
    html = html.slice(0, cssAt) + '<style>' + (cssRun ? joined(cssRun[0], 'css') : '') + '</style>' + html.slice(loader.index + loader[0].length);
    const banner = '<!-- ==================== MAIN SCRIPT ==================== -->\n';
    const js = new RegExp(run('js'), 'y'); js.lastIndex = html.indexOf(banner) + banner.length;
    const jsRun = js.exec(html);
    if (jsRun) html = html.slice(0, jsRun.index) + '<script>' + joined(jsRun[0], 'js') + '</script>' + html.slice(js.lastIndex);
  }
  return html.replace(PACKED_BLOCK, (all, id, packed) => `<script type="application/json" id="${id}">${packed.trim() && !/^[{[]/.test(packed.trim()) ? gunzipSync(Buffer.from(packed.trim(), 'base64')).toString('utf8') : packed}</script>`);
}

/** Presentation.html, packed as built. */
export const builtPage = readFileSync(new URL('../Presentation.html', import.meta.url), 'utf8');

/** The page as src/ in `folder` (the project's by default) holds it (build.py join_parts): the code with its comments, the data blocks plain. */
export function sourcePage(folder = fileURLToPath(new URL('..', import.meta.url))) {
  const python = spawnSync(process.env.PYTHON || 'python', ['-c', 'import sys, build; sys.stdout.buffer.write(build.join_parts())'], { cwd: folder, encoding: 'utf8', maxBuffer: 1 << 28 });
  if (python.status !== 0) throw new Error(python.stderr);
  return python.stdout;
}
