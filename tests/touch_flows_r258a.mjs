// touch_flows part r258a (round 258): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r258a node tests/touch_flows.mjs).
//   P1 Settings on a narrow, short window (195x422, 180x320): the tabs and Close do not fight in one row.
//   P2 a touch screen shows no Enter keycap on the active search result.
//   P3 forced colours: the phone's counter never spills out of its box.
//   P4 the progress bar has at most one Tab stop, and the bar is one 24 px target.
//   F  the phone's ⋯ menu has Share this slide: the title, the #link and the viewer's own note go to the clipboard.

/** The part, with the helpers of touch_flows.mjs. */
export async function r258a({ call, evaluate, waitFor, sleep, check, problems, device, tap, goTo, pageOf, usePage }) {
  const openSettings = async () => { await evaluate(`document.getElementById('btnSettings').click(); 1`); await waitFor(`[...document.querySelectorAll('#settingsNav button')].some(b => !b.hidden)`, 8000); };
  // P1
  for (const [w, h] of [[195, 422], [180, 320], [440, 420], [470, 400]]) {
    if (!await device(w, h)) { problems.push('r258a: the page did not start at ' + w); continue; }
    await openSettings();
    const box = await evaluate(`(() => { const r = s => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
      const card = document.querySelector('.settings-card'); return { dbg: ['.settings-card', '.settings-body', '.settings-side', '.settings-nav', '.settings-sections', '.settings-header'].map(q => { const e = document.querySelector(q); const b = e.getBoundingClientRect(); return q + ' ' + Math.round(b.left) + '-' + Math.round(b.right) + ' sw' + e.scrollWidth + ' cw' + e.clientWidth; }), nav: r('.settings-nav'), close: r('.settings-header > .close-x'), title: r('.settings-header > h2'), over: card ? card.scrollWidth - card.clientWidth : 0, wide: card ? [...card.querySelectorAll('*')].filter(e => e.getClientRects().length && !e.closest('.settings-nav') && e.getBoundingClientRect().right > card.getBoundingClientRect().right + 1).slice(0, 4).map(e => e.tagName + '#' + e.id + '.' + e.className + ':' + Math.round(e.getBoundingClientRect().right - card.getBoundingClientRect().right)) : [], vw: innerWidth }; })()`);
    const hit = (a, b) => a && b && a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1;
    check(!!box.close && box.close[2] <= box.vw + 1 && box.close[0] >= -1, `r258a P1: Close is out of the ${w}x${h} window ${JSON.stringify(box)}`);
    check(!hit(box.nav, box.close) && !hit(box.nav, box.title) && !hit(box.title, box.close), `r258a P1: the title, tabs and Close overlap at ${w}x${h} ${JSON.stringify(box)}`);
    check(box.over <= 1, `r258a P1: the Settings card overflows ${box.over} px sideways at ${w}x${h} ${JSON.stringify(box.wide)} ${JSON.stringify(box.dbg)}`);
    await evaluate(`document.querySelector('.settings-header > .close-x')?.click(); 1`); await sleep(300);
  }
  // P2
  if (await device(390, 844)) {
    await openSettings();
    await evaluate(`(f => { f.focus(); f.value = 'captions'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(700);
    const shown = await evaluate(`(() => { const e = document.querySelector('.settings-sections .is-active-result'); return e ? getComputedStyle(e, '::after').display : 'no result'; })()`);
    check(shown === 'none', `r258a P2: the Enter keycap shows on a touch screen (${shown})`);
    await evaluate(`document.querySelector('.settings-header > .close-x')?.click(); 1`); await sleep(300);
  } else problems.push('r258a: the page did not start at 390');
  // P3
  for (const [w, h] of [[390, 844], [667, 375], [360, 640], [320, 568], [195, 422], [768, 1024], [1366, 768]]) {
    if (!await device(w, h)) { problems.push('r258a: the page did not start at ' + w); continue; }
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] }); await sleep(400);
    const counter = await evaluate(`(() => { const e = document.getElementById('slideCounter'); if (!e || !e.getClientRects().length) return null; e.textContent = '19 / 27 \\u00b7 part 1 of 5'; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return { over: e.scrollWidth - e.clientWidth, overflow: cs.overflowX, ellipsis: cs.textOverflow, right: r.right, vw: innerWidth }; })()`);
    if (counter) check((counter.over <= 1 || (counter.overflow !== 'visible' && counter.ellipsis === 'ellipsis')) && counter.right <= counter.vw, `r258a P3: the counter spills out of its box in forced colours at ${w}x${h} ${JSON.stringify(counter)}`);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'none' }] });
  }
  // P4
  for (const [w, h] of [[390, 844], [667, 375], [195, 422]]) {
    if (!await device(w, h)) { problems.push('r258a: the page did not start at ' + w); continue; }
    const bar = await evaluate(`(() => { const b = document.querySelector('.controls .chapter-bar'); if (!b || !b.getClientRects().length) return null; const r = b.getBoundingClientRect();
      return { stops: [...b.querySelectorAll('button')].filter(x => x.tabIndex >= 0 && !x.closest('[inert]')).length + (b.tabIndex >= 0 ? 1 : 0), w: r.width, h: r.height }; })()`);
    if (bar) check(bar.stops <= 1 && bar.h >= 24, `r258a P4: the progress bar has ${bar.stops} Tab stops, ${bar.h} px high at ${w}x${h}`);
  }
  // F: Share this slide, in a copy for viewing (no editor, no presenter view), where the notebook is
  const { readFileSync, writeFileSync, mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const before = pageOf(), folder = mkdtempSync(join(tmpdir(), 'deck-r258a-')), viewer = join(folder, 'Viewer.html');
  let html = readFileSync(before, 'utf8');
  for (const kind of ['EDITOR', 'PRESENTER']) html = html.replace(new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g'), '');
  writeFileSync(viewer, html);
  usePage(viewer);
  try { await shareFlow(); } finally { usePage(before); rmSync(folder, { recursive: true, force: true }); }
  async function shareFlow() {
  if (await device(390, 844)) {
    await goTo('title', 300);
    const menu = async () => { await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(300); };
    const share = async () => {
      await evaluate(`window.__clip = null; navigator.clipboard.writeText = t => { window.__clip = t; return Promise.resolve(); }; 1`);
      await menu();
      const ok = await evaluate(`(() => { const b = [...document.querySelectorAll('.phone-menu [data-do="share"]')][0]; if (!b) return false; b.click(); return true; })()`);
      await sleep(400);
      return { ok, text: await evaluate(`window.__clip`), toast: await evaluate(`(document.querySelector('.toast, [role="status"]')?.textContent || '')`) };
    };
    let got = await share();
    check(got.ok, 'r258a F: the ⋯ menu has no Share this slide');
    check(/#title\b/.test(got.text || ''), `r258a F: the copied text has no #title link ${JSON.stringify(got.text)}`);
    check(!/My note:/.test(got.text || ''), 'r258a F: a slide without a note copied a note');
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(200);
    await menu();
    await evaluate(`document.querySelector('.phone-menu [data-do="bookmark"]')?.click(); 1`); await sleep(300);
    await evaluate(`(() => { const k = Object.keys(localStorage).find(x => /notebook/.test(x)); const d = JSON.parse(localStorage.getItem(k)); d.items[0].note = 'Ask about Q4'; localStorage.setItem(k, JSON.stringify(d)); })(); 1`);
    got = await share();
    check(/My note: Ask about Q4/.test(got.text || ''), `r258a F: the viewer's note is not in the copied text ${JSON.stringify(got.text)}`);
  } else problems.push('r258a F: the page did not start');
  }
}
