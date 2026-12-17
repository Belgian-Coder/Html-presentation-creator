// ui_flows part r291a (round 291, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r291a node tests/ui_flows.mjs).
//   A1 Enter on a presenter button keeps the keyboard on it (only a mouse press drops the focus).
//   A2 Esc from Find an action, opened from a menu, returns to that menu's button.
//   A3 Settings > Quick at 1024x768 has no empty band over the tiles (the inert chip row takes no room).
//   A4 Help > Welcome screen and Help > What's new give the keyboard back to the Help button.
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r291a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page, startEditor }) {
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const open = async (w, h) => {
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await leavePage(url);
    if (!await waitFor(started, 60000)) { problems.push('r291a: the page did not start at ' + w + 'x' + h); return false; }
    await sleep(1500); await evaluate(`document.body.focus(); 1`);
    return true;
  };

  // ---- A1 the presenter buttons keep the keyboard on Enter ----
  if (await open(1366, 768)) {
    await press('p'); await sleep(1800);
    const selectors = ['.presenter-black', '.presenter-white', '.presenter-pen', '.presenter-spotlight', '.presenter-hold', '.presenter-pause', '.presenter-nav-next', '.presenter-nav-back'];
    let tried = 0;
    for (const selector of selectors) {
      const usable = await evaluate(`(b => { if (!b || !b.getClientRects().length || b.disabled) return false; b.focus(); return document.activeElement === b; })(document.querySelector(${JSON.stringify(selector)}))`);
      if (!usable) continue;
      tried++;
      await press('Enter'); await sleep(350);
      check(await evaluate(`!!document.activeElement && document.activeElement.matches(${JSON.stringify(selector)})`), 'r291a A1: Enter on ' + selector + ' dropped the keyboard focus: ' + await evaluate(`document.activeElement ? document.activeElement.tagName + '.' + document.activeElement.className : 'none'`));
    }
    check(tried >= 4, 'r291a A1: only ' + tried + ' presenter buttons could be tried');
  }

  // ---- A3 Quick at 1024x768 ----
  if (await open(1024, 768)) {
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    const band = JSON.parse(await evaluate(`JSON.stringify((() => { const now = document.getElementById('settingsNow'), tiles = document.getElementById('quickTiles'); return { band: now.getClientRects().length ? Math.round(now.getBoundingClientRect().height) : 0, tiles: !!tiles && tiles.getClientRects().length > 0 }; })())`));
    check(band.tiles && band.band === 0, 'r291a A3: Settings > Quick keeps an empty band over the tiles: ' + JSON.stringify(band));
  }

  // ---- A2 + A4 in the editor ----
  if (!await startEditor(1366, 768, false)) { problems.push('r291a: the editor did not open'); return; }
  const fromMenu = async (menu, command) => {
    await evaluate(`document.activeElement && document.activeElement.blur(); document.querySelector('.editor-menubar [data-menu-id="${menu}"]').click(); 1`); await sleep(500);
    await evaluate(`document.querySelector('.editor-menubar-menu [data-command="${command}"]').click(); 1`); await sleep(1200);
  };
  const onButton = menu => evaluate(`document.activeElement === document.querySelector('.editor-menubar [data-menu-id="${menu}"]')`);
  await fromMenu('edit', 'find');
  check(await evaluate(`!!document.querySelector('.editor-palette')`), 'r291a A2: Find an action did not open from the Edit menu');
  await press('Escape'); await sleep(500);
  check(await onButton('edit'), 'r291a A2: Esc from Find an action did not return to the Edit button: ' + await evaluate(`document.activeElement ? document.activeElement.tagName + '.' + document.activeElement.className : 'none'`));
  await fromMenu('help', 'whats-new');
  await press('Escape'); await sleep(500);
  check(await onButton('help'), 'r291a A4: Esc from What\'s new did not return to the Help button: ' + await evaluate(`document.activeElement ? document.activeElement.tagName + '.' + document.activeElement.className : 'none'`));
  await fromMenu('help', 'welcome');
  await press('Escape'); await sleep(700);
  check(await onButton('help'), 'r291a A4: Esc from the Welcome screen did not return to the Help button: ' + await evaluate(`document.activeElement ? document.activeElement.tagName + '.' + document.activeElement.className : 'none'`));
}
