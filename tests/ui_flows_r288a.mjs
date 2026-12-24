// ui_flows part r288a (round 288, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r288a node tests/ui_flows.mjs).
//   F1 the presenter view is visible at 910x512 and 853x480.  F4 Start moves nothing in the time card.  F5 the presenter controls are larger at 2560x1440.
//   F8 the poll's count sits next to its percent.
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r288a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page }) {
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const open = opened(problems, 'ui_r288a open', async (w, h, hash) => {
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await leavePage(url + hash);
    if (!await waitFor(started, 60000)) { problems.push('r288a: the page did not start at ' + w + 'x' + h); return false; }
    await sleep(1500); await evaluate(`document.body.focus(); 1`);
    return true;
  });

  // ---- F1: the presenter view is visible on a short, wide window ----
  for (const [w, h] of [[910, 512], [853, 480]]) {
    if (!await open(w, h, '#what-if')) continue;
    await press('p'); await presenterReady(evaluate);
    const seen = JSON.parse(await evaluate(`JSON.stringify((() => {
      const vis = (sel) => { const e = document.querySelector(sel); if (!e) return 'missing'; const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return 'empty'; const m = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return m && (m === e || e.contains(m)) ? 'ok' : 'covered by ' + (m ? m.className : 'nothing'); };
      return { next: vis('.presenter-next-row'), timer: vis('.presenter-top'), pause: vis('.presenter-pause') };
    })())`));
    for (const k of Object.keys(seen)) check(seen[k] === 'ok', 'r288a F1: at ' + w + 'x' + h + ' the presenter ' + k + ' is ' + seen[k]);
  }

  // ---- F4: Start moves nothing in the time card, the clock row or the next-slide picture ----
  if (await open(1366, 768, '')) {
    await press('p'); await presenterReady(evaluate);
    const snap = () => evaluate(`JSON.stringify((() => { const r = e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; }; const o = {}; for (const s of ['.presenter-top', '.presenter-countdown', '.presenter-clock-box', '.presenter-pause', '.presenter-time-sub', '.presenter-elapsed', '.presenter-pace', '.presenter-time-bar', '.presenter-next-row', '.presenter-notes', '.presenter-tools']) { const e = document.querySelector(s); o[s] = e ? r(e) : null; } return o; })())`);
    const before = JSON.parse(await snap());
    const label = await evaluate(`document.querySelector('.presenter-pause').textContent`);
    await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(1500);
    const after = JSON.parse(await snap());
    check(/start/i.test(label), 'r288a F4: the timer button reads "' + label + '" before the first Next, not Start');
    for (const k of Object.keys(before)) check(JSON.stringify(before[k]) === JSON.stringify(after[k]), 'r288a F4: Start moved or resized ' + k + ': ' + JSON.stringify(before[k]) + ' -> ' + JSON.stringify(after[k]));
    // the chapter strip is whole: it ends inside the card, not on its edge
    const strip = JSON.parse(await evaluate(`JSON.stringify((() => { const c = document.querySelector('.presenter-top').getBoundingClientRect(), s = document.querySelector('.presenter-time-seg'); const a = getComputedStyle(s, '::after'); return { gap: Math.round(c.bottom - (s.getBoundingClientRect().bottom - parseFloat(a.bottom))), h: parseFloat(a.height), target: Math.round(s.getBoundingClientRect().height) }; })())`));
    check(strip.gap >= 4 && strip.h >= 5 && strip.target >= 24, 'r288a F3: the visible pace strip sits ' + strip.gap + ' px above the card edge, is ' + strip.h + ' px high, its press target ' + strip.target + ' px');   // (the segment stays a 24 px press target, a11y232; only its drawn bar is raised)
  }

  // ---- F5: the presenter controls are larger at 2560x1440 ----
  if (await open(2560, 1440, '#what-if')) {
    await press('p'); await presenterReady(evaluate);
    const big = JSON.parse(await evaluate(`JSON.stringify((() => { const b = document.querySelector('.presenter-tools > button'), i = b.querySelector('.ic'); return { h: Math.round(b.getBoundingClientRect().height), icon: Math.round(i.getBoundingClientRect().width) }; })())`));
    check(big.h >= 60 && big.icon >= 27, 'r288a F5: at 2560x1440 a tool button is ' + big.h + ' px high with a ' + big.icon + ' px icon');
  }

  // ---- F8: the poll's count starts the same distance after its percent in every row ----
  if (await open(1366, 768, '#poll')) {
    for (let k = 0; k < 4 && !await evaluate(`!!document.querySelector('#stage > section.scene.is-active .fx-poll.is-grown')`); k++) { await press('ArrowRight'); await sleep(1800); }
    await sleep(1500);
    const gaps = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('#stage > section.scene.is-active .fx-poll')].map(row => { const p = row.querySelector('.poll-percent').getBoundingClientRect(), v = row.querySelector('.poll-votes').getBoundingClientRect(); return Math.round(v.left - p.right); }))`));
    check(gaps.length >= 2 && gaps.every(g => g === gaps[0] && g <= 16), 'r288a F8: the gaps between percent and count differ or are wide: ' + gaps.join(', '));
  }
}
