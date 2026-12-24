// ui_flows part r291a (round 291, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r291a node tests/ui_flows.mjs).
//   A1 Enter on a presenter button keeps the keyboard on it (only a mouse press drops the focus).
//   A2 Esc from Find an action, opened from a menu, returns to that menu's button.
//   A3 Settings > Quick at 1024x768 has no empty band over the tiles (the inert chip row takes no room).
//   A4 Help > Welcome screen and Help > What's new give the keyboard back to the Help button.
//   G4 the Settings page list stays put when you leave Quick.   G5 an action from Find an action opened from a menu goes back to the text.   G6 a Welcome tile goes on from the slide area.
import { opened } from './helpers.mjs';
import { quiet, presenterReady } from './quiet.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r291a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page, startEditor }) {
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const open = opened(problems, 'ui_r291a open', async (w, h) => {
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await leavePage(url);
    if (!await waitFor(started, 60000)) { problems.push('r291a: the page did not start at ' + w + 'x' + h); return false; }
    await sleep(1500); await evaluate(`document.body.focus(); 1`);
    return true;
  });

  // ---- A1 the presenter buttons keep the keyboard on Enter ----
  if (await open(1366, 768)) {
    await press('p'); await presenterReady(evaluate);
    const selectors = ['.presenter-black', '.presenter-white', '.presenter-pen', '.presenter-spotlight', '.presenter-hold', '.presenter-pause', '.presenter-nav-next', '.presenter-nav-back'];
    let tried = 0;
    for (const selector of selectors) {
      const usable = await evaluate(`(b => { if (!b || !b.getClientRects().length || b.disabled) return false; b.focus(); return document.activeElement === b; })(document.querySelector(${JSON.stringify(selector)}))`);
      if (!usable) continue;
      tried++;
      await press('Enter'); check(await waitFor(`!!document.activeElement && document.activeElement.matches(${JSON.stringify(selector)})`, Math.max(3 * 350, 2000)),  'r291a A1: Enter on ' + selector + ' dropped the keyboard focus: ' + await evaluate(`document.activeElement ? document.activeElement.tagName + '.' + document.activeElement.className : 'none'`)); await quiet(evaluate, 350);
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
  const focusName = `document.activeElement ? document.activeElement.tagName + '.' + document.activeElement.className : 'none'`;

  // ---- G6: a choice on the Welcome screen (a tile) goes on from the slide area, never from the Help button ----
  await fromMenu('help', 'welcome');
  if (await waitFor(`!!document.querySelector('.editor-welcome .welcome-tile[data-welcome="continue"]')`, 5000)) {
    await evaluate(`document.querySelector('.editor-welcome .welcome-tile[data-welcome="continue"]').click(); 1`); await sleep(900);
    const afterTile = await evaluate(focusName);
    check(!await onButton('help'), 'r291a G6: choosing a Welcome tile gave the keyboard to the Help button: ' + afterTile);
    await press('Escape'); await sleep(600);
    check(!await onButton('help'), 'r291a G6: closing the coach mark after a Welcome tile gave the keyboard to the Help button: ' + await evaluate(focusName));
  } else problems.push('r291a G6: the Welcome screen did not open from Help');

  // ---- G5: an action run from Find an action opened from a menu puts the keyboard back in the text it works on ----
  const spot = await evaluate(`(t => { if (!t) return null; const b = t.getBoundingClientRect(); return [Math.round(b.left + Math.min(20, b.width / 2)), Math.round(b.top + b.height / 2)]; })(document.querySelector('.editor-canvas section.scene [contenteditable="true"]'))`);
  for (let n = 0; spot && n < 2; n++) {   // (a real click selects the text in the editor, a second one puts the caret in it)
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: spot[0], y: spot[1], button: 'left', clickCount: 1 });
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: spot[0], y: spot[1], button: 'left', clickCount: 1 });
    await sleep(500);
  }
  const placed = await evaluate(`(t => { if (!t) return false; t.focus(); const r = document.createRange(); r.selectNodeContents(t); getSelection().removeAllRanges(); getSelection().addRange(r); return document.activeElement === t; })(document.querySelector('.editor-canvas section.scene [contenteditable="true"]'))`);
  if (!placed) problems.push('r291a G5: no text in the slide took the caret');
  else {
    const mouseOn = async selector => {   // (a real press, as a person opens the menu: the page's own pointer handling runs)
      const at = await evaluate(`(b => { if (!b) return null; const r = b.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; })(document.querySelector(${JSON.stringify(selector)}))`);
      if (!at) return false;
      await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at[0], y: at[1] });
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: at[0], y: at[1], button: 'left', clickCount: 1 });
      await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at[0], y: at[1], button: 'left', clickCount: 1 });
      await sleep(500);
      return true;
    };
    await mouseOn('.editor-menubar [data-menu-id="edit"]');
    await mouseOn('.editor-menubar-menu [data-command="find"]');
    if (await waitFor(`!!document.querySelector('.editor-palette .palette-input')`, 5000)) {
      await evaluate(`(i => { i.focus(); i.value = 'Zoom in'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-palette .palette-input')); 1`); await sleep(500);
      await press('Enter'); await sleep(900);
      const after = await evaluate(`(a => ({ name: a ? a.tagName + '.' + a.className : 'none', inText: !!a && !!a.closest && !!a.closest('.editor-canvas') && a.isContentEditable, palette: !!document.querySelector('.editor-palette'), rows: [...document.querySelectorAll('.editor-palette .palette-row')].slice(0, 3).map(r => r.textContent.slice(0, 40)), said: [...document.querySelectorAll('.toast')].map(t => t.textContent.slice(0, 80)) }))(document.activeElement)`);
      check(after.inText && !after.palette && !await onButton('edit'), 'r291a G5: an action from Find an action (opened from the Edit menu) did not give the keyboard back to the text: ' + JSON.stringify(after));
    } else problems.push('r291a G5: Find an action did not open from the Edit menu');
  }

  // ---- G4: the Settings page list stays where it is when you leave Quick (the chips sit over the page only) ----
  for (const [w, h] of [[1366, 768], [1024, 768], [800, 720]]) {
    if (!await open(w, h)) continue;
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    const navTop = `Math.round(document.getElementById('settingsNav').getBoundingClientRect().top)`;
    const quick = await evaluate(`({ nav: ${navTop}, band: (n => n.getClientRects().length ? Math.round(n.getBoundingClientRect().height) : 0)(document.getElementById('settingsNow')), page: document.querySelector('#settingsNav [aria-selected="true"], #settingsNav .is-current')?.dataset.page })`);
    await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(600);
    const look = await evaluate(`({ nav: ${navTop}, chips: document.querySelectorAll('#settingsNow .settings-chip').length, band: (n => n.getClientRects().length ? Math.round(n.getBoundingClientRect().height) : 0)(document.getElementById('settingsNow')) })`);
    await evaluate(`document.querySelector('#settingsNav button[data-page="quick"]').click(); 1`); await sleep(600);
    const back = await evaluate(`({ nav: ${navTop} })`);
    check(quick.band === 0 && quick.nav === look.nav && back.nav === quick.nav, 'r291a G4: the Settings page list moves when you leave Quick at ' + w + 'x' + h + ': ' + JSON.stringify({ quick, look, back }));
    await press('Escape'); await sleep(400);
  }
}
