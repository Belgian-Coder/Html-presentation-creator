// touch_flows part r265a (round 265): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r265a node tests/touch_flows.mjs Presentation.html).
//   P3 the poll group is named by its question; P4 the ⋯ menu has a name;
//   P5 the ⋯ sheet is at most 420 px wide on a tablet; P7 the share link from a file is the whole file address, behind a scrim; Poll pulse (fill, own pick ringed, one vibration, "Result: ...").

/** The part, with the helpers of touch_flows.mjs. */
export async function r265a({ call, evaluate, waitFor, sleep, check, problems, device, pageOf, usePage }) {
  const { readFileSync, writeFileSync, mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const before = pageOf(), folder = mkdtempSync(join(tmpdir(), 'deck-r265a-')), viewer = join(folder, 'Viewer.html');
  let html = readFileSync(before, 'utf8');
  for (const kind of ['EDITOR', 'PRESENTER']) html = html.replace(new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g'), '');
  writeFileSync(viewer, html);
  usePage(viewer);
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });   // (motion on whatever the machine or an earlier part set: the pulse and the eased fill need it)
  try { await flows(); } finally { await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }).catch(() => {}); usePage(before); rmSync(folder, { recursive: true, force: true }); }
  async function next() { await evaluate(`document.getElementById('btnNext').click(); 1`); await sleep(900); }
  async function flows() {
    // P5: the ⋯ sheet on a portrait tablet is not full width
    if (!await device(768, 1024, '#poll')) { problems.push('r265a: the portrait tablet did not start'); return; }
    await sleep(1200);
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await waitFor(`!!document.querySelector('.phone-menu:not([hidden])')`, 8000);
    const menu = await evaluate(`(m => ({ w: m.getBoundingClientRect().width, name: m.getAttribute('aria-label'), role: m.getAttribute('role') }))(document.querySelector('.phone-menu'))`);
    check(menu.w <= 421 && menu.w > 200, 'r265a P5: the sheet on a portrait tablet is ' + menu.w + ' px wide');
    check(menu.role === 'menu' && menu.name === 'More', 'r265a P4: the menu has no name ' + JSON.stringify(menu));
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`);
    // P3 + Poll pulse on a phone
    if (!await device(390, 844, '#poll')) { problems.push('r265a: the phone did not start'); return; }
    await sleep(1200);
    await evaluate(`window.__buzz = []; navigator.vibrate = pattern => { window.__buzz.push(pattern); return true; }; 1`);
    const group = await evaluate(`(g => g ? { label: g.getAttribute('aria-label'), heading: (document.querySelector('.phone-text h2.sr-only') || {}).textContent } : null)(document.querySelector('.phone-polls'))`);
    check(group && group.label && group.label !== 'Poll' && group.label.length > 3, 'r265a P3: the poll group is not named by its question ' + JSON.stringify(group));
    await evaluate(`document.querySelector('.phone-vote').click(); 1`); await sleep(600);
    const mine = await evaluate(`document.querySelector('.phone-vote').dataset.label`);
    check(await evaluate(`window.__buzz.filter(x => x === 15).length`) === 0, 'r265a pulse: a buzz before the result shows');
    await next();
    const result = await waitFor(`document.querySelectorAll('.phone-vote.has-share').length > 1`, 8000);
    check(result, 'r265a pulse: the answers do not show their share after the click');
    await sleep(900);
    const pulse = await evaluate(`(() => { const own = document.querySelector('.phone-vote[aria-pressed="true"]'), bar = own && own.querySelector('.phone-bar'), other = [...document.querySelectorAll('.phone-vote')].find(b => b !== own), box = own && own.getBoundingClientRect(), fill = bar && bar.getBoundingClientRect();
      return { buzz: window.__buzz.filter(x => x === 15).length, own: own && own.dataset.label, fillHigh: !!bar && Math.abs(fill.height - box.height) < 4, ring: own && getComputedStyle(own).boxShadow, otherRing: other && getComputedStyle(other).boxShadow, say: (document.getElementById('srAnnouncer') || {}).textContent || '', pulsing: !!document.querySelector('.phone-vote.is-pulse') }; })()`);
    check(pulse.buzz === 1, 'r265a pulse: expected one buzz of 15 ms, got ' + pulse.buzz);
    check(pulse.own === mine && pulse.fillHigh, 'r265a pulse: the fill does not cover the answer ' + JSON.stringify(pulse));
    check(/inset/.test(pulse.ring || '') && !/inset/.test(pulse.otherRing || ''), 'r265a pulse: the own pick is not ringed ' + JSON.stringify(pulse));
    check(/^Result:\s.+\d/.test(pulse.say), 'r265a pulse: no polite "Result: ..." line ' + JSON.stringify(pulse.say));
    check(pulse.pulsing, 'r265a pulse: the fill does not grow');
    // reduced motion: the result shows, no buzz, no grow
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    if (!await device(390, 844, '#poll')) { problems.push('r265a: the phone did not restart'); return; }
    await sleep(1200);
    await evaluate(`window.__buzz = []; navigator.vibrate = pattern => { window.__buzz.push(pattern); return true; }; 1`);
    await next();
    await waitFor(`document.querySelectorAll('.phone-vote.has-share').length > 1`, 8000);
    await sleep(500);
    check(await evaluate(`window.__buzz.filter(x => x === 15).length === 0 && !document.querySelector('.phone-vote.is-pulse')`), 'r265a pulse: reduced motion still buzzes or grows');
    check(/^Result:/.test(await evaluate(`(document.getElementById('srAnnouncer') || {}).textContent || ''`)), 'r265a pulse: reduced motion has no spoken result');
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    // P4/P7: share sheet, the whole file address, behind a scrim
    if (!await device(390, 844, '#poll')) { problems.push('r265a: the phone did not restart for the share sheet'); return; }
    await sleep(1200);
    await evaluate(`navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true }); document.getElementById('btnPhoneMore').click(); 1`);
    await waitFor(`!!document.querySelector('.phone-menu [data-do="share"]')`, 8000);
    await evaluate(`document.querySelector('.phone-menu [data-do="share"]').click(); 1`);
    await waitFor(`(s => !!s && !s.hidden)(document.querySelector('.phone-share-sheet'))`, 8000);
    const sheet = await evaluate(`(s => ({ value: s.querySelector('textarea').value, shadow: getComputedStyle(s).boxShadow }))(document.querySelector('.phone-share-sheet'))`);
    check(/(?:^|\n)Viewer\.html#poll(?:\n|$)/.test(sheet.value) && !/file:|[\\\/]Users[\\\/]/i.test(sheet.value), 'r265a P7: the share link is the file name only, no local path (round 265 final: the earlier test expected the full path, which leaked the user name) ' + JSON.stringify(sheet.value));
    check(/rgba?\(0, 0, 0/.test(sheet.shadow), 'r265a P7: no scrim behind the share sheet ' + sheet.shadow);
  }
}
