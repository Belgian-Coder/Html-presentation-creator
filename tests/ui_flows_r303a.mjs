// ui_flows part r303a (round 303, fixer A: the presenter view review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r303a node tests/ui_flows.mjs).
//   With the presenter view (P) and its audience window at 1920x1080:
//   P1 running late: the time-recovery card is at most two lines high and Coming up stays in view beside it (no tile under the card).
//   P2 the audience warnings row: Coming up keeps its pictures (has-room), never titles only with an empty band.
//   P3 Rehearse moves nothing in the right column, and its message never lies over the live slide.
//   P4 the live frame is one 2 px teal line (no red ring); the ready word says "Slide still animating" at 13 px or more.
//   P5 repeated click cues are numbered ("1 of 4: shows the next scenario"); no "needs your click" pill beside the clicks-left chip.
//   P6 Next shows no focus ring after a slide key, a ring after Tab brings the keyboard to it.
//   P7 the last slide's Next picture is an "End of the talk" card, not a mosaic of empty tiles.
//   P8 the Chapters and Texts drawers leave the clock and the next cue in view; the Texts labels are in the presenter's type, not mono.
//   P9 the talk-end screen: "Reopen the clock", no cue Go row and no audience warnings.
//   P10 the operator window: Sans caps labels and a live picture of 40 % of the width or more.
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

const box = selector => `(e => e && e.getClientRects().length ? (r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }))(e.getBoundingClientRect()) : null)(document.querySelector(${JSON.stringify(selector)}))`;
const hits = (a, b) => !!a && !!b && a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1;
const PLACES = `JSON.stringify(['.presenter-main', '.presenter-head', '.presenter-next-row', '.presenter-preview-box', '.presenter-top', '.presenter-setup-slot', '.presenter-speaker', '.presenter-upnext', '.presenter-controls', '.presenter-nav', '.presenter-tools', '.presenter-notes-pane']
  .map(s => [s, document.querySelector(s)]).filter(([s, e]) => e && e.getClientRects().length).map(([s, e]) => { const r = e.getBoundingClientRect(); return s + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','); }))`;

