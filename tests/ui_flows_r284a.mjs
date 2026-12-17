// ui_flows part r284a (round 284, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r284a node tests/ui_flows.mjs).
//   Layouts with real content: Compare, Plans, Checklist, Versus and Kanban filled with long words and with 8 points at 1280x720 and 1024x768:
//   no text outside its slide, no two text boxes over each other, no text under the floor (1.4rem of the slide, 14 px at 1024 wide).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const WORD = 'Donaudampfschifffahrtsgesellschaft';   // (34 letters)
const MORE = n => Array.from({ length: n }, (_, i) => 'Point ' + (i + 1) + ' with a sentence that wraps');
const lis = (n, tag = '') => MORE(n).map(t => `<li${tag}>${t}</li>`).join('');

/** The text of a template section of the page, renamed `to`. */
function sectionOf(html, name, to) {
  const start = html.indexOf('<section class="scene" data-name="' + name + '"'), end = html.indexOf('</section>', start) + 10;
  return html.slice(start, end).replace('data-name="' + name + '"', 'data-name="' + to + '"').replace(/<aside[\s\S]*?<\/aside>/, '');
}

/** The five layouts filled for `kind` ('word': a long word in every title; 'many': 8 points), as [name, markup]. */
export function fills(html, kind) {
  const many = kind === 'many' || kind === 'five';
  const out = [];
  let s = sectionOf(html, 'template-compare', 'r284-compare');
  s = many ? s.replace(/<ul>[\s\S]*?<\/ul>/g, `<ul>${lis(8)}</ul>`) : s.replace('<h3>Before</h3>', `<h3>${WORD}</h3>`).replace('<h3>After</h3>', `<h3>${WORD}</h3>`);
  out.push(['r284-compare', s]);
  s = sectionOf(html, 'template-plans', 'r284-plans');
  const plansList = kind === 'many' ? Array.from({ length: 8 }, (_, i) => `<li>Feature ${i + 1} included</li>`).join('') : kind === 'five' ? lis(5) : '';
  s = plansList ? s.replace(/<ul>[\s\S]*?<\/ul>/g, `<ul>${plansList}</ul>`) : s.replace(/<h3>[^<]*<\/h3>/g, `<h3>${WORD}</h3>`);
  out.push(['r284-plans', s]);
  s = sectionOf(html, 'template-checklist', 'r284-checklist');
  s = many ? s.replace(/<ul class="big-list"[^>]*>[\s\S]*?<\/ul>/, `<ul class="big-list" data-bullets="box">${MORE(8).map((t, i) => `<li data-reveal-step="${i + 1}" data-reveal-effect="tick"><span>${t}</span></li>`).join('')}</ul>`) : s.replace(/<span>Content reviewed<\/span>/, `<span>${WORD} ${WORD}</span>`);
  out.push(['r284-checklist', s]);
  s = sectionOf(html, 'template-versus', 'r284-versus');
  s = many ? s.replace(/<ul>[\s\S]*?<\/ul>/g, `<ul>${lis(5)}</ul>`) : s.replace('<h3>Build it</h3>', `<h3>${WORD}</h3>`).replace('<h3>Buy it</h3>', `<h3>${WORD}</h3>`);
  out.push(['r284-versus', s]);
  s = sectionOf(html, 'template-kanban', 'r284-kanban');
  s = s.replace('<h3>To do</h3>', '<h3>' + (many ? 'To do' : 'A very long column title that names the whole stage of the work it holds, its owner, the date and more words') + '</h3>');
  out.push(['r284-kanban', s]);
  return out;
}

