// touch_flows parts phone244, phone245, phone246, phone247-menu, phone247-slider, editor234, editor241-touch, goto234-touch, phone249, phone250, phone251 (rounds 244 to 251): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=NAME node tests/touch_flows.mjs runs one).
//   Moved out of touch_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of touch_flows.mjs.
import { opened } from './helpers.mjs';
import { quiet } from './quiet.mjs';
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part phone244. */
export async function phone244(ctx) {
  const { page, call, evaluate, waitFor, key, problems, check, device, touch, tap, swipe, hold, middle, tapOn, settle } = ctx;
  // ---- Round 244 (phone): PageUp/PageDown on the live slider stay its own (P1), a keyboard open shows the focus ring (P2), Tab reaches the live slide's controls (P3),
  //      a tap on a poll row of the picture votes at once with a ripple and a tick, other taps open the slide (P4), 44 px finger pads and a tall slider on the full-screen slide (P5),
  //      a preset chip keeps the focus (P6), a tap on a live poll row keeps the focus in the view (P7), Esc on All slides from ⋯ goes back to ⋯ (P8), no 15 px strip at 320 px (P9),
  //      a tablet plays the what-if on its miniature (P10), the reading view follows a link to a slide (P11)
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const press = async (k, code, kc) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: kc, text: k === 'Enter' ? '\r' : k.length === 1 ? k : undefined }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: kc }); await sleep(250); };
  const place = () => evaluate(`location.hash + '|' + (document.getElementById('slideCounter')?.textContent || '').trim() + '|' + !!document.querySelector('.phone-slide-view')`);
  const rangeValue = () => evaluate(`document.querySelector('.psv-stage .fx-what-if input[type=range]')?.value`);
  const votes = () => evaluate(`[...document.querySelectorAll('#stage .fx-poll .poll-votes, .psv-stage .fx-poll .poll-votes')].map(b => b.textContent.trim()).join()`);
  const ring = `(a => ({ name: String(a.className || a.id || a.tagName).slice(0, 30), seen: a.matches(':focus-visible') && getComputedStyle(a).outlineStyle !== 'none', inView: !!a.closest('.phone-slide-view') }))(document.activeElement)`;
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const label = 'phone 244 ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(600);
    // P2: Enter on the picture button opens the view with a seen focus ring on Close
    await evaluate(`document.querySelector('.phone-open-slide').focus(); 1`);
    await press('Enter', 'Enter', 13); await sleep(500);
    const opened = await evaluate(ring);
    check(await evaluate(`!!document.querySelector('.phone-slide-view') && !document.querySelector('.phone-slide-view').classList.contains('is-touch-opened')`) && opened.name === 'psv-close' && opened.seen, label + ': Enter on the picture opened the view without a seen focus ring on Close (WCAG 2.4.7) ' + JSON.stringify(opened));
    // P3: Tab goes round the live slide's own controls too, never out of the view
    const stops = [];
    for (let i = 0; i < 16; i++) { await press('Tab', 'Tab', 9); stops.push(await evaluate(`(a => (a.closest('.phone-slide-view') ? '' : 'OUT:') + (a.matches('input[type=range]') ? 'range' : String(a.className).split(' ')[0] || a.tagName))(document.activeElement)`)); }
    check(!stops.some(s => s.startsWith('OUT:')) && ['wi-step', 'range', 'psv-close', 'psv-turn'].every(s => stops.includes(s)) && (stops.includes('wi-reset') || await evaluate(`document.querySelector('.psv-stage .wi-reset').disabled`)) && stops.filter(s => s === 'BUTTON' || s === 'is-on').length >= 2, label + ': Tab does not reach every control of the live slide inside the view (WCAG 2.1.1) ' + stops.join(','));
    check(await evaluate(`document.querySelectorAll('.psv-stage [data-phone-aria], .psv-stage [data-phone-tab], .psv-stage [aria-hidden="true"] :is(button, input)').length === 0`), label + ': the live slide in the view is still hidden from screen readers or Tab');
    // P1: PageDown and PageUp on the focused live slider move the slider only
    await evaluate(`document.querySelector('.psv-stage .fx-what-if input[type=range]').focus(); 1`);
    const before = await place(), v0 = await rangeValue();
    await press('PageDown', 'PageDown', 34); await sleep(300);
    const v1 = await rangeValue(), after1 = await place();
    await press('PageUp', 'PageUp', 33); await sleep(300);
    check(v1 !== v0 && after1 === before && await place() === before && await rangeValue() === v0, label + ': PageDown / PageUp on the live slider moved the talk or closed the view, or did not move the slider ' + JSON.stringify({ before, after1, v0, v1 }));
    // P6: Space and Enter on a preset chip press it, keep the focus on it and never move the talk
    await evaluate(`window.__chip = [...document.querySelectorAll('.psv-stage .fx-what-if .wi-chips button')].find(b => b.getAttribute('aria-pressed') !== 'true'); window.__chip.focus(); 1`);
    await press(' ', 'Space', 32); await sleep(400);
    const chip1 = await evaluate(`({ same: document.activeElement === window.__chip, pressed: window.__chip.getAttribute('aria-pressed') })`);
    await press('Enter', 'Enter', 13); await sleep(400);
    check(chip1.same && chip1.pressed === 'true' && await evaluate(`document.activeElement === window.__chip`) && await place() === before, label + ': Space or Enter on a preset chip lost its focus or moved the talk ' + JSON.stringify({ chip1, now: await place() }));
    await press('Escape', 'Escape', 27); await sleep(300);
    // P2: a finger opens it without a ring; P5: every live control has a 44 px hit area that really catches a finger, the slider a 44 px strip
    const st = await evaluate(`(r => [r.left + r.width / 2, r.top + 30])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); check(await waitFor(`!!document.querySelector('.phone-slide-view.is-touch-opened')`, Math.max(3 * 500, 2000)),  label + ': a finger opened the view but it is not marked as opened by touch'); await quiet(evaluate, 500);
    const small = await evaluate(`(() => { const sc = Number(document.querySelector('.psv-stage').style.getPropertyValue('--stage-scale')) || 1;
      return [...document.querySelectorAll('.psv-stage :is(.wi-step, .wi-reset, .wi-chips button)')].map(e => { const a = getComputedStyle(e, '::after'), pad = a.content !== 'none' && a.position === 'absolute'; const r = e.getBoundingClientRect();
        const along = Math.max(e.offsetWidth * sc, pad ? parseFloat(a.width) * sc : 0), across = Math.max(e.offsetHeight * sc, pad ? parseFloat(a.height) * sc : 0); return { name: e.className + ' ' + e.textContent.trim().slice(0, 10), w: Math.round(along), h: Math.round(across) }; }).filter(s => s.w < 44 || s.h < 44); })()`);
    for (const s of small) check(false, label + `: the live ${s.name} has a ${s.w}x${s.h} hit area on the full-screen slide (44x44 wanted)`);
    const reach = await evaluate(`[...document.querySelectorAll('.psv-stage :is(.wi-step, .wi-reset, .wi-chips button)')].map(e => { const r = e.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; let ok = 0; for (const [dx, dy] of [[0, 0], [-18, 0], [18, 0], [0, -18], [0, 18]]) { const t = document.elementFromPoint(cx + dx, cy + dy); if (t && (t === e || e.contains(t))) ok++; } return { name: e.className + ' ' + e.textContent.trim().slice(0, 10), ok }; }).filter(s => s.ok < 4)`);
    for (const s of reach) check(false, label + `: the live ${s.name} catches a finger at ${s.ok} of 5 points 18 px around its middle`);
    const strip = await evaluate(`(i => { const sc = Number(document.querySelector('.psv-stage').style.getPropertyValue('--stage-scale')) || 1; return Math.round(i.offsetHeight * sc); })(document.querySelector('.psv-stage .fx-what-if input[type=range]'))`);
    check(strip >= 44, label + ': the live slider\'s strip is ' + strip + ' px across (44 wanted)');
    const look = await evaluate(`(c => { const r = c.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); })(document.querySelector('.psv-stage .wi-controls'))`);
    const lookStage = await evaluate(`(c => Math.round(c.offsetHeight))(document.querySelector('.psv-stage .wi-controls'))`);
    check(lookStage <= 60, label + ': the live controls row grew on the slide (' + lookStage + ' slide px): the pads must not change the look ' + look);
    // a finger 16 px beside the slider's line still drags it (the strip is the finger's)
    const r = await evaluate(`(e => (b => ({ l: b.left, t: b.top, w: b.width, h: b.height }))(e.getBoundingClientRect()))(document.querySelector('.psv-stage .fx-what-if input[type=range]'))`);
    const vertical = r.h > r.w, at = f => vertical ? [r.l + r.w / 2 + 16, r.t + r.h * f] : [r.l + r.w * f, r.t + r.h / 2 + 16];
    const d0 = await rangeValue(), pl = await place(); const [x1, y1] = at(0.15), [x2, y2] = at(0.85);
    await swipe(x1, y1, x2, y2, 10); await sleep(300);
    check(await rangeValue() !== d0 && await place() === pl, label + ': a finger 16 px beside the live slider\'s line did not drag it, or moved the talk ' + JSON.stringify({ d0, now: await rangeValue() }));
    await tapOn('.psv-close'); await sleep(300);
    // P8: ⋯ › All slides by keyboard, then Esc: the keyboard goes back to ⋯
    await evaluate(`document.getElementById('btnPhoneMore').focus(); 1`); await press('Enter', 'Enter', 13); await sleep(400);
    for (let i = 0; i < 6 && !await evaluate(`document.activeElement.dataset.opens === 'slideCounter'`); i++) await press('ArrowDown', 'ArrowDown', 40);
    await press('Enter', 'Enter', 13); await sleep(500);
    const listOpen = await evaluate(`!!document.querySelector('.slide-jump:not([hidden])')`);
    await press('Escape', 'Escape', 27); await sleep(400);
    const back = await evaluate(`({ id: document.activeElement.id, seen: document.activeElement.matches(':focus-visible') })`);
    check(listOpen && back.id === 'btnPhoneMore' && back.seen, label + ': Esc on All slides opened from ⋯ by keyboard does not give the focus back to ⋯ ' + JSON.stringify({ listOpen, back }));
    // P9: the progress strip is gone under 360 px, kept from 360 px on with room for a finger
    const bar = await evaluate(`(b => ({ shown: getComputedStyle(b).display !== 'none', w: Math.round(b.getBoundingClientRect().width) }))(document.getElementById('chapterBar'))`);
    if (w < 360) check(!bar.shown, label + ': the phone bar still shows a ' + bar.w + ' px progress strip');
    else check(bar.shown && bar.w >= 44, label + ': the phone bar\'s progress strip is gone or under 44 px ' + JSON.stringify(bar));
    // P4 (round 257): a tap on a poll row of the picture only opens the live slide full screen: no vote, no tick, the talk stays; the votes are the answer buttons below
    if (!await device(w, h, '#poll')) { problems.push(label + ': the poll did not start'); continue; }
    await settle(600);
    await evaluate(`window.__ticks = 0; navigator.vibrate = () => { window.__ticks++; return true; }; 1`);
    const votes0 = await votes(), row = await middle(`document.querySelector('#stage .fx-poll:nth-child(3) .poll-track')`), pollAt = (await place()).split('|').slice(0, 2).join();
    await touch('touchStart', [row], 0); await sleep(40); await touch('touchEnd', [], 0.05); await sleep(500);
    check(await evaluate(`!!document.querySelector('.phone-slide-view')`) && await votes() === votes0 && (await place()).split('|').slice(0, 2).join() === pollAt && await evaluate(`window.__ticks`) === 0, label + ': a tap on a poll row of the picture did not open the slide full screen, or voted, or moved the talk');
    await tapOn('.psv-close'); await sleep(400);
    const gap = await evaluate(`(a => (b => [a.left + a.width / 2, (a.bottom + b.top) / 2])(document.querySelector('#stage .fx-poll:nth-child(2)').getBoundingClientRect()))(document.querySelector('#stage .fx-poll:nth-child(1)').getBoundingClientRect())`);
    await tap(gap[0], gap[1]); await sleep(500);
    check(await evaluate(`!!document.querySelector('.phone-slide-view')`) && await votes() === votes0, label + ': a tap between two poll rows of the picture did not open the slide, or voted');
    await tapOn('.psv-close'); await sleep(400);
    // a tap on the title opens the live slide full screen; P7: a tap on a live row there keeps the focus inside the view
    const title = await middle(`document.querySelector('#stage > section.scene.is-active h2')`);
    await tap(title[0], title[1]); check(await waitFor(`!!document.querySelector('.phone-slide-view.is-live')`, Math.max(3 * 500, 2000)),  label + ': a tap on the poll\'s title did not open the live slide full screen'); await quiet(evaluate, 500);
    await tapOn('.psv-stage .fx-poll:nth-child(4) .poll-label'); await sleep(400);
    const inView = await evaluate(ring);
    check(inView.inView && !inView.seen && await evaluate(`document.querySelector('.psv-stage .fx-poll.is-mine .poll-label')?.textContent === 'A PDF'`), label + ': after a tap on a live poll row the focus left the view, shows a ring, or no vote moved ' + JSON.stringify(inView));
  }
  // P10: a tablet upright plays the what-if on its miniature: its controls are live and finger-sized there, and the words hold no copy of them
  if (await device(768, 1024, '#what-if')) {
    await settle(800);
    const t = await evaluate(`({ copy: !!document.querySelector('.phone-text .phone-whatif'), inert: [...document.querySelectorAll('#stage .fx-what-if :is(.wi-controls, .wi-chips)')].some(b => b.inert), hidden: !!document.querySelector('#stage .fx-what-if .wi-controls')?.closest('[aria-hidden="true"]'), rotate: !!document.querySelector('.phone-text .phone-rotate') })`);
    check(!t.copy && !t.inert && !t.hidden && !t.rotate, 'tablet 244: the what-if is not played on the miniature (inert or hidden controls, or a copy in the words) ' + JSON.stringify(t));
    const less = await middle(`document.querySelector('#stage .scene.is-active .fx-what-if .wi-step')`), v0 = await evaluate(`document.querySelector('#stage .fx-what-if input[type=range]').value`), pl = await place();
    await tap(less[0], less[1]); await sleep(400);
    check(await evaluate(`document.querySelector('#stage .fx-what-if input[type=range]').value`) !== v0 && await place() === pl, 'tablet 244: a tap on the miniature\'s − did not change the what-if, or moved the talk or opened the view');
  } else problems.push('tablet 244: the page did not start');
  // P11: the reading view on its own follows a link to a slide made after it opened
  if (await device(390, 844, '?view=reading')) {
    await waitFor(`!!document.querySelector('.rv-page h1, .rv-page h2')`, 8000); await sleep(600);
    const first = await evaluate(`document.querySelector('.rv-page h1, .rv-page h2')?.textContent`);
    await evaluate(`location.hash = 'what-if'; 1`); await sleep(1200);
    const now = await evaluate(`document.querySelector('.rv-page h1, .rv-page h2')?.textContent`);
    check(now !== first && /how long is your talk/i.test(now || ''), 'reading 244: the reading view did not follow a change of the address to #what-if ' + JSON.stringify({ first, now }));
  } else problems.push('reading 244: the page did not start');
}

/** The part phone245. */
export async function phone245(ctx) {
  const { page, call, evaluate, waitFor, key, problems, check, device, touch, tap, swipe, middle, where, counter, settle, goTo } = ctx;
  // ---- Round 245 (phone): PageDown from a live what-if button keeps the focus in the full-screen view (P1), a tablet's miniature what-if has 44 px pads (P2),
  //      a live poll's rows catch a finger 44 px across at 320 px (P3), the chevrons are 44 px (P4), the reading view's own Next and Previous write the address (P5),
  //      a kanban and an applause meter open live, a webcam stays a still copy (P6), a turn after a finger's open leaves no focus ring (P7), reduced motion keeps the tick (P8),
  //      a finger's what-if slider ticks and pops the preset it lands on, the keys do not (feature)
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const press = async (k, code, kc) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: kc, text: k === 'Enter' ? '\r' : k.length === 1 ? k : undefined }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: kc }); await sleep(250); };
  const spy = `window.__ticks = 0; navigator.vibrate = () => { window.__ticks++; return true; }; window.__pops = 0; new MutationObserver(list => list.forEach(m => { if (m.target.classList && m.target.classList.contains('is-snap')) window.__pops++; })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] }); 1`;
  const counts = () => evaluate(`({ ticks: window.__ticks, pops: window.__pops })`);
  /** A finger drags the slider `css` from where its thumb is to its far end (the track's line, a turned slide's runs down the screen). */
  const dragToEnd = async css => {
    const r = await evaluate(`(e => (b => ({ l: b.left, t: b.top, w: b.width, h: b.height, f: (e.value - e.min) / (e.max - e.min), turned: !!e.closest('.phone-slide-view.is-turned') }))(e.getBoundingClientRect()))(document.querySelector(${JSON.stringify(css)}))`);
    const vertical = r.h > r.w, at = f => vertical ? [r.l + r.w / 2, r.t + r.h * f] : [r.l + r.w * f, r.t + r.h / 2];
    const [x1, y1] = at(Math.min(0.98, 0.02 + r.f * 0.96)), [x2, y2] = at(0.995);
    await swipe(x1, y1, x2, y2, 14); await sleep(300);
  };
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const label = 'phone 245 ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(600);
    // P1: a keyboard open, the focus on a live − button, then PageDown and PageUp move the talk's click: the focus stays in the view, never on the page behind
    await evaluate(`document.querySelector('.phone-open-slide').focus(); 1`);
    await press('Enter', 'Enter', 13); await sleep(500);
    await evaluate(`document.querySelector('.psv-stage .fx-what-if .wi-step').focus(); 1`);
    const c0 = await counter();
    await press('PageDown', 'PageDown', 34); await sleep(400);
    const down = await evaluate(`({ open: !!document.querySelector('.phone-slide-view'), inView: !!document.activeElement.closest('.phone-slide-view'), tag: document.activeElement.tagName })`);
    check(await counter() !== c0 && down.open && down.inView, label + ': PageDown from a live what-if button left the focus outside the full-screen view (WCAG 2.4.3) ' + JSON.stringify({ c0, now: await counter(), down }));
    await press('PageUp', 'PageUp', 33); await sleep(400);
    check(await counter() === c0 && await evaluate(`!!document.activeElement.closest('.phone-slide-view')`), label + ': PageUp in the view left the focus outside it');
    // P4: the chevrons are 44 px, as Turn and Close
    const chevrons = await evaluate(`[...document.querySelectorAll('.psv-chevron')].map(c => [Math.round(c.offsetWidth), Math.round(c.offsetHeight)])`);
    check(chevrons.length === 2 && chevrons.every(([cw, ch]) => cw >= 44 && ch >= 44), label + ': the full-screen chevrons are under 44 px ' + JSON.stringify(chevrons));
    // feature: a finger dragging the live slider ticks and pops the preset it lands on; the keys step place by place, with no tick and no pop
    await evaluate(spy); await sleep(200);
    await dragToEnd('.psv-stage .fx-what-if input[type=range]');
    const dragged = await counts(), end = await evaluate(`document.querySelector('.psv-stage .fx-what-if input[type=range]').value`);
    // (round 286: the slider runs 20..42 s, 22 places, so the drag to the end lands on place 22, the last preset (42 s); it was 24 for 20..44 s)
    check(end === '22' && dragged.ticks >= 1 && dragged.pops >= 1, label + ': a finger\'s drag onto a preset did not tick and pop it ' + JSON.stringify({ end, dragged }));
    await evaluate(`(i => { i.value = 15; i.dispatchEvent(new Event('input', { bubbles: true })); i.focus(); })(document.querySelector('.psv-stage .fx-what-if input[type=range]')); 1`); await sleep(200);
    const before = await counts();
    for (let i = 0; i < 5; i++) await press('ArrowRight', 'ArrowRight', 39);
    const keyed = await counts(), keyValue = await evaluate(`document.querySelector('.psv-stage .fx-what-if input[type=range]').value`);
    check(keyValue === '20' && keyed.ticks === before.ticks && keyed.pops === before.pops, label + ': the keys on the live slider did not step place by place, or ticked or popped ' + JSON.stringify({ keyValue, before, keyed }));
    await press('Escape', 'Escape', 27); await sleep(300);
    // P7: a finger opens the view, the phone turns: the view closes and the focus moves without a ring
    const st = await evaluate(`(r => [r.left + r.width / 2, r.top + 30])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(500);
    const touchOpened = await evaluate(`!!document.querySelector('.phone-slide-view.is-touch-opened')`);
    await call('Emulation.setDeviceMetricsOverride', { width: h, height: w, deviceScaleFactor: 2, mobile: true, screenWidth: h, screenHeight: w }); await sleep(900);
    const turned = await evaluate(`({ open: !!document.querySelector('.phone-slide-view'), seen: document.activeElement.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle !== 'none', on: String(document.activeElement.id || document.activeElement.className).slice(0, 30) })`);
    check(touchOpened && !turned.open && !turned.seen, label + ': a turn of the phone after a finger opened the view left a focus ring ' + JSON.stringify({ touchOpened, turned }));
    // P3: the live poll's rows each catch a finger across 44 px (two points 20 px either side of a row's middle land on it)
    if (!await device(w, h, '#poll')) { problems.push(label + ': the poll did not start'); continue; }
    await settle(600);
    const title = await middle(`document.querySelector('#stage > section.scene.is-active h2')`);
    await tap(title[0], title[1]); await sleep(600);
    const rows = await evaluate(`[...document.querySelectorAll('.psv-stage .fx-poll')].map(row => { const r = row.getBoundingClientRect(), across = r.height > r.width ? 'x' : 'y', cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const hits = [-20, 20].map(d => { const t = document.elementFromPoint(across === 'x' ? cx + d : cx, across === 'y' ? cy + d : cy); return !!t && t.closest('.fx-poll') === row; }); return { name: row.querySelector('.poll-label').textContent, hits }; }).filter(s => s.hits.includes(false))`);
    check(await evaluate(`!!document.querySelector('.phone-slide-view.is-live')`) && rows.length === 0, label + ': a live poll row does not catch a finger 20 px either side of its middle ' + JSON.stringify(rows));
  }
  // P8: under reduced motion a tap vote still ticks; the drag still ticks but nothing pops
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  if (await device(390, 844, '#poll')) {
    await settle(600);
    await evaluate(spy);
    const row = await middle(`document.querySelector('#stage .fx-poll:nth-child(3) .poll-track')`);
    await touch('touchStart', [row], 0); await sleep(40); await touch('touchEnd', [], 0.05); await sleep(400);
    check((await counts()).ticks === 0 && await evaluate(`!!document.querySelector('.phone-slide-view')`), 'reduced motion 245: a tap on the poll picture voted (round 257: it only opens the slide)');
    await evaluate(`document.querySelector('.psv-close')?.click(); 1`); await sleep(300);
    if (await device(390, 844, '#what-if')) {
      await settle(600);
      await evaluate(spy); await sleep(200);
      await dragToEnd('.phone-text .phone-whatif input[type=range]');
      const quiet = await counts();
      check(quiet.ticks >= 1 && quiet.pops === 0, 'reduced motion 245: the words\' what-if slider should tick on a preset with no pop ' + JSON.stringify(quiet));
    } else problems.push('reduced motion 245: the what-if did not start');
  } else problems.push('reduced motion 245: the page did not start');
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  // feature, upright: the words' own slider pops the words' preset it lands on
  if (await device(390, 844, '#what-if')) {
    await settle(600);
    await evaluate(spy); await sleep(200);
    await dragToEnd('.phone-text .phone-whatif input[type=range]');
    const words = await counts();
    check(words.ticks >= 1 && words.pops >= 1, 'phone 245: the words\' what-if slider did not tick and pop the preset it landed on ' + JSON.stringify(words));
  } else problems.push('phone 245: the what-if did not start');
  // P2: a tablet upright: the miniature's −, +, Reset and preset chips catch a finger 44 screen px across
  if (await device(768, 1024, '#what-if')) {
    await settle(800);
    const pads = await evaluate(`(() => { const s = getComputedStyle(document.getElementById('stage')), sc = (Number(s.getPropertyValue('--stage-scale')) || 1) * (Number(s.getPropertyValue('--bar-shrink')) || 1);
      return [...document.querySelectorAll('#stage .scene.is-active .fx-what-if :is(.wi-step, .wi-reset, .wi-chips button)')].map(e => { const a = getComputedStyle(e, '::after'), pad = a.content !== 'none' && a.position === 'absolute';
        const w = Math.max(e.offsetWidth, pad ? parseFloat(a.width) : 0) * sc, h = Math.max(e.offsetHeight, pad ? parseFloat(a.height) : 0) * sc, r = e.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
        let ok = 0; for (const [dx, dy] of [[0, 0], [-18, 0], [18, 0], [0, -18], [0, 18]]) { const t = document.elementFromPoint(cx + dx, cy + dy); if (t && (t === e || e.contains(t))) ok++; }
        return { name: e.className + ' ' + e.textContent.trim().slice(0, 10), w: Math.round(w), h: Math.round(h), ok }; }).filter(p => p.w < 44 || p.h < 44 || p.ok < 4); })()`);
    check(pads.length === 0, 'tablet 245: the miniature what-if has controls under a 44 px finger pad ' + JSON.stringify(pads));
  } else problems.push('tablet 245: the page did not start');
  // P6: a kanban and an applause meter open live in the full-screen view; a webcam stays a still copy
  if (await device(390, 844, '?templates=1')) {
    for (const [name, live] of [['template-kanban', true], ['template-applause', true], ['template-camera', false]]) {
      await goTo(name, 400);
      const st = await evaluate(`(r => [r.left + r.width / 2, r.top + 12])(document.getElementById('stage').getBoundingClientRect())`);
      await tap(st[0], st[1]); await sleep(600);
      const got = await evaluate(`({ open: !!document.querySelector('.phone-slide-view'), live: !!document.querySelector('.phone-slide-view.is-live'), lifted: !document.querySelector('#stage > section.scene[data-name=${JSON.stringify(name)}]') })`);   // (lifted: the slide itself left the stage for the view; a still copy leaves it there)
      check(got.open && got.live === live && got.lifted === live, `phone 245: the full-screen view of ${name} should ${live ? '' : 'not '}be live ` + JSON.stringify(got));
      if (name === 'template-applause') {
        const retry = await evaluate(`(e => { if (!e || !e.getClientRects().length) return null; const sc = Number(document.querySelector('.psv-stage').style.getPropertyValue('--stage-scale')) || 1, a = getComputedStyle(e, '::after'); return [Math.round(Math.max(e.offsetWidth, parseFloat(a.width) || 0) * sc), Math.round(Math.max(e.offsetHeight, parseFloat(a.height) || 0) * sc)]; })(document.querySelector('.psv-stage .applause-retry'))`);
        check(!retry || (retry[0] >= 44 && retry[1] >= 44), 'phone 245: the live applause meter\'s microphone button is under 44 px ' + JSON.stringify(retry));
      }
      await press('Escape', 'Escape', 27); await sleep(400);
      check(await evaluate(`!document.querySelector('.phone-slide-view') && !!document.querySelector('#stage > section.scene[data-name=${JSON.stringify(name)}]')`), `phone 245: ${name} did not go back into the stage when the view closed`);
    }
  } else problems.push('phone 245: the layouts did not start');
  // P5: the reading view's own Next and Previous write the slide's name in the address
  if (await device(390, 844, '?view=reading')) {
    await waitFor(`!!document.querySelector('.rv-page h1, .rv-page h2')`, 8000); await sleep(600);
    const names = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].slice(0, 2).map(s => s.dataset.name)`);
    await evaluate(`document.querySelector('.rv-pause').click(); 1`); await sleep(300);
    await evaluate(`document.querySelector('.rv-next').click(); 1`); await sleep(500);
    const next = await evaluate(`location.hash`);
    await evaluate(`document.querySelector('.rv-previous').click(); 1`); await sleep(500);
    const back = await evaluate(`location.hash`);
    check(next === '#' + names[1] && back === '#' + names[0], 'reading 245: the reading view\'s Next and Previous do not write the slide in the address ' + JSON.stringify({ names, next, back }));
  } else problems.push('reading 245: the page did not start');
}

/** The part phone246. */
export async function phone246(ctx) {
  const { here, page, call, evaluate, key, problems, check, device, touch, tap, swipe, middle, tapOn, index, where, counter, settle } = ctx;
  // ---- Round 246 (phone): the live slider's very ends are the slider's, not the − and + pads (P1), a tap outside the ⋯ menu only closes it (P2), a second finger leaves the
  //      slider to the first (P3), the slider's magnet holds a preset with its name in a bubble (P4), the ⋯ menu has a name, roving items and closes on Tab (P5),
  //      a tap vote on the picture is said (P6), a tap in the gap between two poll rows of the picture votes for one of them (P7)
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const press = async (k, code, kc, shift) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: kc, modifiers: shift ? 8 : 0 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: kc, modifiers: shift ? 8 : 0 }); await sleep(250); };
  const RANGE = `document.querySelector('.psv-stage .fx-what-if input[type=range]')`;
  /** The live slider's line: a function from a slider place (0 to count, not rounded) to the screen point a finger puts the knob's middle there, and the slider's facts. */
  const line = async () => {
    const r = await evaluate(`(e => { const b = e.getBoundingClientRect(), down = b.height > b.width, length = down ? b.height : b.width; return { l: b.left, t: b.top, w: b.width, h: b.height, down, length, thumb: Math.max(length * 30 / e.offsetWidth, 28), count: +e.max,
      presets: e.closest('.fx-what-if')._wi.chips.filter(c => c.button).map(c => ({ index: c.index, name: c.button.querySelector('b').textContent.trim() })) }; })(${RANGE})`);
    r.at = place => { const along = r.thumb / 2 + (place / r.count) * (r.length - r.thumb); return r.down ? [r.l + r.w / 2, r.t + along] : [r.l + along, r.t + r.h / 2]; };
    r.share = share => r.down ? [r.l + r.w / 2, r.t + r.h * share] : [r.l + r.w * share, r.t + r.h / 2];
    return r;
  };
  const setValue = value => evaluate(`(e => { e.value = ${value}; e.dispatchEvent(new Event('input', { bubbles: true })); })(${RANGE}); 1`);
  const value = async () => Number(await evaluate(`(${RANGE} || { value: NaN }).value`));   // (NaN: the view closed)
  const viewOpen = () => evaluate(`!!document.querySelector('.phone-slide-view')`);
  for (const [w, h] of [[390, 844], [360, 740], [320, 640]]) {
    const label = 'phone 246 ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(600);
    const st = await evaluate(`(r => [r.left + r.width / 2, r.top + 20])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(600);
    if (!await evaluate(`!!document.querySelector('.phone-slide-view.is-live') && !!${RANGE}`)) { problems.push(label + ': the live full-screen what-if did not open'); continue; }
    // P1: at both ends (3% and 97% of the slider's box, where the knob sits at its first and last place) a finger takes the slider: it moves, the talk stays, the view stays open
    let r = await line();
    const ends = await evaluate(`[0.03, 0.97].map(f => (e => { const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.height > b.width ? b.left + b.width / 2 : b.left + b.width * f, b.height > b.width ? b.top + b.height * f : b.top + b.height / 2); return t === e; })(${RANGE}))`);
    check(ends.every(Boolean), label + ': a − or + pad covers the slider\'s end (WCAG 2.5.8: the knob at its first or last place is out of a finger\'s reach) ' + JSON.stringify(ends));
    for (const [from, start, to] of [[0.03, 0, 0.5], [0.97, r.count, 0.5]]) {
      await setValue(start); await sleep(150);
      const c0 = await counter(), [x1, y1] = r.share(from), [x2, y2] = r.share(to);
      await swipe(x1, y1, x2, y2, 10); await sleep(300);
      const v = await value();
      const ok = await counter() === c0 && await viewOpen() && Math.abs(v - r.count / 2) <= r.count / 4;
      check(ok, label + `: a drag from ${from * 100}% of the slider did not move the slider (or moved the talk) ` + JSON.stringify({ c0, now: await counter(), v, open: await viewOpen() }));
      if (!ok) break;
    }
    if (!await evaluate(`!!${RANGE}`)) continue;   // (the talk moved away: nothing more to test here)
    // P4: the magnet: a finger 0.8 of a place from a preset (plain rounding: the place beside it) holds the slider there and shows the preset's name over the finger; two places off it lets go; the lift hides the bubble
    r = await line();
    const preset = r.presets.find(p => p.index >= 3 && p.index <= r.count - 3 && !r.presets.some(o => o !== p && Math.abs(o.index - p.index) <= 3));
    if (preset) {
      await setValue(0); await sleep(150);
      const [ax, ay] = r.at(preset.index - 4), [bx, by] = r.at(preset.index - 0.8), [cx, cy] = r.at(preset.index - 2.2);   // (final review F3: the magnet reaches one place at most)
      await touch('touchStart', [[ax, ay]], 0); await sleep(60);
      for (let i = 1; i <= 6; i++) { await touch('touchMove', [[ax + (bx - ax) * i / 6, ay + (by - ay) * i / 6]], 0.03 * i); await sleep(30); }
      await sleep(150);
      const held = { v: await value(), bubble: await evaluate(`(b => b && !b.hidden && b.getClientRects().length ? { text: b.textContent, aria: b.getAttribute('aria-hidden'), in: !!b.closest('.phone-slide-view'), box: (r => [r.left, r.top, r.right, r.bottom].map(Math.round))(b.getBoundingClientRect()) } : null)(document.querySelector('.wi-bubble'))`) };
      check(held.v === preset.index && held.bubble && held.bubble.text === preset.name && held.bubble.aria === 'true' && held.bubble.in && held.bubble.box[0] >= 0 && held.bubble.box[2] <= w && held.bubble.box[1] >= 0 && held.bubble.box[3] <= h,
        label + ': a finger 0.8 of a place from a preset is not held there with the preset\'s name over it ' + JSON.stringify({ preset, held }));
      await touch('touchMove', [[cx, cy]], 0.3); await sleep(150);
      const off = { v: await value(), bubble: await evaluate(`(b => !!b && !b.hidden)(document.querySelector('.wi-bubble'))`) };
      check(off.v === preset.index - 2 && !off.bubble, label + ': two places off a preset the magnet still holds the slider (or its bubble stays) ' + JSON.stringify({ preset, off }));
      // P3: a second finger on the slide while the first drags: no pinch, and the first finger still moves the slider
      await touch('touchMove', [[bx, by]], 0.4); await sleep(100);
      const other = [st[0] < w / 2 ? w * 0.25 : w * 0.75, h * 0.5];
      await touch('touchMove', [[bx, by], other], 0.5); await sleep(60);
      await touch('touchMove', [[bx, by], [other[0] + 40, other[1] + 60]], 0.55); await sleep(60);
      const [dx, dy] = r.at(Math.max(0, preset.index - 4));
      for (let i = 1; i <= 4; i++) { await touch('touchMove', [[bx + (dx - bx) * i / 4, by + (dy - by) * i / 4], [other[0] + 40 + i * 10, other[1] + 60 + i * 10]], 0.55 + 0.03 * i); await sleep(40); }
      const two = { v: await value(), zoomed: await evaluate(`!!document.querySelector('.phone-slide-view.is-zoomed')`) };
      await touch('touchEnd', [], 0.8); await sleep(400);
      check(two.v === Math.max(0, preset.index - 4) && !two.zoomed && await viewOpen(), label + ': a second finger during a slider drag zoomed the view or took the slider from the first ' + JSON.stringify({ two, want: preset.index - 4 }));
      check(await evaluate(`(b => !b || b.hidden)(document.querySelector('.wi-bubble'))`), label + ': the preset bubble stays after the finger lifted');
    } else problems.push(label + ': no preset to test the magnet on');
    await press('Escape', 'Escape', 27); await sleep(300);
  }
  // P2 and P5: the ⋯ menu: a name, items out of the Tab order (the arrows move), Tab closes it; a tap outside only closes it
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const label = 'phone 246 menu ' + w + 'x' + h;
    if (!await device(w, h, '#numbers')) { problems.push(label + ': the page did not start'); continue; }
    await settle(600);
    await tapOn('#btnPhoneMore'); await sleep(400);
    const menu = await evaluate(`(m => m && !m.hidden ? { by: m.getAttribute('aria-labelledby'), name: (document.getElementById(m.getAttribute('aria-labelledby') || '') || {}).getAttribute?.('aria-label'), tabs: [...m.querySelectorAll('[role^=menuitem]')].map(b => b.tabIndex), focus: document.activeElement.getAttribute('role') } : null)(document.querySelector('.phone-menu'))`);
    check(menu && menu.by === 'btnPhoneMore' && menu.name === 'More' && menu.tabs.length > 2 && menu.tabs.every(t => t === -1) && /^menuitem(radio)?$/.test(menu.focus), label + ': the ⋯ menu has no name, or its items are Tab stops (WCAG 4.1.2) ' + JSON.stringify(menu));
    await press('ArrowDown', 'ArrowDown', 40);
    const second = await evaluate(`[...document.querySelectorAll('.phone-menu [role^=menuitem]')].indexOf(document.activeElement)`);   // (round 249: the Reading comfort row's radios are items too)
    await press('Tab', 'Tab', 9);
    const tabbed = await evaluate(`({ open: !document.querySelector('.phone-menu').hidden, inMenu: !!document.activeElement.closest('.phone-menu'), expanded: document.getElementById('btnPhoneMore').getAttribute('aria-expanded') })`);
    check(second === 1 && !tabbed.open && !tabbed.inMenu && tabbed.expanded === 'false', label + ': ArrowDown or Tab in the ⋯ menu does not work as a menu (Tab must close it) ' + JSON.stringify({ second, tabbed }));
    await tapOn('#btnPhoneMore'); await sleep(400);
    const c0 = await counter(), st = await evaluate(`(r => [r.left + r.width / 2, r.top + r.height / 2])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(600);
    const after = { open: await evaluate(`!document.querySelector('.phone-menu').hidden`), view: await viewOpen(), counter: await counter(), focus: await evaluate(`document.activeElement.id`) };
    check(!after.open && !after.view && after.counter === c0 && after.focus === 'btnPhoneMore', label + ': a tap outside the ⋯ menu did more than close it ' + JSON.stringify({ c0, after }));
    await tap(st[0], st[1]); await sleep(600);
    check(await viewOpen(), label + ': the next tap on the picture after the menu closed did not open the slide full screen');
    await press('Escape', 'Escape', 27); await sleep(300);
    // F1 (final review): a tap on the progress bar while the ⋯ menu is open only closes the menu: its press starts no scrub, the slide stays
    await tapOn('#btnPhoneMore'); await sleep(400);
    const bar = await evaluate(`(b => { const r = b.getBoundingClientRect(); return r.width && r.height ? [r.left + r.width * 0.85, r.top + r.height / 2] : null; })(document.getElementById('chapterBar'))`);
    const i0 = await index(), c1 = await counter();
    if (!bar && w < 360) { await tapOn('#btnPhoneMore'); await sleep(400); continue; }   // (the smallest phone shows no progress bar: nothing to tap)
    if (bar) await tap(bar[0], bar[1]); await sleep(600);
    const barAfter = { open: await evaluate(`!document.querySelector('.phone-menu').hidden`), index: await index(), counter: await counter(), view: await viewOpen() };
    check(bar && !barAfter.open && barAfter.index === i0 && barAfter.counter === c1 && !barAfter.view, label + ': a tap on the progress bar while the ⋯ menu was open moved the talk (or left the menu open) ' + JSON.stringify({ bar, i0, c1, barAfter }));
  }
  // P6 and P7 (round 257): a tap in the gap between two rows of the picture opens the view and votes for none (the answer buttons vote)
  if (await device(390, 844, '#poll')) {
    await settle(600);
    const rows = `[...document.querySelectorAll('#stage > section.scene.is-active .fx-poll')]`;
    const gap = await evaluate(`(rows => { const a = rows[1].getBoundingClientRect(), b = rows[2].getBoundingClientRect(); return { x: a.left + a.width * 0.3, y: (a.bottom + b.top) / 2, gap: b.top - a.bottom, names: [rows[1], rows[2]].map(r => r.querySelector('.poll-label').textContent.trim()) }; })(${rows})`);
    await tap(gap.x, gap.y); await sleep(500);
    const voted = await evaluate(`${rows}.map((p, i) => p.classList.contains('is-mine') ? i : -1).filter(i => i >= 0)`);
    check(gap.gap > 2 && voted.length === 0 && await viewOpen(), 'phone 246 poll: a tap in the gap between two rows of the picture voted, or did not open the slide ' + JSON.stringify({ gap, voted, open: await viewOpen() }));
  } else problems.push('phone 246 poll: the page did not start');
}

/** The part phone247-menu. */
export async function phone247Menu(ctx) {
  const { page, call, evaluate, key, problems, check, device, touch, tap, swipe, tapOn, where, counter, settle, goTo } = ctx;
  // ---- Round 247 (phone): the scrim under the ⋯ menu takes a drag on the progress bar (P1) and a swipe beside or across the menu (P4) and only closes the menu; the talk moving
  //      closes it (P4); the full-screen poll's "Your vote" tag moves no row (P6); the words' vote button says its vote once, by aria-pressed (P9)
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); 1`);   // (presenter229 before it presents in this tab: without the pagehide clear, the reload takes the kept place back into the presenter view (talkResume) and ⋯ is not there)
  const menuOpen = () => evaluate(`!!document.querySelector('.phone-menu') && !document.querySelector('.phone-menu').hidden`);
  const drag = async (x1, y1, x2, y2) => { await touch('touchStart', [[x1, y1]], 0); await sleep(50); for (let i = 1; i <= 8; i++) { await touch('touchMove', [[x1 + (x2 - x1) * i / 8, y1 + (y2 - y1) * i / 8]], 0.03 * i); await sleep(30); } await touch('touchEnd', [], 0.3); await sleep(700); };
  for (const [w, h] of [[390, 844], [360, 740]]) {
    const label = 'phone 247 menu ' + w + 'x' + h;
    if (!await device(w, h, '#numbers')) { problems.push(label + ': the page did not start'); continue; }
    await settle(600);
    // P1: a drag along the progress bar with the menu open: the scrim takes it, the menu closes, the talk stays
    await tapOn('#btnPhoneMore'); await sleep(400);
    const bar = await evaluate(`(r => [r.left, r.top + r.height / 2, r.width])(document.getElementById('chapterBar').getBoundingClientRect())`);
    const cover = await evaluate(`(t => t ? t.className : null)(document.elementFromPoint(${bar[0] + bar[2] * 0.5}, ${bar[1]}))`);
    check(cover === 'phone-scrim', label + ': the progress bar is not under a scrim while the ⋯ menu is open ' + JSON.stringify(cover));
    let c0 = await counter();
    await drag(bar[0] + bar[2] * 0.2, bar[1], bar[0] + bar[2] * 0.8, bar[1]);
    const p1 = { open: await menuOpen(), counter: await counter(), focus: await evaluate(`document.activeElement.id`) };
    check(!p1.open && p1.counter === c0 && p1.focus === 'btnPhoneMore', label + ': a drag on the progress bar with the ⋯ menu open moved the talk (or left the menu open) ' + JSON.stringify({ c0, p1 }));
    await drag(bar[0] + bar[2] * 0.2, bar[1], bar[0] + bar[2] * 0.8, bar[1]);
    check(await counter() !== c0, label + ': with the menu closed, a drag on the progress bar no longer scrubs');
    await goTo('numbers', 300); c0 = await counter();
    // P4: a sideways swipe across the menu's items, then one beside the menu: no slide moves; the swipe beside it closes the menu
    await tapOn('#btnPhoneMore'); await sleep(400);
    const top = await evaluate(`Math.round(document.querySelector('.phone-menu').getBoundingClientRect().top)`);
    await drag(w * 0.85, top + 30, w * 0.15, top + 30);
    const across = { open: await menuOpen(), counter: await counter() };
    check(across.counter === c0, label + ': a swipe across the ⋯ menu\'s items moved the talk ' + JSON.stringify({ c0, across }));
    if (!across.open) { await tapOn('#btnPhoneMore'); await sleep(400); }
    await drag(w * 0.85, 200, w * 0.15, 200);
    const beside = { open: await menuOpen(), counter: await counter() };
    check(!beside.open && beside.counter === c0, label + ': a swipe beside the ⋯ menu moved the talk (or left the menu open) ' + JSON.stringify({ c0, beside }));
    // P4: the talk moves while the menu is open (the other window, a key): the menu closes
    await tapOn('#btnPhoneMore'); await sleep(400);
    await goTo('every-word', 300);
    check(!await menuOpen() && await evaluate(`document.getElementById('btnPhoneMore').getAttribute('aria-expanded')`) === 'false', label + ': the ⋯ menu stays open after the talk moved on');
    // a tap on the scrim still only closes the menu, and the next tap works
    await tapOn('#btnPhoneMore'); await sleep(400);
    const st = await evaluate(`(r => [r.left + r.width / 2, r.top + r.height / 2])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(500);
    check(!await menuOpen() && !await evaluate(`!!document.querySelector('.phone-slide-view')`), label + ': a tap on the scrim did more than close the ⋯ menu');
    await tap(st[0], st[1]); await sleep(600);
    check(await evaluate(`!!document.querySelector('.phone-slide-view')`), label + ': after the scrim closed the menu, a tap on the picture does not open the slide full screen');
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(300);
  }
  // P6: the full-screen poll: a vote's tag moves no row; a quick second tap where the next row was votes for that row
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const label = 'phone 247 poll ' + w + 'x' + h;
    if (!await device(w, h, '#poll')) { problems.push(label + ': the page did not start'); continue; }
    await settle(600);
    const st = await evaluate(`(r => [r.left + r.width / 2, r.top + 20])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(700);
    const rows = `[...document.querySelectorAll('.phone-slide-view .fx-poll')]`;
    const boxes = () => evaluate(`${rows}.map(p => (r => [r.left, r.top, r.right, r.bottom].map(n => Math.round(n * 10) / 10))(p.getBoundingClientRect()))`);
    const before = await boxes();
    if (before.length < 3) { problems.push(label + ': the full-screen poll did not open live'); continue; }
    const mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    const [x1, y1] = mid(before[1]); await tap(x1, y1); await sleep(400);
    const after = await boxes();
    const moved = after.map((b, i) => Math.max(...b.map((n, k) => Math.abs(n - before[i][k])))).filter(d => d > 0.5);
    check(!moved.length && await evaluate(`${rows}[1].classList.contains('is-mine')`), label + ': the "Your vote" tag moved or grew a row ' + JSON.stringify({ before, after }));
    const [x2, y2] = mid(before[2]); await tap(x2, y2); await sleep(400);
    check(await evaluate(`${rows}.findIndex(p => p.classList.contains('is-mine'))`) === 2, label + ': a second tap where the next row was did not vote for it');
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(400);
    // P9: the words' vote button: pressed, named by its answer only (no ", Your vote" in English inside the slides' words)
    if (w === 390) {
      const vote = await evaluate(`(b => b ? { pressed: b.getAttribute('aria-pressed'), name: b.getAttribute('aria-label'), answer: b.dataset.label } : null)(document.querySelector('.phone-text .phone-vote[aria-pressed="true"]'))`);
      check(vote && vote.pressed === 'true' && vote.name === vote.answer, label + ': the words\' vote button says its vote twice (aria-pressed and the name) ' + JSON.stringify(vote));
    }
  }
}

