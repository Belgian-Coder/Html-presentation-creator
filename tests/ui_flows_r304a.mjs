// ui_flows part r304a (round 304, fixer A: talk versions while editing): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r304a node tests/ui_flows.mjs).
//   A1 The Slide tab shows In versions as pills outside its fold when versions exist; a press is one undo step; picked slides show a mixed pill, one press adds them all, one undo.
//   A2 The slide list's lines carry version dots with the names in their screen-reader name; the slide's ⋯ / right-click menu has a Versions group of checkable rows.
//   A3 The top bar's version switcher: All slides, the version (slides, time), Hide left-out slides, Manage…; picking 5 min dims left-out slides, numbers its slides,
//      the status bar shows its time; Hide hides them; Play from here opens "#slide?route=v-5min"; Ctrl+K finds the switcher; the overview shows the marks.
//   A5 Closing the editor presents the version it works in; Settings › Talk version picked while editing moves the editor's switcher (closing keeps it).
//   A4 Duplicate joins the original's versions (right after it) and Add slide the version you work in, each one undo step.
// The unit tests are tests/talk-routes-304.test.mjs.
import { quiet } from './quiet.mjs';

/** The part, with the helpers of ui_flows.mjs. */
export async function r304a({ call, evaluate, waitFor, sleep, press, check, problems, startEditor }) {
  const key = async (k, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: k, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: k, code, windowsVirtualKeyCode: vk }); await sleep(150); };
  const undo = async () => { await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await sleep(700); };
  const line = name => `[...document.querySelectorAll('.editor-slide-list > li[data-index]')][[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.dataset.name === ${JSON.stringify(name)})]`;
  const lineOf = name => evaluate(`(l => l ? { label: l.getAttribute('aria-label') || '', dots: l.querySelectorAll('.editor-slide-routes .route-dot').length, number: l.querySelector('.route-number')?.textContent || '', off: l.classList.contains('is-off-version'), shown: l.getClientRects().length > 0 } : null)(${line(name)})`);
  const openLine = async name => { await evaluate(`${line(name)}.click(); 1`); await sleep(700); };
  const slideTab = async () => { await evaluate(`document.querySelector('.editor-tabs button[data-tab="slide"]').click(); 1`); await sleep(500); };
  const pills = () => evaluate(`[...document.querySelectorAll('.editor-panel-body .editor-route-pill')].map(p => ({ name: p.textContent.trim(), pressed: p.getAttribute('aria-pressed'), inFold: !!p.closest('details'), height: p.getBoundingClientRect().height, shown: p.getClientRects().length > 0 }))`);

  if (!await startEditor(1600, 900, false)) { problems.push('r304a: the editor did not open'); return; }

  // ---- A1: the Slide tab's pills ----
  await openLine('title'); await slideTab();
  let shown = await pills();
  check(shown.length === 1 && shown[0].name === '5 min' && shown[0].pressed === 'true' && !shown[0].inFold && shown[0].shown, 'r304a A1: In versions is not one pressed pill outside the fold for the title slide ' + JSON.stringify(shown));
  await evaluate(`document.querySelector('.editor-panel-body .editor-route-pill').click(); 1`); await sleep(800);
  shown = await pills();
  const outLabel = (await lineOf('title')).label;
  check(shown[0] && shown[0].pressed === 'false' && /In no talk version/.test(outLabel), 'r304a A1: the pill did not take the slide out of 5 min ' + JSON.stringify({ shown, outLabel }));
  await undo();
  check(/In versions: 5 min/.test((await lineOf('title')).label), 'r304a A1: one undo did not put the slide back into 5 min');
  const second = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].map(s => s.dataset.name).find(n => n !== 'title' && !JSON.parse(document.getElementById('deck').dataset.routes)[0].slides.includes(n))`);
  await evaluate(`${line(second)}.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true })); 1`); await sleep(700); await slideTab();
  shown = await pills();
  check(shown[0] && shown[0].pressed === 'mixed', 'r304a A1: two picked slides, one in 5 min, do not give a mixed pill ' + JSON.stringify(shown));
  await evaluate(`document.querySelector('.editor-panel-body .editor-route-pill').click(); 1`); await sleep(800);
  const bothIn = [(await lineOf('title')).label, (await lineOf(second)).label];
  check(bothIn.every(label => /In versions: 5 min/.test(label)) && (await pills())[0]?.pressed === 'true', 'r304a A1: a press on the mixed pill did not add both picked slides ' + JSON.stringify(bothIn));
  await undo();
  check(/In no talk version/.test((await lineOf(second)).label) && /In versions: 5 min/.test((await lineOf('title')).label), 'r304a A1: one undo did not take the picked slides back as they were');
  await evaluate(`document.querySelector('.editor-panel-body [data-action="clear-picks"]')?.click(); 1`); await sleep(400);

  // ---- A2: dots in the list and the slide menu's Versions group ----
  const titleLine = await lineOf('title');
  check(titleLine.dots === 1 && /In versions: 5 min/.test(titleLine.label), 'r304a A2: the title line has no version dot with the name in its screen-reader name ' + JSON.stringify(titleLine));
  await evaluate(`${line(second)}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 80, clientY: 300 })); 1`); await sleep(500);
  const menu = await evaluate(`[...document.querySelectorAll('.editor-menu:not([hidden]) [role="menuitemcheckbox"]')].map(b => ({ menu: b.dataset.menu, checked: b.getAttribute('aria-checked'), label: b.textContent.trim() }))`);
  check(menu.length === 1 && menu[0].menu === 'route-0' && menu[0].checked === 'false' && menu[0].label === '5 min', 'r304a A2: the slide menu has no Versions row for 5 min ' + JSON.stringify(menu));
  const focused = await evaluate(`document.activeElement?.closest('.editor-menu') ? document.activeElement.dataset.menu : ''`);
  check(focused === 'add-slide', 'r304a A2: the keyboard is not on the slide menu\'s first row ' + focused);
  await key('End', 'End', 35); await key('ArrowUp', 'ArrowUp', 38);
  const onRow = await evaluate(`document.activeElement?.dataset.menu || ''`);
  check(onRow === 'route-0', 'r304a A2: the arrows do not reach the Versions row ' + onRow);
  await evaluate(`document.querySelector('.editor-menu:not([hidden]) [data-menu="route-0"]').click(); 1`); await sleep(800);
  check(/In versions: 5 min/.test((await lineOf(second)).label), 'r304a A2: the menu row did not add the slide to 5 min');
  await undo();

  // ---- A3: the switcher ----
  const bar = await evaluate(`(b => b ? { text: b.querySelector('.version-name').textContent.trim(), shown: b.getClientRects().length > 0, popup: b.getAttribute('aria-haspopup') } : null)(document.querySelector('.editor-version-button'))`);
  check(bar && bar.shown && bar.text === 'All slides' && bar.popup === 'menu', 'r304a A3: the top bar has no version switcher saying All slides ' + JSON.stringify(bar));
  await evaluate(`document.querySelector('.editor-version-button').click(); 1`); await sleep(500);
  const rows = await evaluate(`[...document.querySelectorAll('.editor-version-menu button')].map(b => ({ action: b.dataset.action, value: b.dataset.value, role: b.getAttribute('role'), checked: b.getAttribute('aria-checked'), text: b.textContent.trim() }))`);
  check(rows.length === 4 && rows[0].checked === 'true' && /All slides/.test(rows[0].text) && /5 min.*slides/.test(rows[1].text) && rows[2].action === 'version-hide' && rows[3].action === 'version-manage', 'r304a A3: the switcher menu is not All slides, 5 min, Hide, Manage ' + JSON.stringify(rows));
  await evaluate(`document.querySelector('.editor-version-menu [data-value="v-5min"]').click(); 1`); await sleep(900);
  const inVersion = { bar: await evaluate(`document.querySelector('.editor-version-button .version-name').textContent.trim()`), title: await lineOf('title'), second: await lineOf(second), status: await evaluate(`(c => c && !c.hidden ? c.textContent : '')(document.querySelector('.status-time'))`) };
  check(inVersion.bar === '5 min' && inVersion.title.number === '1' && !inVersion.title.off && inVersion.second.off && inVersion.second.shown && /^5 min: \d+:\d\d of 5:00/.test(inVersion.status), 'r304a A3: picking 5 min does not dim, number and time the version ' + JSON.stringify(inVersion));
  await openLine('title');
  await evaluate(`document.querySelector('.editor-version-button').click(); 1`); await sleep(400);
  await evaluate(`document.querySelector('.editor-version-menu [data-action="version-hide"]').click(); 1`); await sleep(700);
  check(!(await lineOf(second)).shown && (await lineOf('title')).shown, 'r304a A3: Hide left-out slides did not hide the left-out line');
  await evaluate(`window.__r304Opened = []; window.open = (url) => { window.__r304Opened.push(String(url)); return null; }; 1`);
  await openLine('title');
  await evaluate(`document.querySelector('.editor-bar [data-action="play"]').click(); 1`); await sleep(600);
  const opened = await evaluate(`window.__r304Opened.slice()`);
  check(opened.length === 1 && /#title\?route=v-5min$/.test(opened[0]), 'r304a A3: Play from here did not pass the version in the hash ' + JSON.stringify(opened));
  await key('k', 'KeyK', 75, 2); await sleep(500); await call('Input.insertText', { text: 'Work in a talk version' }); await sleep(600); await press('Enter'); check(await waitFor(`!!document.querySelector('.editor-version-menu')`, Math.max(3 * 600, 2000)),  'r304a A3: Ctrl+K "Work in a talk version" did not open the switcher'); await quiet(evaluate, 600);
  await press('Escape'); await sleep(300);

  // ---- A4: duplicate and add join versions (in 5 min, left-out slides hidden) ----
  const before = await evaluate(`document.querySelectorAll('.editor-slide-list > li[data-index]').length`);
  await evaluate(`${line('title')}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 80, clientY: 200 })); 1`); await sleep(500);
  await evaluate(`document.querySelector('.editor-menu:not([hidden]) [data-menu="duplicate-slide"]').click(); 1`); await sleep(1000);
  const copy = await evaluate(`(l => l ? { label: l.getAttribute('aria-label'), number: l.querySelector('.route-number')?.textContent || '', index: Number(l.dataset.index) } : null)(document.querySelector('.editor-slide-list > li.is-selected'))`);
  check(copy && copy.index === 1 && copy.number === '2' && /In versions: 5 min/.test(copy.label), 'r304a A4: the duplicate is not in 5 min right after its original ' + JSON.stringify(copy));
  await undo();
  check(await evaluate(`document.querySelectorAll('.editor-slide-list > li[data-index]').length`) === before, 'r304a A4: one undo did not take the duplicate away');
  await evaluate(`${line('title')}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 80, clientY: 200 })); 1`); await sleep(500);
  await evaluate(`document.querySelector('.editor-menu:not([hidden]) [data-menu="add-slide"]').click(); 1`); await sleep(1200);
  await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .editor-template-grid button[data-action="add-template"]:not([hidden])')?.click(); 1`); await sleep(1200);
  const added = await evaluate(`(l => l ? { label: l.getAttribute('aria-label'), number: l.querySelector('.route-number')?.textContent || '', count: document.querySelectorAll('.editor-slide-list > li[data-index]').length } : null)(document.querySelector('.editor-slide-list > li.is-selected'))`);
  check(added && added.count === before + 1 && added.number === '2' && /In versions: 5 min/.test(added.label), 'r304a A4: a new slide added while working in 5 min did not join it ' + JSON.stringify(added));
  await undo();
  check(await evaluate(`document.querySelectorAll('.editor-slide-list > li[data-index]').length`) === before, 'r304a A4: one undo did not take the new slide away');
  // the overview shows the marks of the version you work in
  await evaluate(`${line('title')}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 80, clientY: 200 })); 1`); await sleep(500);
  await evaluate(`document.querySelector('.editor-menu:not([hidden]) [data-menu="overview"]').click(); 1`); await sleep(1200);
  const overview = await evaluate(`({ marks: document.querySelectorAll('.editor-template-grid.is-overview .overview-route-marks').length, off: document.querySelectorAll('.editor-template-grid.is-overview > button.is-off-version').length })`);
  check(overview.marks >= 5 && overview.off >= 1, 'r304a A3: the overview has no version marks or dimmed tiles ' + JSON.stringify(overview));
  await press('Escape'); await sleep(500);
  // back to All slides: nothing dimmed, the status bar's time is the talk's again
  await evaluate(`document.querySelector('.editor-version-button').click(); 1`); await sleep(400);
  await evaluate(`document.querySelector('.editor-version-menu [data-value=""]').click(); 1`); await sleep(800);
  const all = { second: await lineOf(second), bar: await evaluate(`document.querySelector('.editor-version-button .version-name').textContent.trim()`), dirty: await evaluate(`document.querySelector('.editor-status')?.title || ''`) };
  check(all.bar === 'All slides' && !all.second.off && all.second.shown && !all.second.number, 'r304a A3: All slides did not bring the full list back ' + JSON.stringify(all));

  // ---- A5: closing the editor presents the version it works in; Settings › Talk version while editing moves the editor's version too ----
  if (!await startEditor(1600, 900, false)) { problems.push('r304a A5: the editor did not open again'); return; }
  const presented = () => evaluate(`({ off: document.querySelectorAll('.chapter-bar .is-off-route').length, route: new URLSearchParams(location.search).get('route') || '', editor: !!document.querySelector('.editor-canvas') && document.querySelector('.editor-canvas').getClientRects().length > 0 })`);
  const closeEditor = async () => { await evaluate(`document.querySelector('.editor-bar [data-action="close"]').click(); 1`); await sleep(800); await evaluate(`[...document.querySelectorAll('button')].find(b => b.getClientRects().length && /^Close/.test(b.textContent.trim()) && b.closest('.editor-ask, .ask-choice, [role=alertdialog]'))?.click(); 1`); await sleep(1000); };
  await evaluate(`document.querySelector('.editor-version-button').click(); 1`); await sleep(400);
  await evaluate(`document.querySelector('.editor-version-menu [data-value="v-5min"]').click(); 1`); await sleep(700);
  await closeEditor();
  const afterClose = await presented();
  check(!afterClose.editor && afterClose.off > 0 && afterClose.route === 'v-5min', 'r304a A5: E, 5 min, close did not present 5 min ' + JSON.stringify(afterClose));
  await evaluate(`document.body.focus(); 1`); await press('e');
  if (await waitFor(`!!document.querySelector('.editor-canvas') && document.querySelector('.editor-canvas').getClientRects().length > 0`, 20000)) {
    await sleep(1000);
    await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(400);
    await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /^Settings/.test(e.textContent.trim()))?.click(); 1`); await sleep(1000);
    const changed = await evaluate(`(s => { if (!s) return false; s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })(document.getElementById('routeSelect'))`); await sleep(600);
    const switcher = await evaluate(`document.querySelector('.editor-version-button .version-name').textContent.trim()`);
    check(changed && switcher === 'All slides', 'r304a A5: Settings › Talk version All slides while editing did not move the editor\'s switcher ' + JSON.stringify({ changed, switcher }));
    await press('Escape'); await sleep(600);
    await closeEditor();
    const settingsClose = await presented();
    check(!settingsClose.editor && settingsClose.off === 0 && settingsClose.route === '', 'r304a A5: closing after Settings › All slides went back to the editor\'s old version ' + JSON.stringify(settingsClose));
  } else problems.push('r304a A5: E did not open the editor again');

  // the slide strip of an upright tablet carries the marks too
  if (!await startEditor(820, 1180, true)) { problems.push('r304a: the editor did not open on a tablet'); return; }
  const strip = await evaluate(`({ items: document.querySelectorAll('.editor-filmstrip .film-item').length, marks: document.querySelectorAll('.editor-filmstrip .film-route-marks').length, label: [...document.querySelectorAll('.editor-filmstrip .film-hit')].map(b => b.getAttribute('aria-label'))[0] || '' })`);
  await evaluate(`document.querySelector('.editor-bar [data-action="touch-panel"]')?.click(); 1`); await sleep(800); await slideTab();
  const touchPills = await pills();
  check(touchPills.length === 1 && touchPills[0].height >= 44, 'r304a A1: the version pill is under 44 px on a touch screen ' + JSON.stringify(touchPills));
  check(!strip.items || (strip.marks >= 5 && /In versions: 5 min/.test(strip.label)), 'r304a A2: the tablet\'s slide strip has no version marks ' + JSON.stringify(strip));
}
