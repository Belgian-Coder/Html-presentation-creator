// ui_flows part r264a (round 264, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r264a node tests/ui_flows.mjs).
//   S1 a rehearsal kept in the presenter view shows the ghost line at once (no reopen), and the feature: more than 20 s behind the best
//   run the ghost marker turns amber and "Skip to where you were" goes to the slide it had reached (laid over the line: nothing moves).
import { presenterReady } from './quiet.mjs';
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
    await press('p'); await presenterReady(evaluate);
    return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
  };
  const SEED = `(() => { const slides = {}; document.querySelectorAll('#stage > section.scene').forEach(s => { slides[s.dataset.name] = { ms: 1500, steps: [], early: [], visits: [1500] }; }); localStorage.setItem('presentation-deck.rehearsals', JSON.stringify([{ at: Date.now() - 86400000, kind: 'rehearsal', totalMs: 1500 * Object.keys(slides).length, slides }])); return 1; })()`;
  const BOXES = `JSON.stringify(['.presenter-top', '.presenter-ghost', '.presenter-time-bar', '.presenter-runshow', '.presenter-main', '.presenter-head'].map(s => [s, document.querySelector(s)]).filter(([s, e]) => e && e.getClientRects().length).map(([s, e]) => { const r = e.getBoundingClientRect(); return s + ' ' + [r.left, r.top, r.width, r.height].map(Math.round).join(','); }))`;
  const ACTIVE = `document.querySelector('#stage > section.scene.is-active').dataset.name`;

  // S1: rehearse in this presenter view, keep it, and the ghost line is there without reopening
  if (await open()) {
    await evaluate(`localStorage.removeItem('presentation-deck.rehearsals'); 1`);
    const hiddenAtFirst = await evaluate(`document.querySelector('.presenter-ghost').hidden`);
    const wrapHidden = await evaluate(`getComputedStyle(document.querySelector('.presenter-ghost-wrap')).display === 'none'`);   // G4: no rehearsal, no row (and no grid gap)
    const cardHeight = () => evaluate(`document.querySelector('.presenter-top').getBoundingClientRect().height`);
    const cardBefore = await cardHeight();
    await evaluate(`document.querySelector('.presenter-ghost-wrap').hidden = false; 1`); const cardWith = await cardHeight();
    await evaluate(`document.querySelector('.presenter-ghost-wrap').hidden = true; 1`);
    check(wrapHidden && cardBefore < cardWith && await cardHeight() === cardBefore, 'r264a G4: the empty ghost row still takes room in the time card ' + JSON.stringify({ wrapHidden, cardBefore, cardWith }));
    await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(800);
    await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(1200);
    const cardRehearsing = await cardHeight();
    check(cardRehearsing === cardBefore, 'r264a G4 (round 303): the time card changes height when a first rehearsal starts ' + JSON.stringify({ cardBefore, cardRehearsing }));
    for (let k = 0; k < 4; k++) { await evaluate(`document.querySelector('.presenter-nav-next').click(); 1`); await sleep(1700, true); }
    await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`);
    const shown = await waitFor(`!document.querySelector('.presenter-ghost').hidden`, 8000);
    await sleep(600); const cardKept = await cardHeight();
    check(cardKept === cardBefore, 'r264a G4 (round 303): the time card changes height when the first rehearsal is kept ' + JSON.stringify({ cardBefore, cardKept }));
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
    await evaluate(`location.hash = '#${names[2]}'; 1`); await sleep(2200, true);
    const before = JSON.parse(await evaluate(BOXES)), startSlide = await evaluate(ACTIVE);
    const idle = await evaluate(`({ hidden: document.querySelector('.presenter-ghost-skip').hidden, amber: document.querySelector('.presenter-time-bar').classList.contains('is-ghost-behind') })`);
    await evaluate(`window.__late = 25000; 1`); await sleep(1500);
    await evaluate(`location.hash = '#${names[3]}'; 1`); await sleep(2500, true);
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

  // G2: arrow keys on a theme tile in Settings (no editor, during a talk) move between tiles: Settings stays open and the slide stays
  await leavePage(url + '#title');
  if (await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) {
    await sleep(1200);
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(500);
    const slide0 = await evaluate(ACTIVE);
    await evaluate(`(() => { const t = document.querySelector('#themePane .gallery-tile'); t.focus(); return 1; })()`); await sleep(200);
    await press('ArrowRight'); await sleep(600);
    const state = await evaluate(`({ open: !document.querySelector('.settings-panel').hidden && getComputedStyle(document.querySelector('.settings-panel')).display !== 'none', onTile: !!document.activeElement.closest('.gallery-tile') })`);
    check(state.open && state.onTile && await evaluate(ACTIVE) === slide0, 'r264a G2: an arrow on a theme tile closed Settings or changed the slide ' + JSON.stringify({ state, slide0 }));
  } else problems.push('r264a: the page did not start (G2)');
  await leavePage('about:blank');
}