/** The part phone247-slider. */
export async function phone247Slider(ctx) {
  const { page, call, evaluate, key, problems, check, device, touch, tap, middle, where, counter, settle } = ctx;
  // ---- Round 247 (phone and tablet): one finger mode for every slider: the tablet's miniature slider is above its − and + pads (P2); every slider's knob is 28 screen px
  //      or more, pulls to a preset with its name and a tick (P3); a pinch with a finger on the full-screen slider leaves it (P5); a second finger on the words' slider leaves it (P7)
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const SLIDE = `[...document.querySelectorAll('#stage .fx-what-if input[type=range]')].find(e => e.getClientRects().length)`;
  /** The knob of slider `expr` in screen px (a box of its CSS size beside it, drawn at the same scale). */
  const knob = expr => evaluate(`(e => { const v = getComputedStyle(e).getPropertyValue('--wi-thumb').trim() || '0px', d = document.createElement('div'); d.style.width = v; d.style.position = 'absolute'; e.parentElement.appendChild(d); const px = d.getBoundingClientRect().width; d.remove(); return Math.round(px * 10) / 10; })(${expr})`);
  const VIBRATE = `navigator.vibrate = () => { window.__ticks = (window.__ticks || 0) + 1; return true; }; window.__ticks = 0; 1`;
  for (const [w, h] of [[768, 1024], [1024, 768]]) {
    const label = 'phone 247 tablet ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(800);
    const r = await evaluate(`(e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, count: +e.max, presets: e.closest('.fx-what-if')._wi.chips.filter(c => c.button).map(c => c.index), ends: [0.02, 0.98].map(f => document.elementFromPoint(b.left + b.width * f, b.top + b.height / 2) === e) }; })(${SLIDE})`);
    check(r.ends.every(Boolean), label + ': a − or + pad covers an end of the slider ' + JSON.stringify(r.ends));
    const size = await knob(SLIDE);
    check(size >= 28, label + ': the slider\'s knob is ' + size + ' screen px (28 at the least)');
    const c0 = await counter();
    await evaluate(`(e => e.closest('.fx-what-if')._wi.set(0, true))(${SLIDE}); 1`); await sleep(150);
    await evaluate(VIBRATE);
    const y = r.t + r.h / 2, bubbles = new Set();
    await touch('touchStart', [[r.l + r.w * 0.02, y]], 0); await sleep(40);
    for (let i = 1; i <= 30; i++) { await touch('touchMove', [[r.l + r.w * (0.02 + 0.96 * i / 30), y]], 0.03 * i); await sleep(25); const bt = await evaluate(`(b => b && !b.hidden ? b.textContent : '')(document.querySelector('.wi-bubble'))`); if (bt) bubbles.add(bt); }
    const end = Number(await evaluate(`${SLIDE}.value`));
    await touch('touchEnd', [], 1); await sleep(400);
    const ticks = await evaluate(`window.__ticks`);
    check(await counter() === c0 && end === r.count && bubbles.size >= 1 && ticks >= 1, label + ': a drag from the slider\'s left end did not take it to its end with a preset\'s bubble and a tick (or moved the talk) ' + JSON.stringify({ c0, now: await counter(), end, count: r.count, bubbles: [...bubbles], ticks }));
  }
  // the phone: the words' slider (P3, P7) and the full-screen slider (P5)
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const label = 'phone 247 slider ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(800);
    const WORDS = `document.querySelector('.phone-text .phone-whatif input[type=range]')`;
    await evaluate(`(e => e.closest('.fx-what-if')._wi.set(0, true))(${SLIDE}); 1`); await sleep(400);   // (the words are drawn again after a change: measured after it)
    const at = await middle(WORDS);
    if (!at) { problems.push(label + ': the words have no slider'); continue; }
    await sleep(300);
    const r = await evaluate(`(e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, count: +e.max }; })(${WORDS})`);
    const size = await knob(WORDS);
    check(size >= 28, label + ': the words\' slider knob is ' + size + ' screen px (28 at the least, as on the slide)');
    const fill = await evaluate(`${WORDS}.style.getPropertyValue('--wi-fill')`);
    check(/%$/.test(fill), label + ': the words\' slider does not fill its track to the value ' + JSON.stringify(fill));
    // P7: a first finger drags to 30%; a second finger lands at 90% and moves: the slider stays where the first finger is
    const y = r.t + r.h / 2, A = [r.l + r.w * 0.08, y];
    await touch('touchStart', [A], 0); await sleep(40);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', [[A[0] + r.w * 0.22 * i / 6, y]], 0.03 * i); await sleep(30); }
    const v1 = Number(await evaluate(`${WORDS}.value`)), B = [r.l + r.w * 0.3, y];
    await touch('touchMove', [B, [r.l + r.w * 0.9, y]], 0.25); await sleep(60);
    for (let i = 1; i <= 4; i++) { await touch('touchMove', [B, [r.l + r.w * (0.9 + 0.02 * i), y]], 0.25 + 0.03 * i); await sleep(40); }
    const v2 = Number(await evaluate(`${WORDS}.value`));
    await touch('touchEnd', [], 0.6); await sleep(500);
    check(v1 > 0 && v1 < r.count * 0.6 && Math.abs(v2 - v1) <= 1, label + ': a second finger on the words\' slider took it from the first ' + JSON.stringify({ v1, v2, count: r.count }));
    // P5: the full-screen view: one finger on the layer, a second lands on the slider and moves (a pinch): the slider stays
    await evaluate(`window.scrollTo(0, 0); 1`); await sleep(200);
    const st = await evaluate(`(r => [r.left + r.width / 2, r.top + 20])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(700);
    const LIVE = `document.querySelector('.psv-stage .fx-what-if input[type=range]')`;
    if (!await evaluate(`!!${LIVE}`)) { problems.push(label + ': the live full-screen what-if did not open'); continue; }
    const b = await evaluate(`(e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, v: +e.value }; })(${LIVE})`);
    const down = b.h > b.w, px = down ? b.l + b.w / 2 : b.l + b.w * 0.3, py = down ? b.t + b.h * 0.3 : b.t + b.h / 2;
    await touch('touchStart', [[w * 0.5, 40]], 0); await sleep(60);
    await touch('touchMove', [[w * 0.5, 40], [px, py]], 0.1); await sleep(60);
    for (let i = 1; i <= 4; i++) { await touch('touchMove', [[w * 0.5, 40], [down ? px : px + 12 * i, down ? py + 12 * i : py]], 0.1 + 0.03 * i); await sleep(40); }
    await touch('touchEnd', [], 0.4); await sleep(400);
    const v = Number(await evaluate(`(${LIVE} || { value: NaN }).value`));
    check(v === b.v, label + ': a pinch with one finger on the full-screen slider moved the slider ' + JSON.stringify({ before: b.v, after: v }));
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(300);
  }
}

/** The part editor234. */
export async function editor234(ctx) {
  const { evaluate, waitFor, problems, check, device, touch, hold, middle, tapOn } = ctx;
    // ---- round 234 editor on a phone and an upright tablet: ✓ Done clears the Form button, the More sheet's menu holds only items, picture buttons hide their mini slide's words, a long-press menu shows no focus ring, the Slide strip button keeps a gap
    const open = opened(problems, 'touch_r244_251 open', async (w, h, label) => {
      if (!await device(w, h)) { problems.push(`editor 234 ${label}: the presentation did not start`); return false; }
      await evaluate(`try { localStorage.removeItem('presentation-editor.strip'); } catch (e) {} document.getElementById('btnEditor').click(); 1`);
      await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-canvas, .editor')`, 10000);
      await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(600);
      if (!await waitFor(`!!document.querySelector('.editor-canvas, .editor')`, 10000)) { problems.push(`editor 234 ${label}: the editor did not open`); return false; }
      await sleep(1500);
      await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
      return true;
    });
    if (!await open(390, 844, 'phone')) return;
    const formView = async on => { if (await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`) !== on) { await tapOn('.editor-form-switch'); await sleep(1200); } };
    await formView(false);
    // ✓ Done while typing (no keyboard): it lies above the status bar, never over the Form button
    const done = await evaluate(`(() => { const editor = document.querySelector('.editor'); editor.classList.add('is-typing'); const d = document.querySelector('.editor-typing-done').getBoundingClientRect(), f = document.querySelector('.editor-form-switch').getBoundingClientRect(); editor.classList.remove('is-typing');
      return { overlap: d.left < f.right && d.right > f.left && d.top < f.bottom && d.bottom > f.top, doneBottom: Math.round(d.bottom), formTop: Math.round(f.top) }; })()`);
    check(done && !done.overlap, 'editor 234 phone: ✓ Done lies over the Form button ' + JSON.stringify(done));
    // the More sheet: a language row beside the menu, the menu holds only items
    await tapOn('[data-action="touch-more"]'); await sleep(600);
    const more = await evaluate(`(() => { const box = document.querySelector('.editor-more-menu'); if (!box) return null; const menu = box.querySelector('[role="menu"]'); return { items: menu ? menu.querySelectorAll('[role="menuitem"]').length : 0, strays: menu ? [...menu.children].filter(c => c.tagName !== 'BUTTON' && c.tagName !== 'HR').length : -1, selectInMenu: !!(menu && menu.querySelector('select')), selects: box.querySelectorAll('select').length, boxRole: box.getAttribute('role') }; })()`);
    check(more && more.items >= 2 && more.strays === 0 && !more.selectInMenu && !more.boxRole, 'editor 234 phone: the More sheet is not a menu of items only ' + JSON.stringify(more));
    await tapOn('[data-action="touch-more"]'); await sleep(400);
    // Form view: the picture's mini slide is hidden from a screen reader
    await formView(true);
    const form = await evaluate(`(() => { const t = [...document.querySelectorAll('.editor-form-thumb')].filter(e => e.getClientRects().length); return { n: t.length, hidden: t.filter(e => e.getAttribute('aria-hidden') === 'true' && !e.hasAttribute('role') && !e.hasAttribute('tabindex')).length }; })()`);
    check(form.n > 0 && form.hidden === form.n, 'editor 234 phone: Form view pictures that show their words to a screen reader: ' + JSON.stringify(form));
    await formView(false);
    // a long press on a text opens the editor's menu; the finger leaves no focus ring on its first row
    const at = await middle(`document.querySelector('.editor-stage h1, .editor-stage h2, .editor-stage p')`);
    if (at) {
      await hold(at[0], at[1], 900); await sleep(400);
      const ring = await evaluate(`(() => { const m = document.querySelector('.editor-menu[role="menu"], .editor-context-menu'); const a = document.activeElement; return m && a && m.contains(a) ? a.matches(':focus-visible') : null; })()`);
      check(ring !== true, 'editor 234 phone: the long-press menu shows the focus ring on a row after a finger');
    }
    if (!await open(768, 1024, 'tablet')) return;
    const toggle = await evaluate(`(b => { if (!b || !b.getClientRects().length) return null; const s = getComputedStyle(b); return { align: s.alignItems, gap: s.columnGap }; })(document.querySelector('.editor-strip-toggle'))`);
    check(!toggle || (toggle.align === 'center' && toggle.gap === '6px'), 'editor 234 tablet: the Slide strip button has no gap between icon and label ' + JSON.stringify(toggle));
    const film = await evaluate(`(items => ({ n: items.length, hidden: items.filter(b => !b.querySelector('button .editor-thumb') && b.querySelector('button.film-hit')?.getAttribute('aria-label')).length, thumbs: items.filter(b => b.querySelector('.editor-thumb[aria-hidden="true"]')).length, add: (a => a && [a.getAttribute('aria-label'), a.textContent.trim()])(document.querySelector('.film-add')) }))([...document.querySelectorAll('.film-item')])`);
    check(film.n === 0 || film.hidden === film.n, 'editor 234 tablet: a slide strip button holds its mini slide (its words are in the name check) ' + JSON.stringify(film));
    check(film.thumbs === film.n, 'editor 234 tablet: a slide strip picture is hidden from the screen reader (aria-hidden) ' + JSON.stringify(film));
    check(!film.add || film.add[0] === null, 'editor 234 tablet: the Add slide button has a name apart from its visible words ' + JSON.stringify(film.add));
}

/** The part editor241-touch. */
export async function editor241Touch(ctx) {
  const { evaluate, waitFor, problems, check, device, touch, tap, swipe, middle } = ctx;
    // ---- round 241: a finger keeps its own rules: a drag that starts on the number of the selected card moves nothing (tap first, then drag), as before the mouse's drag-the-selection
    if (!await device(1024, 768, '#numbers')) { problems.push('editor 241 touch: the presentation did not start'); return; }
    await evaluate(`document.getElementById('btnEditor').click(); 1`);
    await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-canvas')`, 10000);
    await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(600);
    if (!await waitFor(`!!document.querySelector('.editor-canvas .stats > .stat')`, 10000)) { problems.push('editor 241 touch: the editor did not open on the numbers slide'); return; }
    await sleep(1500);
    await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
    const labels = () => evaluate(`[...document.querySelectorAll('.editor-canvas .stats > .stat .stat-label')].map(e => e.textContent.trim())`);
    const before = await labels();
    const label = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`);
    if (!label) { problems.push('editor 241 touch: no card to tap'); return; }
    await tap(label[0], label[1]); await sleep(400);
    const card = await evaluate(`!!document.querySelector('.editor-canvas .stats > .stat.is-editor-selected')`);
    const number = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .count-up')`), third = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(3)')`);
    await swipe(number[0], number[1], third[0] + 40, third[1], 12); await sleep(600);
    const after = await labels(), home = await evaluate(`[...document.querySelectorAll('.editor-canvas .stats > .stat')].every(s => s.querySelectorAll('.stat-value .count-up').length === 1)`);
    check(card && JSON.stringify(after) === JSON.stringify(before) && home, 'editor 241 touch: a finger drag from the number of the selected card moved something ' + JSON.stringify({ card, before, after, home }));
}

