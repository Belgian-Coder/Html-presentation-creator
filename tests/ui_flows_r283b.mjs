// ui_flows part r283b (round 283, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r283b node tests/ui_flows.mjs).
//   Start-up: the faces the first slide uses are loaded before the page is shown (so its words are not held back by a font decoding after the hold went),
//   for the first slide and for a #name start, with no layout shift; and no frame shows the page before the main script started (the round 237 rule stays).

/** The part, with the helpers of ui_flows.mjs. */
export async function r283b({ call, evaluate, waitFor, sleep, check, problems, leavePage, page }) {
  const url = new URL('file:///' + page.replace(/\\/g, '/')).href;
  const WATCH = `window.__r283 = { cls: 0, early: [], first: null };
    new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__r283.cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
    document.addEventListener('DOMContentLoaded', () => new MutationObserver(() => {
      const h = document.documentElement;
      if (!document.querySelector('style[data-deck-hold]') && !window.__r283.first) {
        const scene = document.querySelector('#stage > section.scene.is-active') || document.querySelector('#stage > section.scene');
        const used = new Set(); for (const e of scene ? [scene, ...scene.querySelectorAll('*')] : []) { const t = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()); if (t) used.add(getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim()); }
        const faces = [...document.fonts].filter(f => used.has(f.family.replace(/["']/g, ''))).map(f => f.family + ':' + f.status);
        window.__r283.first = { at: Math.round(performance.now()), faces, shown: getComputedStyle(document.body).display !== 'none' };
      }
    }).observe(document, { childList: true, subtree: true }));`;
  for (const hash of ['', '#cockpit']) {
    await leavePage('about:blank'); await sleep(200);
    const added = await call('Page.addScriptToEvaluateOnNewDocument', { source: WATCH });
    await call('Page.navigate', { url: url + hash });
    const started = await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000);
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added.result.identifier });
    if (!started) { problems.push('r283b: the page did not start ' + hash); continue; }
    await sleep(800);
    const got = await evaluate(`window.__r283`);
    const label = 'r283b ' + (hash || 'first slide') + ': ';
    check(got && got.first, label + 'the hold never went ' + JSON.stringify(got));
    if (!got || !got.first) continue;
    const byFamily = {}; got.first.faces.forEach(f => { const [family, status] = f.split(':'); (byFamily[family] = byFamily[family] || []).push(status); });   // (a family has several subsets: the ones the words need are loaded, the others may stay unloaded)
    check(got.first.faces.length > 0 && Object.values(byFamily).every(s => s.includes('loaded') && !s.includes('loading')), label + 'a face of the first slide was not loaded when the page was shown ' + JSON.stringify(got.first.faces));
    check(got.cls === 0, label + 'the layout shifted while starting (CLS ' + got.cls + ')');
  }
  await leavePage('about:blank');
}
