// ui_flows part r296a (round 296, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r296a node tests/ui_flows.mjs).
//   T1 the slide Next goes to is measured in a free moment, not in the first frame of the slide change.  T2 the cube at rest is exactly front-on (no lid, no tilt).
//   T3 the race's bars use the width of the chart at the last click (2560 and 1366).  T4 the split-flap board leaves two empty tiles between its columns.
//   T5 the chapter strip keeps 6 px from the pill and from the window's edge.  T6 the reading window's slide picture holds the whole slide on a big screen.
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r296a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page }) {
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const open = opened(problems, 'ui_r296a open', async (w, h, hash = '', query = '') => {
    await touchScreen(false);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await leavePage(url + query + hash);
    if (!await waitFor(started, 60000)) { problems.push('r296a: the page did not start at ' + w + 'x' + h + ' ' + hash); return false; }
    await evaluate(`document.body.focus(); 1`);
    return true;
  });

  // ---- T1: the next slide is measured in a free moment after this one settled (its style is touched once, before any press) ----
  if (await open(1366, 768)) {
    await evaluate(`(() => { const next = document.querySelector('#stage > section.scene.is-active').nextElementSibling; window.__r296 = 0; if (next) new MutationObserver(list => { window.__r296 += list.length; }).observe(next, { attributes: true, attributeFilter: ['style'] }); })(); 1`);
    await sleep(3000);
    const touched = await evaluate(`window.__r296`);
    check(touched > 0, 'r296a T1: the slide after the first was not measured in a free moment before any key was pressed (' + touched + ' changes)');
  }

  // ---- T2: the cube at rest is front-on ----
  if (await open(1366, 768, '#three-in-one')) {
    await sleep(1500);
    for (let i = 0; i < 3; i++) { await press('ArrowRight'); await sleep(300); }
    await sleep(1600);
    const cube = await evaluate(`(() => { const box = document.querySelector('#stage > section.scene.is-active .fx-cube-box'); if (!box) return null; const m = getComputedStyle(box).transform.match(/matrix3d\\(([^)]+)\\)/), v = m ? m[1].split(',').map(Number) : null; return { m: v && [v[4], v[5], v[6], v[9]].map(x => Math.round(x * 1000) / 1000), lid: getComputedStyle(box, '::before').content }; })()`);
    check(cube && cube.m && cube.m[0] === 0 && cube.m[1] === 1 && cube.m[2] === 0 && cube.lid === 'none', 'r296a T2: the cube at rest is tilted or shows a lid ' + JSON.stringify(cube));
  }

  // ---- T3: the race's bars reach the right of the chart (2560 x 1440 and 1366 x 768) ----
  for (const [w, h] of [[2560, 1440], [1366, 768]]) {
    if (!await open(w, h, '#race')) continue;
    await sleep(1500);
    for (let i = 0; i < 4; i++) { await press('ArrowRight'); await sleep(250); }
    await sleep(2200);
    const share = await evaluate(`(() => { const sc = document.querySelector('#stage > section.scene.is-active'), fig = sc.querySelector('.chart'), box = fig.getBoundingClientRect(); const bars = [...sc.querySelectorAll('.chart-story-bar')].map(b => b.getBoundingClientRect().right); return (Math.max(...bars) - box.left) / box.width; })()`);
    check(share >= .78, 'r296a T3: at ' + w + 'x' + h + ' the longest race bar ends at ' + Math.round(share * 100) + '% of the chart (78% or more expected)');
  }

  // ---- T4: two empty tiles between the columns of the split-flap board ----
  if (await open(1366, 768, '#languages')) {
    await sleep(3500);
    const row = await evaluate(`(r => r ? [...r.children].map(c => (c.textContent.trim() || '_')[0]).join('') : '')(document.querySelectorAll('#stage > section.scene.is-active .fx-flap-row')[1])`);
    check(/^NEDERLANDS__WELKOM/.test(row), 'r296a T4: the board row is "' + row + '" (two empty tiles after NEDERLANDS expected)');
  }

  // ---- T5: the chapter strip under the pill keeps its distance ----
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    if (!await open(w, h)) continue;
    await sleep(1200);
    const gap = await evaluate(`(() => { const c = document.querySelector('.controls'), s = c.querySelector('.chapter-bar'), a = c.getBoundingClientRect(), b = s.getBoundingClientRect(); return { pill: Math.round(b.top - a.bottom), edge: Math.round(innerHeight - b.bottom) }; })()`);
    check(gap.pill >= 5 && gap.pill <= 8 && gap.edge >= 5, 'r296a T5: at ' + w + 'x' + h + ' the strip is ' + gap.pill + ' px under the pill and ' + gap.edge + ' px from the window edge (6 and 5 or more expected)');
  }

  // ---- T6: the reading window opened from the presenter view: its slide picture holds the whole slide at 1920 x 1080 ----
  if (await open(1920, 1080, '#numbers')) {
    await sleep(1500);
    const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    await press('p'); await presenterReady(evaluate);
    await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]')?.click(); 1`); await sleep(400);
    await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(700);
    await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="reading"]')); 1` }); await sleep(2800);
    const target = (await send('Target.getTargets')).result.targetInfos.find(t => t.type === 'page' && !known.has(t.targetId));
    if (!target) problems.push('r296a T6: the reading window did not open from the presenter view');
    else {
      const { sessionId } = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).result;
      await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false }, sessionId); await sleep(1500);
      const fit = (await send('Runtime.evaluate', { expression: `(() => { const st = document.querySelector('.rv-slide-stage'), sc = st && st.querySelector('.scene'); return sc ? [sc.scrollHeight, sc.clientHeight, sc.scrollWidth, sc.clientWidth] : null; })()`, returnByValue: true }, sessionId)).result?.result?.value;
      check(fit && fit[0] <= fit[1] + 1 && fit[2] <= fit[3] + 1, 'r296a T6: the slide in the reading window\'s picture overflows its box at 1920x1080 ' + JSON.stringify(fit));
      await send('Target.closeTarget', { targetId: target.targetId }).catch(() => {});
    }
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
  }
}