/** The part goto234-touch. */
export async function goto234Touch(ctx) {
  const { evaluate, key, problems, check, device, tap, middle, tapOn, index, counter } = ctx;
  // ---- Round 234: a phone has no Ctrl+K: the All slides sheet has a 44 px magnifier before Close that opens the Go to… box; the box fits, a result taps, Close works
  for (const [w, h] of [[390, 844], [320, 568]]) {
    const tag = `goto 234 (${w}x${h})`;
    if (!await device(w, h, '#quiz')) { problems.push(tag + ': the phone did not start'); continue; }
    const wasAt = await index();
    if (!await tapOn('#slideCounter')) { problems.push(tag + ': no slide counter'); continue; }
    await sleep(500);
    const btn = await evaluate(`(b => { if (!b) return null; const r = b.getBoundingClientRect(), c = b.parentNode.querySelector('.sheet-close').getBoundingClientRect(); return { w: r.width, h: r.height, before: r.right <= c.left + 1, name: b.getAttribute('aria-label'), shown: r.width > 0 && r.left >= 0 && r.right <= innerWidth }; })(document.querySelector('.slide-jump .sheet-search'))`);
    check(btn && btn.w === 44 && btn.h === 44 && btn.before && btn.shown && /^Search slides/.test(btn.name), tag + ': the sheet search button is missing or wrong ' + JSON.stringify(btn));
    if (!btn) continue;
    await tapOn('.slide-jump .sheet-search'); await sleep(600);
    const box = await evaluate(`(() => { const c = document.querySelector('.goto-card'); if (!c || c.closest('[hidden]')) return null; const r = c.getBoundingClientRect(); return { fits: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, scrollX: document.scrollingElement.scrollWidth <= innerWidth, sheet: !document.querySelector('.slide-jump:not([hidden])'), focus: document.activeElement === document.querySelector('.goto-input'), options: document.querySelectorAll('.goto-option').length }; })()`);
    check(box && box.fits && box.scrollX && box.sheet && box.focus && box.options > 0, tag + ': the Go to box did not open well from the sheet ' + JSON.stringify(box));
    if (!box) continue;
    await evaluate(`(i => { i.value = 'a'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.goto-input'))`); await sleep(200);
    const target = await evaluate(`(() => { const o = [...document.querySelectorAll('.goto-option')].find(e => e.getAttribute('aria-selected') !== 'true') || document.querySelector('.goto-option'); const r = o.getBoundingClientRect(); return { ok: r.height >= 44 && r.right <= innerWidth && r.left >= 0, x: r.left + r.width / 2, y: r.top + r.height / 2, slide: /slide/i.test(o.className + o.id) }; })()`);
    check(target.ok, tag + ': a result is smaller than 44 px or off screen');
    await evaluate(`document.querySelector('.goto-close').click()`); await sleep(300);
    check(await evaluate(`document.querySelector('.goto-box').hidden`), tag + ': Close does not close the Go to box');
    check(await evaluate(`(a => !!a && a.getBoundingClientRect().width > 0)(document.activeElement.closest('.controls') || document.activeElement)`), tag + ': the keyboard did not return to something visible');
    // a tap on a result goes (open again, tap the first result)
    await evaluate(`document.getElementById('slideCounter').click()`); await sleep(400);
    await tapOn('.slide-jump .sheet-search'); await sleep(500);
    await evaluate(`(i => { i.value = '1'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.goto-input'))`); await sleep(200);
    const first = await middle(`document.querySelector('.goto-option')`);
    if (first) { await tap(first[0], first[1]); await sleep(600); }
    check(first && await evaluate(`document.querySelector('.goto-box').hidden`), tag + ': a tap on a result did not close the box and go');
    // Esc closes
    await evaluate(`document.getElementById('slideCounter').click()`); await sleep(400);
    await tapOn('.slide-jump .sheet-search'); await sleep(500);
    await evaluate(`document.querySelector('.goto-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`); await sleep(300);
    check(await evaluate(`document.querySelector('.goto-box').hidden`), tag + ': Esc does not close the Go to box');
  }
}

