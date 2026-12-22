// calm_loops.mjs: Settings › Calm motion stops the decorative endless loops (the calm-motion rules in src/css/print.css).
//   Puts the slides of tests/fixtures/calm-loops.html (iceberg waves, constellation, slow zoom, drifting background, parallax, cube)
//   into a copy of Presentation.html, shows each one to its last click, and lists the endless animations that run on it:
//   without Calm motion each fixture slide must loop (else the fixture no longer tests anything), with it none may run.
//   The count-ups show their final number at once with Calm motion too (the numbers slide of the deck is checked for it).
//
//   node tests/calm_loops.mjs [Presentation.html]     exit 1 when a loop goes on under Calm motion, 2 when the check could not run
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, openDeck, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const page = resolve(process.argv[2] || join(here, '..', 'Presentation.html'));
const MARK = '<!-- ==================== END OF THE SLIDES';
const html = readFileSync(page, 'utf8');
if (!html.includes(MARK)) { console.log('calm_loops: no END OF THE SLIDES mark in ' + page); process.exit(2); }
const fixture = readFileSync(join(here, 'fixtures', 'calm-loops.html'), 'utf8').replace(/^<!--[\s\S]*?-->\s*/, '');
const names = [...fixture.matchAll(/data-name="(calm-[a-z-]+)"/g)].map(match => match[1]);
const folder = mkdtempSync(join(tmpdir(), 'calm-loops-'));
const file = join(folder, 'calm-loops.html');
writeFileSync(file, html.replace(MARK, fixture + '  ' + MARK));

/** The endless animations running on the slide on screen, as "element|animation" lines. */
const LOOPS = `(() => { const scene = document.querySelector('#stage > section.scene.is-active'); const out = [];
  for (const a of document.getAnimations()) { const t = a.effect && a.effect.target; if (!t || a.playState !== 'running' || !scene.contains(t)) continue;
    if (a.effect.getComputedTiming().iterations !== Infinity) continue;
    out.push(t.tagName.toLowerCase() + '.' + String(t.className && t.className.baseVal !== undefined ? t.className.baseVal : t.className).trim().split(/\\s+/).slice(0, 2).join('.') + '|' + (a.animationName || a.id || 'script')); }
  return [...new Set(out)]; })()`;

const { call, evaluate, waitFor, key, errors, close } = await launch({ width: 1600, height: 900, minutes: 5 });
const problems = [];
try {
  if (!await openDeck({ call, waitFor }, file)) { console.log('calm_loops: the presentation did not start'); process.exitCode = 2; }
  else {
    for (const calm of [false, true]) {
      await evaluate(`document.documentElement.classList.toggle('calm-motion', ${calm}); 1`);
      for (const name of names) {
        await evaluate(`location.hash = '#${name}'; 1`);
        await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === '${name}'`, 10000);
        await sleep(900);
        for (let i = 0; i < 4; i++) { await key('ArrowRight'); await sleep(350); }   // (to its last click; a click more would leave the slide, so the slide is asked again)
        if (await evaluate(`document.querySelector('#stage > section.scene.is-active')?.dataset.name`) !== name) { await evaluate(`location.hash = '#${name}'; 1`); await sleep(900); }
        await sleep(600);
        const loops = await evaluate(LOOPS);
        if (calm && loops.length) problems.push(name + ' loops under Calm motion: ' + loops.join(', '));
        if (!calm && !loops.length) problems.push(name + ' does not loop without Calm motion (the fixture tests nothing)');
      }
    }
    // the count-ups: under Calm motion the numbers slide shows its final numbers as it comes on
    await evaluate(`location.hash = '#numbers'; 1`);
    await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === 'numbers'`, 10000);
    await sleep(250);
    const numbers = await evaluate(`Array.from(document.querySelectorAll('#stage > section.scene.is-active .count-up')).map(n => n.textContent.trim() + '=' + n.dataset.to)`);
    const counting = (numbers || []).filter(pair => { const [shown, to] = pair.split('='); return parseFloat(shown.replace(/[^\d.,-]/g, '').replace(',', '.')) !== parseFloat(to); });
    if (counting.length) problems.push('numbers counts up under Calm motion: ' + counting.join(', '));
    if (errors.length) problems.push('script errors: ' + errors.slice(0, 3).join(' | '));
  }
} finally {
  await close();
  rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(`calm_loops: ${names.length} fixture slides, ${problems.length} problems`);
problems.forEach(problem => console.log('  ' + problem));
if (problems.length) process.exitCode = 1;
