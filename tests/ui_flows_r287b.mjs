// ui_flows part r287b (round 287, fixer B, the editor's Simple menus): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r287b node tests/ui_flows.mjs).
//   S1 a new browser on a blank deck gets the Simple menus: 35 to 50 top-level items, no Layers or Code tab.  S2 View › Show all menus shows every row and the tabs.
//   S3 Ctrl+K in Simple finds a command of the full menus, marked All menus.  S4 a deck with talk versions shows Talk versions in Simple.
//   S5 a tip never shows as a toast while a window (the AI assistant) is open; it waits for a later selection.

/** The part, with the helpers of ui_flows.mjs. */
export async function r287b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const mode = () => evaluate(`localStorage.getItem('presentation-editor.mode')`);
  /** The top-level items of every menu of the bar (commands and submenu heads, not the rows inside a submenu), opened one by one. */
  const countItems = async () => {
    const ids = await evaluate(`[...document.querySelectorAll('.editor-menubar [data-menu-id]')].map(b => b.dataset.menuId)`);
    const counts = {};
    for (const id of ids) {
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="${id}"]').click(); 1`); await sleep(250);
      counts[id] = await evaluate(`(m => m ? m.querySelectorAll('[data-command]:not(.menu-sub-rows [data-command], [data-more]), .menu-sub-head').length : -1)(document.querySelector('.editor-menubar-menu'))`);
      await key('Escape', 'Escape', 27);
    }
    return counts;
  };
  const sum = counts => Object.values(counts).reduce((a, b) => a + b, 0);
  const tabs = () => evaluate(`[...document.querySelectorAll('.editor-tabs [data-tab]')].filter(t => !t.hidden && t.getClientRects().length).map(t => t.dataset.tab).join()`);
  const command = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(900); };

  // ---- S1: a new browser, a blank deck: the Simple menus ----
  if (!await startEditor(1366, 800, false, page, '', '', false, null)) { problems.push('r287b: the editor did not open as a new browser'); return; }
  check(await mode() === 'simple', 'r287b S1: a new browser did not start with the Simple menus: ' + await mode());
  await command('New presentation');
  await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .starter-tile.is-blank')?.click(); 1`); await sleep(500);
  await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .new-here')?.click(); 1`); await sleep(1500);
  const blank = await evaluate(`!document.querySelector('.editor-dialog:not([hidden])') && document.querySelectorAll('.editor-slide-list > li').length === 1`);
  check(blank, 'r287b S1: New presentation did not make a blank deck');
  const simple = await countItems(), simpleCount = sum(simple);
  check(simpleCount >= 35 && simpleCount <= 55, 'r287b S1 (round 293: 55, Design ideas and Use with an AI assistant joined; the More… rows are not counted): the Simple menus of a blank deck do not hold 35 to 55 top-level items: ' + simpleCount + ' ' + JSON.stringify(simple));
  const simpleTabs = await tabs();
  check(!/layers|code/.test(simpleTabs) && /element/.test(simpleTabs), 'r287b S1: the Simple menus show the Layers or Code tab: ' + simpleTabs);

  // ---- S3: Ctrl+K finds a command of the full menus, with the All menus chip ----
  await evaluate(`document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300);
  await call('Input.insertText', { text: 'operator window' }); await sleep(700);
  const found = await evaluate(`(r => r && { label: r.querySelector('.palette-label').textContent, chip: (r.querySelector('.palette-chip') || {}).textContent || '' })([...document.querySelectorAll('.palette-row')].find(r => /operator/i.test(r.textContent)))`);
  check(found && found.chip === 'All menus', 'r287b S3: Ctrl+K in Simple does not find the Operator window with the All menus chip: ' + JSON.stringify(found));
  await key('Escape', 'Escape', 27);

  // ---- S6 (round 287 final): Import in the Simple File menu; empty Ctrl+K lists Simple rows before All menus rows; "carousel" opens its Share card ----
  await evaluate(`document.querySelector('.editor-menubar [data-menu-id="file"]').click(); 1`); await sleep(300);
  const fileRows = await evaluate(`(m => m ? { heads: [...m.querySelectorAll('.menu-sub-head')].map(h => h.textContent.trim()), versions: !!m.querySelector('[data-command="versions"]'), office: !!m.querySelector('[data-command="import-office"]'), outline: !!m.querySelector('[data-command="outline-slides"]') } : null)(document.querySelector('.editor-menubar-menu'))`);
  check(fileRows && fileRows.heads.some(text => /^Import/.test(text)) && fileRows.versions && fileRows.office && fileRows.outline, 'r287b S6: the Simple File menu has no Import (PowerPoint, outline) or Earlier versions: ' + JSON.stringify(fileRows));
  await key('Escape', 'Escape', 27);
  await evaluate(`document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(500);
  const chips = await evaluate(`[...document.querySelectorAll('.palette-row')].slice(0, 60).map(r => (r.querySelector('.palette-chip') ? 1 : 0))`);
  const lastPlain = chips.lastIndexOf(0), firstChip = chips.indexOf(1);
  check(chips.length > 10 && (firstChip < 0 || chips.slice(0, 12).every(flag => flag === 0)), 'r287b S6: empty Ctrl+K in Simple shows All menus chips among its first rows: ' + chips.join(''));
  await key('Escape', 'Escape', 27);
  await command('carousel');
  const card = await evaluate(`(c => c ? c.dataset.card + ':' + [...c.querySelectorAll('[data-choice][aria-pressed="true"]')].map(b => b.textContent.trim()).join() : '')(document.querySelector('.share-card.is-shown-me'))`);
  check(/carousel/i.test(card), 'r287b S6: Ctrl+K "carousel" did not open Share and export at the carousel card: ' + card);
  await key('Escape', 'Escape', 27); await sleep(300);

  // ---- S2: View › Show all menus ----
  await evaluate(`document.querySelector('.editor-menubar [data-menu-id="view"]').click(); 1`); await sleep(300);
  const row = await evaluate(`(r => r && { role: r.getAttribute('role'), checked: r.getAttribute('aria-checked') })(document.querySelector('.editor-menubar-menu [data-command="menu-mode"]'))`);
  check(row && row.role === 'menuitemcheckbox' && row.checked === 'false', 'r287b S2: View has no unticked Show all menus row: ' + JSON.stringify(row));
  await evaluate(`document.querySelector('.editor-menubar-menu [data-command="menu-mode"]')?.click(); 1`); await sleep(500);
  await key('Escape', 'Escape', 27);
  const full = await countItems(), fullCount = sum(full);
  check(await mode() === 'full' && fullCount > 100 && /layers/.test(await tabs()) && /code/.test(await tabs()), 'r287b S2: Show all menus did not show every row and tab: ' + JSON.stringify({ mode: await mode(), fullCount, tabs: await tabs() }));
  await evaluate(`document.querySelector('.editor-menubar [data-menu-id="view"]').click(); 1`); await sleep(300);
  await evaluate(`document.querySelector('.editor-menubar-menu [data-command="menu-mode"]')?.click(); 1`); await sleep(500);
  await key('Escape', 'Escape', 27);
  check(await mode() === 'simple' && sum(await countItems()) === simpleCount, 'r287b S2: unticking Show all menus did not bring the Simple menus back');

  // ---- S4: the example deck (talk versions): Talk versions shows in Simple; S5: no tip toast while the AI assistant is open ----
  if (!await startEditor(1366, 800, false, page, '', '', false, null)) { problems.push('r287b: the editor did not open on the example deck'); return; }
  await evaluate(`document.querySelector('.editor-menubar [data-menu-id="slide"]').click(); 1`); await sleep(300);
  const talk = await evaluate(`({ versions: !!document.querySelector('.editor-menubar-menu [data-command="talk-versions"]'), fullOnly: !!document.querySelector('.editor-menubar-menu [data-command="reset-layout"]') })`);
  check(await mode() === 'simple' && talk.versions && !talk.fullOnly, 'r287b S4: the Simple Slide menu of a deck with talk versions does not show Talk versions (or shows every row) ' + JSON.stringify(talk));
  await key('Escape', 'Escape', 27);
  if (!await openPanel()) { problems.push('r287b S5: the AI assistant did not open'); return; }
  const heading = 'section.scene h1, section.scene h2';
  const clickOn = async selector => {
    const at = await evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(document.querySelector('.editor-stage ' + ${JSON.stringify(selector)}.split(', ').join(', .editor-stage ')))`);
    if (!at) return false;
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
    await sleep(700); return true;
  };
  await evaluate(`localStorage.removeItem('presentation-editor.tips-seen'); 1`);
  check(await clickOn(heading), 'r287b S5: no heading on the first slide to select');
  const during = await evaluate(`({ line: !!document.querySelector('.editor-tip-line'), seen: localStorage.getItem('presentation-editor.tips-seen') || '' })`);
  check(!during.line && !/tipText/.test(during.seen), 'r287b S5: a tip showed while the AI assistant was open: ' + JSON.stringify(during));
  await evaluate(`document.querySelector('.editor-assistant [data-ai="close"]')?.click(); 1`); await sleep(600);
  await clickOn('section.scene p, ' + heading);
  const after = await evaluate(`(l => ({ line: l ? l.textContent.trim() : '', toasts: [...document.querySelectorAll('.toast')].map(t => t.textContent.trim()), seen: localStorage.getItem('presentation-editor.tips-seen') || '' }))(document.querySelector('.editor-tip-line'))`);
  check(/tipText/.test(after.seen) && (after.line || after.toasts.length) && !(after.line && after.toasts.some(text => text.includes(after.line.slice(0, 30)))), 'r287b S5: the tip did not show once the AI assistant closed, or showed as a toast and in the panel: ' + JSON.stringify(after));
}
