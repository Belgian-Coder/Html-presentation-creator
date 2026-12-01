// build.py --extract: the built file and lightly edited copies of it go back into src/ and build to the same bytes.
// Runs in a temporary copy of build.py and src/ (needs Python; PYTHON overrides the command).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PYTHON = process.env.PYTHON || 'python';
const BANNER = (number, name) => `  <!-- ==================== TEMPLATE SLIDE ${number} · ${name} ==================== -->\n`;

/** A temporary copy of the project's build and source; `run` calls build.py there. */
function workspace() {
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

const built = readFileSync(join(ROOT, 'Presentation.html'), 'utf8');

/** Extracts `html` into a fresh workspace and checks that building gives `html` back; returns the workspace and what changed. */
function roundTrip(html) {
  const w = workspace();
  writeFileSync(w.saved, html);
  const output = w.run('--extract', w.saved);
  w.run();
  assert.equal(w.read('Presentation.html'), html);
  return { ...w, output };
}

test('extract: the built file changes nothing', () => {
  const w = roundTrip(built);
  assert.match(w.output, /extract: 0 part\(s\) changed/);
  rmSync(w.dir, { recursive: true, force: true });
});

test('extract: title, theme, an added slide and a removed slide', () => {
  const w = workspace();
  const names = readFileSync(join(ROOT, 'src', 'slides', 'order.txt'), 'utf8').split('\n').filter(Boolean);
  const last = names[names.length - 1].replace('.html', '');
  const lastSection = readFileSync(join(ROOT, 'src', 'slides', last + '.html'), 'utf8');
  // the last slide (banner and section) goes, a copy of it with a new name takes its place, so the numbers stay the same
  const from = built.lastIndexOf('  <!-- ==================== TEMPLATE SLIDE');
  const to = built.indexOf('  <!-- ==================== END OF THE SLIDES');
  const added = BANNER(String(names.length).padStart(2, '0'), 'added-slide') + lastSection.replace(`data-name="${last}"`, 'data-name="added-slide"');
  const html = (built.slice(0, from) + added + built.slice(to))
    .replace('<title>Presentation</title>', '<title>My edited talk</title>')
    .replace('"active": "Dark"', '"active": "Light"');
  writeFileSync(w.saved, html);
  const output = w.run('--extract', w.saved);
  assert.match(output, /shell\/head\.html/);
  assert.match(output, /data\/themes\.html/);
  assert.match(output, /slides\/added-slide\.html/);
  assert.match(output, new RegExp('slides/' + last + '\\.html \\(removed\\)'));
  assert.ok(!existsSync(join(w.dir, 'src', 'slides', last + '.html')));
  w.run();
  assert.equal(w.read('Presentation.html'), html);
  rmSync(w.dir, { recursive: true, force: true });
});

test('extract: a part whose second line was changed is still found by its banner', () => {
  const w = roundTrip(built.replace('   5b. EFFECTS (.fx-*, section 7 of the script)', '   5b. EFFECTS (renamed in a copy)'));
  assert.match(w.output, /css\/effects[^ ]*\.css/);
  rmSync(w.dir, { recursive: true, force: true });
});
