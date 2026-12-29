// ui_flows part b205: run by tests/ui_flows.mjs (UI_FLOWS_ONLY=b205 node tests/ui_flows.mjs).
//   After a rehearsal the time card's line "+0:14 vs today's run" is shown: no text in the card is cut or covered (the planned total too), at several window sizes, on time and late.
import { presenterReady } from './quiet.mjs';
import { pathToFileURL } from 'node:url';

/** The texts of the time card that are cut off or lie under something else, and what the card shows. */
const CARD = `(() => {
  const card = document.querySelector('.presenter-top'), outer = card.getBoundingClientRect(), bad = [], walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  const bar = card.querySelector('.presenter-time-bar');
  const recover = document.querySelector('.presenter-recover');
  if (recover) recover.style.visibility = 'hidden';   // (the popup that offers to win back time lies over the card on a phone, by design)
  bar.style.visibility = 'hidden';   // (its 24 px press targets are invisible above the drawn bar; the drawn bar (6 to 12 px above the edge) is checked by its place)
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const owner = node.parentElement, range = document.createRange();
    if (!node.textContent.trim() || owner.closest('[hidden], .presenter-time-tip, .presenter-time-bar') || getComputedStyle(owner).visibility === 'hidden') continue;
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      let cut = r.left < outer.left - 1 || r.right > outer.right + 1 || r.top < outer.top - 1 || r.bottom > outer.bottom - 12;
      for (let e = owner; e && e !== card; e = e.parentElement) {
        const style = getComputedStyle(e), box = e.getBoundingClientRect();
        if (style.overflowX !== 'visible' && (r.left < box.left - 1 || r.right > box.right + 1)) cut = true;
      }
      const covered = [.02, .25, .5, .75, .98].some(at => { const hit = document.elementFromPoint(r.left + r.width * at, r.top + r.height / 2); return !hit || !owner.contains(hit); });
      if (cut || covered) bad.push(node.textContent.trim() + (cut ? ' (cut)' : ' (covered)'));
    }
  }
  bar.style.visibility = '';
  if (recover) recover.style.visibility = '';
  const line = card.querySelector('.presenter-ghost');
  return { bad, line: line && line.getClientRects().length ? line.textContent : '', text: card.innerText.replace(/\\s+/g, ' ') };
})()`;

/** More than 20 s behind a run kept in this view: the line with its Skip button covers no word of the card. */
async function skipShown({ call, evaluate, waitFor, press, check, freshPage, page }) {
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  if (!await freshPage(pathToFileURL(page).href + '#title')) return;
  await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
  const names = await evaluate(`(() => { const real = Date.now.bind(Date); window.__late = 0; Date.now = () => real() + window.__late;
    const names = [...document.querySelectorAll('#stage > section.scene:not([data-backup]):not([data-skip])')].map(s => s.dataset.name), slides = {};
    names.forEach(name => { slides[name] = { ms: 60000, steps: [], early: [], visits: [60000] }; });
    localStorage.setItem('presentation-deck.rehearsals', JSON.stringify([{ at: Date.now(), kind: 'rehearsal', totalMs: 60000 * names.length, slides }]));
    document.querySelector('.presenter-pause').click(); return names; })()`);
  check(await waitFor(`!!document.querySelector('.presenter-ghost-wrap.is-floating')`), 'b205: the line of a run kept in this view is not in the pace row');
  const goTo = async name => { await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === ${JSON.stringify(name)}`); };
  await goTo(names[2]); await evaluate(`window.__late = 300000; 1`); await goTo(names[3]);
  for (const [width, height] of [[1440, 900], [1280, 800], [1024, 768], [390, 844]]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    check(await waitFor(`innerWidth === ${width} && !document.querySelector('.presenter-ghost-skip').hidden`), `b205: ${width}x${height}: no Skip button behind the kept run`);
    const card = await evaluate(CARD);
    check(!card.bad.length, `b205: ${width}x${height} with Skip: text in the time card is cut or covered ${JSON.stringify(card)}`);
  }
}

/** The part, with the helpers of ui_flows.mjs. */
export async function b205({ call, evaluate, waitFor, sleep, press, check, problems, freshPage, page }) {
  await skipShown({ call, evaluate, waitFor, press, check, freshPage, page });
  await call('Emulation.setDeviceMetricsOverride', { width: 1536, height: 864, deviceScaleFactor: 1, mobile: false });
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] });
  if (!await freshPage(pathToFileURL(page).href + '#title')) return;
  await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
  if (!await evaluate(`!!document.querySelector('.presenter-tools')`)) { problems.push('b205: the presenter view did not open'); return; }
  const rehearse = async () => {
    await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`);
    await waitFor(`!!document.querySelector('.presenter-rehearse')`, 8000);
    await evaluate(`document.querySelector('.presenter-rehearse').click(); document.querySelector('.presenter-more-panel') && !document.querySelector('.presenter-more-panel').hidden && document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); document.body.focus(); 1`);
  };
  await evaluate(`(() => { const real = Date.now.bind(Date), perf = performance.now.bind(performance); window.__late = 0; Date.now = () => real() + window.__late; performance.now = () => perf() + window.__late; })(); 1`);
  await rehearse(); await sleep(700);   // (fixed: the rehearsal records the time spent on each slide)
  for (let i = 0; i < 2; i++) { await press('ArrowRight'); await sleep(900); }   // (fixed: the rehearsal records the time spent on each slide)
  await sleep(5500, true);   // (fixed: a run shorter than a few seconds is not kept)
  await rehearse();
  await waitFor(`!!document.querySelector('.rehearsal-sheet-actions button')`, 8000);
  await evaluate(`document.querySelector('.rehearsal-sheet-actions button:last-child').click(); document.body.focus(); 1`);
  check(await waitFor(`(e => !!e && e.getClientRects().length > 0 && /vs today/.test(e.textContent))(document.querySelector('.presenter-ghost'))`, 8000), 'b205: no line against the kept run after the rehearsal ' + JSON.stringify(await evaluate(CARD)));
  const sizes = async state => {
    for (const [width, height] of [[1536, 864], [1366, 768], [1920, 1080], [1280, 720], [390, 844]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await sleep(1300, true);   // (fixed: the one-second tick redraws the card)
      const card = await evaluate(CARD);
      check(card.line && !card.bad.length, `b205: ${width}x${height} ${state}: text in the time card is cut or covered ${JSON.stringify(card)}`);
    }
  };
  await sizes('stopped');
  // the next rehearsal, 15 minutes late: the longer verdict and the line's difference
  await call('Emulation.setDeviceMetricsOverride', { width: 1536, height: 864, deviceScaleFactor: 1, mobile: false });
  await rehearse(); await sleep(700);   // (fixed: the rehearsal records the time spent on each slide)
  await press('ArrowRight'); await sleep(900);   // (fixed: the rehearsal records the time spent on each slide)
  await evaluate(`window.__late = 900000; 1`);
  await sizes('late');
  await evaluate(`window.__late = 0; localStorage.clear(); 1`);
}