/** The part, with the helpers of ui_flows.mjs. */
export async function r284a({ call, evaluate, waitFor, sleep, check, problems, leavePage, page, folder, startEditor }) {
  const html = readFileSync(page, 'utf8');
  const measure = name => evaluate(`(() => { const s = document.querySelector('#stage > section.scene[data-name="${name}"]'); if (!s) return ['no slide']; s.classList.add('is-active');
    const sr = s.getBoundingClientRect(), k = sr.width / s.offsetWidth, found = [], leaves = [];
    for (const e of s.querySelectorAll('*')) { if (e.closest('aside, svg, .sr-only, [aria-hidden="true"]')) continue; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue;
      const r = e.getBoundingClientRect(); if (!r.width) continue; leaves.push([e, r]);
      if (r.right > sr.right + 2 || r.left < sr.left - 2 || r.bottom > sr.bottom + 2 || r.top < sr.top - 2) found.push('outside: ' + e.textContent.trim().slice(0, 24));
      if (e.scrollWidth > e.clientWidth + 2) found.push('spills: ' + e.textContent.trim().slice(0, 24));
      const fs = parseFloat(cs.fontSize) * k; if (fs < 1.5 * parseFloat(getComputedStyle(document.documentElement).fontSize) * k && !e.matches('.eyebrow, small, .plan-ribbon, .vs-badge')) found.push('small ' + fs.toFixed(1) + ': ' + e.textContent.trim().slice(0, 24)); }
    for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) { const [a, A] = leaves[i], [b, B] = leaves[j]; if (a.contains(b) || b.contains(a)) continue;
      if (Math.min(A.right, B.right) - Math.max(A.left, B.left) > 6 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 6) found.push('overlap: ' + a.textContent.trim().slice(0, 16) + ' x ' + b.textContent.trim().slice(0, 16)); }
    return [...new Set(found)]; })()`);
  for (const kind of ['word', 'many', 'five']) {
    const list = fills(html, kind);
    const file = join(folder, 'r284a-' + kind + '.html');
    writeFileSync(file, html.replace('<!-- ==================== END OF THE SLIDES', list.map(x => x[1]).join('\n') + '<!-- ==================== END OF THE SLIDES'));
    for (const [width, height] of [[1280, 720], [1024, 768]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await leavePage(pathToFileURL(file).href);
      await waitFor(`!!document.querySelector('#stage > section.scene.is-active')`, 60000); await sleep(800);
      for (const [name] of list) {
        await evaluate(`location.hash = '#${name}'; 1`); await sleep(1500);
        const found = await measure(name).catch(() => ['measure failed']);
        check(!found.length, `r284a: ${kind} ${width}x${height} ${name}: ${found.join(' | ')}`);
      }
    }
  }

  // ---- G6: a nested list in a Compare column of 5 points keeps its own size (not shrunk twice) ----
  const nested = sectionOf(html, 'template-compare', 'r284-nested').replace(/<ul>[\s\S]*?<\/ul>/, `<ul>${lis(4)}<li>Parent<ul><li>Child one</li><li>Child two</li></ul></li></ul>`);
  const nestedFile = join(folder, 'r284a-nested.html');
  writeFileSync(nestedFile, html.replace('<!-- ==================== END OF THE SLIDES', nested + '<!-- ==================== END OF THE SLIDES'));
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await leavePage(pathToFileURL(nestedFile).href);
  await waitFor(`!!document.querySelector('#stage > section.scene.is-active')`, 60000); await sleep(800);
  await evaluate(`location.hash = '#r284-nested'; 1`); await sleep(1500);
  const sizes = await evaluate(`(() => { const u = document.querySelector('[data-name="r284-nested"] .compare-column ul'); const top = u.querySelector(':scope > li'), kid = u.querySelector('li li'); return [parseFloat(getComputedStyle(top).fontSize), parseFloat(getComputedStyle(kid).fontSize)]; })()`);
  check(sizes[1] >= sizes[0] * 0.99 || sizes[1] >= sizes[0] - 0.5, 'r284a G6: a nested list is shrunk again inside a Compare column of 5 points: ' + sizes);

  // ---- G1: typing a third line into a Kanban card in the editor shows it (the 2-line clamp is off while typing) ----
  if (!await startEditor(1366, 768, false, join(folder, 'r284a-many.html'), 'r284-kanban')) { problems.push('r284a G1: the editor did not open'); return; }
  const clamp = await evaluate(`(() => { const s = document.querySelector('.editor-stage .fx-kanban .fx-card > span'); if (!s) return 'no card'; if (!s.isContentEditable) return 'not editable'; s.focus();
    const c = getComputedStyle(s); return c.webkitLineClamp + '|' + c.overflow; })()`);
  check(clamp === 'none|visible', 'r284a G1: a Kanban card keeps its 2-line clamp while its text is typed: ' + clamp);
}
