// touch_flows part r271a (round 271): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r271a node tests/touch_flows.mjs Presentation.html).
//   P1 Tab or Shift+Tab inside the phone's More menu closes it and keeps the keyboard on the More button (not on the page).

/** The part, with the helpers of touch_flows.mjs. */
export async function r271a({ call, evaluate, waitFor, sleep, check, problems, device }) {
  await call('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: 0 } }).catch(() => {});   // (an earlier part may have left insets on)
  await call('Page.navigate', { url: 'about:blank' }); await sleep(300);   // (a fresh start: an earlier part's page state does not carry over)
  if (!await device(390, 844, '?view=phone')) { problems.push('r271a: the phone did not start'); return; }
  if (await evaluate(`document.getElementById('deck').classList.contains('is-presenter')`)) {   // (an earlier part's presenter view comes back after a reload: start clean)
    await evaluate(`document.querySelector('.presenter-exit').click(); 1`); await sleep(1200);
  }
  await waitFor(`!!document.getElementById('btnPhoneMore') && document.getElementById('btnPhoneMore').getClientRects().length > 0`, 20000); await sleep(800);
  await call('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});   // (a page that holds the focus, whatever an earlier part did)
  await call('Page.bringToFront').catch(() => {});
  const key = async (name, code, vk, modifiers = 0, text) => {
    await call('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: name, code, windowsVirtualKeyCode: vk, modifiers, text });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: vk, modifiers });
    await sleep(250);
  };
  for (const shift of [false, true]) {
    await waitFor(`(document.getElementById('btnPhoneMore').focus(), document.activeElement.id === 'btnPhoneMore')`, 8000);
    await key('Enter', 'Enter', 13, 0, '\r'); await sleep(500);
    if (!await evaluate(`(m => !!m && !m.hidden)(document.querySelector('.phone-menu'))`)) { await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(500); }   // (after other parts the Enter key may not reach the button: the click opens it as well)
    const opened = await evaluate(`(m => !!m && !m.hidden)(document.querySelector('.phone-menu'))`);
    if (!opened) { problems.push('r271a P1: the More menu did not open ' + await evaluate(`[document.activeElement.id, innerWidth, document.getElementById('btnPhoneMore').getAttribute('aria-expanded'), document.body.className, document.documentElement.className].join('|')`)); return; }
    await evaluate(`(b => b && b.focus())(document.querySelector('.phone-menu button')); 1`);   // (the keyboard is in the menu, as the menu puts it there when it opens)
    const was = await evaluate(`[document.activeElement.tagName, document.activeElement.className, document.hasFocus()].join()`);
    await key('Tab', 'Tab', 9, shift ? 8 : 0);
    const now = await evaluate(`[(document.querySelector('.phone-menu') || {}).hidden, document.activeElement.id].join()`);
    check(now === 'true,btnPhoneMore', 'r271a P1: after ' + (shift ? 'Shift+' : '') + 'Tab in the More menu: hidden,focus = ' + now + ' (before: ' + was + ') ' + await evaluate(`(m => m ? [m.className, m.hidden, getComputedStyle(m).display, getComputedStyle(m).visibility, m.querySelectorAll('button').length, document.getElementById('deck').className, location.search, innerWidth, innerHeight].join() : 'nomenu')(document.querySelector('.phone-menu'))`));
  }
}
