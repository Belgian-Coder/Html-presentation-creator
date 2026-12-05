// cue_parity.mjs: checks that every way of showing a slide's click state shows the SAME state.
//   The cue state of a slide (click items shown, what is dimmed, what the effects show, the words a viewer can read) is set
//   by one function in the file (applyCueState). This script plays every slide live (real Next presses, waits until it has
//   settled) and compares the live state at the start, a middle click and the end with the still copy (thumbnails, print,
//   previews: window.__deckCue.still) and the picture export (Save slides as pictures; the editor is opened for it).
//   Compared: each click item (is-revealed, is-dimmed, visible or not; also the ones an effect makes), the slide's focus
//   mark, each effect's classes, and the readable words outside the effects.
//
//   node cue_parity.mjs <file.html> [--templates] [--slide a,b] [--fast] [--json out.json] [--width 1600 --height 900]
//   --templates: the slide templates (+ Slide layouts) too (?templates=1)   --slide a,b: only those slides   --fast: shorter waits
//   --shard i/n: only every n-th slide from i (0-based), so n checks can run side by side
//
//   Documented exceptions (not compared): a slide without clicks plays by itself, so only its click items are compared;
//   at the end the still copy (a handout) shows nothing dimmed and the written items of an effect that draws itself live
//   (a terminal), so only is-revealed is compared there; the run-state marks of an effect (fx-live, fx-first,
//   fx-still, fx-paused, fx-open, *-instant, is-*), its run-time parts and the words it draws itself (a rolling number); the inert / aria-hidden marks (a still
//   copy is hidden from assistive technology as a whole); the layer boxes of the pyramid (drawn undrawn live, so a box is shown
//   before its click, hidden in a copy: only is-revealed is compared); a faded-out click item counts as hidden (opacity under .15).
//   Exit code 1 when there are differences, 2 when the check could not run.
//
// Node 22+ (built-in WebSocket), Chrome or Edge installed (CHROME_PATH to choose). Nothing else, no npm packages.
// (The browser limit here is 25 minutes.)
// The browser (throw-away profile, Windows password-check answer, watchdog, sweep of old browsers, 30 s call limit) is
// browser.mjs, shared by render_check, theme_check and cue_parity: read its top comment before changing how a browser starts.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, sleep } from './browser.mjs';

const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const onlySlide = flag('--slide', null);
const onlySlides = onlySlide ? new Set(onlySlide.split(',')) : null;
const shardArg = flag('--shard', null), shard = shardArg ? { i: Number(shardArg.split('/')[0]), n: Number(shardArg.split('/')[1]) } : null;   // --shard i/n: every n-th slide from i (n checks run side by side)
const jsonOut = flag('--json', null);
const fast = args.includes('--fast'); if (fast) args.splice(args.indexOf('--fast'), 1);
const wait = ms => sleep(fast ? Math.round(ms * .5) : ms);
const withTemplates = args.includes('--templates'); if (withTemplates) args.splice(args.indexOf('--templates'), 1);
const width = Number(flag('--width', 1600)), height = Number(flag('--height', 900));
const [file] = args;
if (!file) { console.log('node cue_parity.mjs <file.html> [--templates] [--slide a,b] [--fast] [--json out.json]'); process.exit(2); }
const page = resolve(file);

const { call, evaluate, waitFor, key, errors, close } = await launch({ width, height, minutes: 25 });

const ACTIVE = `document.querySelector('#stage > section.scene.is-active')`;
const SETTLED = `(() => typeof window.__deckSettled !== 'function' || window.__deckSettled())()`;
const LIVE = `(() => { const state = window.__deckCue.live(); return state ? JSON.stringify(state) : 'null'; })()`;
const pyramids = new Set();   // (the slides that hold a pyramid effect: found by its element in the page, never by a slide name)
const report = { file: page, slides: 0, comparisons: 0, differences: [], notes: [] };

/** Differences between the live state and a still state of one slide at one step. */
function compare(slide, step, total, path, live, still) {
  const found = [], add = (kind, a, b) => found.push({ slide, step, total, path, kind, live: String(a).slice(0, 160), still: String(b).slice(0, 160) });
  const end = total > 0 && step >= total, plain = item => (end || pyramids.has(slide) ? item.split(' ').slice(0, 3).join(' ') : item);   // (the end of print and thumbnails: nothing dimmed, a handout, and an effect's written items shown where the live effect draws its own)
  const same = (kind, a, b, norm = text => text) => { const at = a.length === b.length ? a.findIndex((item, index) => norm(item) !== norm(b[index])) : 0; if (a.length !== b.length || at >= 0) add(kind, a[at] ?? a.length, b[at] ?? b.length); };
  same('items', live.items, still.items, plain);
  if (!total) return found;   // (a slide without clicks plays by itself: its effects and words move with time, a still shows them settled)
  if (!end && live.focus !== still.focus) add('focus', live.focus, still.focus);
  same('effects', live.fx, still.fx);
  if (live.text.replace(/\s/g, '') !== still.text.replace(/\s/g, '')) add('words', live.text, still.text);
  return found;
}

