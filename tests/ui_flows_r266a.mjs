// ui_flows part r266a (round 266, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r266a node tests/ui_flows.mjs).
//   S1 the speaker card at Talk ended has no empty rows. S2 the chapter report card is as tall as its rows (one chapter is not a 370 px card).
//   Feature Curtain call: when the talk ends the audience window shows a short summary card (minutes, slides shown) for about 2 s, then the closing grid
//   is all that is left; with less motion no fade and a shorter stay; the presenting window never shows it; the grid's tiles do not move under it.
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r266a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page }) {
  const url = pathToFileURL(page).href;
  const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
  const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
  const media = (motion, sessionId) => { const params = { features: [{ name: 'prefers-reduced-motion', value: motion }, { name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] }; return sessionId ? send('Emulation.setEmulatedMedia', params, sessionId) : call('Emulation.setEmulatedMedia', params); };
  const openPresenter = opened(problems, 'ui_r266a openPresenter', async (hash = '', before = '') => {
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

  // S1 and S2: the end of a one-chapter run at 1366x768
  if (await openPresenter('#thanks')) {
    await press('ArrowRight'); await sleep(4500);
    const end = await evaluate(`(() => { const sp = document.querySelector('.presenter-speaker'), s = document.querySelector('.presenter-summary'), b = document.querySelector('.presenter-preview-box');
      return { ended: document.querySelector('.presenter-view').dataset.talkEnded, rows: sp ? [...sp.children].map(c => c.textContent.replace(/\\u00a0/g, '').trim()) : [], summary: !!s, box: b ? Math.round(b.getBoundingClientRect().height) : 0, content: s ? s.scrollHeight : 0 }; })()`);
    check(end.ended === 'true' && end.rows.length > 0 && end.rows.every(row => row), 'r266a S1: the speaker card at Talk ended has an empty row ' + JSON.stringify(end));
    check(end.summary && end.box > 0 && end.box <= end.content + 8, 'r266a S2: the chapter report card is taller than its rows ' + JSON.stringify(end));
  } else problems.push('r266a: the presenter view did not open (S1, S2)');

  // G1: a talk of 12 chapters at Talk ended: the summary scrolls inside its box, the side column does not overflow
  if (await openPresenter('#title', `[...document.querySelectorAll('#stage > section.scene')].forEach((s, i) => s.setAttribute('data-title', 'Chapter ' + (i + 1))); 1`)) {
    for (let i = 0; i < 400 && await evaluate(`document.querySelector('.presenter-view').dataset.talkEnded !== 'true'`); i++) { await press('ArrowRight'); await sleep(250); }
    await sleep(4500);
    const many = await evaluate(`(() => { const side = document.querySelector('.presenter-side'), s = document.querySelector('.presenter-summary');
      return { ended: document.querySelector('.presenter-view').dataset.talkEnded, summary: !!s, rows: s ? s.querySelectorAll('li, tr, .presenter-summary-row').length : 0, over: side ? side.scrollHeight - side.clientHeight : 0, inner: s ? s.scrollHeight - s.clientHeight : 0 }; })()`);
    check(many.ended === 'true' && many.summary && many.over <= 1, 'r266a G1: the side column overflows with many chapters at Talk ended ' + JSON.stringify(many));
  } else problems.push('r266a: the presenter view did not open (G1)');

  // the feature: the curtain call in the audience window
  if (await openPresenter('#title')) {
    const audience = await connectAudience();
    if (!audience) { problems.push('r266a: the audience window did not open (Curtain call)'); } else {
      await evaluate(`(() => { const real = Date.now.bind(Date); window.__late = 0; Date.now = () => real() + window.__late; })(); document.querySelector('.presenter-pause').click(); 1`); await sleep(1000);
      for (const name of ['numbers', 'chapter-2']) { await evaluate(`location.hash = '#${name}'; 1`); await sleep(1300); }
      await evaluate(`window.__late = 125000; 1`); await sleep(600);
      await press('End'); await sleep(1500);
      const TILES = `JSON.stringify([...document.querySelectorAll('.talk-end-tile')].map(t => { const r = t.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(','); }))`;
      await press('ArrowRight');
      let seen = null;
      for (let k = 0; k < 20 && !seen; k++) { seen = await audience.run(`(c => c && c.textContent)(document.querySelector('.curtain-call'))`); if (!seen) await sleep(100); }
      check(!!seen && /2\s*minutes presented/.test(seen) && /\d+\s*slides shown/.test(seen), 'r266a curtain: the audience window shows no card with the minutes and slides shown ' + JSON.stringify(seen));
      check(!await evaluate(`!!document.querySelector('.curtain-call')`), 'r266a curtain: the presenting window shows the curtain call');
      let gone = false;
      for (let k = 0; k < 50 && !gone; k++) { gone = !await audience.run(`!!document.querySelector('.curtain-call')`); if (!gone) await sleep(100); }
      check(gone && await audience.run(`!!document.querySelector('.talk-end.is-open')`), 'r266a curtain: the card did not go away and leave the closing grid ' + JSON.stringify({ gone }));
      // less motion: no fade, a shorter stay
      await press('Escape'); await sleep(2500);
      await media('reduce'); await media('reduce', audience.sessionId); await sleep(400);
      await press('ArrowRight'); await sleep(300);
      const still = await audience.run(`(c => !!c && c.classList.contains('is-still'))(document.querySelector('.curtain-call'))`);
      const during = await audience.run(TILES);   // (less motion: the grid fades in place, so its tiles are where they stay)
      let goneStill = false; const began = Date.now();
      for (let k = 0; k < 40 && !goneStill; k++) { goneStill = !await audience.run(`!!document.querySelector('.curtain-call')`); if (!goneStill) await sleep(100); }
      const after = await audience.run(TILES);
      check(during && during === after, 'r266a curtain: the grid\'s tiles moved when the card went away ' + JSON.stringify({ during, after }));
      check(still && goneStill && Date.now() - began < 2500, 'r266a curtain: with less motion the card is not still and short ' + JSON.stringify({ still, goneStill, ms: Date.now() - began }));
      await media('no-preference'); await media('no-preference', audience.sessionId);
    }
  } else problems.push('r266a: the presenter view did not open (Curtain call)');
  await closeOthers();
  await leavePage('about:blank');
}
