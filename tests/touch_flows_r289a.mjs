// touch_flows part r289a (round 289, fixer A): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r289a node tests/touch_flows.mjs Presentation.html).
//   P3 Settings > Quick at 360 px: the small switch sits below the name's line and the tiles leave room for the scrollbar.
//   G5 Settings > Quick at 800 x 720: the tiles and All settings fit without a scroll. G8 the same at 360 x 640: no scroll either (not even 1 px).
//   P4 the phone's ... sheet puts the keyboard on the colour already chosen (the focus ring and the selected fill are one button).
//   P6 the phone's kicker above a slide's words balances its lines (no lone "· demo" at big text).

/** The part, with the helpers of touch_flows.mjs. */
export async function r289a({ call, evaluate, waitFor, sleep, check, problems, device }) {
  // P3 Settings > Quick at 360 x 640
  if (!await device(360, 640)) { problems.push('r289a: the 360 phone did not start'); return; }
  await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
  const quick = await evaluate(`JSON.stringify((() => { const box = document.getElementById('quickTiles'), s = document.getElementById('settingsSections');
    const switches = [...box.querySelectorAll('.quick-tile[role="switch"]')].filter(t => t.getClientRects().length).map(t => { const tile = t.getBoundingClientRect(), name = t.querySelector('.quick-name').getBoundingClientRect();
      return { name: t.querySelector('.quick-name').textContent.trim(), gap: Math.round(tile.bottom - name.bottom) }; });
    const last = [...box.children].map(c => c.getBoundingClientRect().right); return { switches, room: Math.round(s.getBoundingClientRect().right - Math.max(...last)) }; })())`);
  const found = JSON.parse(quick);
  check(found.switches.length > 0 && found.switches.every(item => item.gap >= 24), 'r289a P3: a switch tile at 360 px has text beside or over its switch: ' + quick);
  check(found.room >= 4, 'r289a P3: the tiles touch the scrollbar edge at 360 px: ' + quick);
  const scroll = JSON.parse(await evaluate(`(() => { const box = document.getElementById('quickTiles'); let s = box; while (s && !/auto|scroll/.test(getComputedStyle(s).overflowY)) s = s.parentElement; return JSON.stringify({ over: s ? s.scrollHeight - s.clientHeight : -1, all: !!document.querySelector('.quick-all') && document.querySelector('.quick-all').getBoundingClientRect().bottom <= innerHeight }); })()`));
  check(scroll.over <= 0, 'r289a G8: Settings > Quick at 360 x 640 scrolls by ' + scroll.over + ' px');
  // G5 800 x 720
  if (!await device(800, 720)) { problems.push('r289a: the 800 x 720 window did not start'); return; }
  await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
  const wide = JSON.parse(await evaluate(`(() => { const box = document.getElementById('quickTiles'); let s = box; while (s && !/auto|scroll/.test(getComputedStyle(s).overflowY)) s = s.parentElement; return JSON.stringify({ over: s ? s.scrollHeight - s.clientHeight : -1, all: !!document.querySelector('.quick-all') && document.querySelector('.quick-all').getBoundingClientRect().bottom <= innerHeight }); })()`));
  check(wide.over <= 0 && wide.all, 'r289a G5: Settings > Quick at 800 x 720 overflows or hides All settings: ' + JSON.stringify(wide));
  // P4 the sheet: the colour chosen has the keyboard, and it is the only ring
  if (!await device(390, 844)) { problems.push('r289a: the 390 phone did not start'); return; }
  await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(900);
  const sheet = await evaluate(`JSON.stringify((() => { const a = document.activeElement; return { checked: a && a.getAttribute('aria-checked'), comfort: !!(a && a.closest('.phone-comfort-look')), count: document.querySelectorAll('.phone-menu [aria-checked="true"]').length }; })())`);
  const seen = JSON.parse(sheet);
  check(seen.checked === 'true' && seen.comfort && seen.count === 1, 'r289a P4: the ... sheet does not start on the chosen colour: ' + sheet);
  // P6 the kicker balances
  await evaluate(`document.activeElement && document.activeElement.blur(); document.querySelector('.phone-scrim') && document.querySelector('.phone-scrim').dispatchEvent(new Event('pointerup')); 1`); await sleep(400);
  const wrap = await evaluate(`(() => { const box = document.querySelector('.phone-text'); if (!box) return null; const e = document.createElement('p'); e.className = 'phone-eyebrow'; e.textContent = 'x'; box.appendChild(e); const wrap = getComputedStyle(e).textWrap || getComputedStyle(e).textWrapStyle; e.remove(); return wrap; })()`);
  check(wrap === 'balance', 'r289a P6: the phone kicker does not balance its lines: ' + JSON.stringify(wrap));
}