try {
  await call('Page.navigate', { url: pathToFileURL(page).href + (withTemplates ? '?templates=1' : '') });
  if (!await waitFor(`document.readyState === 'complete' && !!${ACTIVE}`, 60000)) throw new Error('the presentation did not start (no active slide after 60 s)');
  if (!await evaluate(`!!window.__deckCue`)) throw new Error('this file has no window.__deckCue (an older version of the presentation)');
  const names = (await evaluate(`[...document.querySelectorAll('#stage > section.scene')].map(scene => scene.dataset.name)`)).filter((name, index) => (!onlySlides || onlySlides.has(name)) && (!shard || index % shard.n === shard.i));
  (await evaluate(`[...document.querySelectorAll('#stage > section.scene')].filter(scene => scene.querySelector('.fx-pyramid')).map(scene => scene.dataset.name)`) || []).forEach(name => pyramids.add(name));
  const live = new Map();   // slide name -> { total, states: { step: state } }
  // phase A: each slide played with Next presses, and the page's still copy (print, thumbnails, preview) at the start, a middle click and the end
  for (const name of names) {
    await evaluate(`location.hash = ${JSON.stringify(name)}; true`);
    if (!await waitFor(`${ACTIVE}?.dataset.name === ${JSON.stringify(name)}`, 5000)) { report.notes.push(`${name}: could not be shown`); continue; }
    await wait(900);
    await waitFor(SETTLED, 10000);
    const start = JSON.parse(await evaluate(LIVE));
    const total = start.steps, points = [...new Set([0, total >= 2 ? Math.floor(total / 2) : 0, total])];
    const states = { 0: start };
    live.set(name, { total, states });
    for (let step = 1; step <= total; step++) {
      for (let attempt = 0; attempt < 3; attempt++) {   // (a slide that plays holds the next press: it is tried again)
        await key('ArrowRight', 'ArrowRight', 39);
        if (await waitFor(`window.__deckCue.live()?.step === ${step}`, 1500)) break;
      }
      if (!points.includes(step)) { await wait(250); continue; }
      await wait(500);
      await waitFor(SETTLED, 10000);
      states[step] = JSON.parse(await evaluate(LIVE));
      if (states[step]?.step !== step) { report.notes.push(`${name}: could not reach click ${step}`); delete states[step]; }
    }
    for (const step of points.filter(step => states[step])) {
      const still = JSON.parse(await evaluate(`JSON.stringify(window.__deckCue.still(${JSON.stringify(name)}, ${step}))`));
      report.comparisons++;
      report.differences.push(...compare(name, step, total, 'copy', states[step], still));
    }
    report.slides++;
  }
  // phase B: the picture export (Save slides as pictures) needs the editor open
  await key('e', 'KeyE', 69);
  if (!await waitFor(`!!document.querySelector('.editor:not([hidden]) .editor-stage .scene') && typeof window.__deckCuePicture === 'function'`, 10000)) report.notes.push('the editor did not open: the picture export was not compared');
  else for (const [name, { total, states }] of live) {
    for (const step of Object.keys(states).map(Number)) {
      const picture = JSON.parse(await evaluate(`JSON.stringify(window.__deckCuePicture(${JSON.stringify(name)}, ${step}))`));
      report.comparisons++;
      report.differences.push(...compare(name, step, total, 'picture', states[step], picture));
    }
  }
} catch (error) {
  console.error('The check failed: ' + (error?.message || error)); process.exitCode = 2;
} finally {
  report.errors = errors;
  if (jsonOut) { try { writeFileSync(resolve(jsonOut), JSON.stringify(report, null, 1)); } catch { /* not writable */ } }
  await close();
}
console.log(`${report.slides} slides, ${report.comparisons} comparisons, ${report.differences.length} differences, ${errors.length} script errors.`);
report.differences.slice(0, 60).forEach(d => console.log(`  - ${d.slide} click ${d.step}/${d.total} [${d.path}] ${d.kind}: live "${d.live}" | still "${d.still}"`));
if (report.differences.length > 60) console.log(`  ... ${report.differences.length - 60} more (use --json)`);
report.notes.forEach(note => console.log('  note: ' + note));
errors.forEach(text => console.log('  script error: ' + text));
process.exit(process.exitCode || (report.differences.length || errors.length ? 1 : 0));
