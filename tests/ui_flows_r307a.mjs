// ui_flows part r307a (round 307, fixer A: the presenter view on the day): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r307a node tests/ui_flows.mjs).
//   K1 H is Hold in the presenter view (no highlighter); Shift+D is the highlighter, Esc ends it.
//   P1 the audience warnings share the Set up row: opening the audience window keeps Coming up's tiles as they were; the production cue light keeps to the room right of them.
//   P2 Black: the LIVE tag says Black and the frame turns grey; Black, White and Hold move nothing.
//   P3 the hold message opened from the hold chip lies under the chip, over neither Coming up nor the Hold button.
//   P4 a quick start (ahead in the first 30 s): no pace words on the Run of show while the pace line says On schedule.
//   P5 running late: the recovery card lies over the speaker box, Coming up keeps its pictures, the band says the pace line's words at 13 px or more, and nothing moves.
//   P6 Rehearse: its words are the Rehearsing chip's for a few seconds, no message over the notes or the slide.
//   P7 1024 x 768: Black and Hold keep their words (12 px or more).   P8 3840 x 2160: the tool words grow (20 px or more, about 0.7 of the icon).
//   P9 the operator window opened on its own: the clock in the display type, the line in a card.   P10 at every window size the tools stay off Back and Next.
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

const box = selector => `(e => e && e.getClientRects().length ? (r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }))(e.getBoundingClientRect()) : null)(document.querySelector(${JSON.stringify(selector)}))`;
const hits = (a, b) => !!a && !!b && a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1;
const PLACES = `JSON.stringify(['.presenter-main', '.presenter-head', '.presenter-next-row', '.presenter-preview-box', '.presenter-top', '.presenter-setup-slot', '.presenter-speaker', '.presenter-upnext', '.presenter-controls', '.presenter-nav', '.presenter-tools', '.presenter-notes-pane', '.presenter-room', '.presenter-runshow']
  .map(s => [s, document.querySelector(s)]).filter(([s, e]) => e && e.getClientRects().length).map(([s, e]) => { const r = e.getBoundingClientRect(); return s + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','); }))`;

