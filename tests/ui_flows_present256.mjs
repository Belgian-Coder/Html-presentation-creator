// ui_flows part present256 (round 256, presenting live): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=present256 node tests/ui_flows.mjs).
//   With the presenter view (P) and its audience window at 1366x768: L1 "1 2 Enter" goes to slide 12 although the keyboard is on Next; L3 the projector,
//   its closing grid and the operator window show no "Press → to start" lines; the ready light (the feature): Next on what-if and the cockpit glide
//   lights the LIVE frame (dim, "Slide still animating"; round 303: one line, no ring round Next), then teal within CONFIG.presenter.readyMaxMs (the ms are printed), colour only (nothing moves),
//   at once with less motion, off without an audience window; Ignore Next while a slide builds drops a second press within 250 ms; Hold, Start, Black,
//   White and Pause move nothing with the light on; L4 the time-recovery card moves nothing and leaves Coming up in view (round 303); L8 the counter keeps the file's numbers and says what this run leaves out ("8 / 27 · 5 left out");
//   L2 a reload of the presenting window keeps them, in the audience window too; L5 the Run of show's band time is 10 px, under the bars and over them;
//   L7 the end of the talk: no empty band under "Talk ended", the closing grid's hint inside the live picture; L6 the tablet's caption follows the Next label.
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

const DIGIT = d => ({ key: d, code: 'Digit' + d, windowsVirtualKeyCode: 48 + Number(d), text: d });
/** The boxes the light and the recovery card must leave alone: the slide, the strip, the LIVE tag and the word's room, the side column's rows, Next. */
const BOXES = `JSON.stringify(['.presenter-main', '.presenter-room', '.presenter-room-tag', '.presenter-ready', '.presenter-runshow', '.presenter-head', '.presenter-next-row', '.presenter-preview-box', '.presenter-top', '.presenter-setup-slot', '.presenter-speaker', '.presenter-upnext', '.presenter-controls', '.presenter-nav', '.presenter-nav-next', '.presenter-tools', '.presenter-notes-pane']
  .map(s => [s, document.querySelector(s)]).filter(([s, e]) => e && e.getClientRects().length).map(([s, e]) => { const r = e.getBoundingClientRect(); return s + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','); }))`;
/** Every visible element of the presenter view but the parts that change by themselves (round 225's list), with the room strip's own children this time. */
const EVERY = `JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.scene') && !e.matches('.scene')) && !(e.closest('.presenter-time-sub') && !e.matches('.presenter-time-sub')) && !(e.closest('.presenter-state') && !e.matches('.presenter-state'))
  && !e.matches('.presenter-state') && !e.closest('.presenter-solo-hint, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-time-bar, .presenter-live-frame, .presenter-upnext-tile, .qa-layer, .ink-layer, .presenter-state-tip, .presenter-audience-inset, .presenter-states'))
  .map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`;
const changes = (a, b) => a.filter(line => !b.includes(line)).map(line => 'GONE ' + line).concat(b.filter(line => !a.includes(line)).map(line => 'NEW ' + line));