/** The part phone249. */
export async function phone249(ctx) {
  const { page, call, evaluate, waitFor, key, problems, check, device, touch, swipe, tapOn, settle, goTo, tooSmall } = ctx;
  // ---- Round 249 (phone): the ⋯ sheet's Reading comfort row (Auto / Light / Dark, A− / A+): 44 px targets, roving focus, Auto follows the device, Light or Dark stays,
  //      the size of the words survives a reload; the lying phone's first slide shows no second "swipe" pill and the pill clears the bar; French "label : value" in the what-if's words
  const scheme = value => call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });
  const shown = () => evaluate(`document.documentElement.style.colorScheme`);
  const checked = () => evaluate(`[...document.querySelectorAll('.phone-menu [data-comfort][aria-checked="true"]')].map(b => b.dataset.comfort).join()`);
  const wordsSize = () => evaluate(`parseFloat(getComputedStyle(document.querySelector('.phone-text')).fontSize)`);
  const menuOpen = () => evaluate(`!!document.querySelector('.phone-menu') && !document.querySelector('.phone-menu').hidden`);
  await scheme('light');
  if (!await device(390, 844, '#numbers')) { problems.push('phone 249: the page did not start'); return; }
  await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
  if (!await device(390, 844, '#numbers')) { problems.push('phone 249: the page did not restart'); return; }
  await settle(600);
  await tapOn('#btnPhoneMore'); await sleep(500);
  const row = await evaluate(`(m => m ? { radios: m.querySelectorAll('.phone-comfort [role=menuitemradio]').length, sizes: m.querySelectorAll('.phone-comfort [data-comfort-size]').length, first: m.firstElementChild.className, focus: document.activeElement.dataset.comfort || null, groups: [...m.querySelectorAll('.phone-comfort [role=group]')].map(g => g.getAttribute('aria-label')) } : null)(document.querySelector('.phone-menu'))`);
  check(row && row.radios === 3 && row.sizes === 2 && row.first === 'phone-comfort' && row.focus === 'auto' && row.groups.every(Boolean), 'phone 249: the ⋯ sheet has no Reading comfort row on top (3 colour choices, A− and A+, named groups, the first item focused) ' + JSON.stringify(row));
  const small = await tooSmall('.phone-menu .phone-comfort button');
  check(!small.length, 'phone 249: a Reading comfort target is under 44 px ' + JSON.stringify(small));
  // roving focus: → goes along the row, ↓ from its last item reaches the first menu item, ← wraps round the row
  await key('ArrowRight', 'ArrowRight', 39); await sleep(120);
  const right = await evaluate(`document.activeElement.dataset.comfort`);
  await key('ArrowLeft', 'ArrowLeft', 37); await key('ArrowLeft', 'ArrowLeft', 37); await sleep(120);
  const wrapped = await evaluate(`document.activeElement.dataset.comfortSize || null`);
  await key('ArrowDown', 'ArrowDown', 40); await sleep(120);
  const down = await evaluate(`document.activeElement.dataset.opens || null`);
  check(right === 'light' && wrapped === '1' && down === 'btnSettings', 'phone 249: the arrows do not rove through the comfort row and on into the menu ' + JSON.stringify({ right, wrapped, down }));
  // Auto: the sheet stays open, the colours follow an emulated switch of the device to dark and back
  await tapOn('.phone-menu [data-comfort="auto"]'); await sleep(700);
  check(await menuOpen() && await checked() === 'auto' && await shown() === 'light', 'phone 249: Auto did not stay on in the open sheet, in light colours on a light device ' + JSON.stringify({ open: await menuOpen(), checked: await checked(), shown: await shown() }));
  await scheme('dark'); await waitFor(`document.documentElement.style.colorScheme === 'dark'`, 8000);
  check(await shown() === 'dark' && await checked() === 'auto', 'phone 249: Auto did not follow the device to dark ' + JSON.stringify({ shown: await shown(), checked: await checked() }));
  await scheme('light'); await waitFor(`document.documentElement.style.colorScheme === 'light'`, 8000);
  check(await shown() === 'light', 'phone 249: Auto did not follow the device back to light');
  // Dark: one dark theme, which stays when the device turns light
  await tapOn('.phone-menu [data-comfort="dark"]'); await sleep(800);
  await scheme('light'); await sleep(400);
  check(await shown() === 'dark' && await checked() === 'dark', 'phone 249: Dark did not stay dark on a light device ' + JSON.stringify({ shown: await shown(), checked: await checked() }));
  // A+ twice: the words grow; A+ to the end turns it off; the size and Dark survive a reload
  const before = await wordsSize();
  await tapOn('.phone-menu [data-comfort-size="1"]'); await tapOn('.phone-menu [data-comfort-size="1"]'); await sleep(300);
  const grown = await wordsSize();
  check(await menuOpen() && grown > before * 1.25, 'phone 249: A+ twice did not make the words larger (or closed the sheet) ' + JSON.stringify({ before, grown }));
  for (let i = 0; i < 6; i++) await tapOn('.phone-menu [data-comfort-size="1"]');
  check(await evaluate(`document.querySelector('.phone-menu [data-comfort-size="1"]').getAttribute('aria-disabled')`) === 'true', 'phone 249: A+ is not off at the largest size');
  const largest = await wordsSize();
  if (!await device(390, 844, '#numbers')) { problems.push('phone 249: the page did not reload'); return; }
  await settle(600);
  const kept = { size: await wordsSize(), shown: await shown() };
  check(Math.abs(kept.size - largest) < 0.5 && kept.shown === 'dark', 'phone 249: the size of the words or Dark did not survive a reload ' + JSON.stringify({ largest, kept }));
  // reduced motion: Light changes at once, with no circle
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] }); await sleep(300);
  await tapOn('#btnPhoneMore'); await sleep(500);
  await tapOn('.phone-menu [data-comfort="light"]');
  check(await shown() === 'light' && await checked() === 'light', 'phone 249: Light under reduced motion did not change the colours at once');
  await tapOn('.phone-menu [data-comfort-size="-1"]'); await sleep(200);
  check(await evaluate(`document.querySelector('.phone-menu [data-comfort-size="1"]').hasAttribute('aria-disabled')`) === false, 'phone 249: A+ stays off after A−');
  await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
  await scheme('');
  // P1: a phone lying down on the title slide: its own "Swipe left to start" line, no second pill; on the next slide the pill shows and clears the bar
  if (!await device(844, 390, '#title')) { problems.push('phone 249 lying: the page did not start'); return; }
  await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
  if (!await device(844, 390, '#title')) { problems.push('phone 249 lying: the page did not restart'); return; }
  await sleep(2600, true);
  const title = await evaluate(`({ own: [...document.querySelectorAll('#stage > section.scene.is-active .hero .on-touch')].some(e => e.getClientRects().length), pill: !!document.querySelector('.fullscreen-hint.is-keys') })`);
  check(!(title.own && title.pill), 'phone 249 lying: the title slide shows its own "Swipe left to start" and the pill too ' + JSON.stringify(title));
  await evaluate(`document.getElementById('btnNext').click(); 1`); await settle(400); await sleep(1500);
  const pill = await evaluate(`(h => h ? Math.round(h.getBoundingClientRect().bottom) : null)(document.querySelector('.fullscreen-hint.is-keys'))`);
  const bar = await evaluate(`(c => Math.round(document.getElementById('deck').getBoundingClientRect().top + c.offsetTop + Math.min(...[...c.children].filter(e => e.getClientRects().length).map(e => e.offsetTop))))(document.querySelector('.controls'))`);   // (the bar's place when it shows, whatever its hiding transform: offsets ignore transforms)
  check(pill !== null && pill <= bar, 'phone 249 lying: the hint pill did not show on the next slide, or it overlaps the bar ' + JSON.stringify({ pill, bar }));
  // P2: the what-if's words in French put a no-break space before the colon
  if (!await device(390, 844, '?lang=fr')) { problems.push('phone 249 fr: the page did not start'); return; }
  await goTo('what-if', 600); await sleep(300);
  const value = await evaluate(`document.querySelector('.phone-whatif-value')?.textContent || ''`);
  check(/\S : \S/.test(value), 'phone 249 fr: the what-if\'s words are not written "label : value" in French ' + JSON.stringify(value));
}