/** The part, with the helpers of ui_flows.mjs. */
export async function r307a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, send, page }) {
  const url = pathToFileURL(page).href;
  const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
  const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(200); };
  const openPresenter = opened(problems, 'ui_r307a openPresenter', async (width, height, hash = '') => {
    await closeOthers();
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }, { name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] });
    await leavePage(url + hash);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    await press('p'); await presenterReady(evaluate);
    return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
  });
  const connectAudience = async () => {
    await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await waitFor(`!!document.querySelector('#presenterMorePanel button')`, 8000);
    await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(900);
    await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="audience"]')); 1` });
    await sleep(3000, true);
    await press('Escape'); await sleep(400); await evaluate(`document.body.focus(); 1`);
  };
  const tiles = `[...document.querySelectorAll('.presenter-upnext .presenter-upnext-tile')].filter(t => t.getClientRects().length && t.getBoundingClientRect().width > 40).length`;

  if (await openPresenter(1920, 1080, '#numbers')) {
    // ---- K1: H holds, Shift+D highlights ----
    await key('h', 'KeyH', 72); await sleep(700);
    const held = await evaluate(`({ hold: document.querySelector('.presenter-hold').classList.contains('is-on'), chip: (c => !!c && !c.hidden)(document.querySelector('.presenter-room .presenter-state[data-state="hold"]')), ink: (c => !!c && !c.hidden && c.textContent)(document.querySelector('.presenter-tool-chip')) || '' })`);
    await key('h', 'KeyH', 72); await sleep(700);
    const released = await evaluate(`document.querySelector('.presenter-hold').classList.contains('is-on')`);
    await key('D', 'KeyD', 68, 8); await sleep(500);
    const marker = await evaluate(`(c => !!c && !c.hidden ? c.textContent : '')(document.querySelector('.presenter-tool-chip'))`);
    await press('Escape'); await sleep(400);
    check(held.hold && held.chip && !/highlighter/i.test(held.ink) && !released, 'r307a K1: H does not hold the audience (or starts the highlighter) ' + JSON.stringify({ held, released }));
    check(/highlighter/i.test(marker), 'r307a K1: Shift+D does not start the highlighter ' + JSON.stringify(marker));

    // ---- P1: the warnings share the Set up row ----
    const before = await evaluate(tiles);
    await connectAudience();
    await press('ArrowRight'); await sleep(1500);
    const warn = await evaluate(`(c => ({ shown: !!c && c.getClientRects().length > 0 && c.textContent.trim().length > 0, inSlot: !!c && !!c.closest('.presenter-setup-slot') }))(document.querySelector('.presenter-checks'))`);
    const after = await evaluate(tiles);
    if (warn.shown) check(warn.inSlot && after === before && after >= 3, 'r307a P1: the audience warnings take Coming up\'s room ' + JSON.stringify({ warn, before, after }));
    else problems.push('r307a P1: no audience warnings to test with');
    if (warn.shown) {   // the production cue light keeps to the room right of the warnings: no warning or button of it lies under the light
      const room = await evaluate(`(light => { const checks = document.querySelector('.presenter-checks'), was = [light.hidden, light.className]; light.hidden = false; light.classList.remove('is-idle'); light.dataset.state = 'standby'; light.parentElement.classList.add('is-cued');   /* (what the page sets while a cue needs an answer) */ const l = light.getBoundingClientRect(), kids = [...checks.children].map(c => c.getBoundingClientRect()), out = { light: Math.round(l.left), end: Math.round(Math.max(...kids.map(k => Math.min(k.right, checks.getBoundingClientRect().right)))), same: light.parentElement === checks.parentElement, room: light.parentElement.style.getPropertyValue('--checks-room') }; light.hidden = was[0]; light.className = was[1]; light.parentElement.classList.remove('is-cued'); return out; })(document.querySelector('.presenter-cue-light'))`);
      check(room.same && room.light >= room.end - 1, 'r307a P1: the production cue light lies over the audience warnings ' + JSON.stringify(room));
    }

    // ---- P2: Black says so in the LIVE tag; Black, White, Hold move nothing ----
    const rest = JSON.parse(await evaluate(PLACES));
    const tag = () => evaluate(`(t => ({ text: t.textContent, room: t.dataset.room || '', blank: t.dataset.blank || '', frame: (f => f ? f.dataset.blank || '' : '')(document.querySelector('.presenter-live-frame')) }))(document.querySelector('.presenter-room-tag'))`);
    const live = await tag();
    const moved = [];
    const places = async name => { const now = JSON.parse(await evaluate(PLACES)); rest.filter(line => !now.includes(line)).forEach(line => moved.push(name + ': ' + line)); };
    await press('b'); await sleep(800); const black = await tag(); await places('Black');
    await press('b'); await sleep(500);
    await press('w'); await sleep(800); const white = await tag(); await places('White');
    await press('w'); await sleep(500);
    await key('h', 'KeyH', 72); await sleep(800); await places('Hold');
    check(live.room === 'live' && /live/i.test(live.text) && black.blank === 'black' && /black/i.test(black.text) && black.frame === 'black' && white.blank === 'white' && /white/i.test(white.text), 'r307a P2: the LIVE tag does not say Black or White ' + JSON.stringify({ live, black, white }));
    check(!moved.length, 'r307a P2: Black, White or Hold moved something ' + moved.slice(0, 4).join(' | '));

    // ---- P3: the hold message opened from its chip ----
    await evaluate(`(b => { b.focus(); b.click(); })(document.querySelector('.presenter-hold-edit')); 1`); await sleep(600);
    const message = await evaluate(`({ row: ${box('.presenter-hold-row')}, chip: ${box('.presenter-room .presenter-state[data-state="hold"]')}, up: ${box('.presenter-upnext')}, hold: ${box('.presenter-hold')}, focus: document.activeElement.matches('.presenter-hold-message') })`);
    check(message.focus && message.row && message.chip && message.row.t >= message.chip.b - 1 && Math.abs(message.row.l - message.chip.l) <= 2 && !hits(message.row, message.up) && !hits(message.row, message.hold), 'r307a P3: the hold message does not open under its chip, or covers Coming up or Hold ' + JSON.stringify(message));
    await press('Escape'); await sleep(300); await key('h', 'KeyH', 72); await sleep(600);
  } else problems.push('r307a: the presenter view did not open at 1920x1080');

  // ---- P4 and P5: the pace on the Run of show ----
  if (await openPresenter(1920, 1080, '#numbers')) {
    await press('ArrowRight'); await sleep(900);
    for (let k = 0; k < 6; k++) { await press('ArrowRight'); await sleep(600); }
    const early = await evaluate(`({ pace: document.querySelector('.presenter-pace').textContent, gap: document.querySelector('.runshow-track').getAttribute('data-gap') || '' })`);
    check(!/ahead|behind/.test(early.pace) ? !early.gap : early.gap && early.pace.includes(early.gap), 'r307a P4: the Run of show says a pace the pace line does not ' + JSON.stringify(early));
    await evaluate(`location.hash = '#numbers'; 1`); await sleep(1800); await evaluate(`document.body.focus(); 1`);
    const rest = JSON.parse(await evaluate(PLACES)), pictures = await evaluate(tiles);
    await evaluate(`(real => { Date.now = () => real() + 25 * 60000; })(Date.now.bind(Date)); 1`);
    const shown = await waitFor(`(b => !!b && !b.hidden)(document.querySelector('.presenter-recover'))`, 6000); await sleep(1500);
    const late = await evaluate(`({ over: document.querySelector('.presenter-side').dataset.recoverOver || '', pictures: [...document.querySelectorAll('.presenter-upnext .presenter-upnext-picture')].filter(p => p.getBoundingClientRect().width >= 80).length,
      pace: document.querySelector('.presenter-pace b').textContent, gap: document.querySelector('.runshow-track').getAttribute('data-gap') || '', size: parseFloat(getComputedStyle(document.querySelector('.runshow-track'), '::before').fontSize), late: (b => b ? b.textContent : '')(document.querySelector('[data-recover-late]')) })`);
    const now = JSON.parse(await evaluate(PLACES)), moved = rest.filter(line => !now.includes(line));
    check(shown && late.over === 'speaker' && late.pictures >= 3 && late.pictures >= Math.min(pictures, 3), 'r307a P5: running late, Coming up loses its pictures or the card is not over the speaker box ' + JSON.stringify({ late, pictures }));
    check(/behind/.test(late.pace) && late.gap === late.pace && late.late.startsWith(late.pace) && late.size >= 13, 'r307a P5: the pace words differ between the pace line, the Run of show and the recovery card, or the band\'s words are under 13 px ' + JSON.stringify(late));
    check(!moved.length, 'r307a P5: running late moved something ' + moved.slice(0, 3).join(' | '));
  } else problems.push('r307a P4: the presenter view did not open');

  // ---- P6: Rehearse says it in its chip ----
  if (await openPresenter(1920, 1080)) {
    await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(500);
    await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Rehearse/.test(b.textContent))?.click(); 1`); await sleep(1500);
    const said = await evaluate(`({ chip: (c => c && !c.hidden ? c.textContent : '')(document.querySelector('.presenter-room .presenter-state[data-state="rehearse"]')), chipBox: ${box('.presenter-room .presenter-state[data-state="rehearse"]')}, notes: ${box('.presenter-notes-pane')}, slide: ${box('.presenter-main')}, toasts: [...document.querySelectorAll('.toast')].filter(t => /Rehearsal started/.test(t.textContent)).length })`);
    check(/Rehearsal started/.test(said.chip) && !said.toasts && !hits(said.chipBox, said.notes) && !hits(said.chipBox, said.slide), 'r307a P6: the rehearsal\'s start is a message over the notes or the slide, not the Rehearsing chip\'s words ' + JSON.stringify(said));
    await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(500);
    await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Rehears|Stop/.test(b.textContent))?.click(); 1`); await sleep(800);
  } else problems.push('r307a P6: the presenter view did not open');

  // ---- P7, P8: the tool words at 1024 x 768 and 3840 x 2160 ----
  for (const [width, height] of [[1024, 768], [3840, 2160]]) {
    if (!await openPresenter(width, height, '#numbers')) { problems.push(`r307a P7: the presenter view did not open at ${width}x${height}`); continue; }
    const words = await evaluate(`Object.fromEntries([...document.querySelectorAll('.presenter-tools > button')].filter(b => b.getClientRects().length).map(b => { const l = b.querySelector('.presenter-tool-label'), ic = b.querySelector('.ic'); return [b.className.split(' ')[0].replace('presenter-', ''), { w: Math.round(l.getBoundingClientRect().width), fs: parseFloat(getComputedStyle(l).fontSize), ratio: +(parseFloat(getComputedStyle(l).fontSize) / ic.getBoundingClientRect().width).toFixed(2) }]; }))`);
    if (width === 1024) check(words.black && words.hold && words.black.w > 20 && words.hold.w > 20 && words.black.fs >= 12 && words.hold.fs >= 12, 'r307a P7 1024x768: Black or Hold lose their words ' + JSON.stringify(words));
    else check(Object.values(words).every(one => one.fs >= 20 && one.ratio >= .6 && one.ratio <= .76), 'r307a P8 3840x2160: the tool words stay small ' + JSON.stringify(words));
  }

  // ---- P9: the operator window on its own ----
  await closeOthers();
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await leavePage(url + '?view=operator');
  if (await waitFor(`!!document.querySelector('.operator .op-clock')`, 30000)) {
    await sleep(1500);
    const op = await evaluate(`({ font: getComputedStyle(document.querySelector('.op-clock')).fontFamily, border: getComputedStyle(document.querySelector('.op-quiet')).borderTopStyle, waiting: document.querySelector('.operator').classList.contains('is-waiting') })`);
    check(/Bricolage/.test(op.font) && (!op.waiting || op.border === 'solid'), 'r307a P9: the operator window\'s clock is not in the display type, or its waiting line is bare ' + JSON.stringify(op));
  } else problems.push('r307a P9: the operator window did not open');
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });   // (back to the harness's start (browser.mjs launch): an empty list let this machine's own reduced motion leak into the parts after, round 310)
  await leavePage('about:blank');
  // ---- P10: at every window size the tools stay off Back and Next (a press on Next never makes the screen black) ----
  if (await openPresenter(1920, 1080, '#numbers')) {
    const over = `(() => { const box = e => e.getBoundingClientRect(), nav = document.querySelector('.presenter-nav'), n = box(nav); return !n.width ? null : [...document.querySelectorAll('.presenter-tools > button')].filter(e => e.getClientRects().length).filter(e => { const b = box(e); return b.left < n.right - 1 && b.right > n.left + 1 && b.top < n.bottom - 1 && b.bottom > n.top + 1; }).map(e => e.textContent.trim()); })()`;
    for (const [width, height] of [[1920, 1911], [1600, 1200], [1200, 1200], [2160, 1440], [1440, 2560], [1920, 1080], [1366, 768]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      check(await waitFor(`innerWidth === ${width} && innerHeight === ${height} && (o => o && !o.length)(${over})`, 3000), 'r307a P10: at ' + width + ' x ' + height + ' tools lie over Back / Next: ' + JSON.stringify(await evaluate(over)));
    }
  } else problems.push('r307a P10: the presenter view did not open');
}
