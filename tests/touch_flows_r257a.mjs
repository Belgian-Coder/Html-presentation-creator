// touch_flows part r257a (round 257, phone upright): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r257a node tests/touch_flows.mjs).
//   S1 a tap on the picture of every slide with a poll, quiz, slider, before/after, what-if, wheel or similar part opens the slide full screen and the talk stays on the slide;
//   a tap on the picture never casts a vote (the answer buttons below the picture do).
//   S4 the progress track's slide buttons never take a finger on a phone (the track is the one target).

/** The part, with the helpers of touch_flows.mjs. */
export async function r257a({ call, evaluate, sleep, check, problems, device, tap, goTo }) {
  if (!await device(390, 844)) { problems.push('r257a: the page did not start'); return; }
  const VIEW = `!!document.querySelector('.phone-slide-view')`;
  const PARTS = `.fx-poll, .fx-quiz, .fx-what-if, .fx-wheel, .fx-before-after, .fx-kanban, .fx-slider, .fx-applause, .fx-reaction`;
  // S1: every slide that has such a part, tapped on that part's own middle
  const names = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].filter(s => s.querySelector(${JSON.stringify(PARTS)})).map(s => s.dataset.name)`);
  for (const name of names) {
    await goTo(name, 300);
    await evaluate(`localStorage.clear(); 1`);
    const at = await evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'); const e = [...s.querySelectorAll(${JSON.stringify(PARTS)})].find(x => x.getClientRects().length); if (!e) return null;
      const r = e.getBoundingClientRect(), stage = document.getElementById('stage').getBoundingClientRect(), c = r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; return c && c[0] > 30 && c[0] < innerWidth - 30 && c[1] > stage.top && c[1] < stage.bottom ? c : null; })()`);
    if (!at) continue;
    const now = () => evaluate(`document.querySelector('section.scene.is-active')?.dataset.name`), before = await now(), votes = await evaluate(`JSON.stringify(Object.entries(localStorage).filter(([k]) => /vote|poll/i.test(k)))`);
    await tap(at[0], at[1]); await sleep(300);
    check(await evaluate(VIEW), `r257a S1: a tap on the picture of slide "${name}" did not open it full screen`);
    check(await now() === before, `r257a S1: a tap on the picture of slide "${name}" moved the talk `);
    check(await evaluate(`JSON.stringify(Object.entries(localStorage).filter(([k]) => /vote|poll/i.test(k)))`) === votes, `r257a S1: a tap on the picture of slide "${name}" changed a vote`);
    await evaluate(`document.querySelector('.psv-close')?.click(); 1`); await sleep(400);
  }
  check(names.length > 0, 'r257a S1: the sample deck has no slide with a part played by touch');
  // S6: the slides are one main landmark; S4: the progress track's slide buttons take no finger (the track is the one target)
  check(await evaluate(`document.querySelectorAll('main, [role="main"]').length`) === 1, 'r257a S6: the page has not exactly one main landmark');
  for (const [w, h] of [[390, 844], [768, 1024]]) {
    if (!await device(w, h)) { problems.push('r257a: the page did not start at ' + w); continue; }
    const live = await evaluate(`[...document.querySelectorAll('.controls .chapter-bar button')].filter(b => b.getClientRects().length && b.getBoundingClientRect().width < 24 && getComputedStyle(b).pointerEvents !== 'none').length`);
    check(live === 0, `r257a S4: ${live} narrow progress buttons take a finger at ${w}x${h}`);
  }
  // S5: the first-visit swipe pill never covers "Tap or swipe for more." on a tablet
  await evaluate(`localStorage.clear(); 1`);
  if (await device(768, 1024, '?r=1#race')) {
    for (let i = 0; i < 40 && !await evaluate(`!!document.querySelector('.fullscreen-hint')`); i++) await sleep(150);
    const box = await evaluate(`(() => { const hint = document.querySelector('.fullscreen-hint'), more = document.querySelector('.phone-more'); if (!hint || !more || !hint.getClientRects().length || !more.getClientRects().length) return null; const a = hint.getBoundingClientRect(), b = more.getBoundingClientRect(); return { hint: [a.left, a.top, a.right, a.bottom].map(Math.round), more: [b.left, b.top, b.right, b.bottom].map(Math.round) }; })()`);
    if (box) check(box.hint[2] <= box.more[0] || box.hint[0] >= box.more[2] || box.hint[3] <= box.more[1] || box.hint[1] >= box.more[3], 'r257a S5: the swipe pill covers "Tap or swipe for more." ' + JSON.stringify(box));
  } else problems.push('r257a S5: the tablet page did not start');
}
