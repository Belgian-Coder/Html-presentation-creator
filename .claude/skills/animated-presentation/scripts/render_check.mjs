// render_check.mjs: opens an animated presentation file in a headless Chrome (or Edge) and checks that it really works:
//   - no script errors while it loads, while every slide is shown (each click played), and when the editor opens (E);
//   - every slide in the file is reachable, and nothing on a slide lies outside the slide (cut off when presenting),
//     no text is cut off inside its box;
//   - the order the audience sees when you present from the first slide with Next only (skipped and backup slides
//     are passed over): printed, and in report.json (presentingOrder, notShownWhenPresenting);
//   - a screenshot of every slide (its end state, after all its clicks: data-steps or the highest data-reveal-step)
//     for a person or a model to look at. A picture that proves nothing is a problem too: the slide still moving after
//     the wait (window.__deckSettled), another slide on screen, or click items not shown.
//
//   node render_check.mjs <file.html> [outDir] [--slide NAME] [--templates] [--width 1600 --height 900]
//   --templates: the slide templates (+ Slide layouts) are checked too, after the slides (?templates=1)
//   --slide a,b: only those slides (names, comma-separated)   --fast: shorter waits, no walk with Next (quick check while working)
//   --shard i/n: only every n-th slide from i (0-based), so n checks can run side by side; the editor check runs in shard 0
//
// Node 22+ (built-in WebSocket), Chrome or Edge installed (CHROME_PATH to choose). Nothing else, no npm packages.
// Writes <outDir>/NN-name.png and <outDir>/report.json; prints a summary; exit code 1 when there are problems.
// outDir defaults to <temp>/deck-render-check-<hash of the file's path>. The browser gets its own throw-away profile and is closed at the end,
// also when this script is force-stopped (a watchdog process closes it) or runs longer than 15 minutes.
// The browser (throw-away profile, Windows password-check answer, watchdog, sweep of old browsers, 30 s call limit) is
// browser.mjs, shared by render_check, theme_check and cue_parity: read its top comment before changing how a browser starts.
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { launch, sleep, parseOptions, openDeck, START_MS } from './browser.mjs';

/** With --fast every wait is this part of its time (and the walk with Next is skipped). */
const FAST_WAIT = 0.45;
const args = process.argv.slice(2);
const { onlySlide, onlySlides, shard, fast, wait, withTemplates, width, height } = parseOptions(args, { fastFactor: FAST_WAIT });
const [file, outArg] = args;
if (!file) { console.log('node render_check.mjs <file.html> [outDir] [--slide NAME] [--width W --height H]'); process.exit(2); }
const page = resolve(file);
// (one folder per checked file: two checks of two copies at the same time never share or clean up each other's folder)
const out = resolve(outArg || join(tmpdir(), 'deck-render-check-' + createHash('sha1').update(page).digest('hex').slice(0, 8) + (shard ? '-' + shard.i : '')));
mkdirSync(out, { recursive: true });

const { call, evaluate, waitFor, key, errors, close } = await launch({ width, height, minutes: fast ? 30 : 90 });

/** Page script: the selectors of slide rules whose cssText Chrome empties (a var() shorthand mixed with a longhand), editor and presenter rules left out. */
const EMPTIED_RULES = `(() => {
  const out = [], skip = /editor|presenter|rehearsal|narr|palette|anim-|tl-|kbd|gallery|share-|lang-|comment|code-card|welcome|op-|^html/;
  const walk = rules => [...rules].forEach(r => {
    if (r.type === 1) { if (/: ;/.test(r.cssText) && !/animation-/.test(r.cssText) && !skip.test(r.selectorText)) out.push(r.selectorText); }
    else if (r.cssRules && r.type !== 7) walk(r.cssRules);
  });
  [...document.styleSheets].forEach(sheet => {
    if (sheet.ownerNode && sheet.ownerNode.id === 'deckFonts') return;
    try { walk(sheet.cssRules); } catch (e) { /* unreadable sheet */ }
  });
  return out;
})()`;