/** The part, with the helpers of ui_flows.mjs. */
export async function r303a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, send, page }) {
  const url = pathToFileURL(page).href;
  const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
  const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
  const openPresenter = opened(problems, 'ui_r303a openPresenter', async (hash = '') => {
    await closeOthers();
    await call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }, { name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] });
    await leavePage(url + hash);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    await press('p'); await presenterReady(evaluate);
    return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
  });
  /** Opens a window from More › Connect (`kind`: audience, operator); its target id, or ''. */
  const connect = async kind => {
    const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await waitFor(`!!document.querySelector('#presenterMorePanel button')`, 8000);
    await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(900);
    await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="${kind}"]')); 1` });
    await sleep(3000);
    await press('Escape'); await sleep(400); await evaluate(`document.body.focus(); 1`);
    const target = (await send('Target.getTargets')).result.targetInfos.find(t => t.type === 'page' && !known.has(t.targetId));
    return target ? target.targetId : '';
  };
  try {
    if (!await openPresenter('#title')) { problems.push('r303a: the presenter view did not open'); return; }
    if (!await connect('audience')) problems.push('r303a: the audience window did not open');
    await sleep(1500);

    // ---- P4 the live ring and the ready word ----
    const ring = await evaluate(`(f => ({ room: f.dataset.room, shadow: getComputedStyle(f).boxShadow }))(document.querySelector('.presenter-main > .presenter-live-frame'))`);
    check(ring.room === 'live' && /31, 158, 140/.test(ring.shadow) && !/198, 42, 47|255, 158, 161/.test(ring.shadow) && (ring.shadow.match(/inset/g) || []).length === 1, 'r303a P4: the live frame is not one calm teal line ' + JSON.stringify(ring));
    const word = await evaluate(`(w => ({ text: w.textContent, size: parseFloat(getComputedStyle(w).fontSize) }))(document.querySelector('.presenter-ready-word'))`);
    check(word.text === 'Slide still animating' && word.size >= 13, 'r303a P4: the ready word is not plain and readable ' + JSON.stringify(word));

    // ---- P6 no lingering focus ring on Next ----
    await evaluate(`document.querySelector('.presenter-nav-next').focus(); 1`); await press('ArrowRight'); await sleep(900);   // (the keyboard on Next, as when the view opens)
    const afterKey = await evaluate(`(e => ({ next: e.matches('.presenter-nav-next'), outline: getComputedStyle(e).outlineStyle }))(document.activeElement)`);
    await evaluate(`document.querySelector('.presenter-nav-back').focus(); 1`); await press('Tab'); await sleep(300);
    const afterTab = await evaluate(`(e => ({ next: e.matches('.presenter-nav-next'), outline: getComputedStyle(e).outlineStyle }))(document.activeElement)`);
    check(afterKey.next && afterKey.outline === 'none' && afterTab.next && afterTab.outline !== 'none', 'r303a P6: Next\'s focus ring does not follow keyboard moves only ' + JSON.stringify({ afterKey, afterTab }));
    await press('ArrowRight'); await sleep(900);
    check(await evaluate(`getComputedStyle(document.querySelector('.presenter-nav-next')).outlineStyle`) === 'none', 'r303a P6: the ring stays on Next after a slide key');

    // ---- P2 Coming up keeps its pictures with the warnings row ----
    const warned = await evaluate(`(c => !!c && c.getClientRects().length > 0 && c.textContent.trim().length > 0)(document.querySelector('.presenter-checks'))`);
    const strip = await evaluate(`(s => ({ cls: s.className, pictures: [...s.querySelectorAll('.presenter-upnext-picture')].filter(p => p.getBoundingClientRect().width >= 80).length }))(document.querySelector('.presenter-upnext'))`);
    if (warned) check(/has-room/.test(strip.cls) && strip.pictures >= 3, 'r303a P2: Coming up drops its pictures when the warnings row shows ' + JSON.stringify(strip));
    else problems.push('r303a P2: no audience warnings row to test with');

    // ---- P5 numbered click cues, no pill beside the chip ----
    await evaluate(`location.hash = '#what-if'; 1`); await sleep(1800); await evaluate(`document.body.focus(); 1`);
    const cues = [];
    for (let k = 0; k < 2; k++) { cues.push(await evaluate(`({ cue: document.querySelector('.presenter-cue b').textContent, pill: !!document.querySelector('.presenter-cue .presenter-cue-wait'), chip: !document.querySelector('.presenter-clicks').hidden })`)); await press('ArrowRight'); await sleep(1200); }
    check(/^1 of \d: /.test(cues[0].cue) && /^2 of \d: /.test(cues[1].cue) && cues[0].cue.slice(4) === cues[1].cue.slice(4) && cues.every(c => c.chip && !c.pill), 'r303a P5: the repeated click cues are not numbered, or the pill doubles the chip ' + JSON.stringify(cues));

    // ---- P1 running late: the card is compact and Coming up stays ----
    await evaluate(`(() => { const real = Date.now.bind(Date); window.__late = 0; Date.now = () => real() + window.__late; })(); location.hash = '#numbers'; 1`); await sleep(1800);
    const before = JSON.parse(await evaluate(PLACES));
    await evaluate(`window.__late = 8 * 60000; 1`);
    const shown = await waitFor(`(b => !!b && !b.hidden)(document.querySelector('.presenter-recover'))`, 6000); await sleep(1000);
    const late = await evaluate(`(() => { const c = document.querySelector('.presenter-recover').getBoundingClientRect(), up = document.querySelector('.presenter-upnext'), fs = parseFloat(getComputedStyle(document.querySelector('.presenter-recover')).fontSize);
      const tiles = [...up.querySelectorAll('.presenter-upnext-tile')].filter(t => t.getClientRects().length && t.getBoundingClientRect().width > 40).map(t => t.getBoundingClientRect());
      const under = tiles.filter(t => t.left < c.right && t.right > c.left && t.top < c.bottom - 1 && t.bottom > c.top + 1).length;
      return { h: Math.round(c.height), fs, lines: Math.round((c.height - 12) / (fs * 1.3)), visible: getComputedStyle(up).visibility, tiles: tiles.length, under, text: document.querySelector('.presenter-recover').textContent.slice(0, 120) }; })()`);
    const during = JSON.parse(await evaluate(PLACES)), moved = before.filter(line => !during.includes(line));
    check(shown && late.visible === 'visible' && late.tiles >= 3 && !late.under, 'r303a P1: the time-recovery card replaces or covers Coming up ' + JSON.stringify(late));
    check(shown && late.h <= 96 && /behind · skip /.test(late.text), 'r303a P1: the time-recovery card is no compact line ' + JSON.stringify(late));
    check(!moved.length, 'r303a P1: the recovery card moved ' + moved.slice(0, 3).join(' | '));
    await evaluate(`document.querySelector('[data-recover="later"]')?.click(); window.__late = 0; 1`); await sleep(600);

    // ---- P8 the drawers leave the clock and the next cue in view ----
    await evaluate(`document.body.focus(); 1`);
    for (const [key, name] of [['c', 'chapters-drawer'], ['t', 'texts-drawer']]) {
      await press(key); await sleep(1000);
      const d = await evaluate(box('.' + name)), clock = await evaluate(box('.presenter-clock-box')), cue = await evaluate(box('.presenter-next-head .presenter-cue'));
      check(d && d.w > 100 && !hits(d, clock) && !hits(d, cue), 'r303a P8: the ' + name + ' covers the clock or the next cue ' + JSON.stringify({ d, clock, cue }));
      if (name === 'texts-drawer') {
        const label = await evaluate(`(e => e ? getComputedStyle(e).fontFamily : '')(document.querySelector('.texts-drawer .text-row-where'))`);
        check(label && !/mono/i.test(label), 'r303a P8: the Texts labels are monospace ' + label);
      }
      await press('Escape'); await sleep(500); await evaluate(`document.body.focus(); 1`);
    }

    // ---- P3 Rehearse moves nothing; its message stays off the slide ----
    const calm = JSON.parse(await evaluate(PLACES));
    await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(900);
    const toast = await evaluate(`(t => t ? (r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom, text: t.textContent.slice(0, 30) }))(t.getBoundingClientRect()) : null)([...document.querySelectorAll('.toast'), document.querySelector('.presenter-room .presenter-state[data-state="rehearse"]')].find(e => e && e.getClientRects().length && /Rehearsal started/.test(e.textContent)))`);   // (round 307: in the presenter view the words are the Rehearsing chip's, in the strip above the slide)
    const slide = await evaluate(box('.presenter-main'));
    const rehearsing = JSON.parse(await evaluate(PLACES));
    check(!calm.filter(line => !rehearsing.includes(line)).length, 'r303a P3: Rehearse moved ' + calm.filter(line => !rehearsing.includes(line)).slice(0, 3).join(' | '));
    check(toast && /Rehearsal started/.test(toast.text) && !hits(toast, slide), 'r303a P3: the rehearsal message lies over the live slide ' + JSON.stringify({ toast, slide }));
    await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(1200);
    await evaluate(`document.querySelector('.rehearsal-sheet-actions button:last-child')?.click(); 1`); await sleep(600);

    // ---- P7 the last slide's Next picture ----
    await evaluate(`document.body.focus(); 1`); await press('End'); await sleep(1600);
    const card = await evaluate(`(g => g ? { text: g.textContent, tiles: g.querySelectorAll('i').length } : null)(document.querySelector('.presenter-preview-all'))`);
    check(card && /^End of the talk/.test(card.text) && /for questions/.test(card.text) && !card.tiles, 'r303a P7: the last slide\'s Next picture is no clear "End of the talk" card ' + JSON.stringify(card));

    // ---- P9 the talk-end screen ----
    await press('ArrowRight'); await sleep(3000);
    const end = await evaluate(`({ pause: document.querySelector('.presenter-pause').textContent, cue: (e => !!e && e.getClientRects().length > 0)(document.querySelector('.presenter-cue-light')), checks: (e => !!e && e.getClientRects().length > 0)(document.querySelector('.presenter-checks')), ended: document.querySelector('.presenter-view').dataset.talkEnded })`);
    check(end.ended === 'true' && end.pause === 'Reopen the clock' && !end.cue && !end.checks, 'r303a P9: the talk-end screen keeps Resume, a cue to Go or the warnings ' + JSON.stringify(end));
    await press('Escape'); await sleep(800);

    // ---- P10 the operator window ----
    await evaluate(`document.body.focus(); 1`);
    const opId = await connect('operator');
    if (!opId) problems.push('r303a P10: the operator window did not open');
    else {
      const { sessionId } = (await send('Target.attachToTarget', { targetId: opId, flatten: true })).result;
      await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, sessionId); await sleep(1500);
      const r = await send('Runtime.evaluate', { expression: `JSON.stringify((() => { const f = document.querySelector('.op-now-pic .op-pic-frame'), h = document.querySelector('.operator h2'), s = document.querySelector('.op-where small');
        return { pic: f && f.getClientRects().length ? Math.round(f.getBoundingClientRect().width) : 0, w: innerWidth, h2: h ? getComputedStyle(h).fontFamily : '', small: s ? getComputedStyle(s).fontFamily : '', clock: getComputedStyle(document.querySelector('.op-clock')).fontFamily }; })())`, returnByValue: true }, sessionId);
      const op = JSON.parse(r.result?.result?.value || '{}');
      check(op.pic >= op.w * 0.4 && op.h2 && ![op.h2, op.small, op.clock].some(f => /mono/i.test(f)), 'r303a P10: the operator window\'s picture is small or its labels are monospace ' + JSON.stringify(op));
      const cardBeforePicture = async (width, height) => {
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
        const probe = await send('Runtime.evaluate', {
          expression: `(() => {
            const list = document.querySelector('.op-cards');
            const card = document.createElement('li');
            card.className = 'op-card'; card.dataset.state = 'go'; card.textContent = 'GO';
            list.prepend(card);
            const before = card.getBoundingClientRect().top < document.querySelector('.op-now-pic').getBoundingClientRect().top;
            card.remove(); return before;
          })()`, returnByValue: true,
        }, sessionId);
        return probe.result?.result?.value;
      };
      check(await cardBeforePicture(1280, 720) === true, 'I30: the desktop cue should come before the picture');
      check(await cardBeforePicture(390, 844) === false, 'I30: the phone picture should come before the cue');
    }
  } finally {
    await closeOthers();
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });   // (back to the harness's start (browser.mjs launch): an empty list let this machine's own reduced motion leak into the parts after, round 310)
    await leavePage('about:blank');
  }
}
