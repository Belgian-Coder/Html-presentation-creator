// ui_flows part r305a (round 305, fixer A: the talk versions UX review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r305a node tests/ui_flows.mjs).
//   The shipped example has one version, "5 min" (v-5min); "race" is left out of it.
//   E1 At 1366x768 the Slide tab's In versions pills are in sight without scrolling; a press says what changed and the version's new size.
//   E2 The slide menu's Versions rows carry a check box (ticked or empty), not only a dot.
//   E3 The top bar's switcher says what you work in (a message); the slide list shows the version's number big and the file's number small, the dots in the
//      number column, clear of the picture; Play from here on a left-out slide names the version and says the slide is left out.
//   E4 The Talk versions window names each slide by its own heading (with chapter and file number); + New version copies the version you work in and the editor works in it.
//   E5 Share and export's Slides to output is a row of pills (no list box) with a line that names the choice; "All slides" everywhere (no "Full talk").
//   E6 A short selection message ("2 slides selected. Esc to clear.").
//   P1 The presenter's version menu: two-line rows of 44 px, a check mark on the one that plays, beside the button (clear of the clock and the Next line); a switch says what plays now.
import { presenterReady } from './quiet.mjs';
import { pathToFileURL } from 'node:url';

const rect = selector => `(e => e && e.getClientRects().length ? (r => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, height: r.height }))(e.getBoundingClientRect()) : null)(${selector})`;
const meets = (a, b) => !!a && !!b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;

