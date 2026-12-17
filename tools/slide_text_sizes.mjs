// slide_text_sizes.mjs: lists the text on the slides that the audience reads at less than 22 px on a 1920x1080 screen.
//   node tools/slide_text_sizes.mjs Presentation.html [--slide a,b] [--min 22] [--width 1920 --height 1080] [--all]
// Every slide is shown at its last click (data-steps); every text part is measured by what the audience sees (the computed font size times the
// zoom of its parents times the scale of the slide). Parts that are not meant to be read from the back of the room are skipped: decorative
// and mock-up interface (the allowlist FLOOR_EXEMPT below, one selector and a reason each), the speaker notes, hidden parts.
// Prints one line per element class (selector, size, text sample); exit code 1 when a part under the floor is not on the allowlist.
// The static twin that runs in `python test.py --quick` is tools/lint_slide_text_floor.py (CSS only, no browser).
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { launch, sleep, parseOptions, openDeck, START_MS } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** Selectors of text that stays under the floor on purpose (mock-up screens, picture credits, decoration, small print): selector, then why. */
export const FLOOR_EXEMPT = [
  ['.fx-browser, .fx-chat, .fx-terminal, .fx-code, .fx-phone, .fx-device, .fx-mock, .mock', 'mock-up interface drawn as a picture of a screen'],
  ['.picture-credit, .credit, figcaption small, .quote-source, .footnote, .source, .fx-source', 'credits and sources are small print'],
  ['[data-check-quiet]', 'faded on purpose (small print of a mock screen)'],
  ['.fx-keys, .keycap, kbd', 'a drawn key'],
];

const args = process.argv.slice(2);
const options = parseOptions(args, { fastFactor: .45 });
const min = Number(options.flag('--min', 22));
const showAll = args.includes('--all') && (args.splice(args.indexOf('--all'), 1), true);
const { onlySlides } = options;
const width = options.width === 1600 ? 1920 : options.width, height = options.height === 900 ? 1080 : options.height;
const file = args[0] ? resolve(args[0]) : join(dirname(fileURLToPath(import.meta.url)), '..', 'Presentation.html');

const MEASURE = `(() => {
  const exempt = ${JSON.stringify(FLOOR_EXEMPT.map(row => row[0]).join(','))};
  const scene = document.querySelector('#stage > section.scene.is-active'); if (!scene) return [];
  const scale = scene.offsetWidth ? scene.getBoundingClientRect().width / scene.offsetWidth : 1, out = [];
  const label = e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/).filter(c => !/^(is-|fx-live|fx-still|reveal)/.test(c)).slice(0, 2).join('.') : '');
  for (const e of scene.querySelectorAll('*')) {
    if (e.closest('.speaker-notes, script, style, template, [hidden]') || (e.closest('svg') && !/^(text|tspan)$/.test(e.localName))) continue;
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1)) continue;
    const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .2) continue;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    if ([...(function* () { for (let n = e; n && n !== scene; n = n.parentElement) yield n; })()].some(n => /inset\\(50%\\)/.test(getComputedStyle(n).clipPath))) continue;   // (the table a chart keeps for screen readers)
    let zoom = 1; for (let n = e; n && n !== scene; n = n.parentElement) zoom *= parseFloat(getComputedStyle(n).zoom) || 1;
    const px = Math.round(parseFloat(s.fontSize) * zoom * scale * 10) / 10;
    out.push({ px, selector: label(e), exempt: !!e.closest(exempt), text: [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').slice(0, 30) });
  }
  return out;
})()`;

const { call, evaluate, waitFor, key, close } = await launch({ width, height });
const found = new Map();   // "selector size" -> { px, selector, text, slides: Set }
try {
  if (!await openDeck({ call, waitFor }, file)) { console.log('the presentation did not start'); process.exitCode = 2; } else {
    await sleep(1500);
    const slides = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].map(s => ({ name: s.dataset.name, steps: Math.max(Number(s.dataset.steps || 0), ...[...s.querySelectorAll('[data-reveal-step]')].map(e => Number(e.dataset.revealStep) || 0), 0) }))`);
    for (const slide of slides) {
      if (onlySlides && !onlySlides.has(slide.name)) continue;
      await evaluate(`location.hash = ${JSON.stringify(slide.name)}; true`);
      await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === ${JSON.stringify(slide.name)}`, 5000);
      await sleep(1200);
      const counted = await evaluate(`(() => { const live = window.__deckCue && window.__deckCue.live(); return live ? live.steps : 0; })()`) || 0;
      for (let step = 0; step < Math.max(slide.steps, counted); step++) { await key('ArrowRight', 'ArrowRight', 39); await sleep(700); }
      await sleep(900);
      for (const row of await evaluate(MEASURE)) {
        if (row.px >= min && !showAll) continue;
        const id = row.selector + ' ' + Math.round(row.px);
        if (!found.has(id)) found.set(id, { ...row, slides: new Set() });
        found.get(id).slides.add(slide.name);
      }
    }
  }
} finally { await close(); }
let loose = 0;
for (const row of [...found.values()].sort((a, b) => a.px - b.px)) {
  if (!row.exempt) loose++;
  console.log((row.exempt ? '  (exempt) ' : '  ') + row.px + ' px  ' + row.selector + '  "' + row.text + '"  on ' + [...row.slides].join(', '));
}
console.log(loose + ' text part(s) under ' + min + ' px at ' + width + 'x' + height + ' (not exempt)');
if (loose) process.exitCode = 1;
