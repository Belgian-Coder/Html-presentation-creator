// ui_flows part r282a (round 282, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r282a node tests/ui_flows.mjs).
//   S1 after every slide of the talk was shown, the curtain call says the full count (the first slide has 0 ms: it counts too).
//   S2 the Run of show's time label ends above the LIVE chip and starts under the chapter bar. S3 a reload of the audience window shows no full screen pill.
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r282a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page }) {
  const url = pathToFileURL(page).href;
  const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
  const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
  const media = (motion, sessionId) => { const params = { features: [{ name: 'prefers-reduced-motion', value: motion }, { name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] }; return sessionId ? send('Emulation.setEmulatedMedia', params, sessionId) : call('Emulation.setEmulatedMedia', params); };
  const openPresenter = async (hash = '', before = '') => {
    await closeOthers();
    await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
    await touchScreen(false); await media('no-preference');
    await leavePage(url + hash);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    if (before) await evaluate(before);
    await press('p'); await sleep(2000);
    return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
  };
  const connectAudience = async () => {
    const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await waitFor(`!!document.querySelector('#presenterMorePanel button')`, 8000);
    await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(900);
    await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="audience"]')); 1` });
    if (!await waitFor(`(f => !!f && f.dataset.room === 'live')(document.querySelector('.presenter-main > .presenter-live-frame'))`, 10000)) return null;
    await press('Escape'); await sleep(300); await evaluate(`document.body.focus(); 1`);
    await sleep(2500);
    const target = (await send('Target.getTargets')).result.targetInfos.find(t => t.type === 'page' && !known.has(t.targetId));
    if (!target) return null;
    const { sessionId } = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).result;
    const run = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId); return r.result?.result?.value; };
    return { sessionId, run };
  };

  if (!await openPresenter('#title')) { problems.push('r282a: the presenter view did not open'); return; }
  const audience = await connectAudience();
  if (!audience) { problems.push('r282a: the audience window did not open'); return; }
  const names = await evaluate(`JSON.stringify([...document.querySelectorAll('#stage > section.scene')].filter(s => !s.hasAttribute('data-backup')).map(s => s.dataset.name))`).then(JSON.parse);
  // S3: a reload of the audience window mid-talk shows no pill (read at once, the pill would stay 4 s)
  await send('Page.reload', {}, audience.sessionId); await sleep(700);
  let pill = true;
  for (let k = 0; k < 30 && pill; k++) { pill = await audience.run(`document.readyState === 'loading' ? true : !!document.querySelector('.fullscreen-hint')`); if (pill) await sleep(100); if (k > 3 && pill) break; }
  check(!pill, 'r282a S3: the audience window shows the full screen pill after a reload');
  await sleep(1500);
  // S2: behind the plan, the band time clears the LIVE chip and starts under the bar
  await evaluate(`(() => { const real = Date.now.bind(Date); window.__late = 0; Date.now = () => real() + window.__late; })(); document.body.focus(); 1`); await press('ArrowRight'); await sleep(1000);
  await evaluate(`location.hash = '#${names[2]}'; 1`); await sleep(1000);
  await evaluate(`window.__late = 600000; 1`); await sleep(1500);
  const label = await evaluate(`(() => { const strip = document.querySelector('.presenter-runshow'), track = strip && strip.querySelector('.runshow-track'), room = document.querySelector('.presenter-room'); if (!track || !room) return null;
    const c = getComputedStyle(track, '::before'), t = strip.getBoundingClientRect().top + parseFloat(c.top), seg = strip.querySelector('.runshow-seg.is-current'), s = seg ? getComputedStyle(seg, '::before') : null;
    return { shown: c.display !== 'none', top: t, bottom: t + parseFloat(c.lineHeight), chip: room.getBoundingClientRect().top, barBottom: s ? strip.getBoundingClientRect().top + parseFloat(s.top) + parseFloat(s.height) : 0 }; })()`);
  check(label && label.shown && label.bottom <= label.chip - 1 && label.top >= label.barBottom - 2, 'r282a S2: the pace label touches the LIVE chip or sits in the bar ' + JSON.stringify(label));
  // S1: walk every slide, then the closing grid says the whole count
  await evaluate(`window.__late = 0; 1`);
  for (const name of names.slice(3)) { await evaluate(`location.hash = '#${name}'; 1`); await sleep(350); }
  await press('End'); await sleep(1500); await press('ArrowRight');
  let seen = null;
  for (let k = 0; k < 30 && !seen; k++) { seen = await audience.run(`(c => c && c.textContent)(document.querySelector('.curtain-call'))`); if (!seen) await sleep(100); }
  const count = /(\d+)\s*slides shown/.exec(seen || '');
  check(count && +count[1] === names.length, 'r282a S1: the curtain call does not count every slide ' + JSON.stringify({ seen, expected: names.length }));
}
