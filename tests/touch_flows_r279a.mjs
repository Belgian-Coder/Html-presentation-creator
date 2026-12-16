// touch_flows part r279a (round 279): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r279a node tests/touch_flows.mjs Presentation.html).
//   P1 the phone poll makes no claim of a shared count (no "counted", no "The room"): no live vote source exists, so it says the pick stays on this phone and the shares are example results,
//   P2 a phone's vote and quiz answer come back after a reload, P5 the phone's words carry no "make it yours" editor line, P6 the last line of the words clears the bar.

/** The part, with the helpers of touch_flows.mjs. */
export async function r279a({ evaluate, waitFor, sleep, check, problems, device }) {
  const ids = () => evaluate(`JSON.stringify({ mine: [...document.querySelectorAll('.phone-vote')].map(b => b.getAttribute('aria-pressed')), hint: (document.querySelector('.phone-vote-hint') || {}).textContent, card: (document.querySelector('.phone-take') || {}).textContent || '' })`).then(JSON.parse);
  await evaluate(`Object.keys(localStorage).filter(k => /phonePicks/.test(k)).forEach(k => localStorage.removeItem(k)); 1`).catch(() => {});
  if (!await device(360, 640, '#poll')) { problems.push('r279a: the phone did not start'); return; }
  await sleep(1200);
  const before = await ids();
  check(/vote/i.test(before.hint) && !/add a vote|counted/i.test(before.hint), 'r279a P1: the hint before a vote is ' + JSON.stringify(before.hint));
  await evaluate(`document.querySelectorAll('.phone-vote')[1].click(); 1`); await sleep(600);
  const voted = await ids();
  check(voted.mine[1] === 'true' && /saved on this phone only/.test(voted.hint) && !/counted/i.test(voted.hint), 'r279a P1: after a vote the hint is ' + JSON.stringify(voted));
  // the results show on the next click: the card says example results, never "The room"
  await evaluate(`document.getElementById('btnNext').click(); 1`);
  await waitFor(`document.querySelectorAll('.phone-vote.has-share').length > 1`, 8000);
  await sleep(600);
  const result = await ids();
  check(/Example results/.test(result.card) && !/The room/.test(result.card), 'r279a P1: the result card says ' + JSON.stringify(result.card));
  check(await evaluate(`!/\\bThe room\\b|is counted/.test(document.querySelector('.phone-text').innerText)`), 'r279a P1: the words still claim a shared count');
  // P6 the last line of the words ends above the bar when scrolled to the end
  const foot = await evaluate(`(() => { const box = document.querySelector('.phone-text'); box.scrollTop = box.scrollHeight; const last = [...box.querySelectorAll('*')].filter(e => e.getClientRects().length).pop(), r = last.getBoundingClientRect(), b = box.getBoundingClientRect(); return { gap: Math.round(b.bottom - r.bottom), name: last.className || last.localName }; })()`);
  check(foot.gap >= 20, 'r279a P6: the last line of the words ends ' + foot.gap + ' px above the bar: ' + JSON.stringify(foot));
  // P2 reload: the pick is still marked, the slide still counts it once
  await device(360, 640, '#poll'); await sleep(1500);
  const again = await ids();
  check(again.mine[1] === 'true' && again.mine.filter(x => x === 'true').length === 1, 'r279a P2: the vote is gone after a reload ' + JSON.stringify(again));
  check(await evaluate(`Object.keys(localStorage).some(k => /phonePicks/.test(k))`), 'r279a P2: the pick is not in localStorage');
  check(await evaluate(`!document.documentElement.outerHTML.includes('phonePicks')`) , 'r279a P2: the pick is written into the page');
  // quiz: an answer stays after a reload
  await device(360, 640, '#quiz'); await sleep(1200);
  await evaluate(`document.querySelectorAll('.phone-choice')[1].click(); 1`); await sleep(500);
  await device(360, 640, '#quiz'); await sleep(1500);
  check(await evaluate(`!!document.querySelectorAll('.phone-choice')[1] && document.querySelectorAll('.phone-choice')[1].classList.contains('is-picked')`), 'r279a P2: the quiz answer is gone after a reload');
  // G10: a quiz pick kept for other answers (another fingerprint) is ignored
  await evaluate(`(() => { const k = Object.keys(localStorage).find(x => /phonePicks/.test(x)), v = JSON.parse(localStorage.getItem(k)); Object.keys(v.quiz).forEach(n => { v.quiz[n].f = 'other'; }); localStorage.setItem(k, JSON.stringify(v)); return 1; })()`);
  await device(360, 640, '#quiz'); await sleep(1500);
  check(await evaluate(`!document.querySelector('.phone-choice.is-picked')`), 'r279a G10: a quiz pick for other answers came back');
  // P5 no "make it yours" line in the phone's words on the last slide
  await device(360, 640, '#thanks'); await sleep(1200);
  check(await evaluate(`!/make it yours|Press E/i.test(document.querySelector('.phone-text').innerText)`), 'r279a P5: the phone words carry an editor line');
}
