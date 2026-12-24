// ui_flows parts final227, editor227, settings228, editor228, editor229, presenter228, slides229, presenter229, final229 (rounds 227 to 229): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=final227 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { opened } from './helpers.mjs';
import { quiet, presenterReady } from './quiet.mjs';
import { pathToFileURL } from 'node:url';
import { openDeck, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part final227. */
export async function final227(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, check } = ctx;
    // ---- round 227 final: the pace tick and the chapter fill agree with the pace words (a talk 4 minutes in on the first slide of chapter 2 is behind: the tick is past the fill),
    //      Coming up fills the strip at large sizes (no wide empty band, nothing past the right edge, captions inside) and Hold moves nothing
    const presenterAt = opened(problems, 'ui_r227_229 presenterAt', async (width, height) => {
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await evaluate(`Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
      return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
    });
    if (!await presenterAt(1920, 1080)) { problems.push('final 227: the presenter view did not open'); return; }
    await evaluate(`window.__off = 0; const real = Date.now.bind(Date); Date.now = () => real() + window.__off; document.querySelector('.presenter-pause').click(); 1`); await sleep(400);
    for (let i = 0; i < 6; i++) { await press('ArrowRight'); await sleep(250); }
    await evaluate(`window.__off += 240000; 1`); await sleep(2500, true);
    const pace = await evaluate(`(bar => { const segments = [...bar.children].map(s => [parseFloat(s.style.getPropertyValue('--fill')) || 0, parseFloat(s.style.getPropertyValue('--weight')) || 0]); const total = segments.reduce((sum, s) => sum + s[1], 0); return { tick: parseFloat(bar.style.getPropertyValue('--tick')) || 0, fill: segments.reduce((sum, s) => sum + s[0] * s[1], 0) / total, words: document.querySelector('.presenter-pace')?.textContent || '' }; })(document.querySelector('.presenter-time-bar'))`);
    check(pace.tick - pace.fill > 0.08, 'final 227: four minutes on one slide after six quick ones, the pace tick is only ' + Math.round((pace.tick - pace.fill) * 100) + ' percent of the bar past the fill (' + JSON.stringify(pace) + ')');
    for (const [width, height] of [[1920, 1080], [1920, 1200], [2560, 1440]]) {
      if (!await presenterAt(width, height)) { problems.push(`final 227: the presenter view did not open at ${width}x${height}`); continue; }
      await sleep(800);
      const up = await evaluate(`(() => { const u = document.querySelector('.presenter-upnext'), ub = u.getBoundingClientRect(), tiles = [...u.querySelectorAll('.presenter-upnext-tile')].filter(t => t.getClientRects().length); let bottom = 0, right = 0; tiles.forEach(t => { const r = t.getBoundingClientRect(); bottom = Math.max(bottom, r.bottom); right = Math.max(right, r.right); }); return { n: tiles.length, band: Math.round(ub.bottom - bottom), spare: Math.round(ub.right - right), over: u.scrollHeight - u.clientHeight }; })()`);
      check(up.n >= 3 && up.band >= 0 && up.band <= 40 && up.spare <= 12 && up.over <= 0, `final 227: Coming up at ${width}x${height} leaves a band of ${up.band} px, ${up.spare} px at the right, or runs ${up.over} px past its box: ` + JSON.stringify(up));
      const rects = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.scene')) && !e.closest('.presenter-setup-slot, .presenter-states, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-pace, .presenter-time-bar, .presenter-elapsed, .presenter-live-frame')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`);   // (the live frame floats over the slide: the presenter part checks it)
      const before = JSON.parse(await rects());
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(1000);
      const after = JSON.parse(await rects());
      const changed = before.filter(line => !after.includes(line)).map(line => 'GONE ' + line).concat(after.filter(line => !before.includes(line)).map(line => 'NEW ' + line));
      check(before.length === after.length && before.every((line, i) => line === after[i]), `final 227: Hold moved or resized something at ${width}x${height}: ` + changed.slice(0, 4).join(' | '));
    }
}

/** The part editor227. */
export async function editor227(ctx) {
  const { page, call, evaluate, waitFor, problems, viewport, press, mouse, click, check } = ctx;
    // ---- round 227 editor polish: at 1366x768 the slide keeps 70 percent of the width (the slide list folds to its tab), the bar button is not a second "Insert",
    //      the selection bar never lies on what is selected, Share and export has one picture per card and one option style, the AI menu says "needs internet" once,
    //      a slide list name may take two lines, and the form view a phone chose goes back to the slide when the window grows to desktop size
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    const { result: { identifier: aiStub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: `window.Summarizer = { availability: async () => 'downloadable', create: async () => ({ summarize: async t => t }) }; window.Rewriter = window.Summarizer;` });
    let stubOn = true;
    try {
    const openEditor = opened(problems, 'ui_r227_229 openEditor', async () => {
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
      if (!await openDeck({ call, waitFor }, page)) return false;
      await sleep(1000); await evaluate(`document.body.focus(); 1`); await press('e');
      if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);
      if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) return false;
      await sleep(1500); if (await evaluate(`!!document.querySelector('.welcome-tile')`)) { await press('Escape'); await sleep(600); }
      return true;
    });
    if (!await openEditor()) { problems.push('editor 227: the editor did not open'); return; }
    const share = await evaluate(`document.querySelector('.editor-canvas').getBoundingClientRect().width / innerWidth`);
    check(share >= 0.68, `editor 227: at 1366x768 the slide area takes ${Math.round(share * 100)} percent of the width (68 or more expected: a thin slide list and a 300 px panel since round 253)`);
    check(await evaluate(`(b => !!b && b.textContent.trim() === 'Insert')(document.querySelector('.editor-bar [data-action="insert-menu"]'))`), 'editor 227: the bar button is not named Insert, as the menu is (round 254, E11: one wording, never "Add" beside "Insert")');
    // the selection bar never lies on the box it belongs to
    await evaluate(`document.querySelector('.editor-stage')?.scrollIntoView(); 1`);
    const targets = await evaluate(`[...document.querySelectorAll('.editor-stage .scene *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 80 && r.height > 30 && r.top > 60 && r.bottom < innerHeight - 60 && e.children.length && e.getClientRects().length; }).slice(0, 8).map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + 8]; })`);
    let measured = 0;
    for (const [x, y] of targets) {
      await mouse('mouseMoved', x, y, { button: 'none' }); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); await sleep(450);
      const over = await evaluate(`(() => { const b = document.querySelector('.editor-quickbar:not([hidden])'), s = document.querySelector('.editor-stage .editor-selection:not([hidden])'); if (!b || !s) return -1; const q = b.getBoundingClientRect(), o = s.getBoundingClientRect(); return Math.max(0, Math.min(q.right, o.right) - Math.max(q.left, o.left)) * Math.max(0, Math.min(q.bottom, o.bottom) - Math.max(q.top, o.top)); })()`);
      if (over >= 0) measured++;
      check(over <= 0, `editor 227: the selection bar lies on the selected element (${Math.round(over)} px2)`);
    }
    check(measured > 0, 'editor 227: no click on the slide gave a selection bar to measure');
    await press('Escape');
    // the AI menu: no same star (or globe badge) repeated on every row, one note line on top (round 255: each row may carry its OWN icon, all different)
    await evaluate(`document.querySelector('[data-menu-id="ai"]')?.click(); 1`); await sleep(500);
    const ai = await evaluate(`(() => { const m = document.querySelector('.editor-menubar-menu'); if (!m) return null; const ics = [...m.querySelectorAll('[data-command] > .ic')].map(i => i.innerHTML); return { rows: m.querySelectorAll('[data-command]').length, icons: ics.length, distinct: new Set(ics).size, globes: m.querySelectorAll('.net-badge').length, notes: m.querySelectorAll('.editor-menu-note.is-top').length }; })()`);
    if (!ai) problems.push('editor 227: the AI menu did not open with an on-device AI API'); else check(ai.rows > 5 && (ai.icons === 0 || ai.icons === ai.rows) && ai.distinct === ai.icons && ai.globes === 0 && ai.notes === 1, 'editor 227: the AI menu repeats one star or globe on its rows, or has no single note: ' + JSON.stringify(ai));
    await press('Escape');
    // Share and export: one picture per card, one option style
    await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(400);
    await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent))?.click(); 1`); await sleep(900);
    await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); 1`); await sleep(300);   // (round 287: More formats… opens first)
    const cards = await evaluate(`(() => { const all = [...document.querySelectorAll('.share-cards > .share-card')]; const choices = [...document.querySelectorAll('.share-cards .share-choices')]; return { count: all.length, icons: all.filter(c => c.querySelector('.share-head > .share-ic') && getComputedStyle(c.querySelector('.share-head > .share-ic')).display !== 'none').length, outlined: choices.filter(c => parseFloat(getComputedStyle(c).borderTopWidth) > 0).length, choices: choices.length }; })()`);
    check(cards.count > 3 && cards.icons === 0 && cards.outlined === 0, 'editor 227: Share and export cards have two icons or more than one option style: ' + JSON.stringify(cards));
    await press('Escape'); await sleep(400);
    // a slide list name takes two lines and its tooltip is the whole name
    await viewport(1700, 900); await sleep(700);   // (round 253: below 1600 px the pinned list is thin, without names)
    const names = await evaluate(`[...document.querySelectorAll('.editor-slide-list .editor-slide-title')].map(e => [e.title, getComputedStyle(e).whiteSpace, e.textContent]).filter(t => t[0] !== t[2])`);
    check(!names.length, 'editor 227: a slide list name has no tooltip with the whole name');
    check(await evaluate(`getComputedStyle(document.querySelector('.editor-slide-list .editor-slide-title')).whiteSpace === 'normal'`), 'editor 227: a slide list name is still cut to one line');
    await viewport(1366, 768); await sleep(500);
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: aiStub }); stubOn = false;
    // the form view chosen on a phone: back to the slide when the window grows to desktop size
    await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (!await openEditor()) { problems.push('editor 227: the editor did not open on a phone'); return; }
    if (!await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`)) await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`);
    check(await waitFor(`document.querySelector('.editor').classList.contains('is-form-view')`, Math.max(3 * 500, 2000)),  'editor 227: the form view did not open on a phone'); await quiet(evaluate, 500);
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await sleep(900);
    check(!await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`), 'editor 227: the form view stays after the window grew to desktop size');
    // picked by hand on a desktop window: it stays
    await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`); await sleep(500);
    await viewport(1500, 800); await sleep(700);
    check(await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`), 'editor 227: the form view picked by hand on a desktop window went away at a resize');
    await viewport(1366, 768);
    // no jump of the slide list at 1440 and 1536 px: the slide keeps its room there too
    for (const [width, height] of [[1440, 900], [1536, 864]]) {
      await viewport(width, height); await sleep(900);
      const room = await evaluate(`document.querySelector('.editor-canvas').getBoundingClientRect().width / innerWidth`);
      check(room >= 0.68, `editor 227: at ${width}x${height} the slide area takes ${Math.round(room * 100)} percent of the width (68 or more expected)`);
    }
    // the tab of a folded list (below 1100 px since round 253) says whether it is open and the keyboard goes into the list
    await viewport(1050, 768); check(await waitFor(`document.querySelector('.editor-edge-tab.is-left').getAttribute('aria-expanded') === 'false'`, Math.max(3 * 700, 2000)),  'editor 227: the folded slide list tab has no aria-expanded false'); await quiet(evaluate, 700);
    await evaluate(`document.querySelector('.editor-edge-tab.is-left').click(); 1`); await sleep(700);
    check(await evaluate(`document.querySelector('.editor-edge-tab.is-left').getAttribute('aria-expanded') === 'true' && document.activeElement.matches('.editor-slide-list > li')`), 'editor 227: opening the slide list from its tab does not say expanded or move the keyboard into the list');
    // pinning the panel narrow stores only that side: a wide window still shows the list
    await evaluate(`document.querySelector('.editor [data-action="pin-right"]').click(); 1`); await sleep(500);
    check(await evaluate(`!('left' in JSON.parse(localStorage.getItem('presentation-editor.layout') || '{}'))`), 'editor 227: pinning the panel at 1050 also stored the slide list as unpinned');
    await viewport(1920, 1080); await sleep(900);
    check(await evaluate(`!document.querySelector('.editor').classList.contains('left-unpinned')`), 'editor 227: at 1920 the slide list is folded after the panel was pinned at 1050');
    // a tablet held upright: the form view picked by hand stays when it turns to landscape
    await call('Emulation.setDeviceMetricsOverride', { width: 768, height: 1024, deviceScaleFactor: 1, mobile: true });
    await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (!await openEditor()) { problems.push('editor 227: the editor did not open on a tablet'); return; }
    if (!await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`)) await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`);
    await sleep(500);
    await call('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: true }); await sleep(900);
    check(await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`), 'editor 227: a form view picked by hand on an upright tablet went away when it turned to landscape');
    } finally {   // (a failed or early-ending check leaves no stub, no touch emulation and no phone size behind)
      if (stubOn) await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: aiStub }).catch(() => {});
      await call('Emulation.setTouchEmulationEnabled', { enabled: false }).catch(() => {});
      await viewport(1366, 768).catch(() => {});
    }
}