/** The part, with the helpers of ui_flows.mjs. */
export async function r305a({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, leavePage, page }) {
  const undo = async () => { await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await sleep(700); };
  const line = name => `[...document.querySelectorAll('.editor-slide-list > li[data-index]')][[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.dataset.name === ${JSON.stringify(name)})]`;
  const openLine = async name => { await evaluate(`${line(name)}.click(); 1`); await sleep(700); };
  const toast = () => evaluate(`[...document.querySelectorAll('.toast')].map(t => t.textContent).join('|')`);
  const clearToasts = () => evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`);
  const pickVersion = async value => { await evaluate(`document.querySelector('.editor-version-button').click(); 1`); await sleep(400); await evaluate(`document.querySelector('.editor-version-menu [data-value="${value}"]').click(); 1`); await sleep(800); };

  if (!await startEditor(1366, 768, false)) { problems.push('r305a: the editor did not open at 1366x768'); return; }

  // ---- E1: the pills at the top of the Slide tab ----
  await openLine('title');
  await evaluate(`document.querySelector('.editor-tabs button[data-tab="slide"]').click(); 1`); await sleep(500);
  const pill = await evaluate(`(p => p && ({ box: ${rect('p')}, body: ${rect(`document.querySelector('.editor-panel-body')`)}, scrolled: document.querySelector('.editor-panel-body').scrollTop }))(document.querySelector('.editor-panel-body .editor-route-pill'))`);
  check(pill && pill.scrolled === 0 && pill.box.bottom <= Math.min(pill.body.bottom, 768), 'r305a E1: the In versions pill is not in sight at 1366x768 ' + JSON.stringify(pill));
  await clearToasts();
  await evaluate(`document.querySelector('.editor-panel-body .editor-route-pill').click(); 1`); await sleep(700);
  const outWords = await toast();
  check(/Took this slide out of 5 min: now \d+ slides · \d+:\d\d/.test(outWords), 'r305a E1: ticking a pill does not say what changed and the new size ' + JSON.stringify(outWords));
  await undo();

  // ---- E2: the slide menu's check boxes ----
  const menuChecks = async name => {
    await evaluate(`${line(name)}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 80, clientY: 300 })); 1`); await sleep(500);
    const row = await evaluate(`(b => b && ({ checked: b.getAttribute('aria-checked'), box: !!b.querySelector('.route-check'), mark: getComputedStyle(b.querySelector('.route-check') || b, '::before').content }))(document.querySelector('.editor-menu:not([hidden]) [data-menu="route-0"]'))`);
    await press('Escape'); await sleep(300);
    return row;
  };
  const inRow = await menuChecks('title'), outRow = await menuChecks('race');
  check(inRow && inRow.box && inRow.checked === 'true' && /✓/.test(inRow.mark) && outRow && outRow.box && outRow.checked === 'false' && !/✓/.test(outRow.mark), 'r305a E2: the Versions rows do not show a ticked and an empty check box ' + JSON.stringify({ inRow, outRow }));

  // ---- E3: the switcher, the numbers, Play from here ----
  await clearToasts();
  await pickVersion('v-5min');
  const working = await toast();
  check(/^Working in 5 min: \d+ slides · \d+:\d\d/.test(working), 'r305a E3: picking 5 min says nothing about what you work in ' + JSON.stringify(working));
  const numberOf = name => evaluate(`(l => l && ({ big: (l.querySelector('.editor-slide-number > .route-number') || {}).textContent, small: (l.querySelector('.editor-slide-number > .route-file-number') || {}).textContent, title: (l.querySelector('.route-number') || {}).title,
    dots: ${rect(`l.querySelector('.editor-slide-number .editor-slide-routes')`)}, column: ${rect(`l.querySelector('.editor-slide-number')`)}, thumb: ${rect(`l.querySelector('.editor-thumb')`)}, name: ${rect(`l.querySelector('.editor-slide-title')`)} }))(${line(name)})`);
  const first = await numberOf('title'), out = await numberOf('race');
  const inColumn = first && first.dots && first.dots.left >= first.column.left - 1 && first.dots.right <= first.column.right + 1 && !meets(first.dots, first.thumb) && !meets(first.dots, first.name);
  check(first && first.big === '1' && first.small === '1' && /Slide 1 in the file, 1 in 5 min/.test(first.title) && out && out.big === '–' && /left out of 5 min/.test(out.title) && inColumn, 'r305a E3: the slide list does not show one clear version number with the file number under it and the dots in the number column ' + JSON.stringify({ first, out }));
  await evaluate(`window.__r305Opened = []; window.open = url => { window.__r305Opened.push(String(url)); return {}; }; 1`);
  await openLine('race'); await clearToasts();
  await evaluate(`document.querySelector('.editor-bar [data-action="play"]').click(); 1`); await sleep(600);
  const play = await toast();
  check(/Presenting 5 min in a new tab: this slide is left out of it/.test(play), 'r305a E3: Play from here on a left-out slide does not name the version or say the slide is left out ' + JSON.stringify(play));

  // ---- E6: picked slides ----
  await openLine('title'); await clearToasts();
  await evaluate(`${line('numbers')}.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true })); 1`); await sleep(600);
  const picked = await toast();
  check(/^2 slides selected\. Esc to clear\.$/.test(picked), 'r305a E6: the selection message is not short and plain ' + JSON.stringify(picked));
  await press('Escape'); await sleep(400);

  // ---- E5: Share and export's bar ----
  await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(400);
  await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /^Share and export/.test(e.textContent.trim()))?.click(); 1`); await sleep(1000);
  const share = await evaluate(`(s => s && ({ select: !!s.querySelector('select'), pills: [...s.querySelectorAll('.share-scope-pill')].map(p => p.querySelector('b').textContent + (p.querySelector('input').checked ? '*' : '')), count: s.querySelector('.share-scope-count').textContent, choose: [...document.querySelectorAll('.share-card [data-more]')].map(b => b.textContent.trim()).join('|') }))(document.querySelector('.share-scope'))`);
  check(share && !share.select && share.pills.join() === 'All slides,5 min*' && /^5 min: each file holds \d+ slides, \d+:\d\d\.$/.test(share.count) && !/Choose slides/.test(share.choose), 'r305a E5: Slides to output is not a row of pills with a line naming the choice ' + JSON.stringify(share));
  await press('Escape'); await sleep(500);

  // ---- E4: the Talk versions window ----
  await evaluate(`document.querySelector('.editor-version-button').click(); 1`); await sleep(400);
  await evaluate(`document.querySelector('.editor-version-menu [data-action="version-manage"]').click(); 1`); await sleep(900);
  const rows = await evaluate(`[...document.querySelectorAll('.editor-routes .editor-route-slide')].map(r => ({ heading: (r.querySelector('.editor-route-words > span') || {}).textContent || '', tag: (r.querySelector('.editor-route-words > em') || {}).textContent || '' }))`);
  const headings = rows.map(row => row.heading), unique = new Set(headings).size;
  const tabs = await evaluate(`[...document.querySelectorAll('.editor-routes [role=tab] b')].map(b => b.textContent)`);
  check(rows.length > 20 && unique >= rows.length - 2 && rows.every(row => /slide \d+$/.test(row.tag)) && tabs[0] === 'All slides', 'r305a E4: the Talk versions rows are not named by each slide\'s own heading with its file number, or the first tab is not All slides ' + JSON.stringify({ count: rows.length, unique, tabs, sample: rows.slice(0, 4) }));
  await evaluate(`document.querySelector('.editor-routes [data-route-act="new"]').click(); 1`); await sleep(900);
  const made = await evaluate(`({ tip: [...document.querySelectorAll('.editor-routes .editor-note.is-tip')].map(n => n.textContent).join('|'), version: document.querySelector('.editor-version-button .version-name').textContent, routes: [...document.querySelectorAll('.editor-routes [role=tab]')].map(t => t.querySelector('b').textContent + ':' + t.querySelector('small').textContent.split(' · ')[0]) })`);   // (the tabs: All slides, 5 min, Version 2, each with its slides)
  check(/A copy of 5 min/.test(made.tip) && made.version === 'Version 2' && made.routes.length === 3 && made.routes[2] === 'Version 2:' + made.routes[1].split(':')[1] && made.routes[1].startsWith('5 min:'), 'r305a E4: + New version does not copy the version you work in and switch to it ' + JSON.stringify(made));
  await press('Escape'); await sleep(600);
  await undo();
  await evaluate(`document.querySelector('.editor-version-button').click(); 1`); await sleep(400);
  const left = await evaluate(`({ rows: document.querySelectorAll('.editor-version-menu [data-action="pick-version"]').length, name: document.querySelector('.editor-version-button .version-name').textContent })`);
  await press('Escape'); await sleep(300);
  check(left.rows === 2 && left.name === 'All slides', 'r305a E4: one undo does not take the new version away (and back to All slides) ' + JSON.stringify(left));

  // ---- P1: the presenter's version menu ----
  const url = pathToFileURL(page).href;
  for (const [width, height, coarse] of [[1920, 1080, false], [768, 1024, true]]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }, { name: 'pointer', value: coarse ? 'coarse' : 'fine' }, { name: 'hover', value: coarse ? 'none' : 'hover' }] });
    await leavePage(url + '#title');
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) { problems.push('r305a P1: the page did not open at ' + width); continue; }
    await sleep(1000); await evaluate(`document.body.focus(); 1`);
    await press('p'); await presenterReady(evaluate);
    if (!await evaluate(`!!document.querySelector('.presenter-tools')`)) { problems.push('r305a P1: the presenter view did not open at ' + width); continue; }
    await evaluate(`document.querySelector('.presenter-head .presenter-route-button').click(); 1`); await sleep(400);
    const pop = await evaluate(`(p => ({ rows: [...p.querySelectorAll('.presenter-route-row')].map(r => ({ name: (r.querySelector('b') || {}).textContent, size: (r.querySelector('small') || {}).textContent, height: r.getBoundingClientRect().height, tick: getComputedStyle(r.querySelector('.presenter-route-tick'), '::before').content, font: parseFloat(getComputedStyle(r).fontSize) })),
      box: ${rect('p')}, clock: ${rect(`document.querySelector('.presenter-clock')`)}, countdown: ${rect(`document.querySelector('.presenter-countdown')`)}, next: ${rect(`document.querySelector('.presenter-next-head .presenter-label')`)}, nav: ${rect(`document.querySelector('.presenter-nav-next')`)} }))(document.querySelector('.presenter-route-pop'))`);
    const rowsOk = pop.rows.length === 2 && pop.rows.every(row => row.height >= 44 && /slides · \d+:\d\d/.test(row.size) && row.font >= 15) && /✓/.test(pop.rows[0].tick) && !/✓/.test(pop.rows[1].tick) && pop.rows[0].name === 'All slides';
    const clear = !meets(pop.box, pop.clock) && !meets(pop.box, pop.countdown) && !meets(pop.box, pop.next) && !meets(pop.box, pop.nav);
    check(rowsOk && clear, 'r305a P1: the presenter\'s version menu at ' + width + ' has no two-line 44 px rows with a check mark, or covers the clock or Next ' + JSON.stringify(pop));
    await clearToasts();
    await evaluate(`document.querySelector('.presenter-route-row[data-route="v-5min"]').click(); 1`); await sleep(800);
    const now = await toast();
    check(/^Now presenting 5 min · \d+ slides · \d+:\d\d/.test(now), 'r305a P1: a switch in the presenter view at ' + width + ' does not say what plays now ' + JSON.stringify(now));
  }
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
}