/** The part (round 256, presenting live), with the helpers of ui_flows.mjs. */
export async function present256({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page }) {
  const url = pathToFileURL(page).href;
  const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
  const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
  const media = (motion, sessionId) => { const params = { features: [{ name: 'prefers-reduced-motion', value: motion }, { name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] }; return sessionId ? send('Emulation.setEmulatedMedia', params, sessionId) : call('Emulation.setEmulatedMedia', params); };   // (this page, or the audience window's session)
  /** The page at width x height (a #slide), the presenter view opened with P; false when it did not open. */
  const openPresenter = opened(problems, 'ui_present256 openPresenter', async (width, height, hash = '', query = '') => {
    await closeOthers();
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await touchScreen(false); await media('no-preference');
    await leavePage(url + query + hash);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    await press('p'); await presenterReady(evaluate);
    return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
  });
  /** Opens the audience window through More › Connect; its session's evaluate, or null. */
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
    await media('no-preference', sessionId); await sleep(300);   // (round 292: a new window takes the machine's own setting; with Animation effects off (a remote session) its page is on Less motion and answers `settled` at once, so the Ignore Next check had nothing to hold)
    const run = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId); return r.result?.result?.value; };
    return { sessionId, run };
  };
  const slide = () => evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
  const LIGHT = `(() => { const f = document.querySelector('.presenter-live-frame'), n = document.querySelector('.presenter-nav-next'), w = document.querySelector('.presenter-ready'), said = document.getElementById('presenterReadySaid');
    return { frame: f && f.dataset.ready || '', next: n && n.dataset.ready || '', word: !!w && w.getClientRects().length > 0 && getComputedStyle(w.firstElementChild).visibility === 'visible' ? w.textContent : '', said: said ? said.textContent : '', described: n ? n.getAttribute('aria-describedby') || '' : '' }; })()`;
  /** One Next with the ready light watched: the ms from the press to teal, whether amber came first, and the boxes while building and once ready. */
  const timedNext = async () => {
    await evaluate(`window.__ready = []; window.__readyBuilding = null; window.__readyWatch && window.__readyWatch.disconnect(); window.__readyWatch = new MutationObserver(() => { const phase = document.querySelector('.presenter-nav-next').dataset.ready || ''; window.__ready.push([performance.now(), phase]); if (phase === 'building' && !window.__readyBuilding) window.__readyBuilding = ${LIGHT}; }); window.__readyWatch.observe(document.querySelector('.presenter-nav-next'), { attributes: true, attributeFilter: ['data-ready'] }); window.__readyFrom = performance.now(); 1`);
    const before = await evaluate(BOXES);
    await press('ArrowRight');
    const during = await evaluate(BOXES);
    await waitFor(`document.querySelector('.presenter-nav-next').dataset.ready === 'ready'`, 7000);
    const building = await evaluate(`window.__readyBuilding`) || await evaluate(LIGHT);   // (the light as it was the moment amber came: a build that is quick ends before a later look)
    const log = await evaluate(`window.__ready.map(([t, phase]) => [Math.round(t - window.__readyFrom), phase])`);
    const ready = log.find(([, phase]) => phase === 'ready');
    return { ms: ready ? ready[0] : -1, amber: log.some(([, phase]) => phase === 'building'), building, after: await evaluate(LIGHT), moved: changes(JSON.parse(before), JSON.parse(during)).concat(changes(JSON.parse(during), JSON.parse(await evaluate(BOXES)))), log };
  };

  // 1. L1: the keyboard is on Next when the view opens; "1 2 Enter" goes to slide 12, Next is not pressed
  if (await openPresenter(1366, 768)) {
    const onNext = await evaluate(`document.activeElement && document.activeElement.matches('.presenter-nav-next')`);
    for (const d of ['1', '2']) { await call('Input.dispatchKeyEvent', { type: 'keyDown', ...DIGIT(d) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', ...DIGIT(d) }); await sleep(100); }
    await press('Enter'); await sleep(1500);
    const at = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.classList.contains('is-active'))`);
    check(at === 11, 'present256 L1: "1 2 Enter" with the keyboard on Next (' + onNext + ') did not go to slide 12 (index ' + at + ')');
    // 2. the ready light is off without an audience window
    await press('ArrowRight'); await sleep(300);
    const alone = await evaluate(LIGHT);
    check(!alone.frame && !alone.next && !alone.word && !alone.described, 'present256 feature: the ready light is on without an audience window ' + JSON.stringify(alone));
  } else problems.push('present256: the presenter view did not open');

  // 3. with the audience window: L3 no key lines on the projector; the light on what-if (a click) and the cockpit glide; less motion; Ignore Next; Hold & co.
  if (await openPresenter(1366, 768, '#title')) {
    const audience = await connectAudience();
    if (!audience) problems.push('present256: the audience window did not connect');
    else {
      const HINTS = `[...document.querySelectorAll('#deck :is(.on-keys, .on-touch)')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.matches('b > .on-keys') && !!e.closest('#stage > .scene.is-active, .talk-end')).map(e => e.textContent.trim())`;
      const shown = await audience.run(HINTS);
      check(Array.isArray(shown) && !shown.length, 'present256 L3: the projector shows key or touch lines ' + JSON.stringify(shown));
      const rest = await evaluate(LIGHT);
      check(!rest.frame && !rest.word, 'present256 feature: the light is on before anything changed ' + JSON.stringify(rest));
      // what-if: its first click
      await evaluate(`location.hash = '#what-if'; 1`); await waitFor(`document.querySelector('.presenter-nav-next').dataset.ready === 'ready'`, 8000); await sleep(800);
      const whatIf = await timedNext();
      console.log('present256: Next to ready on what-if ' + whatIf.ms + ' ms');
      check(whatIf.amber && whatIf.building.frame === 'building' && whatIf.building.next === 'building' && whatIf.building.word === 'Slide still animating' && /still building/.test(whatIf.building.said) && whatIf.building.described === 'presenterReadySaid'
        && whatIf.ms > 0 && whatIf.ms < 3500 && whatIf.after.frame === 'ready' && !whatIf.after.word && /ready for Next/.test(whatIf.after.said),
        'present256 feature: Next on what-if did not light the frame with "Slide still animating", then teal within the cap ' + JSON.stringify(whatIf));
      check(!whatIf.moved.length, 'present256 feature: the ready light on what-if moved something ' + whatIf.moved.slice(0, 4).join(' | '));
      // the cockpit glide: cockpit -> cockpit-timer
      await evaluate(`location.hash = '#cockpit'; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active').dataset.name === 'cockpit'`, 8000);
      await waitFor(`document.querySelector('.presenter-nav-next').dataset.ready === 'ready'`, 8000); await sleep(800);
      let glide = null;
      for (let i = 0; i < 8 && !glide; i++) { const step = await timedNext(); if (await slide() === 'cockpit-timer') glide = step; }
      if (glide) console.log('present256: Next to ready on the cockpit glide ' + glide.ms + ' ms');
      check(glide && glide.amber && glide.ms > 0 && glide.ms < 3500 && glide.after.frame === 'ready', 'present256 feature: the cockpit glide did not light amber, then teal within the cap ' + JSON.stringify(glide));
      check(glide && !glide.moved.length, 'present256 feature: the ready light on the cockpit glide moved something ' + (glide ? glide.moved.slice(0, 4).join(' | ') : ''));
      // Ignore Next while a slide builds: off, two quick presses go two steps; on, the second is dropped
      const twoQuick = async () => {
        await evaluate(`location.hash = '#numbers'; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active').dataset.name === 'numbers'`, 8000); await sleep(600);
        await evaluate(`location.hash = '#what-if'; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active').dataset.name === 'what-if'`, 8000); await sleep(2500);
        const from = await evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'); return s.dataset.name + ':' + [...s.querySelectorAll('.is-revealed')].length; })()`);
        await audience.run(`document.getElementById('stage').animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1500 }); 1`);   // (the audience window builds for 1.5 s whatever the machine's speed: the second press must come while it builds, not after a quick build ended)
        await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
        await sleep(60);
        await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
        await sleep(400);
        return { from, steps: await evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'); return s.dataset.name + ':' + [...s.querySelectorAll('.is-revealed')].length; })()`) };
      };
      const off = await twoQuick();
      await evaluate(`(b => { b.checked = true; b.dispatchEvent(new Event('change', { bubbles: true })); })(document.getElementById('ignoreNextBuilding')); 1`);
      const on = await twoQuick();
      await evaluate(`(b => { b.checked = false; b.dispatchEvent(new Event('change', { bubbles: true })); })(document.getElementById('ignoreNextBuilding')); 1`);
      const stepOf = text => Number((/:(\d+)$/.exec(text) || [0, -1])[1]);
      check(off.from === 'what-if:0' && on.from === 'what-if:0' && stepOf(off.steps) === 2 && stepOf(on.steps) === 1, 'present256 feature: Ignore Next while a slide builds did not drop the second quick press (off: two steps, on: one) ' + JSON.stringify({ off, on }));
      // Hold, Start, Black, White and Pause move nothing with the light on (the strip's tag and the word's room too)
      await evaluate(`location.hash = '#numbers'; 1`); await waitFor(`document.querySelector('.presenter-nav-next').dataset.ready === 'ready'`, 8000); await sleep(1500);
      const HOLD = `(b => !!b && (b.click(), true))([...document.querySelectorAll('.presenter-phone-hold, .presenter-hold')].find(b => b.getClientRects().length))`;
      const tool = name => evaluate(`(b => !!b && (b.click(), true))(document.querySelector('.presenter-${name}'))`);
      const pause = () => evaluate(`(b => !!b && (b.click(), true))(document.querySelector('.presenter-pause'))`);
      const restAll = JSON.parse(await evaluate(EVERY));
      for (const [name, act] of [['Black', () => tool('black')], ['Black off', () => tool('black')], ['White', () => tool('white')], ['White off', () => tool('white')], ['Hold', () => evaluate(HOLD)], ['Release', () => evaluate(HOLD)], ['Start', pause], ['Pause', pause]]) {
        await act(); await sleep(900);
        const moved = changes(restAll, JSON.parse(await evaluate(EVERY)));
        check(!moved.length, 'present256: ' + name + ' moved or resized something with the ready light on ' + moved.slice(0, 4).join(' | '));
      }
      const held = await evaluate(HOLD).then(() => sleep(700)).then(() => evaluate(LIGHT));
      check(!held.frame && !held.next && !held.word, 'present256 feature: the ready light stays on while the audience is held ' + JSON.stringify(held));
      await evaluate(HOLD); await sleep(700);
      // less motion: ready at once, never amber
      await media('reduce'); await media('reduce', audience.sessionId); await sleep(500);
      await evaluate(`location.hash = '#what-if'; 1`); await sleep(2500);
      const calm = await timedNext();
      check(!calm.amber && calm.after.frame === 'ready' && calm.ms < 600, 'present256 feature: with less motion the light was not ready at once ' + JSON.stringify(calm));
      await media('no-preference'); await media('no-preference', audience.sessionId);
      // L3: the closing grid on the projector shows no key lines either
      await press('End'); await sleep(1200); await press('ArrowRight'); await sleep(4000);
      const grid = await audience.run(`!!document.querySelector('.talk-end.is-open')`), gridHints = await audience.run(HINTS);
      check(grid && Array.isArray(gridHints) && !gridHints.length, 'present256 L3: the closing grid on the projector shows key or touch lines ' + JSON.stringify({ grid, gridHints }));
    }
    await press('Escape'); await sleep(300);
  } else problems.push('present256: the presenter view did not open with the audience window');

  // 4. L3: the operator window's picture (an extra window: is-extra) shows no key lines
  await closeOthers();
  await leavePage(url + '?view=operator#title');
  if (await waitFor(`document.readyState === 'complete' && !!document.querySelector('#deck.is-extra')`, 30000)) {
    await sleep(1500);
    const lines = await evaluate(`[...document.querySelectorAll('#deck :is(.on-keys, .on-touch)')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.matches('b > .on-keys')).map(e => e.textContent.trim())`);
    check(!lines.length, 'present256 L3: the operator window shows key or touch lines ' + JSON.stringify(lines));
  } else problems.push('present256 L3: the operator window did not start');

  // 5. L4, L8, L2: a late talk (the page's clock moved on) at "numbers": the recovery card moves nothing; after Skip both windows count with the file's numbers and say what is left out; a reload keeps it
  if (await openPresenter(1366, 768, '#title')) {
    await evaluate(`(() => { const real = Date.now.bind(Date); window.__late = 0; Date.now = () => real() + window.__late; })(); 1`);
    const audience = await connectAudience();
    await pause(); await sleep(300); await evaluate(`document.body.focus(); 1`);
    await press('ArrowRight'); await sleep(400);
    await evaluate(`location.hash = '#numbers'; 1`); await sleep(1800);
    const before = await evaluate(BOXES);
    await evaluate(`window.__late = 6 * 60000; 1`);
    const shown = await waitFor(`(b => !!b && !b.hidden)(document.querySelector('.presenter-recover'))`, 5000); await sleep(600);
    const moved = changes(JSON.parse(before), JSON.parse(await evaluate(BOXES))).filter(line => !/presenter-upnext/.test(line));
    const card = await evaluate(`(c => { const r = c.getBoundingClientRect(), up = document.querySelector('.presenter-upnext'), u = up.getBoundingClientRect(), s = document.querySelector('.presenter-speaker').getBoundingClientRect(), inside = b => r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
      const under = [...up.querySelectorAll('.presenter-upnext-tile')].filter(t => t.getClientRects().length).map(t => t.getBoundingClientRect()).filter(t => t.left < r.right && t.right > r.left && t.top < r.bottom - 1 && t.bottom > r.top + 1).length;
      return { placed: inside(u) || inside(s), shown: getComputedStyle(up).visibility, under }; })(document.querySelector('.presenter-recover'))`);
    check(shown && !moved.length && card.placed && card.shown === 'visible' && !card.under, 'present256 L4 (round 303): the time-recovery card moved something, or hides Coming up instead of lying over its top or the speaker box ' + JSON.stringify({ shown, card, moved: moved.slice(0, 4) }));
    await evaluate(`document.querySelector('[data-recover="skip"]')?.click(); 1`); await sleep(1200);
    const counted = { presenter: await evaluate(`document.querySelector('.presenter-nav-count').textContent`), audience: audience ? await audience.run(`document.getElementById('slideCounter').textContent`) : '',
      file: await evaluate(`[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.dataset.name === 'numbers') + 1 + ' / ' + document.querySelectorAll('#stage > section.scene:not([data-backup])').length`) };
    const leftOut = text => new RegExp('^' + counted.file + ' · [1-9]\\d* left out$').test(text);   // (round 256 final: the file's numbers, as the slide labels, Go to and "5 Enter")
    check(leftOut(counted.presenter) && leftOut(counted.audience), 'present256 L8: the counter does not keep the file\'s numbers and say what this run leaves out ' + JSON.stringify(counted));
    await call('Page.reload', {});
    await waitFor(`document.readyState === 'complete' && !!document.querySelector('.presenter-tools')`, 30000); await sleep(4000);
    const kept = { presenter: await evaluate(`(document.querySelector('.presenter-nav-count') || {}).textContent`), done: await evaluate(`(b => !!b && !b.hidden && /Left out/.test(b.textContent))(document.querySelector('.presenter-recover'))`),
      audience: audience ? await audience.run(`document.getElementById('slideCounter').textContent`) : '' };
    check(kept.presenter === counted.presenter && kept.done && kept.audience === counted.presenter, 'present256 L2: a reload of the presenting window forgot the chapters left out for this run ' + JSON.stringify(kept));
    await evaluate(`document.querySelector('[data-recover="back"]')?.click(); 1`); await sleep(600);
    // L5: the band's words (round 307: the pace line's) on a dark chip inside the 24 px strip, under the current bar and above the LIVE chip, 13 px or more, painted over the bars
    const band = await evaluate(`(t => { if (!t) return null; const strip = t.closest('.presenter-runshow'), room = document.querySelector('.presenter-room'), c = getComputedStyle(t, '::before'), seg = strip.querySelector('.runshow-seg.is-current'), s = seg ? getComputedStyle(seg, '::before') : null, line = parseFloat(c.lineHeight), top = parseFloat(c.top);
      return { size: parseFloat(c.fontSize), z: c.zIndex, chip: c.backgroundColor, top, bottom: top + line, strip: strip.getBoundingClientRect().height, barBottom: s ? parseFloat(s.top) + parseFloat(s.height) : 0, live: room ? room.getBoundingClientRect().top - strip.getBoundingClientRect().top : 0 }; })(document.querySelector('.runshow-track'))`);
    check(band && band.size >= 13 && band.z === '2' && band.chip !== 'rgba(0, 0, 0, 0)' && band.top >= band.barBottom - 0.5 && band.barBottom > 0 && band.bottom <= band.strip + 4 && (!band.live || band.bottom <= band.live - 1), 'present256 L5: the Run of show\'s band words are not a 13 px chip inside the strip, under the current bar and above the LIVE chip ' + JSON.stringify(band));
  } else problems.push('present256: the presenter view did not open for the late talk');

  // 6. L7: the end of the talk at 1366x768: "Talk ended" right over the summary; the closing grid's hint inside the live picture
  if (await openPresenter(1366, 768, '#thanks')) {
    await press('End'); await sleep(800); await press('ArrowRight'); await sleep(4500);
    const end = await evaluate(`(() => { const head = document.querySelector('.presenter-next-head').getBoundingClientRect(), box = document.querySelector('.presenter-preview-box').getBoundingClientRect(), hint = document.querySelector('#stage .talk-end-hint'), main = document.querySelector('.presenter-main').getBoundingClientRect();
      const h = hint && hint.getBoundingClientRect(); return { gap: Math.round(box.top - head.bottom), hint: !!h && h.bottom <= main.bottom - 4 && h.top >= main.top, summary: (s => !!s && s.scrollHeight <= s.clientHeight + 1 && box.height >= s.scrollHeight - 2 && box.height <= s.scrollHeight + 8)(document.querySelector('.presenter-summary')) }; })()`);
    check(end.gap <= 16 && end.hint && end.summary, 'present256 L7: an empty band under "Talk ended", or the closing grid\'s hint is cut by the live picture ' + JSON.stringify(end));
  }

  // 7. L6: a tablet lying down: the caption over the Next picture says what it shows (the next slide, or this click), and nothing at the end
  await call('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
  await touchScreen(true);
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await closeOthers(); await leavePage(url + '#title');
  if (await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 60000)) {
    await sleep(1200); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
    const CAPTION = `(c => c ? { text: c.textContent, shown: c.getClientRects().length > 0 && getComputedStyle(c).visibility === 'visible' } : null)(document.querySelector('.presenter-preview-caption'))`;
    const first = await evaluate(CAPTION);
    await evaluate(`location.hash = '#three-in-one'; 1`); await sleep(1500);
    const click = await evaluate(CAPTION);
    await evaluate(`location.hash = '#thanks'; 1`); await sleep(1500); await press('End'); await sleep(600); await press('ArrowRight'); await sleep(3000);
    const last = await evaluate(CAPTION);
    check(first && first.shown && first.text === 'The next slide' && click && click.shown && click.text === 'After this click' && last && !last.shown, 'present256 L6: the tablet\'s caption does not follow the Next label ' + JSON.stringify({ first, click, last }));
    await press('Escape'); await sleep(300);
  }
  await touchScreen(false);
  await media('no-preference');
  await closeOthers();
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  async function pause() { await evaluate(`(b => !!b && (b.click(), true))(document.querySelector('.presenter-pause'))`); }
}