/** The part settings228. */
export async function settings228(ctx) {
  const { page, evaluate, problems, viewport, check, freshPage } = ctx;
    // ---- round 228 settings: every colour swatch and every Connect row button has an accessible name; a status chip says where it goes; a page change drops the Undo message
    await viewport(1366, 768);
    if (!await freshPage()) { problems.push('settings 228: the page did not load'); return; }
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(800);
    const swatches = await evaluate(`[...document.querySelectorAll('.swatch-chip')].map(b => (b.getAttribute('aria-label') || '').trim())`);
    check(swatches.length >= 8 && swatches.every(name => name.length > 1), 'settings 228: a colour swatch has no accessible name: ' + JSON.stringify(swatches));
    const chipTitles = await evaluate(`[...document.querySelectorAll('#settingsNow .settings-chip')].map(b => b.title)`);
    check(chipTitles.every(title => /\S/.test(title)), 'settings 228: a status chip has no tooltip saying where it goes');
    await evaluate(`document.getElementById('btnConnect') && document.getElementById('btnConnect').click(); 1`); await sleep(900);
    const hub = await evaluate(`(() => { const d = document.querySelector('.connect-hub'); if (!d) return null; return [...d.querySelectorAll('[data-connect-run]')].map(b => { const ids = (b.getAttribute('aria-labelledby') || '').split(' ').filter(Boolean); return ids.map(id => (document.getElementById(id) || {}).textContent || '').join(' ').trim(); }); })()`);
    if (!hub) problems.push('settings 228: the Connect window did not open from Settings');
    else check(hub.length >= 5 && hub.every(name => name.split(' ').length >= 2), 'settings 228: a Connect row button is named only by its verb: ' + JSON.stringify(hub));
}