const report = { file: page, size: { width, height }, slides: [], errors: [], editor: null, problems: [] };
try {
  if (!await openDeck({ call, waitFor }, page, { templates: withTemplates })) report.problems.push(`the presentation did not start (no active slide after ${START_MS / 1000} s)`);
  if (errors.length) report.problems.push('script errors at start-up: ' + errors.join(' | '));
  // (fresh browser storage: no remembered theme, draft or settings play a part)
  const slides = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].map(s => ({ name: s.dataset.name, title: s.dataset.title || '', steps: Math.max(Number(s.dataset.steps || 0), ...[...s.querySelectorAll('[data-reveal-step]')].map(e => Number(e.dataset.revealStep) || 0)), skip: s.hasAttribute('data-skip'), backup: s.hasAttribute('data-backup') }))`) || [];
  report.slideCount = slides.length;
  const LAYOUT = `(() => {
    const scene = document.querySelector('#stage > section.scene.is-active'); if (!scene) return { missing: true };
    const box = scene.getBoundingClientRect(), found = [];
    const name = e => e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/)[0] : '') + ' "' + (e.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 40) + '"';
    for (const e of scene.querySelectorAll('*')) {
      if (e.closest('.speaker-notes, [aria-hidden="true"], svg, script, style, template')) continue;
      const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) continue;
      const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      const margin = 2;
      if ((r.right > box.right + margin || r.bottom > box.bottom + margin || r.left < box.left - margin || r.top < box.top - margin) && (e.innerText || '').trim()) found.push('outside the slide: ' + name(e));
      if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && /(hidden|clip)/.test(s.overflowX + s.overflowY) && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2) && s.textOverflow !== 'ellipsis') found.push('text cut off in its box: ' + name(e));
    }
    return { found: [...new Set(found)].slice(0, 12), words: (scene.innerText || '').split(/\\s+/).filter(Boolean).length };
  })()`;
  // the picture is the slide's end state: the check waits until the slide has settled (at most 8 s; 10 s without --fast).
  // The file says when (window.__deckSettled: no finite animation running, numbers counted up, effects finished such as a
  // spinning wheel or a donut, decoration beside the slide such as confetti planned or still falling (at most a few seconds),
  // the slide's own script done); an older file without it: its finite animations have ended
  // (endless ones never do). A box caught half-way would look cut off (code-diff folds its red lines away).
  const SETTLED = `(() => { if (typeof window.__deckSettled === 'function') return window.__deckSettled(); const scene = document.querySelector('#stage > section.scene.is-active'); return !scene || !document.getAnimations().some(a => a.playState === 'running' && a.effect && a.effect.target && scene.contains(a.effect.target) && Number.isFinite(a.effect.getComputedTiming().endTime)); })()`;
  if (onlySlides) [...onlySlides].filter(name => !slides.some(slide => slide.name === name)).forEach(name => report.problems.push(`--slide ${name}: no such slide`));
  for (const [index, slide] of slides.entries()) {
    if ((onlySlides && !onlySlides.has(slide.name)) || (shard && index % shard.n !== shard.i)) continue;
    const before = errors.length;
    await evaluate(`location.hash = ${JSON.stringify(slide.name)}; true`);
    const shown = await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === ${JSON.stringify(slide.name)}`, 5000);
    await wait(1600);
    const counted = await evaluate(`(() => { const live = window.__deckCue && window.__deckCue.live(); return live ? live.steps : 0; })()`) || 0;   // (the page's own count: a chart that shows a series or a story column per click adds clicks the markup does not name)
    slide.steps = Math.max(slide.steps, counted);
    for (let step = 0; step < slide.steps; step++) { await key('ArrowRight', 'ArrowRight', 39); await wait(900); }   // every click of the slide
    await wait(600);
    const settleSeconds = fast ? 8 : 10;   // (only a slide still moving waits that long; a long build such as the browser mock-up takes 7 s)
    const settled = await waitFor(SETTLED, settleSeconds * 1000);
    // the cue the picture shows: the slide, and whether every click item is out (a press lost or held up: not its end)
    const cue = await evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'); return s ? { name: s.dataset.name, waiting: s.querySelectorAll('[data-reveal-step]:not(.is-revealed)').length } : {}; })()`).catch(() => ({}));
    const still = cue.name;
    const layout = await evaluate(LAYOUT).catch(e => ({ found: ['layout check failed: ' + e.message] }));
    const fileName = String(index + 1).padStart(2, '0') + '-' + slide.name + '.png';
    const shot = await call('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(out, fileName), Buffer.from(shot.result.data, 'base64'));
    const row = { number: index + 1, name: slide.name, title: slide.title, screenshot: join(out, fileName), shown, stayed: still === slide.name, settled, clicksWaiting: cue.waiting || 0, errors: errors.slice(before), layout: layout.found || [], words: layout.words };
    report.slides.push(row);
    if (!shown) report.problems.push(`slide ${slide.name}: could not be shown (#${slide.name})`);
    // a picture of the wrong slide, or of one still moving, is no proof: these count as problems too
    else if (!row.stayed) report.problems.push(`slide ${slide.name}: the picture shows slide "${still || 'none'}" (it moved on before the picture)`);
    else if (!settled) report.problems.push(`slide ${slide.name}: still moving after ${settleSeconds} s (an animation or effect had not finished in the picture)`);
    else if (row.clicksWaiting) report.problems.push(`slide ${slide.name}: ${row.clicksWaiting} click item(s) not shown in the picture (a click did not arrive)`);
    if (row.errors.length) report.problems.push(`slide ${slide.name}: script errors: ${row.errors.join(' | ')}`);
    row.layout.forEach(problem => report.problems.push(`slide ${slide.name}: ${problem}`));
  }
  // a slide rule whose cssText Chrome empties (a var() shorthand mixed with a longhand) loses its style in the picture export (pageCss copies cssText)
  if (!onlySlide) {
    const emptied = await evaluate(EMPTIED_RULES).catch(() => []);
    emptied.forEach(selector => report.problems.push(`CSS rule loses its style in the picture export (cssText has an empty value; write longhands only): ${selector}`));
  }
  // presenting from the first slide with Next only: which slides the audience sees, in which order (skipped and backup
  // slides are passed over), and that the talk reaches its last slide
  if (!onlySlide && !shard && !fast && slides.length) {
    await evaluate(`location.hash = ${JSON.stringify(slides[0].name)}; true`); await sleep(1200);
    // (some slides hold Next while they play, so a press that changes nothing is tried again after a pause; the walk
    //  ends when ten presses in a row change nothing, i.e. at the end of the talk, or at a time limit that grows with the talk)
    const seen = [];
    const stateNow = () => evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'); return s ? s.dataset.name + '|' + document.querySelectorAll('#stage > section.scene.is-active [data-reveal-step].is-revealed, #stage > section.scene.is-active .is-revealed').length + '|' + (s.className || '') : ''; })()`);
    let still = 0;
    const end = Date.now() + Math.max(180000, slides.reduce((sum, slide) => sum + slide.steps + 1, 0) * 2000);
    while (still < 10 && Date.now() < end) {
      const before = await stateNow();
      const name = before.split('|')[0];
      if (name && seen[seen.length - 1] !== name) seen.push(name);
      await key('ArrowRight', 'ArrowRight', 39); await sleep(700);
      still = (await stateNow()) === before ? still + 1 : 0;
    }
    report.presentingOrder = seen;
    if (still < 10) report.problems.push('the walk with Next did not finish in time: the slides after it were not checked');
    const skipped = slides.filter(slide => !seen.includes(slide.name) && !slide.name.startsWith('template-')).map(slide => slide.name);   // (layouts are not part of the talk: --templates checks them one by one above)
    report.notShownWhenPresenting = skipped;
  }
  // the editor opens (E) without errors, and shows the slides
  if (!onlySlide && (!shard || shard.i === 0)) {
    const before = errors.length;
    await evaluate(`location.hash = ${JSON.stringify(slides[0]?.name || '')}; true`); await sleep(500);
    await key('e', 'KeyE', 69);
    const opened = await waitFor(`!!document.querySelector('.editor:not([hidden]) .editor-stage .scene')`, 8000);
    const wanted = slides.filter(slide => !withTemplates || !slide.name.startsWith('template-')).length;
    if (opened) await waitFor(`document.querySelectorAll('.editor-slide-list > li').length >= ${wanted}`, 8000);   // (the editor paints its bars and slide first, the list a moment later)
    const listed = opened ? await evaluate(`document.querySelectorAll('.editor-slide-list > li').length`) : 0;
    report.editor = { opened, slidesListed: listed, errors: errors.slice(before) };
    const hasEditorPart = await evaluate(`!document.getElementById('deck')?.hasAttribute('data-no-editor')`);   // (a copy without the editor says so on #deck: then E opening nothing is right)
    if (!opened && hasEditorPart) report.problems.push('the editor (E) did not open');
    else if (!opened) report.editor.leanCopy = true;
    else if (listed !== slides.filter(slide => !withTemplates || !slide.name.startsWith('template-')).length) report.problems.push(`the editor lists ${listed} slides, the file has ${slides.length}`);   // (templates are no slides in the editor)
    if (report.editor.errors.length) report.problems.push('editor: script errors: ' + report.editor.errors.join(' | '));
    if (opened) { const shot = await call('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, '00-editor.png'), Buffer.from(shot.result.data, 'base64')); }
  }
  report.errors = errors;
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 1));
  await close();
}
console.log(`${report.slides.length} slides checked, ${report.errors.length} script errors, ${report.problems.length} problems. Screenshots and report.json: ${out}`);
if (report.presentingOrder) console.log('Presenting with Next: ' + report.presentingOrder.join(' → ') + (report.notShownWhenPresenting.length ? '   (passed over: ' + report.notShownWhenPresenting.join(', ') + ')' : ''));
report.problems.forEach(problem => console.log('  - ' + problem));
process.exit(report.problems.length || report.errors.length ? 1 : 0);
