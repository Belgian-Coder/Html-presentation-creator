// touch_flows part r281a (round 281): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r281a node tests/touch_flows.mjs Presentation.html).
//   P1 the presenter's top bar buttons stay 44 px on a tall tablet, P2 Hold is 44 px on a tablet, P3 the editor's docks fold while the keyboard is up on a tablet lying down,
//   P5 a tablet upright gives the slide a tall centred region and the words a short strip (a phone keeps its view), P6 the first hint on a tablet names the tap zones.

/** The part, with the helpers of touch_flows.mjs. */
export async function r281a({ call, evaluate, waitFor, sleep, check, problems, device }) {
  await call('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: 0 } }).catch(() => {});
  // P1 / P2 the presenter on a 1024 x 1366 tablet
  if (!await device(1024, 1366)) { problems.push('r281a: the tablet did not start'); return; }
  await evaluate(`document.getElementById('btnPresenter').click(); 1`); await sleep(1800);
  const head = await evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-head > button')].filter(b => b.getClientRects().length).map(b => { const r = b.getBoundingClientRect(); return [b.className.slice(0, 20), Math.round(r.width), Math.round(r.height)]; }))`).then(JSON.parse);
  check(head.length && head.every(([, w, h]) => w >= 44 && h >= 44), 'r281a P1: a top bar button is under 44 px at 1024 x 1366: ' + JSON.stringify(head));
  if (!await device(820, 1180)) { problems.push('r281a: the 820 tablet did not start'); return; }
  await evaluate(`document.getElementById('btnPresenter').click(); 1`); await sleep(1800);
  const hold = await evaluate(`(() => { const nav = document.querySelector('.presenter-phone-nav'), b = nav && nav.querySelector('.presenter-phone-hold'); if (!b) return null; nav.classList.add('has-output'); b.hidden = false; const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  check(hold && hold.h >= 44, 'r281a P2: Hold is under 44 px high at 820: ' + JSON.stringify(hold));
  // P5 the audience view of a tablet and of a phone
  const region = () => evaluate(`JSON.stringify({ tablet: document.getElementById('deck').classList.contains('is-tablet-view'), phone: document.getElementById('deck').classList.contains('is-phone-view'), region: Math.round(parseFloat(document.getElementById('deck').style.getPropertyValue('--phone-slide-height'))), cls: document.getElementById('deck').className, slide: (r => ({ w: Math.round(r.width), h: Math.round(r.height) }))(document.querySelector('#stage > section.scene.is-active').getBoundingClientRect()), words: Math.round(((document.querySelector('.phone-text') || { getBoundingClientRect: () => ({ height: -1 }) }).getBoundingClientRect()).height), high: innerHeight, wide: innerWidth })`).then(JSON.parse);
  await evaluate(`localStorage.clear(); sessionStorage.clear(); 1`);   // (the presenter view above is kept for the next start)
  for (const [w, h] of [[1024, 1366], [820, 1180], [768, 1024]]) {
    if (!await device(w, h, '#numbers')) { problems.push('r281a: the tablet ' + w + ' did not start'); return; }
    await sleep(900);
    if (await evaluate(`document.getElementById('deck').classList.contains('is-presenter')`)) { await evaluate(`localStorage.clear(); sessionStorage.clear(); 1`); await device(w, h, '#numbers'); await sleep(900); }   // (a presenter view kept from the part above)
    const v = await region();
    check(v.tablet && v.phone && v.region >= v.high * 0.6 && v.slide.w >= v.wide - 2 && v.words <= v.high * 0.4, 'r281a P5: the tablet ' + w + ' x ' + h + ' view is not large: ' + JSON.stringify(v));
  }
  if (!await device(390, 844, '#numbers')) { problems.push('r281a: the phone did not start'); return; }
  await sleep(900);
  const ph = await region();
  check(ph.phone && !ph.tablet && Math.abs(ph.region - 390 * 9 / 16) < 2, 'r281a P5: the phone view changed: ' + JSON.stringify(ph));
  // P6 the first hint on a landscape tablet names the tap zones
  if (!await device(1180, 820)) { problems.push('r281a: the lying tablet did not start'); return; }
  await evaluate(`localStorage.clear(); 1`);
  await device(1180, 820); await sleep(5500);
  const hint = await evaluate(`(h => h ? h.textContent : null)(document.querySelector('.fullscreen-hint.is-keys'))`);
  check(hint === null || /tap/i.test(hint), 'r281a P6: the hint on a tablet says ' + JSON.stringify(hint));
  // P3 the editor lying down at 1366 x 1024: both docks fold while the keyboard is up, and come back
  if (!await device(1366, 1024)) { problems.push('r281a: the editor tablet did not start'); return; }
  await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(2500);
  const folded = () => evaluate(`(e => ({ l: e.classList.contains('left-unpinned'), r: e.classList.contains('right-unpinned'), kb: e.classList.contains('has-keyboard') }))(document.querySelector('.editor'))`);
  const before = await folded();
  const fake = high => evaluate(`(() => { const v = window.visualViewport; Object.defineProperty(v, 'height', { configurable: true, get: () => ${high ? 'innerHeight - 420' : 'innerHeight'} }); document.activeElement && document.activeElement.blur && document.activeElement.blur(); v.dispatchEvent(new Event('resize')); return 1; })()`);
  await fake(true); await sleep(900);
  const up = await folded();
  await fake(false); await sleep(900);
  const down = await folded();
  check(!before.l && up.kb && up.l && up.r && !down.l && !down.r, 'r281a P3: the docks (before, keyboard up, after): ' + JSON.stringify([before, up, down]));
}