/** The part editor228. */
export async function editor228(ctx) {
  const { page, call, evaluate, waitFor, problems, viewport, press, check } = ctx;
    // ---- round 228 editor: the start screen never stays under the palette, the status bar keeps its height in the form view, and an Undo message raised in an open window leaves its title free
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('editor 228: the presentation did not open'); return; }
    await sleep(1000); await evaluate(`document.body.focus(); 1`); await press('e');
    if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child'))`);
    if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) { problems.push('editor 228: the editor did not open'); return; }
    await sleep(1500);
    if (await evaluate(`!!document.querySelector('.welcome-tile')`)) {
      await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(900);
      check(await evaluate(`!!document.querySelector('.editor-palette') && !document.querySelector('.editor-welcome')`), 'editor 228: the start screen stays under the palette opened with Ctrl+K');
      await press('Escape'); await sleep(400);
    } else problems.push('editor 228: the start screen did not show on a first visit');
    const heights = new Set();
    heights.add(await evaluate(`Math.round(document.querySelector('.editor-statusbar').getBoundingClientRect().height)`));
    await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`); await sleep(600);
    heights.add(await evaluate(`Math.round(document.querySelector('.editor-statusbar').getBoundingClientRect().height)`));
    await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`); await sleep(600);
    check(heights.size === 1, 'editor 228: the status bar changes height between views: ' + [...heights].join(', '));
}

