// Helpers of the build.py --extract tests (extract-*.test.mjs): split in three files so node --test runs them side by side.
// Runs in a temporary copy of build.py and src/ (needs Python; PYTHON overrides the command).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourcePage } from './page.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PYTHON = process.env.PYTHON || 'python';
export const BANNER = (number, name) => `  <!-- ==================== TEMPLATE SLIDE ${number} · ${name} ==================== -->\n`;

/** A temporary copy of the project's build and source; `run` calls build.py there. */
export function workspace() {
  const dir = mkdtempSync(join(tmpdir(), 'extract-'));
  cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
  cpSync(join(ROOT, 'build.py'), join(dir, 'build.py'));
  const run = (...args) => {
    const result = spawnSync(PYTHON, [join(dir, 'build.py'), ...args], { cwd: dir, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    return result.stdout;
  };
  const read = path => readFileSync(join(dir, path), 'utf8');
  return { dir, run, read, saved: join(dir, 'saved.html') };
}

/** The page without the source stamp, which names the source it was built from. */
export const unstamped = html => html.replace(/ data-built-from="[^"]*"/, '');
export const built = readFileSync(join(ROOT, 'Presentation.html'), 'utf8');

/** Extracts `html` (packed as built, or plain) into a fresh workspace and checks that building gives `html` back (unpacked, for a plain one); returns the workspace and what changed. */
export function roundTrip(html) {
  const w = workspace();
  writeFileSync(w.saved, html);
  const output = w.run('--extract', w.saved, ...(html.includes(' data-built-from="') ? [] : ['--force']));   // (a page made by hand says no source)
  w.run();
  const rebuilt = w.read('Presentation.html');
  assert.equal(unstamped(html.includes('<script data-deck-unpack') ? rebuilt : sourcePage(w.dir)), unstamped(html));   // (a plain page in: src/ holds it as it came, the build packs it again)
  return { ...w, output };
}
