// ui_flows part r302a (round 302, fixer A: the layouts review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r302a node tests/ui_flows.mjs).
//   L1 one corner scale: the cards, figures, columns and answers of the layouts take --radius-s/m/l/xl (8, 12, 18, 28 px times the theme's --radius-scale).
//   L2 the Quote: one large faint opening mark above the words, no closing mark, the name in the body font at 28 px.
//   L3 the room under the heading: code, fireworks and notifications stand in the middle of it; quiz answers and before/after columns centre their words.
//   L4 the heatmap under a French heading on two lines keeps 64 px under its key; the labels of stacked and story charts are 24 px or more on a 1920 screen.
//   L5 a light theme: the pyramid's layers and the funnel's steps are pale tints with dark words.
//   L6 a calm first state: the roadmap, the funnel and the pyramid show their places before the first click; the click items stay hidden from a screen reader.
//   L7 the cube reads as a cube at rest (turned, so a second face shows); the particles keep a faint copy of the words while they gather.
//   L8 the applause and camera words are slide texts: a French deck shows them in French.
//   L9 + New slide: "chart" puts the chart layouts first (no Org chart in the top 8), "compare" the Compare tab's own, "chronologie" no timer or break; the sign of a words-only layout is a small badge top left.
import { opened } from './helpers.mjs';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