/** The part editor229. */
export async function editor229(ctx) {
  const { page, call, evaluate, waitFor, problems, viewport, press, check } = ctx;
    // ---- round 229 editor: the first + New slide tile and the selected language card keep their whole focus ring inside the box that scrolls them, language cards sit side by side,
    //      Translations keeps its rare buttons in More, Find an action finds Focus mode and no empty "Find in slides" row, and a phone shows ▶ only on layouts that move
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('editor 229: the presentation did not open'); return; }
    await sleep(1000); await evaluate(`document.body.focus(); 1`); await press('e');
    if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);
    if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) { problems.push('editor 229: the editor did not open'); return; }
    await sleep(1500);
    if (await evaluate(`!!document.querySelector('.welcome-tile')`)) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(700); await press('Escape'); await sleep(500); }
    const ringOf = `(() => { const probe = document.createElement('i'); probe.style.cssText = 'outline: var(--focus-ring); outline-offset: var(--focus-offset); position: fixed;'; document.body.appendChild(probe); const s = getComputedStyle(probe); const out = (parseFloat(s.outlineWidth) || 0) + (parseFloat(s.outlineOffset) || 0); probe.remove(); return Math.max(out, 3); })()`;
    const askPalette = async text => {
      await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(500);
      await evaluate(`(i => { i.value = ${JSON.stringify(text)}; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.palette-input')); 1`); await sleep(300);
      return evaluate(`[...document.querySelectorAll('.palette-row .palette-label')].map(l => l.textContent.trim())`);
    };
    // Find an action: the commands that only the menus had, and no "Find in slides (0)" row
    const focusRows = await askPalette('focus mode');
    check(focusRows[0] === 'Focus mode', 'editor 229: Find an action does not find Focus mode first: ' + JSON.stringify(focusRows.slice(0, 3)));
    const nothing = await evaluate(`document.querySelector('.palette-input').value = 'xyzzyq'; document.querySelector('.palette-input').dispatchEvent(new Event('input', { bubbles: true })); [...document.querySelectorAll('.palette-row')].length`);
    check(nothing === 0, 'editor 229: Find an action shows a row for words that match nothing (' + nothing + ')');
    await press('Escape'); await sleep(400);
    const fullRows = await askPalette('full screen'); await press('Escape'); await sleep(300);
    check(fullRows.includes('Full screen'), 'editor 229: Find an action does not find Full screen: ' + JSON.stringify(fullRows.slice(0, 3)));
    // + New slide: the first tile's ring stays inside the box that scrolls the layouts
    await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`);
    if (!await waitFor(`document.querySelectorAll('.editor-template-grid.is-layouts .layout-tile').length > 4`, 15000)) problems.push('editor 229: + New slide did not show its layouts');
    else {
      await sleep(800);
      const tiles = await evaluate(`(() => { const ring = ${ringOf}; const grid = document.querySelector('.editor-template-grid.is-layouts'); const g = grid.getBoundingClientRect(); const right = g.left + grid.clientWidth;
        const buttons = [...grid.querySelectorAll('.layout-tile:not([hidden]) > button')].filter(b => b.getClientRects().length).slice(0, 8).map(b => b.getBoundingClientRect());
        const strip = getComputedStyle(grid.querySelector('.layout-tile > button')).paddingBottom;
        return { ring, left: buttons[0].left - ring - g.left, right: right - (buttons[3].right + ring), visibleRows: Math.round((g.bottom - g.top) / (buttons[0].height + 12) * 10) / 10, strip: parseFloat(strip) }; })()`);
      check(tiles.left >= -0.5, 'editor 229: the first + New slide tile\'s focus ring is cut at the left by ' + (-tiles.left) + ' px');
      check(tiles.right >= -0.5, 'editor 229: the fourth + New slide tile\'s focus ring is cut at the right by ' + (-tiles.right) + ' px');
      check(tiles.strip <= 12, 'editor 229: a + New slide tile still keeps ' + tiles.strip + ' px under its name for buttons that now sit on the picture');
      await press('Escape'); await sleep(500);
    }
    // Translations: language cards side by side, the selected card's ring inside the box, rare buttons in More
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(500);
    await evaluate(`(i => { i.value = 'translations'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`);
    if (!await waitFor(`document.querySelectorAll('.trans-progress button').length >= 2`, 15000)) problems.push('editor 229: the Translations window did not show two language cards');
    else {
      await sleep(600);
      const cards = await evaluate(`(() => { const ring = 3; const list = document.querySelector('.trans-progress'); const l = list.getBoundingClientRect(); const b = [...list.querySelectorAll('button')].map(x => x.getBoundingClientRect()); const pressed = list.querySelector('[aria-pressed="true"]').getBoundingClientRect();
        const menu = document.querySelector('.trans-io-menu');
        return { gap: b[1].left - b[0].right, left: pressed.left - ring - l.left, top: pressed.top - ring - l.top, bottom: l.bottom - (pressed.bottom + ring), inMore: ['add', 'remove', 'glossary', 'csv', 'import'].every(n => menu.contains(document.querySelector('[data-trans="' + n + '"]'))), menuHidden: menu.hidden,
          inBar: (m => !!m && !menu.contains(m) && document.querySelector('.trans-bar').contains(m))(document.querySelector('[data-trans="machine"]')) }; })()`);
      check(cards.gap >= 0 && cards.gap <= 24, 'editor 229: the language cards are ' + cards.gap + ' px apart (expected under 24)');
      check(cards.left >= -0.5 && cards.top >= -0.5 && cards.bottom >= -0.5, 'editor 229: the selected language card\'s ring is cut: ' + JSON.stringify(cards));
      check(cards.inMore && cards.menuHidden && cards.inBar, 'editor 229/245: Translations does not keep Add, Remove, Glossary and Export in a closed More list, with Translate everything in the bar: ' + JSON.stringify(cards));
      await press('Escape'); await sleep(400);
    }
}

/** The part presenter228. */
export async function presenter228(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, press, check } = ctx;
    // ---- round 228 presenter: a change of slide moves nothing in the presenter view (speakers, a production cue, Next lines with and without clicks), at a laptop and a phone size;
    //      Start moves nothing; a talk an hour over at 2560x1440 (fake clock) shows whole minutes, raises no script error, and the solo hint covers no control
    const open = opened(problems, 'ui_r227_229 open', async (width, height, mobile) => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!mobile });
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await evaluate(`Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500);
      await evaluate(`[...document.querySelectorAll('#stage > section.scene')].forEach((scene, i) => { if (i % 6 === 0) scene.setAttribute('data-speaker', ['Anna', 'Ben', 'Cleo'][(i / 6) % 3 | 0]); if (i === 20) scene.setAttribute('data-cues', 'Sound: music | at start'); }); document.body.focus(); 1`);
      await press('p'); await presenterReady(evaluate);
      return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
    });
    const frame = () => evaluate(`JSON.stringify(['.presenter-speaker', '.presenter-upnext', '.presenter-notes', '.presenter-time-bar', '.presenter-controls', '.presenter-preview', '.presenter-cue-light', '.presenter-next-head', '.presenter-top'].map(selector => { const e = document.querySelector(selector); if (!e || !e.getClientRects().length) return selector + ':-'; const r = e.getBoundingClientRect(); return selector + ':' + Math.round(r.y) + '/' + Math.round(r.height); }))`);
    for (const [width, height, mobile] of [[1366, 768, false], [390, 844, true], [844, 390, true]]) {
      if (!await open(width, height, mobile)) { problems.push(`presenter 228: the presenter view did not open at ${width}x${height}`); continue; }
      const first = JSON.parse(await frame());
      await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(500);
      const started = JSON.parse(await frame());
      check(first.every((line, i) => line === started[i]), `presenter 228: Start moved or resized something at ${width}x${height}: ` + first.filter((line, i) => line !== started[i]).join(' | '));
      // Hold moves and resizes nothing (the chip covers the Next line)
      if (await evaluate(`!!document.querySelector('.presenter-hold') && (document.querySelector('.presenter-hold').click(), true)`)) {
        await sleep(600);
        const held = JSON.parse(await frame());
        check(started.every((line, i) => line === held[i]), `presenter 228: Hold moved or resized something at ${width}x${height}: ` + started.filter((line, i) => line !== held[i]).join(' | '));
        await evaluate(`document.querySelector('.presenter-hold') && document.querySelector('.presenter-hold').click(); 1`); await sleep(600);
      }
      const seen = new Set();
      for (let i = 0; i < 26; i++) {
        const now = JSON.parse(await frame());
        now.forEach((line, j) => { if (line !== started[j]) seen.add(i + ' ' + line + ' (was ' + started[j] + ')'); });
        await press('ArrowRight'); await sleep(350);
      }
      check(!seen.size, `presenter 228: a slide change moved or resized the presenter view at ${width}x${height}: ` + [...seen].slice(0, 4).join(' | '));
    }
    // a talk an hour over at 2560x1440, on a fake clock
    if (!await open(2560, 1440, false)) { problems.push('presenter 228: the presenter view did not open at 2560x1440'); return; }
    await evaluate(`window.__off = 0; const real = Date.now.bind(Date); Date.now = () => real() + window.__off; document.querySelector('.presenter-pause').click(); 1`); await sleep(400);
    for (let i = 0; i < 4; i++) { await press('ArrowRight'); await sleep(250); }
    await evaluate(`window.__off += 3600000; 1`); await sleep(2500, true);
    const over = await evaluate(`({ words: document.querySelector('.presenter-pace')?.textContent || '', checks: document.querySelector('.presenter-checks')?.textContent || '', toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' ') })`);
    check(!/[0-9],[0-9]|[0-9]\.[0-9]/.test(over.words), 'presenter 228: an hour over, the pace words show a fraction of a minute: ' + over.words);
    check(!/script/i.test(over.checks + ' ' + over.toast), 'presenter 228: an hour over at 2560x1440 raised a script error: ' + over.checks + ' ' + over.toast);
    // the solo hint covers no control of the side column
    await sleep(300);
    const cover = await evaluate(`(() => { const t = document.querySelector('.toast'); if (!t) return 0; const a = t.getBoundingClientRect(); return [...document.querySelectorAll('.presenter-side button, .presenter-setup-open')].filter(b => b.getClientRects().length).filter(b => { const r = b.getBoundingClientRect(); return r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top; }).length; })()`);
    check(cover === 0, 'presenter 228: a message covers ' + cover + ' controls of the side column');
}

