// ui_flows part r274a (round 274, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r274a node tests/ui_flows.mjs).
//   S2 the visible labels of the chart slides are at least 20 px as shown at 1920 wide (the source tables and hidden lists are not counted); S9 at 1920 the
//   visible words of the venn and odometer slides stay inside the slide; S8 the figures of "The numbers" keep at least 24 px from the heading.
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r274a({ call, evaluate, waitFor, sleep, check, problems, leavePage, touchScreen, page }) {
  const url = pathToFileURL(page).href;
  const open = opened(problems, 'ui_r274a open', async (width, height, query, hash) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await touchScreen(false);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await leavePage(url + query + hash);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(2500); return true;
  });
  /** In the page: the smallest size, as shown, of the visible words of the open slide; and the words outside its box. */
  const look = `(() => { const s = document.querySelector('#stage > section.scene.is-active'), sr = s.getBoundingClientRect(), k = sr.width / 1920; let min = 999, minText = '', out = [];
    const walker = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); let t;
    while (t = walker.nextNode()) { const text = t.textContent.trim(), e = t.parentElement; if (!text || e.closest('.speaker-notes, [hidden], template, script, style, table, .fx-od-col, .fx-odometer-start')) continue;
      const cs = getComputedStyle(e), r = e.getBoundingClientRect(); if (cs.display === 'none' || cs.visibility === 'hidden' || !r.width || r.width < 3 || r.height < 3) continue;
      let seen = 1, clipped = false; for (let n = e; n && n !== s; n = n.parentElement) { const c = getComputedStyle(n); seen *= parseFloat(c.opacity); if (c.clipPath.startsWith('inset(50%)') && c.width === '1px') clipped = true; } if (seen < 0.5 || clipped) continue;   // (the one-pixel lists that only screen readers reach)
      const svg = e.closest('svg'), m = svg && e.getScreenCTM(), size = svg ? parseFloat(cs.fontSize) * (m ? Math.hypot(m.a, m.b) : 1) / k : parseFloat(cs.fontSize) * 1;
      if (size < min) { min = size; minText = text.slice(0, 20); }
      if (r.right > sr.right + 2 || r.left < sr.left - 2 || r.bottom > sr.bottom + 2) out.push(text.slice(0, 20)); }
    return { min: Math.round(min * 10) / 10, minText, out: out.slice(0, 4) }; })()`;
  if (await open(1920, 1080, '?templates=1', '#template-chart')) {
    for (const name of ['template-chart', 'template-benchmark', 'template-trends', 'template-stacked', 'template-radar', 'template-slope', 'template-dumbbell', 'template-sankey', 'template-wheel', 'template-venn', 'template-odometer']) {
      await evaluate(`location.hash = ${JSON.stringify('#' + name)}; 1`); await sleep(2200, true);
      const seen = await evaluate(look);
      const chartLike = name !== 'template-venn' && name !== 'template-odometer';
      if (chartLike) check(seen && seen.min >= 20 && !seen.out.length, 'r274a S2: ' + name + ' shows a label of ' + (seen && seen.min) + ' px (' + (seen && seen.minText) + ') at 1920 wide, outside: ' + JSON.stringify(seen && seen.out));
      else check(seen && !seen.out.length, 'r274a S9: ' + name + ' has words outside the slide ' + JSON.stringify(seen && seen.out));
    }
  } else problems.push('r274a: the page did not open at 1920x1080');
  if (await open(1600, 900, '', '#numbers')) {
    const gap = await evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'), h = s.querySelector('h2').getBoundingClientRect(), g = s.querySelector('.stats').getBoundingClientRect(), k = s.getBoundingClientRect().width / 1600; return (g.top - h.bottom) / k; })()`);
    check(gap >= 24, 'r274a S8: the figures start ' + gap + ' px under the heading of The numbers');
  } else problems.push('r274a: the page did not open at 1600x900');
}