/** The part phone250. */
export async function phone250(ctx) {
  const { page, evaluate, waitFor, key, problems, check, device, tap, middle, tapOn, settle, tooSmall } = ctx;
  // ---- Round 250 (phone): P5 the agenda is said once (its chapters are buttons in the words, the slide's own hidden from a screen reader; a tap goes to the chapter);
  //      P2 the ⋯ sheet's Light after Dark comes back to the light theme used before (Editorial), not the built-in Light; P6 a phone lying down has a Colours button with Auto / Light / Dark
  const theme = () => evaluate(`document.documentElement.dataset.theme || ''`);
  if (!await device(390, 844, '#agenda')) { problems.push('phone 250: the page did not start'); return; }
  await evaluate(`try { localStorage.clear(); localStorage.setItem('presentation-deck.theme', JSON.stringify('Editorial')); } catch (e) {} 1`);
  if (!await device(390, 844, '#agenda')) { problems.push('phone 250: the page did not restart'); return; }
  await sleep(900);
  const said = await evaluate(`(() => { const scene = document.querySelector('#stage > .scene.is-active'), out = [];
    const hidden = e => { for (let n = e; n && n !== document; n = n.parentElement) { if (n.getAttribute && (n.getAttribute('aria-hidden') === 'true' || n.hasAttribute('inert') || n.hidden)) return true; const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') return true; } return false; };
    const walker = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) { const words = node.textContent.replace(/\s+/g, ' ').trim(); if (words && !node.parentElement.closest('.speaker-notes, .sr-only, script, style') && !hidden(node.parentElement)) out.push(words); }
    return { stage: out, stops: [...scene.querySelectorAll('button, a[href], [tabindex]')].filter(e => e.tabIndex >= 0).length, words: [...document.querySelectorAll('.phone-text .phone-goto')].map(b => b.textContent.replace(/\s+/g, ' ').trim()) }; })()`);
  check(!said.stage.length && !said.stops && said.words.length === 3 && said.words.every(w => /^0\d \S/.test(w)), 'phone 250 P5: the agenda is said twice (the slide and the words), or its chapters are not buttons in the words ' + JSON.stringify(said));
  const small = await tooSmall('.phone-text .phone-goto');
  check(!small.length, 'phone 250 P5: a chapter button in the words is under 44 px ' + JSON.stringify(small));
  const goal = await evaluate(`document.querySelectorAll('#stage > .scene.is-active .agenda-item[data-goto]')[1].dataset.goto`);
  const second = await middle(`document.querySelectorAll('.phone-text .phone-goto')[1]`);
  if (second) await tap(second[0], second[1]);
  await settle(600);
  check(!!second && await evaluate(`document.querySelector('#stage > .scene.is-active').dataset.name`) === goal, 'phone 250 P5: a tap on the second chapter in the words did not go to that chapter: ' + await evaluate(`location.hash`));
  // P2: Editorial, then Dark, then Light: Editorial again
  check(await theme() === 'Editorial', 'phone 250 P2: the page did not start in Editorial: ' + await theme());
  await tapOn('#btnPhoneMore'); await sleep(500);
  await tapOn('.phone-menu [data-comfort="dark"]'); await sleep(900);
  const dark = await theme();
  await tapOn('.phone-menu [data-comfort="light"]'); await sleep(900);
  check(dark === 'Dark' && await theme() === 'Editorial', 'phone 250 P2: Light after Dark did not come back to Editorial ' + JSON.stringify({ dark, light: await theme() }));
  await tapOn('.phone-menu [data-comfort="dark"]'); await sleep(900);
  await tapOn('.phone-menu [data-comfort="light"]'); await sleep(900);
  check(await theme() === 'Editorial', 'phone 250 P2: a second Dark and Light did not keep Editorial: ' + await theme());
  // P6: lying down, a Colours button in the bar (44 px), a menu with the three colour choices only; Dark changes the colours; Esc gives the focus back
  if (!await device(844, 390, '#numbers')) { problems.push('phone 250 lying: the page did not start'); return; }
  await settle(400);
  const button = await evaluate(`(b => b && b.getClientRects().length ? { w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), name: b.getAttribute('aria-label') } : null)(document.getElementById('btnComfort'))`);
  check(button && button.w >= 44 && button.h >= 44 && button.name === 'Colours', 'phone 250 P6: a phone lying down has no Colours button of 44 px in its bar ' + JSON.stringify(button));
  if (await evaluate(`document.getElementById('deck').classList.contains('is-idle')`)) { await tap(422, 360); await sleep(500); }   // (the bar at rest: a first tap at its place brings it up)
  await tapOn('#btnComfort'); await sleep(600);
  const menu = await evaluate(`(m => m && !m.hidden ? { radios: m.querySelectorAll('[data-comfort]').length, sizes: m.querySelectorAll('[data-comfort-size]').length, items: m.querySelectorAll('[data-opens], [data-do]').length, label: m.getAttribute('aria-labelledby'), inView: (r => r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth)(m.getBoundingClientRect()), expanded: document.getElementById('btnComfort').getAttribute('aria-expanded') } : null)(document.querySelector('.phone-menu'))`);
  check(menu && menu.radios === 3 && !menu.sizes && !menu.items && menu.label === 'btnComfort' && menu.inView && menu.expanded === 'true', 'phone 250 P6: the Colours menu of a lying phone is not Auto / Light / Dark only, in view ' + JSON.stringify(menu));
  const smallLying = await tooSmall('.phone-menu [data-comfort]');
  check(!smallLying.length, 'phone 250 P6: a colour choice of the lying menu is under 44 px ' + JSON.stringify(smallLying));
  await tapOn('.phone-menu [data-comfort="light"]'); await sleep(900);
  check(await evaluate(`document.querySelector('.phone-menu [data-comfort="light"]')?.getAttribute('aria-checked')`) === 'true' && await evaluate(`document.documentElement.style.colorScheme`) === 'light', 'phone 250 P6: Light in the lying menu did not change the colours');
  await evaluate(`document.querySelector('.phone-menu [data-comfort="light"]')?.focus(); 1`); await key('Escape', 'Escape', 27); await sleep(400);
  await waitFor(`!!document.querySelector('.phone-menu')`, 8000);
  check(await evaluate(`document.querySelector('.phone-menu').hidden && document.activeElement === document.getElementById('btnComfort') && document.getElementById('btnComfort').getAttribute('aria-expanded') === 'false'`), 'phone 250 P6: Esc did not close the Colours menu and give the focus back to its button');
  // upright again: no Colours button (the ⋯ sheet has the row)
  if (!await device(390, 844, '#numbers')) { problems.push('phone 250 upright: the page did not start'); return; }
  check(await evaluate(`!document.getElementById('btnComfort').getClientRects().length`), 'phone 250 P6: the Colours button shows on a phone held upright');
  await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
}