/** The part slides229. */
export async function slides229(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, click, check } = ctx;
    // ---- round 229 slides (the layouts shown with ?templates=1): the chat's oldest bubble is never cut by the header, the poll's - and + have a name each, the before/after divider is a slider that Left and Right move
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Page.navigate', { url: pathToFileURL(page).href + '?templates=1' });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('slides 229: the presentation did not open'); return; }
    await sleep(1500);
    const show = async (name, clicks) => { await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await sleep(1500); for (let i = 0; i < clicks; i++) { await press('ArrowRight'); await sleep(1000); } await sleep(800); };
    await show('template-chat', 6);
    const chat = await evaluate(`(() => { const scene = document.querySelector('#stage > section.scene.is-active'), head = scene.querySelector('.fx-chat-head').getBoundingClientRect(), first = scene.querySelector('.fx-msg').getBoundingClientRect(), box = scene.querySelector('.fx-chat'); return { gap: Math.round(first.top - head.bottom), mask: getComputedStyle(box, '::before').content }; })()`);
    check(chat.gap >= 0, 'slides 229: the chat\'s first bubble sits ' + (-chat.gap) + ' px under the header at the last click');
    await show('template-poll', 1);
    const names = await evaluate(`[...document.querySelectorAll('#stage > section.scene.is-active .fx-adjust button')].map(b => b.getAttribute('aria-label'))`);
    check(names.length > 0 && new Set(names).size === names.length, 'slides 229: the poll buttons share names: ' + (names || []).join(' | '));
    check(names.every(name => /Slides|Notes|Rehearsal|Timing|\S+ \S+ \S+ /.test(name || '')) && /vote for /.test(names[0] || ''), 'slides 229: a poll button is not named after its row: ' + (names[0] || ''));
    await show('template-before-after', 1);
    const slider = await evaluate(`(() => { const d = document.querySelector('#stage > section.scene.is-active .ba-divider'); return d ? { role: d.getAttribute('role'), tab: d.tabIndex, now: d.getAttribute('aria-valuenow') } : null; })()`);
    check(slider && slider.role === 'slider' && slider.tab === 0, 'slides 229: the before/after divider is no focusable slider: ' + JSON.stringify(slider));
    await sleep(2600, true);
    await evaluate(`document.querySelector('#stage > section.scene.is-active .ba-divider').focus(); 1`);
    await press('ArrowRight'); await sleep(200);
    const moved = await evaluate(`({ now: document.querySelector('#stage > section.scene.is-active .ba-divider').getAttribute('aria-valuenow'), slide: document.querySelector('#stage > section.scene.is-active').dataset.name })`);
    check(moved.slide === 'template-before-after' && Number(moved.now) === 55, 'slides 229: Right on the divider did not move it by 5% (value ' + moved.now + ', slide ' + moved.slide + ')');
}

