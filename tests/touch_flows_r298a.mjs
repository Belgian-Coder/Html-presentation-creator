// touch_flows part r298a (round 298, fixer A): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r298a node tests/touch_flows.mjs Presentation.html).
//   C1 a phone lying down (844 x 390): the chapter bar's 6 px segments are no buttons, the bar is one slider; C2 upright (390 x 844): the same slider, and no <ol> with a slider role.

/** The part, with the helpers of touch_flows.mjs. */
export async function r298a({ evaluate, sleep, check, problems, device }) {
  const bar = () => evaluate(`(b => { const own = [...b.querySelectorAll('button')].filter(e => e.getClientRects().length && !e.closest('[inert]')); return JSON.stringify({ tag: b.tagName, role: b.getAttribute('role'), tab: b.tabIndex, now: b.getAttribute('aria-valuenow'), max: b.getAttribute('aria-valuemax'), text: b.getAttribute('aria-valuetext') || '', live: own.length, small: own.filter(e => { const r = e.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).length, w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height) }); })(document.getElementById('chapterBar'))`).then(JSON.parse);
  for (const [w, h, name] of [[844, 390, 'lying down'], [390, 844, 'upright']]) {
    if (!await device(w, h)) { problems.push('r298a: the ' + w + ' x ' + h + ' phone did not start'); continue; }
    await sleep(800);
    const info = await bar();
    check(info.tag === 'DIV' && info.role === 'slider' && info.tab === 0, 'r298a C1: a phone ' + name + ': the chapter bar is not one slider on a div ' + JSON.stringify(info));
    check(info.live === 0 && info.small === 0, 'r298a C1: a phone ' + name + ': the chapter bar still has ' + info.live + ' buttons (' + info.small + ' under 24 px) in the Tab order ' + JSON.stringify(info));
    check(Number(info.max) > 20 && /\d/.test(info.text) && Number(info.now) >= 1, 'r298a C1: a phone ' + name + ': the slider has no value text ' + JSON.stringify(info));
    await evaluate(`document.getElementById('chapterBar').focus(); 1`);
    await evaluate(`document.getElementById('chapterBar').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 1`); await sleep(500);
    const after = await bar();
    check(Number(after.now) === Number(info.now) + 1, 'r298a C1: a phone ' + name + ': the arrow key on the slider did not go one slide on ' + JSON.stringify([info.now, after.now]));
  }
  // C3 from a phone's slider to a wide window: the bar is a list of listitems again, no slider values left
  if (!await device(1366, 768)) problems.push('r298a C3: the wide window did not start');
  else {
    await sleep(800);
    const wide = JSON.parse(await evaluate(`(b => JSON.stringify({ role: b.getAttribute('role'), tab: b.getAttribute('tabindex'), now: b.getAttribute('aria-valuenow'), items: b.querySelectorAll(':scope > [role=listitem]').length }))(document.getElementById('chapterBar'))`));
    check(wide.role === 'list' && wide.items > 20 && wide.tab === null && wide.now === null, 'r298a C3: from the phone bar to a wide window the chapter bar is not a list of listitems again ' + JSON.stringify(wide));
  }
}
