// ui_flows part r286b (round 286, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r286b node tests/ui_flows.mjs).
//   P3 the editor's Present button says it opens a new tab and that Esc brings you back.  P9 the presenter's next-click line has no "preset" jargon and the
//   Run of show names its needles and diamonds.  P12 the what-if slide never shows -100% or 0 min at any click; the race chart's bars use the width of the chart.
import { presenterReady } from './quiet.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r286b({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page, startEditor }) {
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });

  // ---- P12: the what-if slide at every click ----
  await leavePage(url + '#what-if');
  if (!await waitFor(started, 60000)) { problems.push('r286b: the page did not start'); return; }
  await sleep(1500); await evaluate(`document.body.focus(); 1`);
  const wi = () => evaluate(`(() => { const f = document.querySelector('#stage > section.scene.is-active .fx-what-if'); return f ? [...f.querySelectorAll('ul li')].map(li => li.textContent.replace(/\\s+/g, ' ').trim()).join(' | ') : ''; })()`);
  const seen = [await wi()];
  for (let k = 0; k < 4; k++) { await press('ArrowRight'); await sleep(1200); seen.push(await wi()); }
  seen.forEach((text, k) => {
    check(text && !/[−-]100\s*%/.test(text), 'r286b P12: the what-if slide shows -100% at click ' + k + ': ' + text);
    check(!/\b0 min/.test(text.split('|')[1] || ''), 'r286b P12: the questions row shows 0 min at click ' + k + ': ' + text);
  });

  // ---- P12: the race chart uses its width at every click ----
  await leavePage(url + '#race');
  if (!await waitFor(started, 60000)) { problems.push('r286b: the page did not start (race)'); return; }
  await sleep(1500); await evaluate(`document.body.focus(); 1`);
  const bars = () => evaluate(`(() => { const f = document.querySelector('#stage > section.scene.is-active .chart'), x = e => e.getBoundingClientRect(); const axis = x(f.querySelector('.chart-axis')).left, grids = [...f.querySelectorAll('.chart-grid')].map(e => x(e).left), end = Math.max(...grids); const bar = Math.max(...[...f.querySelectorAll('.chart-story-bar')].map(e => x(e).right)); return (bar - axis) / (end - axis); })()`);
  const share = [];
  for (let k = 0; k < 5; k++) { share.push(await bars()); if (k < 4) { await press('ArrowRight'); await sleep(1500); } }
  check(share[0] >= .6, 'r286b P12: at its first click the longest race bar fills only ' + Math.round(share[0] * 100) + '% of the plot');
  check(share[4] >= .85, 'r286b P12: at its last click the longest race bar fills only ' + Math.round(share[4] * 100) + '% of the plot');
  // the what-if slide uses at most two typefaces
  await leavePage(url + '#what-if');
  if (await waitFor(started, 60000)) {
    await sleep(1500);
    const faces = await evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'), set = new Set(); for (const e of s.querySelectorAll('*')) { if (![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && !e.closest('svg')) continue; set.add(getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim()); } return JSON.stringify([...set]); })()`).then(JSON.parse);
    check(faces.length <= 2, 'r286b P12: the what-if slide uses ' + faces.length + ' typefaces: ' + faces.join(', '));
  }

  // ---- P9: the presenter view's next-click line and the Run of show ----
  await leavePage(url + '#what-if');
  if (await waitFor(started, 60000)) {
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    await press('p'); await presenterReady(evaluate);
    const view = await evaluate(`JSON.stringify({ cue: (document.querySelector('.presenter-next-row') || {}).textContent || '', legend: (document.querySelector('.presenter-runshow') || {}).title || '', seg: (document.querySelector('.runshow-seg') || {}).title || '', tabs: [...document.querySelectorAll('.presenter-drawer-tab')].map(t => (t.title || '') + '|' + (t.getAttribute('aria-label') || '')) })`).then(JSON.parse);
    check(view.cue && !/preset/i.test(view.cue), 'r286b P9: the next-click line is empty or says preset: ' + view.cue);
    check(/waits for your click/.test(view.cue) === false, 'r286b P9: the next-click line still says "waits for your click": ' + view.cue);
    check(/diamond/i.test(view.legend) && /production cue/i.test(view.legend), 'r286b P9: the Run of show has no legend for its diamonds: ' + view.legend);
    check(/diamond|production cue/i.test(view.seg) || !view.seg, 'r286b P9: a chapter bar tooltip does not name the cue diamond: ' + view.seg);
    check(view.tabs.length >= 4 && view.tabs.every(t => t.split('|')[0].length > 12 && t.split('|')[1]), 'r286b P9: an edge tab has no tooltip or name: ' + view.tabs.join(' / '));
  } else problems.push('r286b P9: the page did not start');

  // ---- P3: Present from this slide says where it goes and how to come back ----
  if (await startEditor(1366, 768, false)) {
    const tip = await evaluate(`(document.querySelector('.editor [data-action="play"]') || {}).title || ''`);
    check(/new tab/i.test(tip) && /Esc/.test(tip), 'r286b P3: the Present button tooltip does not say new tab and Esc: ' + tip);
  } else problems.push('r286b P3: the editor did not open');
}