/** The part presenter229. */
export async function presenter229(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, send, problems, viewport, press, mouse, check } = ctx;
    // ---- round 229 presenter: the reading window opened from the presenter (More > Connect > Reading view) shows the words of the slide, not "no text to read"
    await viewport(1366, 768);
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('presenter 229: the page did not load'); return; }
    await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
    const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(400);
    await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(900);
    await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="reading"]')); 1` }); await sleep(2500);
    const target = (await send('Target.getTargets')).result.targetInfos.find(t => t.type === 'page' && !known.has(t.targetId));
    if (!target) { problems.push('presenter 229: the reading window did not open from the presenter'); return; }
    const { sessionId } = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).result;
    await sleep(1500);
    const words = (await send('Runtime.evaluate', { expression: `(document.querySelector('.rv-page') || document.body).innerText.replace(/\\s+/g, ' ')`, returnByValue: true }, sessionId)).result?.result?.value || '';
    check(words.length > 20 && !/no text to read/i.test(words), 'presenter 229: the reading window opened from the presenter shows no words: ' + words.slice(0, 120));
    await send('Target.closeTarget', { targetId: target.targetId }).catch(() => {});
    // the hint "no audience window opened" (a small screen with a mouse) goes away when the audience window connects
    await call('Emulation.setDeviceMetricsOverride', { width: 1000, height: 700, screenWidth: 600, screenHeight: 800, deviceScaleFactor: 1, mobile: false });
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('presenter 229: the page did not reload'); return; }
    await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
    check(await evaluate(`!!document.querySelector('.presenter-solo-hint')`), 'presenter 229: the small-screen hint did not show (the check cannot run)');
    // round 230: the hint is one quiet line in the side column's kept row; it never overlaps the slide area or the private Find field (/), and the Next row, the time card and the speaker box keep their places
    const soloBefore = await evaluate(`[...document.querySelectorAll('.presenter-side > *')].map(e => Math.round(e.getBoundingClientRect().top) + ':' + Math.round(e.getBoundingClientRect().height)).join(' ')`);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: '/', code: 'Slash', windowsVirtualKeyCode: 191 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: '/', code: 'Slash', windowsVirtualKeyCode: 191 }); await sleep(600);
    const soloBox = await evaluate(`(() => { const hint = document.querySelector('.presenter-solo-hint'); if (!hint) return null; const a = hint.getBoundingClientRect(), hit = [...document.querySelectorAll('.presenter-main, .qa-input, .presenter-main h1, .presenter-main h2')].filter(e => e.getClientRects().length).filter(e => { const r = e.getBoundingClientRect(); return r.left < a.right && a.left < r.right && r.top < a.bottom && a.top < r.bottom; }).map(e => e.className || e.tagName); return { hit, isToast: !!document.querySelector('.toast'), side: [...document.querySelectorAll('.presenter-side > *')].map(e => Math.round(e.getBoundingClientRect().top) + ':' + Math.round(e.getBoundingClientRect().height)).join(' ') }; })()`);
    check(soloBox && soloBox.hit.length === 0, 'presenter 230: the small-screen hint overlaps ' + JSON.stringify(soloBox && soloBox.hit));
    check(soloBox && !soloBox.isToast && soloBox.side === soloBefore, 'presenter 230: the small-screen hint is a toast or moved the side column: ' + soloBefore + ' -> ' + (soloBox && soloBox.side));
    await press('Escape'); await sleep(300);
    const known2 = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(400);
    await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(900);
    await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="audience"]')); 1` });
    await sleep(4000);
    check(await evaluate(`!document.querySelector('.presenter-solo-hint')`), 'presenter 229: the small-screen hint stays after the audience window connected');
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known2.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    await viewport(1366, 768);
    // a short rehearsal (3 of 26 slides): the sheet says so, offers the report first, and lists the slides furthest from the plan with a sign; Hold sits in the kept row under the time card, not over the Next picture
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('presenter 229: the page did not reload for the rehearsal'); return; }
    await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
    await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(500);
    await evaluate(`(b => { if (!b.classList.contains('is-on')) b.click(); })(document.querySelector('.presenter-hold')); 1`); await sleep(600);   // (a hold an earlier part left on is kept by the reload: Hold must not toggle it off)
    const placed = await evaluate(`(() => { const s = document.querySelector('.presenter-states'), p = document.querySelector('.presenter-preview-box'), m = document.querySelector('.presenter-main'); if (!s || !p || !s.getClientRects().length) return null; const a = s.getBoundingClientRect(), b = p.getBoundingClientRect(), c = m.getBoundingClientRect(); return { inStrip: !!s.closest('.presenter-room'), overPicture: a.top < b.bottom && a.bottom > b.top && a.left < b.right && b.left < a.right, overSlide: a.bottom > c.top + 1 }; })()`);
    check(placed && placed.inStrip && !placed.overPicture && !placed.overSlide, 'presenter 229: the Hold chip is not in the status strip above the slide, or covers the Next picture or the slide (round 245): ' + JSON.stringify(placed));
    await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(500);
    await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(500);
    for (let i = 0; i < 3; i++) { await sleep(3300); await press('ArrowRight'); }
    await sleep(3300);
    await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(1500);
    const sheet = await evaluate(`(() => { const e = document.querySelector('.rehearsal-sheet'); if (!e) return null; return { partial: !!e.querySelector('.rehearsal-sheet-partial'), primary: e.querySelector('.is-primary')?.textContent || '', focus: document.activeElement?.textContent || '', title: e.querySelector('h3')?.textContent || '', lines: [...e.querySelectorAll('li')].map(li => li.textContent) }; })()`);
    if (!sheet) problems.push('presenter 229: no sheet after a short rehearsal');
    else {
      check(sheet.partial, 'presenter 229: a rehearsal of 3 slides out of 26 does not say it is short');
      check(/report|rapport/i.test(sheet.primary) && sheet.focus === sheet.primary, 'presenter 229: after a short rehearsal the report is not the main button with the focus: ' + sheet.primary + ' / ' + sheet.focus);
      check(!/slowest/i.test(sheet.title) && sheet.lines.length > 0 && sheet.lines.every(line => /[+\u2212]\d/.test(line)), 'presenter 229: the sheet lists slides without their difference from the plan: ' + JSON.stringify([sheet.title, sheet.lines]));
    }
}

