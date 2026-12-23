// build.py --extract (part 2 of 3; helpers in extract-helpers.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { BANNER, ROOT, workspace, built, unstamped } from './extract-helpers.mjs';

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
    .replace(/<title[^>]*>Presentation<\/title>/, '<title>My edited talk</title>')
    .replace('"active": "Dark"', '"active": "Light"');
  writeFileSync(w.saved, html);
  const output = w.run('--extract', w.saved);
  assert.match(output, /shell\/head\.html/);
  assert.match(output, /data\/themes\.html/);
  assert.match(output, /slides\/added-slide\.html/);
  assert.match(output, new RegExp('slides/' + last + '\\.html \\(removed\\)'));
  assert.ok(!existsSync(join(w.dir, 'src', 'slides', last + '.html')));
  w.run();
  assert.equal(unstamped(w.read('Presentation.html')), unstamped(html));
  rmSync(w.dir, { recursive: true, force: true });
});