/** The part phone251. */
export async function phone251(ctx) {
  const { page, call, evaluate, problems, check, device, swipe, tapOn, settle, goTo, tooSmall } = ctx;
  // ---- Round 251 (phone): the feature Read aloud of the words, from the ⋯ sheet, with a stand-in voice (speechSynthesis replaced: no sound in a test)
  if (!await device(390, 844)) { problems.push('phone 251: the page did not start'); return; }
  check(/^Swipe left to start$/.test(await evaluate(`(document.querySelector('.phone-text .phone-start') || {}).textContent || ''`)), 'phone 251 P5: the first slide on a phone does not say "Swipe left to start" any more');
  const stepped = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].find(s => s.querySelectorAll('li[data-reveal-step]').length >= 2 && !s.querySelector('.fx-quiz, .fx-poll'))?.dataset.name || ''`);
  await goTo(stepped, 600);
  await evaluate(`(() => { window.__spoken = []; window.__cancels = 0;
    const fake = { speak(u) { __spoken.push({ text: u.text, lang: u.lang, rate: u.rate }); window.__u = u; }, cancel() { __cancels++; }, pause() {}, resume() {}, getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } }; })(); 1`);
  check(!await evaluate(`!!document.querySelector('.phone-text .phone-read')`), 'phone 251: the Read aloud row shows on a phone before Read aloud is on');
  await tapOn('#btnPhoneMore'); await sleep(500);
  const item = await evaluate(`(b => b ? [b.textContent.trim(), Math.round(b.getBoundingClientRect().height)] : null)(document.querySelector('.phone-menu [data-do="readAloud"]'))`);
  check(item && item[0] === 'Read aloud' && item[1] >= 44, 'phone 251: the ⋯ sheet has no Read aloud item of 44 px ' + JSON.stringify(item));
  await tapOn('.phone-menu [data-do="readAloud"]'); await sleep(400);
  const reading = await evaluate(`(() => { const u = window.__u; if (!u) return null; u.onstart(); const word = u.text.split(/\\s/)[0]; u.onboundary({ name: 'word', charIndex: 0, charLength: word.length }); const s = document.querySelector('.phone-text .is-spoken'), row = document.querySelector('.phone-text > .phone-read');
    return { word, spoken: s ? s.textContent : '', row: row ? [row === row.parentElement.firstElementChild, ...[...row.querySelectorAll('button')].map(b => b.hidden ? 'hidden' : b.textContent.trim() + ':' + Math.round(b.getBoundingClientRect().height))] : null }; })()`);
  check(reading && reading.spoken === reading.word && reading.row && reading.row[0] && /^Stop reading:(4[4-9]|[5-9]\d)$/.test(reading.row[1]) && /^1×:(4[4-9]|[5-9]\d)$/.test(reading.row[2]), 'phone 251: ⋯ › Read aloud does not read with the word underlined, or its row (Stop, speed, 44 px) is not on top of the words ' + JSON.stringify(reading));
  const small = await tooSmall('.phone-text .phone-read button');
  check(!small.length, 'phone 251: a button of the Read aloud row is under 44 px ' + JSON.stringify(small));
  await evaluate(`__spoken = []; 1`);
  await swipe(300, 120, 80, 120); await settle(700);
  const next = await evaluate(`(() => { const now = [...document.querySelectorAll('.phone-text .phone-now')].map(e => e.textContent.replace(/\\s+/g, ' ').trim()), said = __spoken.map(u => u.text.replace(/\\s+/g, ' ').trim()); return { now, said: said.slice(0, 2) }; })()`);
  check(next.now.length && next.said.length && next.now.some(line => line.includes(next.said[0].slice(0, 12))), 'phone 251: a swipe while reading does not read the new click\'s lines ' + JSON.stringify(next));
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await sleep(200);
  await evaluate(`(() => { const u = window.__u; u.onstart(); u.onboundary({ name: 'word', charIndex: 0, charLength: 2 }); })(); 1`);
  check(await evaluate(`(s => !!s && getComputedStyle(s).transitionProperty === 'none')(document.querySelector('.phone-text .is-spoken'))`), 'phone 251: the word mark still moves with reduced motion');
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await tapOn('#btnPhoneMore'); await sleep(500);
  check(await evaluate(`(document.querySelector('.phone-menu [data-do="readAloud"]') || {}).textContent?.trim()`) === 'Stop reading', 'phone 251: the ⋯ sheet does not offer Stop reading while it reads');
  await tapOn('.phone-menu [data-do="readAloud"]'); await sleep(400);
  check(await evaluate(`!document.querySelector('.phone-text .phone-read') && !document.querySelector('.phone-text .is-spoken') && __cancels > 0`), 'phone 251: Stop reading did not stop, or left its row or mark');
  await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
}
