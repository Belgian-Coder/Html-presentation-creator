// ui_flows part r268a (round 268, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r268a node tests/ui_flows.mjs).
//   S1 the Curtain call card sits on an opaque scrim. S2 a presenter message at Talk ended stays clear of the window controls.
//   Feature: the presenter's Talk ended summary names the chapter that finished furthest ahead of plan; the audience card does not (planned times are private).
//   G1: on a 375 px phone the presenter's message at Talk ended is at least 200 px wide.
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r268a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page }) {
  const url = pathToFileURL(page).href;
  const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
  const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
  const media = (motion, sessionId) => { const params = { features: [{ name: 'prefers-reduced-motion', value: motion }, { name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] }; return sessionId ? send('Emulation.setEmulatedMedia', params, sessionId) : call('Emulation.setEmulatedMedia', params); };
  const openPresenter = opened(problems, 'ui_r268a openPresenter', async (hash = '', before = '') => {
    await closeOthers();
    await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
    await touchScreen(false); await media('no-preference');
    await leavePage(url + hash);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    if (before) await evaluate(before);
    await press('p'); await presenterReady(evaluate);
    return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
  });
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

  if (await openPresenter('#title')) {
    const audience = await connectAudience();
    if (!audience) { problems.push('r268a: the audience window did not open'); } else {
      await evaluate(`(() => { const real = Date.now.bind(Date); window.__late = 0; Date.now = () => real() + window.__late; })(); document.querySelector('.presenter-pause').click(); 1`); await sleep(1000);
      for (const name of ['three-in-one', 'agenda', 'numbers']) { await evaluate(`location.hash = '#${name}'; 1`); await sleep(1300); }
      await evaluate(`window.__late = 125000; 1`); await sleep(600);
      await press('End'); await sleep(1500);
      await press('ArrowRight');
      let seen = null;
      for (let k = 0; k < 20 && !seen; k++) { seen = await audience.run(`(c => c && c.textContent)(document.querySelector('.curtain-call'))`); if (!seen) await sleep(100); }
      check(!!seen && /presented|shown/.test(seen) && !/Best chapter/.test(seen), 'r268a G4: the audience card shows only minutes and slides ' + JSON.stringify(seen));
      // (made and measured in one step: the app's own showToast drops every .toast of the deck, so a message made in an earlier step could be gone)
      const toast = await evaluate(`(async () => { const t = document.createElement('div'); t.className = 'toast'; t.id = 'r268Toast'; t.textContent = 'Rehearsal started'; document.querySelector('.deck').appendChild(t); await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); const r = t.getBoundingClientRect(); const out = { left: r.left, right: r.right, top: r.top, width: innerWidth, talkEnd: document.querySelector('.deck').classList.contains('is-talk-end') }; t.remove(); return out; })()`);
      check(toast && toast.talkEnd && toast.right < toast.width - 220, 'r268a S2: the message at Talk ended reaches the window controls at the top right ' + JSON.stringify(toast));
      const best = await evaluate(`(e => e && e.textContent)(document.querySelector('.presenter-summary-best'))`);
      check(!!best && /Best chapter: .+ (min|less than a minute) ahead of plan/.test(best), 'r268a G4: the presenter summary names no best chapter ' + JSON.stringify(best));
      const look = await audience.run(`(c => { const s = getComputedStyle(c); const m = s.backgroundColor.match(/[\\d.]+/g) || []; return { alpha: m.length > 3 ? Number(m[3]) : 1, blur: s.backdropFilter }; })(document.querySelector('.curtain-call'))`);
      check(look && (look.alpha >= 0.9 || (look.blur && look.blur !== 'none')), 'r268a S1: the Curtain call scrim is see-through ' + JSON.stringify(look));
    }
  } else problems.push('r268a: the presenter view did not open');
  if (await openPresenter('#title')) {
    await call('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: false }); await sleep(600);
    await press('End'); await sleep(1500); await press('ArrowRight');
    check(await waitFor(`document.querySelector('.deck').classList.contains('is-talk-end')`, 4000), 'r268a G1: Next after the last slide did not end the talk on the phone');
    const phone = await evaluate(`(async () => { const t = document.createElement('div'); t.className = 'toast'; t.id = 'r268Toast'; t.textContent = 'Rehearsal started and saved'; document.querySelector('.deck').appendChild(t); await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); const r = t.getBoundingClientRect(); const out = { width: r.width, talkEnd: document.querySelector('.deck').classList.contains('is-talk-end') }; t.remove(); return out; })()`);
    check(phone && phone.talkEnd && phone.width >= 200, 'r268a G1: the message at Talk ended on a 375 px phone is too narrow ' + JSON.stringify(phone));
  } else problems.push('r268a: the presenter view did not open (phone)');
  await closeOthers();
  await leavePage('about:blank');
}