/** The part final229. */
export async function final229(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, middle, mouse, drag, check } = ctx;
    // ---- Round 229 final: a mouse drag on the before/after divider leaves no focus there (the arrow keys go on changing slides); the divider's spoken place follows the sweep
    await call('Page.navigate', { url: pathToFileURL(page).href + '?templates=1#template-before-after' });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('final 229: the page did not load the layouts'); return; }
    await sleep(2000, true); await evaluate(`document.body.focus(); 1`);
    const baState = () => evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'), d = s.querySelector('.ba-divider'); return { slide: s.dataset.name, now: d && d.getAttribute('aria-valuenow'), pos: s.querySelector('.fx-before-after') ? parseFloat(getComputedStyle(s.querySelector('.fx-before-after')).getPropertyValue('--ba-pos')) : null, focus: !!document.activeElement.closest('.ba-divider') }; })()`);
    const baStart = await baState();
    check(baStart.now && Math.abs(+baStart.now - baStart.pos) <= 1, 'final 229: the divider says ' + baStart.now + ' but stands at ' + baStart.pos + ' at the start');
    await press('ArrowRight'); await sleep(2800, true);
    const baSwept = await baState();
    check(Math.abs(+baSwept.now - baSwept.pos) <= 1, 'final 229: after the sweep the divider says ' + baSwept.now + ' but stands at ' + baSwept.pos);
    const baAt = await middle(`document.querySelector('#stage > section.scene.is-active .ba-handle')`);
    if (baAt) {
      await drag(baAt[0], baAt[1], baAt[0] - 100, baAt[1], 8);
      const dragged = await baState();
      check(!dragged.focus, 'final 229: a mouse drag leaves the focus on the before/after divider');
      await press('ArrowRight'); await sleep(900);
      const moved = await baState();
      check(moved.slide !== baSwept.slide, 'final 229: ArrowRight after a mouse drag on the divider did not change the slide');
    } else problems.push('final 229: no before/after handle');
    // ---- Round 229 final: Hold before Start on a short window (1366x560): the Next line and the chips stay in step
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('final 229: the page did not reload'); return; }
    await viewport(1366, 560);
    await sleep(1500); await evaluate(`try { localStorage.clear(); } catch (e) {} document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
    const holdTie = () => evaluate(`(() => { const s = document.querySelector('.presenter-states'), head = document.querySelector('.presenter-next-head'); if (!s || !head) return null; return { shown: !s.hidden && s.getClientRects().length > 0, home: !!s.closest('.presenter-room'), line: getComputedStyle(head).visibility === 'visible' && head.getClientRects().length > 0 }; })()`);   // (round 245: the chips are in the status strip, the Next line stays in view)
    await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(700);
    const startButton = await evaluate(`(b => { if (!b) return false; b.click(); return true; })([...document.querySelectorAll('.presenter-view button, .deck button')].find(b => b.getClientRects().length && /^Start$/.test(b.textContent.trim())))`);
    if (!startButton) await press('ArrowRight');
    await sleep(1200);
    const tie = await holdTie();
    check(tie && tie.shown && tie.home && tie.line, 'final 229: Hold then Start at 1366x560: the hold chip is not in the status strip, or the Next line is hidden ' + JSON.stringify(tie));
    await evaluate(`document.querySelector('.presenter-hold')?.click(); 1`); await sleep(500);
    await call('Emulation.clearDeviceMetricsOverride');
}
