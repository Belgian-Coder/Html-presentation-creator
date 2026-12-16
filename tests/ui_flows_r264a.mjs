// ui_flows part r264a (round 264, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r264a node tests/ui_flows.mjs).
//   S1 a rehearsal kept in the presenter view shows the ghost line at once (no reopen), and the feature: more than 20 s behind the best
//   run the ghost marker turns amber and "Skip to where you were" goes to the slide it had reached (laid over the line: nothing moves).
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r264a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }) {
  const url = pathToFileURL(page).href;
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await touchScreen(false);
  const open = async keep => {
    if (keep) { await call('Page.navigate', { url: 'about:blank' }); await waitFor(`location.href === 'about:blank'`, 15000); await call('Page.navigate', { url: url + '#title' }); } else await leavePage(url + '#title');
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    await press('p'); await sleep(2000);
    return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
  };
  const SEED = `(() => { const slides = {}; document.querySelectorAll('#stage > section.scene').forEach(s => { slides[s.dataset.name] = { ms: 1500, steps: [], early: [], visits: [1500] }; }); localStorage.setItem('presentation-deck.rehearsals', JSON.stringify([{ at: Date.now() - 86400000, kind: 'rehearsal', totalMs: 1500 * Object.keys(slides).length, slides }])); return 1; })()`;
  const BOXES = `JSON.stringify(['.presenter-top', '.presenter-ghost', '.presenter-time-bar', '.presenter-runshow', '.presenter-main', '.presenter-head'].map(s => [s, document.querySelector(s)]).filter(([s, e]) => e && e.getClientRects().length).map(([s, e]) => { const r = e.getBoundingClientRect(); return s + ' ' + [r.left, r.top, r.width, r.height].map(Math.round).join(','); }))`;
  const ACTIVE = `document.querySelector('#stage > section.scene.is-active').dataset.name`;

  // S1: rehearse in this presenter view, keep it, and the ghost line is there without reopening
  if (await open()) {
    await evaluate(`localStorage.removeItem('presentation-deck.rehearsals'); 1`);
    const hiddenAtFirst = await evaluate(`document.querySelector('.presenter-ghost').hidden`);
    await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(800);
    await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(1200);
    for (let k = 0; k < 4; k++) { await evaluate(`document.querySelector('.presenter-nav-next').click(); 1`); await sleep(1700); }
    await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`);
    const shown = await waitFor(`!document.querySelector('.presenter-ghost').hidden`, 8000);
    check(hiddenAtFirst && shown, 'r264a S1: the ghost line did not appear after a rehearsal was kept in the same presenter view ' + JSON.stringify({ hiddenAtFirst, shown }));
  } else problems.push('r264a: the presenter view did not open (S1)');
  await leavePage('about:blank');

  // the feature: behind the best run by more than 20 s
  if (await open()) {
    await evaluate(SEED);
    if (!await open(true)) { problems.push('r264a: the presenter view did not reopen (skip)'); return; }
    await evaluate(`(() => { const real = Date.now.bind(Date); window.__late = 0; Date.now = () => real() + window.__late; })(); 1`);
    await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(1200);
    const names = await evaluate(`[...document.querySelectorAll('#stage > section.scene:not([data-backup])')].map(s => s.dataset.name)`);
    await evaluate(`location.hash = '#${names[2]}'; 1`); await sleep(2200);
    const before = JSON.parse(await evaluate(BOXES)), startSlide = await evaluate(ACTIVE);
    const idle = await evaluate(`({ hidden: document.querySelector('.presenter-ghost-skip').hidden, amber: document.querySelector('.presenter-time-bar').classList.contains('is-ghost-behind') })`);
    await evaluate(`window.__late = 25000; 1`); await sleep(1500);
    await evaluate(`location.hash = '#${names[3]}'; 1`); await sleep(2500);
    const late = await evaluate(`({ hidden: document.querySelector('.presenter-ghost-skip').hidden, amber: document.querySelector('.presenter-time-bar').classList.contains('is-ghost-behind'), text: document.querySelector('.presenter-ghost-skip').textContent })`);
    const after = JSON.parse(await evaluate(BOXES));
    check(idle.hidden && !idle.amber, 'r264a skip: the control or the amber marker showed while on pace ' + JSON.stringify(idle));
    check(!late.hidden && late.amber && /Skip to where you were/.test(late.text), 'r264a skip: no amber marker or Skip control 25 s behind the best run ' + JSON.stringify(late));
    check(JSON.stringify(before) === JSON.stringify(after), 'r264a skip: showing the control moved or resized something ' + JSON.stringify({ before, after }));
    const slideBefore = await evaluate(ACTIVE);
    await evaluate(`document.querySelector('.presenter-ghost-skip').click(); 1`); await sleep(1500);
    const slideAfter = await evaluate(ACTIVE);
    const order = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].map(s => s.dataset.name)`);
    check(order.indexOf(slideAfter) > order.indexOf(slideBefore) && slideBefore !== startSlide, 'r264a skip: the control did not go to a later slide ' + JSON.stringify({ startSlide, slideBefore, slideAfter }));
    const done = await evaluate(`document.querySelector('.presenter-ghost-skip').hidden`);
    check(done, 'r264a skip: the control stays after the jump');
  } else problems.push('r264a: the presenter view did not open (skip)');
  await leavePage('about:blank');
}
