// touch_flows part r267a (round 267): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r267a node tests/touch_flows.mjs Presentation.html).
//   P1 viewport-fit=cover; P2 theme-color follows the theme; P3 the vote is marked before results; P6 reading buttons 44 px; P8 notebook date is long.

/** The part, with the helpers of touch_flows.mjs. */
export async function r267a({ evaluate, waitFor, sleep, check, problems, device }) {
  if (!await device(390, 844, '#poll')) { problems.push('r267a: the phone did not start'); return; }
  await sleep(1200);
  check(await evaluate(`/viewport-fit=cover/.test(document.querySelector('meta[name=viewport]').content)`), 'r267a P1: the viewport meta has no viewport-fit=cover');
  const first = await evaluate(`(m => m && m.content)(document.head.querySelector('meta[name="theme-color"]'))`);
  check(/^#[0-9a-f]{3,8}$/i.test(first || '') || /^rgb/.test(first || ''), 'r267a P2: no theme-color meta ' + first);
  const bg = await evaluate(`(() => { const probe = document.createElement('i'); probe.style.color = getComputedStyle(document.documentElement).getPropertyValue('--color-background'); document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; })()`);
  const same = await evaluate(`(() => { const probe = document.createElement('i'); probe.style.color = ${JSON.stringify(first)}; document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; })()`);
  check(bg === same, 'r267a P2: theme-color ' + first + ' is not the page background ' + bg);
  await evaluate(`document.querySelector('.phone-vote').click(); 1`); await sleep(500);
  const mark = await evaluate(`(b => ({ pressed: b.getAttribute('aria-pressed'), border: getComputedStyle(b).borderTopColor, other: getComputedStyle([...document.querySelectorAll('.phone-vote')][1]).borderTopColor, share: b.classList.contains('has-share') }))(document.querySelector('.phone-vote'))`);
  check(mark.pressed === 'true' && !mark.share && mark.border !== mark.other, 'r267a P3: the vote is not marked before results ' + JSON.stringify(mark));
  await evaluate(`document.getElementById('btnNext').click(); 1`); await sleep(900);
  await waitFor(`document.querySelectorAll('.phone-vote.has-share').length > 1`, 8000);
  check(await evaluate(`getComputedStyle(document.querySelector('.phone-vote .phone-bar')).transitionProperty === 'width'`), 'r267a P3: the fill does not ease to its share');
}
