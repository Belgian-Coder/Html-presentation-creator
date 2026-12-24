// touch_flows part r281a (round 281): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r281a node tests/touch_flows.mjs Presentation.html).
//   P1 the presenter's top bar buttons stay 44 px on a tall tablet, P2 Hold is 44 px on a tablet, P3 the editor's docks fold while the keyboard is up on a tablet lying down,
//   P6 the first hint on a tablet names the tap zones.

import { presenterReady } from './quiet.mjs';
/** The part, with the helpers of touch_flows.mjs. */
export async function r281a({ call, evaluate, waitFor, sleep, check, problems, device }) {
  await call('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: 0 } }).catch(() => {});
  // P1 / P2 the presenter on a 1024 x 1366 tablet
  if (!await device(1024, 1366)) { problems.push('r281a: the tablet did not start'); return; }
  await evaluate(`document.getElementById('btnPresenter').click(); 1`); await presenterReady(evaluate);
  const head = await evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-head > button')].filter(b => b.getClientRects().length).map(b => { const r = b.getBoundingClientRect(); return [b.className.slice(0, 20), Math.round(r.width), Math.round(r.height)]; }))`).then(JSON.parse);
  check(head.length && head.every(([, w, h]) => w >= 44 && h >= 44), 'r281a P1: a top bar button is under 44 px at 1024 x 1366: ' + JSON.stringify(head));
  if (!await device(820, 1180)) { problems.push('r281a: the 820 tablet did not start'); return; }
  await evaluate(`document.getElementById('btnPresenter').click(); 1`); await presenterReady(evaluate);
  const hold = await evaluate(`(() => { const nav = document.querySelector('.presenter-phone-nav'), b = nav && nav.querySelector('.presenter-phone-hold'); if (!b) return null; nav.classList.add('has-output'); b.hidden = false; const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  check(hold && hold.h >= 44, 'r281a P2: Hold is under 44 px high at 820: ' + JSON.stringify(hold));
  const fit = await evaluate(`(() => { const nav = document.querySelector('.presenter-phone-nav'), mid = nav && nav.querySelector('.presenter-phone-mid'); return mid ? { nav: nav.clientHeight, mid: mid.scrollHeight } : null; })()`);
  check(fit && fit.mid <= fit.nav + 1, 'r281a G10: the middle column of the bar is higher than the bar: ' + JSON.stringify(fit));
  // P6 the first hint on a landscape tablet names the tap zones
  if (!await device(1180, 820)) { problems.push('r281a: the lying tablet did not start'); return; }
  await evaluate(`localStorage.clear(); 1`);
  await device(1180, 820, '?hint=1#numbers'); await waitFor(`!!document.querySelector('.fullscreen-hint.is-keys')`, 9000);   // (it shows for about three seconds; the first slide says it itself)
  const hint = await evaluate(`(h => h ? h.textContent : null)(document.querySelector('.fullscreen-hint.is-keys'))`);
  check(hint !== null && /tap/i.test(hint), 'r281a P6: the hint on a tablet says ' + JSON.stringify(hint));
  // P3 the editor lying down at 1366 x 1024: both docks fold while the keyboard is up, and come back
  if (!await device(1366, 1024)) { problems.push('r281a: the editor tablet did not start'); return; }
  await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(2500, true);
  const folded = () => evaluate(`(e => ({ l: e.classList.contains('left-unpinned'), r: e.classList.contains('right-unpinned'), kb: e.classList.contains('has-keyboard') }))(document.querySelector('.editor'))`);
  const before = await folded();
  const fake = high => evaluate(`(() => { const v = window.visualViewport; Object.defineProperty(v, 'height', { configurable: true, get: () => ${high ? 'innerHeight - 420' : 'innerHeight'} }); document.activeElement && document.activeElement.blur && document.activeElement.blur(); v.dispatchEvent(new Event('resize')); return 1; })()`);
  await fake(true); await sleep(900);
  const up = await folded();
  await fake(false); await sleep(900);
  const down = await folded();
  check(!before.l && up.kb && up.l && up.r && !down.l && !down.r, 'r281a P3: the docks (before, keyboard up, after): ' + JSON.stringify([before, up, down]));
  // G9 the keyboard goes up, the editor closes and opens again: the docks are not folded
  await fake(true); await sleep(900);
  await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(1200);
  await fake(false); await sleep(600);
  await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(2500, true);
  const again = await folded();
  check(!again.l && !again.r, 'r281a G9: the docks are folded after the editor opens again: ' + JSON.stringify(again));
}