/** The part, with the helpers of ui_flows.mjs. */
export async function r302a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page, folder, startEditor }) {
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const open = opened(problems, 'ui_r302a open', async (file, slide, steps = 'all') => {
    await call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await leavePage(pathToFileURL(file).href + '?templates=1#' + slide);
    if (!await waitFor(started + ` && document.querySelector('#stage > section.scene.is-active').dataset.name === ${JSON.stringify(slide)}`, 60000)) { problems.push('r302a: ' + slide + ' did not open'); return false; }
    await sleep(1600);
    const count = steps === 'all' ? (await evaluate(`(() => { const l = window.__deckCue && window.__deckCue.live(); return l ? l.steps : 0; })()`) || 0) : steps;
    for (let k = 0; k < count; k++) { await press('ArrowRight'); await sleep(700); }
    await sleep(900);
    return true;
  });
  const ACTIVE = `document.querySelector('#stage > section.scene.is-active')`;
  const themes = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'themes.html'), 'utf8')   // (from the repository, not beside the page: the suite runs a copy in .work/suite);
  const light = JSON.parse('{' + /"Light": \{([\s\S]*?)\}/.exec(themes)[1] + '}');   // (the real Light theme's tokens)
  const LIGHT = `(() => { const r = document.documentElement; Object.entries(${JSON.stringify(light)}).forEach(([k, v]) => { if (/^--color-/.test(k)) r.style.setProperty(k, v); }); r.style.colorScheme = 'light'; return 1; })()`;
  const LUMA = `const luma = c => { const m = c.match(/[\\d.]+/g).map(Number); const unit = /^color\\(srgb/.test(c) ? 1 : 255; const [r, g, b] = m.slice(0, 3).map(v => { v /= unit; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };`;
  try {
    // ---- L1 one corner scale ----
    if (await open(page, 'template-quiz')) {
      const radii = await evaluate(`(() => { const out = {}; for (const name of ['template-cards', 'template-stats', 'template-compare', 'template-quiz', 'template-agenda', 'template-process', 'template-plans', 'template-kanban']) {
        const sc = document.querySelector('section.scene[data-name="' + name + '"]'); if (!sc) continue;
        const el = sc.querySelector('.card, .stat, .compare-column, .agenda-item, .process-steps li, .plan-card, .fx-lane'); if (!el) continue;
        out[name] = parseFloat(getComputedStyle(el).borderTopLeftRadius); }
        const sc = ${ACTIVE}; return { radii: out, l: getComputedStyle(sc).getPropertyValue('--radius-l').trim(), m: getComputedStyle(sc).getPropertyValue('--radius-m').trim() }; })()`);
      check(Object.keys(radii.radii).length >= 6 && Object.values(radii.radii).every(r => [8, 12, 18, 28].includes(Math.round(r))), 'r302a L1: a card of a layout has a corner off the scale ' + JSON.stringify(radii));
      check(/calc\(18px/.test(radii.l) || radii.l === '18px', 'r302a L1: --radius-l is not 18 px times the scale ' + JSON.stringify(radii));
      const quiz = await evaluate(`getComputedStyle(${ACTIVE}.querySelector('.quiz-answers > .card')).alignContent`);
      check(quiz === 'center', 'r302a L3: a quiz answer does not centre its words in its box (' + quiz + ')');
    }

    // ---- L2 the Quote ----
    if (await open(page, 'template-quote')) {
      const quote = await evaluate(`(() => { const q = ${ACTIVE}.querySelector('.quote'), s = ${ACTIVE}.querySelector('.quote-source'), b = getComputedStyle(q, '::before'), a = getComputedStyle(q, '::after'), body = getComputedStyle(document.documentElement).getPropertyValue('--font-body').trim();
        const k = ${ACTIVE}.getBoundingClientRect().width / ${ACTIVE}.offsetWidth;
        return { mark: parseFloat(b.fontSize), markOpacity: +b.opacity, after: a.content, words: parseFloat(getComputedStyle(q).fontSize), source: parseFloat(getComputedStyle(s).fontSize), font: getComputedStyle(s).fontFamily, body, k,
          markAbove: parseFloat(getComputedStyle(q).paddingTop) > 40 }; })()`);
      check(quote.mark >= 200 && quote.markOpacity > 0.1 && quote.markOpacity < 0.5 && quote.markAbove, 'r302a L2: the quote has no large faint mark above its words ' + JSON.stringify(quote));
      check(quote.after === 'none' || quote.after === 'normal', 'r302a L2: the quote still has a closing mark ' + JSON.stringify(quote));
      check(quote.source >= 28 && quote.font.split(',')[0].trim() === quote.body.split(',')[0].trim() && !/mono/i.test(quote.font.split(',')[0]), 'r302a L2: the quote\'s name is not in the body font at 28 px ' + JSON.stringify(quote));
      check(quote.words >= 80, 'r302a L2: the quote\'s words are smaller than 80 px ' + JSON.stringify(quote));
    }

    // ---- L3 the room under the heading ----
    for (const name of ['template-code', 'template-fireworks', 'template-notifications']) {
      if (!await open(page, name)) continue;
      const room = await evaluate(`(() => { const c = ${ACTIVE}.querySelector('.content'), h = c.querySelector(':scope > h2'), block = c.querySelector(':scope > .fx-code, :scope > .fx-fireworks, :scope > .fx-notifications');
        const hb = h.getBoundingClientRect().bottom, b = block.getBoundingClientRect(), cb = c.getBoundingClientRect().bottom, k = ${ACTIVE}.getBoundingClientRect().height / 1080;
        return { above: Math.round((b.top - hb) / k), below: Math.round((cb - b.bottom) / k) }; })()`);
      check(Math.abs(room.above - room.below) <= 60, 'r302a L3: ' + name + ' does not stand in the middle of the room under its heading ' + JSON.stringify(room));
    }

    // ---- L4 the heatmap's key under a long heading; chart labels ----
    if (await open(page, 'template-heatmap')) {
      const heat = await evaluate(`(async () => { const sc = ${ACTIVE}, h = sc.querySelector('h2'); h.innerHTML = 'Vingt semaines, <span class="highlight">de plus en plus chargées</span>';
        await new Promise(done => setTimeout(done, 300)); const k = sc.getBoundingClientRect().height / 1080;
        return { key: Math.round(sc.querySelector('.fx-heatmap-legend').getBoundingClientRect().bottom / k), heading: Math.round(h.getBoundingClientRect().height / k) }; })()`);
      check(heat.heading > 150 && heat.key <= 1016, 'r302a L4: under a heading on two lines the heatmap\'s key leaves less than 64 px ' + JSON.stringify(heat));
    }
    for (const name of ['template-stacked', 'template-performance-breakdown', 'template-race-years']) {
      if (!await open(page, name)) continue;
      const small = await evaluate(`(() => { const out = []; ${ACTIVE}.querySelectorAll('svg text').forEach(t => { const r = t.getBoundingClientRect(); if (!t.textContent.trim() || r.width < 2) return; let op = 1; for (let p = t; p && p.nodeType === 1; p = p.parentElement) op *= +getComputedStyle(p).opacity; if (op < .1) return;
        const m = t.getScreenCTM(); const px = parseFloat(getComputedStyle(t).fontSize) * Math.hypot(m.a, m.b); if (px < 23.5 && /chart-(seg-label|note-text)/.test(t.getAttribute('class') || '')) out.push(t.textContent.trim() + ' ' + px.toFixed(1)); }); return out; })()`);
      check(!small.length, 'r302a L4: ' + name + ' has labels under 24 px on a 1920 screen ' + JSON.stringify(small.slice(0, 5)));
    }

    // ---- L5 a light theme: pyramid and funnel ----
    for (const [name, selector] of [['template-pyramid', '.fx-pyramid > li:nth-child(2) > .layer'], ['template-funnel', '.fx-funnel li:nth-child(3)']]) {
      if (!await open(page, name)) continue;
      await evaluate(LIGHT); await sleep(300);
      const tone = await evaluate(`(() => { ${LUMA} const e = ${ACTIVE}.querySelector(${JSON.stringify(selector)}), s = getComputedStyle(e); return { fill: luma(s.backgroundColor), ink: luma(s.color), bg: s.backgroundColor, color: s.color }; })()`);
      check(tone.fill > 0.35 && tone.ink < 0.1, 'r302a L5: on a light theme ' + name + ' is a heavy colour or has light words ' + JSON.stringify(tone));
      await evaluate(`document.documentElement.removeAttribute('style'); 1`);
    }

    // ---- L6 a calm first state ----
    for (const [name, selector, inner] of [['template-roadmap', '.roadmap > li[data-reveal-step]', 'b'], ['template-funnel', '.fx-funnel li[data-reveal-step]', 'b'], ['template-pyramid', '.fx-pyramid > li[data-reveal-step]', '.note']]) {
      if (!await open(page, name, 0)) continue;
      const first = await evaluate(`(() => { const items = [...${ACTIVE}.querySelectorAll(${JSON.stringify(selector)})].filter(e => !e.classList.contains('is-revealed')); const shape = e => e.matches('.fx-pyramid > li') ? e.querySelector('.layer') : e;
        return { waiting: items.length, shown: items.filter(e => +getComputedStyle(shape(e)).opacity > .5 && shape(e).getBoundingClientRect().width > 20).length,
          words: items.filter(e => { const w = e.querySelector(${JSON.stringify(inner)}); return w && +getComputedStyle(w).opacity > .05 && getComputedStyle(w).color !== 'rgba(0, 0, 0, 0)'; }).length,
          heard: items.filter(e => !(e.inert || e.closest('[aria-hidden="true"]') || e.hasAttribute('aria-hidden'))).length }; })()`);
      check(first.waiting > 0 && first.shown === first.waiting, 'r302a L6: ' + name + ' starts without the places of what comes ' + JSON.stringify(first));
      check(first.words === 0, 'r302a L6: ' + name + ' shows the words of a step before its click ' + JSON.stringify(first));
      check(first.heard === 0, 'r302a L6: ' + name + ' lets a screen reader hear a step before its click ' + JSON.stringify(first));
    }

    // ---- L7 the cube and the particles ----
    if (await open(page, 'template-cube', 0)) {
      const turn = await evaluate(`(() => { const m = new DOMMatrix(getComputedStyle(${ACTIVE}.querySelector('.fx-cube-box')).transform); return Math.abs(m.m11); })()`);
      check(turn > 0.5 && turn < 0.98, 'r302a L7: the cube stands face on at rest (no second face shows) ' + turn);
    }
    if (await open(page, 'template-particles', 0)) {
      const ghost = await evaluate(`(() => { const fx = ${ACTIVE}.querySelector('.fx-particles')._fx; return fx ? typeof fx.shownAt : 'none'; })()`);
      check(ghost === 'number', 'r302a L7: the particles keep no time for the faint copy of their words (' + ghost + ')');
    }

    // ---- L8 the applause and camera words in the slides' language ----
    const french = join(folder, 'r302a-french.html');
    writeFileSync(french, readFileSync(page, 'utf8').replace(/<html lang="en"/, '<html lang="fr"'));
    if (await open(french, 'template-camera', 0)) {
      const words = await evaluate(`(() => { const b = ${ACTIVE}.querySelector('.fx-webcam-ask'); return b ? b.textContent.trim() : ''; })()`);
      check(words === 'Activer la caméra', 'r302a L8: the camera button of a French deck is not in French (' + words + ')');
    }
    if (await open(french, 'template-applause', 0)) {
      await sleep(2500, true);
      const said = await evaluate(`(() => { const m = ${ACTIVE}.querySelector('.applause-msg'), b = ${ACTIVE}.querySelector('.applause-retry'); return { msg: m ? m.textContent.trim() : '', button: b ? b.textContent.trim() : '' }; })()`);
      check(!/microphone yet|Allow microphone|Asking for the microphone|Try again/.test(said.msg + ' ' + said.button), 'r302a L8: the applause meter of a French deck speaks English ' + JSON.stringify(said));
    }

    // ---- L9 + New slide: the search and the badges ----
    if (await startEditor(1920, 1080, false)) {
      await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1800);
      const find = q => evaluate(`(async () => { const box = document.querySelector('.layout-finder input'); box.value = ${JSON.stringify(q)}; box.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(done => setTimeout(done, 400));
        return [...document.querySelectorAll('.editor-template-grid button[data-action="add-template"]:not([hidden])')].map(b => ({ name: b.dataset.template.replace('template-', ''), category: b.dataset.category })); })()`);
      const chart = await find('chart');
      check(chart.slice(0, 3).map(item => item.name).join() === 'chart,benchmark,trends' && !chart.slice(0, 8).some(item => item.name === 'org-tree'), 'r302a L9: "chart" does not put Chart, Benchmark and Trends first, or Org chart is in the top 8 ' + JSON.stringify(chart.slice(0, 8)));
      const compare = await find('compare');
      check(compare.slice(0, 7).every(item => item.category === 'compare'), 'r302a L9: "compare" does not put the Compare tab\'s layouts first ' + JSON.stringify(compare.slice(0, 8)));
      const chrono = await find('chronologie');
      check(chrono.length && chrono[0].name === 'roadmap' && !chrono.some(item => /^(timer|break)$/.test(item.name)), 'r302a L9: "chronologie" finds the timer or the break, or not the roadmap first ' + JSON.stringify(chrono));
      await find('quote'); await sleep(600);
      const badge = await evaluate(`(() => { const g = document.querySelector('.layout-tile:not([hidden]) .layout-glyph'); if (!g) return null; const r = g.getBoundingClientRect(), t = g.closest('.editor-thumb').getBoundingClientRect();
        return { left: Math.round(r.left - t.left), top: Math.round(r.top - t.top), w: Math.round(r.width) }; })()`);
      check(badge && badge.left <= 16 && badge.top <= 16 && badge.w <= 32, 'r302a L9: the sign of a words-only layout is no small badge in the top left corner ' + JSON.stringify(badge));
      await press('Escape'); await sleep(400);
    } else problems.push('r302a L9: the editor did not open');
  } finally {
    await call('Emulation.clearDeviceMetricsOverride').catch(() => {});
  }
}
