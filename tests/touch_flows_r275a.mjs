// touch_flows part r275a (round 275): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r275a node tests/touch_flows.mjs Presentation.html).
//   P1 larger device text (root 150 %) keeps every slide a picture of the design: nothing past the stage on #quiz, #process, #numbers,
//   P2 a phone lying down (667 x 375, also at 150 %): no bar button cut off past the bar's edge, P3 the counter at 320 px is a whole number or a whole place,
//   P6 the phone's reading view keeps Previous and Next at the foot.

/** The part, with the helpers of touch_flows.mjs. */
export async function r275a({ call, evaluate, waitFor, sleep, check, problems, device }) {
  await call('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: 0 } }).catch(() => {});
  await call('Page.navigate', { url: 'about:blank' }); await sleep(300);
  const rootSize = async percent => { await evaluate(`document.documentElement.style.fontSize = ${JSON.stringify(percent + '%')}; dispatchEvent(new Event('resize')); 1`); await sleep(600); };
  const go = async name => { await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await sleep(1400); };
  // P1 a 150 % root font at 360 x 780
  if (!await device(360, 780)) { problems.push('r275a: the phone did not start'); return; }
  await rootSize(150);
  for (const name of ['quiz', 'process', 'numbers']) {
    await go(name);
    const over = await evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'), c = s.getBoundingClientRect(); let n = 0; for (const e of s.querySelectorAll('*')) { const b = e.getBoundingClientRect(); if (!b.width || !b.height) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.opacity === '0') continue; if (b.right > c.right + 2 || b.bottom > c.bottom + 2) n++; } return { n, zoom: getComputedStyle(s).zoom, name: s.dataset.name }; })()`);
    check(over.name === name && over.n === 0 && Math.abs(parseFloat(over.zoom) - 2 / 3) < 0.01, 'r275a P1: at 150 % text the slide ' + name + ' stays inside its stage: ' + JSON.stringify(over));
  }
  await rootSize(100);
  check(await evaluate(`getComputedStyle(document.querySelector('#stage > section.scene.is-active')).zoom === '1' && !document.getElementById('deck').style.getPropertyValue('--root-zoom')`), 'r275a P1: at the usual text size no zoom is set');
  // P2 a phone lying down: every bar button inside the bar
  if (!await device(667, 375)) { problems.push('r275a: the lying phone did not start'); return; }
  for (const percent of [100, 150]) {
    await rootSize(percent);
    const bar = await evaluate(`(() => { const c = document.querySelector('.controls'), r = c.getBoundingClientRect(); const out = [...c.children].filter(k => k.getBoundingClientRect().width && k.getBoundingClientRect().right > r.right + 1).map(k => k.id || k.className); return { out, sw: c.scrollWidth, cw: c.clientWidth }; })()`);
    check(!bar.out.length && bar.sw <= bar.cw + 1, 'r275a P2: at ' + percent + ' % the bar holds all its buttons at 667 px: ' + JSON.stringify(bar));
  }
  // P3 the counter at 320 px never ends in an ellipsis
  if (!await device(320, 568)) { problems.push('r275a: the narrow phone did not start'); return; }
  await go('process');
  const counter = await evaluate(`(c => ({ text: c.textContent, cut: c.scrollWidth > c.clientWidth + 1 }))(document.getElementById('slideCounter'))`);
  check(!counter.cut && /^\d+ \/ \d+/.test(counter.text), 'r275a P3: the counter at 320 px is whole: ' + JSON.stringify(counter));
  // P6 the phone's reading view: a Previous and Next row at the foot
  if (!await device(320, 568, '?view=reading')) { problems.push('r275a: the reading view did not start'); return; }
  const pager = await evaluate(`(p => { const r = p && p.getBoundingClientRect(); return p ? { shown: r.height > 0, bottom: Math.round(r.bottom), high: innerHeight, buttons: p.querySelectorAll('button').length } : null; })(document.querySelector('.rv-pager'))`);
  check(pager && pager.shown && pager.buttons === 2 && pager.bottom >= pager.high - 2, 'r275a P6: Previous and Next stay at the foot of the reading view: ' + JSON.stringify(pager));
}
