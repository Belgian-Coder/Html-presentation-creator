// ui_flows parts final221, rows223, repeat223, settings222, presenter, presenter226, present227, presenterReduced235, settings224, editor225, focus225, wow225, editor226, check226, final226 (rounds 221 to 226): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=final221 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { opened } from './helpers.mjs';
import { quiet, presenterReady } from './quiet.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part final221. */
export async function final221(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, check } = ctx;
    // ---- 10b. Round 221 final: a new talk in the editor (status bar at every width, First steps, a pasted table as a chart)
    const clickWord = (selector, word) => evaluate(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(selector)})].filter(x => x.getClientRects().length).find(x => (x.getAttribute('aria-label') || x.textContent).trim().toLowerCase().includes(${JSON.stringify(word.toLowerCase())})); if (!e) return false; e.click(); return true; })()`);
    const freshEditor = async width => {
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
      await viewport(width, 800);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(1500);
      await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(1200);   // (a draft the part before left behind: discarded)
      await clickWord('button,article', 'Start a new talk'); await sleep(700); await clickWord('article,button', 'Blank'); await sleep(900); await clickWord('button', 'Create my talk') || await clickWord('button', 'Start fresh'); return await waitFor(`!!document.querySelector('.editor-statusbar')`, Math.max(3 * 1500, 2000)) && (await quiet(evaluate, 1500), true);
    };
    for (const width of [1100, 1200, 1280, 1366]) {
      if (!await freshEditor(width)) { problems.push('editor ' + width + ': a new talk did not open'); continue; }
      const bar = await evaluate(`(() => { const r = s => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; }; const form = r('.editor-form-switch'), zoom = r('.editor-zoom'), pill = r('.editor-firstrun'), switchEl = document.querySelector('.editor-form-switch'); return { form: form && [form.left, form.right], zoom: zoom && zoom.left, pill: pill && pill.right, clipped: !!switchEl && switchEl.scrollWidth > switchEl.clientWidth + 1, barOver: document.querySelector('.editor-statusbar').scrollWidth > document.querySelector('.editor-statusbar').clientWidth + 1 }; })()`);
      check(bar.form && bar.zoom && bar.form[1] <= bar.zoom - 8 && !bar.clipped && !bar.barOver, 'editor ' + width + ': Edit as form is squeezed in the status bar (' + JSON.stringify(bar) + ')');
      check(width >= 1300 || !bar.pill, 'editor ' + width + ': the First steps pill shows in a bar too narrow for it');
    }
    if (await freshEditor(1600)) {
      const saved = () => evaluate(`(e => e ? e.querySelector('.firstrun-count').title.includes('✓ Save the file') : null)(document.querySelector('.editor-firstrun'))`);
      await clickWord('button', 'New slide'); await sleep(600); await clickWord('.editor-dialog button', 'Add'); await sleep(900);
      for (const type of ['rawKeyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 });   // (Ctrl+Z)
      await sleep(700);
      check(await saved() === false, 'first steps: Saved ticked after an undo back to a clean page that was never saved');
      await evaluate(`document.getElementById('deck').setAttribute('data-saved-at', new Date(Date.now() + 1000).toISOString()); 1`);
      await clickWord('button', 'New slide'); await sleep(600); await clickWord('.editor-dialog button', 'Add'); await sleep(900);
      check(await saved() === true, 'first steps: Saved did not tick when the file carries a save stamp newer than the list');
      await press('Escape'); await sleep(300);
      const rows = ['Land\tGrowth\tGoal'].concat(Array.from({ length: 15 }, (unused, n) => 'R' + (n + 1) + '\t' + (n + 1) + '\t' + (n + 10))).join('\\n');
      await evaluate(`(() => { const dt = new DataTransfer(); dt.setData('text/plain', '${rows}'); (document.activeElement || document.body).dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })()`); await sleep(1200);
      const toast = await evaluate(`[...document.querySelectorAll('.toast')].map(e => e.innerText).join(' / ')`);
      check(/Show as chart/.test(toast), 'pasted table: Show as chart is gone from the message when the slide is too full (' + toast.slice(0, 120) + ')');
      await evaluate(`(t => { t.click(); return 1; })(document.querySelector('.editor-canvas table.data-table td'))`); await sleep(700);
      const tableStatus = await evaluate(`(e => e ? e.textContent : null)(document.querySelector('.status-selection'))`);
      check(/^Table · 15 rows$/.test(tableStatus || ''), 'status bar: a selected table says "Table · 15 rows", not its cells (' + tableStatus + ')');
      await evaluate(`(b => { if (b) b.click(); return 1; })(document.querySelector('[data-action="table-as-chart"]'))`); await sleep(1500);
      const chart = await evaluate(`(c => c ? { caption: !!c.querySelector('figcaption'), rows: c.querySelectorAll('table tr').length, head: c.querySelector('table tr').innerText.replace(/\\s+/g, '|') } : null)(document.querySelector('.editor-canvas .chart'))`);
      check(!!chart && !chart.caption && chart.rows === 13 && /Growth/.test(chart.head), 'table as chart: expected no caption, the header row kept and 12 bars (' + JSON.stringify(chart) + ')');
      check(/12 of the table's 15 rows/.test(await evaluate(`[...document.querySelectorAll('.toast')].map(e => e.innerText).join(' / ')`)), 'table as chart: no message says 12 of 15 rows are shown');
      const chartBox = await evaluate(`(c => { if (!c) return null; const r = c.getBoundingClientRect(), s = c.closest('section.scene').getBoundingClientRect(); return { h: Math.round(r.height), slide: Math.round(s.height), inside: r.bottom <= s.bottom + 1 }; })(document.querySelector('.editor-canvas .chart'))`);
      check(!!chartBox && chartBox.h >= chartBox.slide * 0.2 && chartBox.inside, 'table as chart: the chart is a thin strip or outside the slide (' + JSON.stringify(chartBox) + ')');
      const chartStatus = await evaluate(`(e => e ? e.textContent : null)(document.querySelector('.status-selection'))`);
      check(/^Chart · 12 bars$/.test(chartStatus || ''), 'status bar: a selected chart says "Chart · 12 bars" (' + chartStatus + ')');
    } else problems.push('editor 1600: a new talk did not open');
}

/** The part rows223. */
export async function rows223(ctx) {
  const { page, folder, PAGE_STARTED, call, evaluate, waitFor, viewport, check } = ctx;
    // ---- 13. Round 223 final fixes: a row of figures in a narrow column (60 thin columns, no column gap) stays inside its column; three cards of 25 words step down to the old sizes and stay inside the slide at 1600x900
    const words = 'Our team cut the setup time from two days to one hour by moving every step into a single checklist that anyone can follow without help';
    let html = readFileSync(page, 'utf8');
    const from = html.indexOf('data-name="template-cards"'), to = html.indexOf('</section>', from);
    html = html.slice(0, from) + html.slice(from, to).replace(/(<span>)[^<]*(<\/span>)/g, '$1' + words + '$2') + html.slice(to);
    const wordy = join(folder, 'wordy-cards.html');
    writeFileSync(wordy, html);
    await viewport(1600, 900);
    await call('Page.navigate', { url: pathToFileURL(wordy).href + '?templates=1#template-cards' });
    if (await waitFor(PAGE_STARTED, 60000)) {
      await sleep(3000);
      const fit = await evaluate(`(() => { const s = document.querySelector('section[data-name="template-cards"]'), row = s.querySelector('.cards'), a = s.getBoundingClientRect(), r = row.getBoundingClientRect(); return { wordy: row.classList.contains('is-wordy'), below: Math.round(r.bottom - a.bottom) }; })()`);
      check(fit && fit.wordy && fit.below <= 0, 'three cards of 25 words: ' + JSON.stringify(fit) + ' (is-wordy wanted, and the row inside the slide)');
      const narrow = await evaluate(`(() => { const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:296px;z-index:9'; box.innerHTML = '<div class="stats"><div class="stat"><div class="stat-value">1</div><div class="stat-label">a</div></div><div class="stat"><div class="stat-value">2</div><div class="stat-label">b</div></div><div class="stat"><div class="stat-value">3</div><div class="stat-label">c</div></div></div><div class="agenda"><button class="agenda-item"><b>a</b></button><button class="agenda-item"><b>b</b></button></div>'; document.body.appendChild(box); const over = [...box.querySelectorAll('.stats, .stat, .agenda, .agenda-item')].map(e => Math.round(e.getBoundingClientRect().right)).sort((x, y) => y - x)[0]; box.remove(); return over; })()`);
      check(narrow <= 296 + 10, 'a row of figures in a 296 px column runs to ' + narrow + ' px');
    }
}

/** The part repeat223. */
export async function repeat223(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, click, check } = ctx;
    // ---- 12. Round 223 repeated rows: Duplicate, Delete and Move on the text of a bullet, a stat or a card act on the row, tile or card; the Counts up to field has the cursor after Enter on a number (a click leaves the keyboard on the slide); the layout tip shows once
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('presentation-editor.toured', '1'); } catch (e) {} 1`);
    await viewport(1366, 768);
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (await waitFor(PAGE_STARTED, 60000)) {
      await sleep(1500); await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(1800);
      await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(900);
      const addLayout = async name => {
        await waitFor(`!!document.querySelector('[data-action="add-slide"]')`, 15000);   // (a busy full run opens the editor later than the fixed sleeps)
        await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
        await click(`[...document.querySelectorAll('.editor-template-grid span')].find(t => t.textContent.trim() === ${JSON.stringify(name)})`); await sleep(1200);
      };
      const act = action => evaluate(`(b => { if (b) b.click(); return !!b; })([...document.querySelectorAll('.editor-panel [data-action="${action}"]')].find(x => x.offsetParent))`);
      const count = selector => evaluate(`document.querySelectorAll('.editor-canvas ${selector}').length`);
      // bullets: the text of the second point
      await addLayout('Bullet points, one per click');
      check(await evaluate(`!!document.querySelector('.editor-layout-chip')`), 'layout tip: no tip after a layout with points');
      await click(`document.querySelectorAll('.editor-canvas .big-list li > span')[1]`); await sleep(500);
      await act('duplicate'); await sleep(500);
      check(await count('.big-list li') === 4 && await count('.big-list li > span') === 4, 'Duplicate on a point\'s text: expected 4 points of one text each, got ' + await count('.big-list li') + ' points and ' + await count('.big-list li > span') + ' texts');
      check(await evaluate(`[...document.querySelectorAll('.editor-canvas .big-list li')].map(li => li.getAttribute('data-reveal-step')).join()`) === '1,2,3,4', 'Duplicate on a point: the copy does not come on the next click');
      await act('delete'); await sleep(500);
      check(await count('.big-list li') === 3, 'Delete on a point\'s text left ' + await count('.big-list li') + ' points (3 wanted)');
      // numbers: the caption of the second tile, then its number
      await addLayout('Numbers');
      check(await evaluate(`!!document.querySelector('.editor-layout-chip')`), 'layout tip: no tip after the Numbers layout');
      await click(`document.querySelectorAll('.editor-canvas .stat-label')[1]`); await sleep(500);
      await act('duplicate'); await sleep(500);
      check(await count('.stats > .stat') === 4 && await count('.stat-label') === 4, 'Duplicate on a stat\'s caption: expected 4 tiles with one caption each, got ' + await count('.stats > .stat') + ' tiles and ' + await count('.stat-label') + ' captions');
      await act('delete'); await sleep(500);
      await click(`document.querySelectorAll('.editor-canvas .stats .count-up')[1]`); await sleep(700);
      const field = await evaluate(`(f => ({ focused: document.activeElement === f, preview: (f && (f.parentElement.querySelector('[data-number-preview]') || {}).textContent) || '' }))(document.querySelector('.editor-panel-body [data-element-field="countUp"]'))`);
      check(!field.focused, 'a click on a number: the Counts up to field took the keyboard from the slide');
      await press('Enter');
      check(await waitFor(`document.activeElement === document.querySelector('.editor-panel-body [data-element-field="countUp"]')`, 3000), 'Enter on a selected number: the Counts up to field has no cursor');   // (round 250: waited for, as the panel is drawn on a frame that a busy full run delays)
      await click(`document.querySelectorAll('.editor-canvas .stats .count-up')[1]`); await sleep(500);
      check(/98\.5/.test(field.preview), 'a click on a number: the field has no "Shown as 98.5%" preview (' + field.preview + ')');
      await act('duplicate'); await sleep(500);
      check(await count('.stats > .stat') === 4 && await count('.stats .count-up') === 4, 'Duplicate on a number: expected 4 tiles with one number each, got ' + await count('.stats > .stat') + ' tiles and ' + await count('.stats .count-up') + ' numbers');
      // cards: the title of the second card (a second click types in it)
      await addLayout('Cards');
      await click(`document.querySelectorAll('.editor-canvas .card b')[1]`); await sleep(400); await click(`document.querySelectorAll('.editor-canvas .card b')[1]`); await sleep(500);
      await act('duplicate'); await sleep(500);
      check(await count('.cards > .card') === 4 && await count('.card b') === 4, 'Duplicate on a card\'s title: expected 4 cards with one title each, got ' + await count('.cards > .card') + ' cards and ' + await count('.card b') + ' titles');
      // the tip comes once for each layout
      await addLayout('Cards');
      check(!await evaluate(`!!document.querySelector('.editor-layout-chip')`), 'layout tip: shown a second time for the same layout');
    } else problems.push('editor: the page did not start for the repeated rows flow');
}

/** The part settings222. */
export async function settings222(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, middle, mouse, click, emulateScheme, check } = ctx;
    // ---- 11. Round 222 Settings: contrast of the panel in the warm themes, the search order, the nav dots, the toast that goes with Settings, five theme tiles a row, Match the system
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    await viewport(1366, 768);
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('settings 222: the page did not start'); return; }
    await sleep(1500);
    const CONTRAST = `(() => { document.getAnimations().forEach(a => { try { a.finish(); } catch (e) {} });   /* (a card that fades in is measured at its end, not at opacity 0) */ const num = c => { const k = /^color\\(/.test(c) ? 255 : 1, m = c.replace(/^color\\(srgb/, '').match(/[\\d.]+/g).map(Number); return { r: m[0] * k, g: m[1] * k, b: m[2] * k, a: m[3] === undefined ? 1 : m[3] }; };
      const lum = ({ r, g, b }) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
      const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
      const bgOf = el => { const chain = []; for (let e = el; e; e = e.parentElement) { const c = num(getComputedStyle(e).backgroundColor); if (c.a > 0) chain.push(c); if (c.a >= 1) break; } let acc = { r: 255, g: 255, b: 255, a: 1 }; for (const c of chain.reverse()) acc = over(c, acc); return acc; };
      const root = document.querySelector('.settings-card'), walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), seen = new Set(), bad = [];
      while (walker.nextNode()) { const n = walker.currentNode; if (!n.textContent.trim()) continue; const el = n.parentElement; if (seen.has(el) || !el.getClientRects().length || el.closest('button:disabled, [disabled], [aria-hidden="true"]')) continue; seen.add(el);
        let op = 1; for (let e = el; e && e !== root; e = e.parentElement) op *= parseFloat(getComputedStyle(e).opacity); const fg = num(getComputedStyle(el).color), bg = bgOf(el), mixed = over({ ...fg, a: fg.a * op }, bg), a = lum(mixed), b = lum(bg), cr = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
        if (cr < 4.5) bad.push(n.textContent.trim().slice(0, 24) + ' ' + cr.toFixed(2)); }
      return bad; })()`;
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    for (const theme of ['Light', 'Editorial', 'Swiss', 'Studio']) {
      await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(300);
      await evaluate(`(t => { if (t) t.click(); return 1; })(document.querySelector('#themePane [data-name="${theme}"]'))`); await sleep(900);
      await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
      for (const pageName of ['talk', 'devices', 'voice', 'look', 'files', 'advanced']) {
        await evaluate(`document.querySelector('#settingsNav button[data-page="${pageName}"]').click(); document.querySelectorAll('.settings-more, .settings-fold').forEach(d => { d.open = true; }); 1`); await sleep(450);
        const bad = await evaluate(CONTRAST);
        check(!bad.length, 'settings ' + theme + ' / ' + pageName + ': texts under 4.5:1 ' + JSON.stringify(bad.slice(0, 4)));
      }
    }
    // final review 254: the total over the plan (Settings › Talk, "Total 15:30 of 14:00 · 1:30 over") reads at 4.5:1 or more in every theme
    await evaluate(`localStorage.setItem('presentation-deck.talkMinutes', '14'); 1`);
    await call('Page.reload', {});
    if (await waitFor(PAGE_STARTED, 60000)) {
      await sleep(1200);
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(400);
      const themes = await evaluate(`[...document.querySelectorAll('#themePane [data-name]')].map(t => t.dataset.name)`), overBad = [];
      for (const theme of themes) {
        await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(250);
        await evaluate(`(t => { if (t) t.click(); return 1; })(document.querySelector('#themePane [data-name="${theme}"]'))`); await sleep(700);
        await evaluate(`document.activeElement && document.activeElement.blur(); document.querySelector('#settingsNav button[data-page="talk"]').click(); 1`); await sleep(400);
        const over = await evaluate(`(t => !!t && t.classList.contains('is-over-time') && t.getClientRects().length > 0)(document.getElementById('estimateTotal'))`);
        const bad = (await evaluate(CONTRAST)).filter(line => /^Total /.test(line));
        if (!over || bad.length) overBad.push(theme + ': ' + (over ? bad.join() : 'not over the plan'));
      }
      check(themes.length >= 10 && !overBad.length, 'settings 254: the total over the plan is under 4.5:1 (or not shown) in ' + JSON.stringify({ themes: themes.length, overBad }));
      await evaluate(`localStorage.removeItem('presentation-deck.talkMinutes'); 1`);
      await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(250);
      await evaluate(`(t => { if (t) t.click(); return 1; })(document.querySelector('#themePane [data-name="Studio"]'))`); await sleep(700);
      await evaluate(`document.activeElement && document.activeElement.blur(); document.querySelector('#settingsNav button[data-page="advanced"]').click(); document.getAnimations().forEach(a => { try { a.finish(); } catch (e) {} }); 1`); await sleep(600);   // (as the theme loop above leaves it)
    } else problems.push('settings 254: the page did not start again');
    // five theme tiles a row above 600 px, never a tile alone
    await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(400);
    const rowsOfTiles = () => evaluate(`(() => { const tops = {}; document.querySelectorAll('#themePane .gallery-tile').forEach(t => { const y = Math.round(t.getBoundingClientRect().top); tops[y] = (tops[y] || 0) + 1; }); return Object.values(tops); })()`);
    const tileRows = await rowsOfTiles();
    check(tileRows.length === 2 && tileRows.every(n => n === 5), 'settings: the ten theme tiles are not 5 + 5 at 1366 (' + JSON.stringify(tileRows) + ')');
    // the toast of a theme change goes when Settings closes
    await click(`document.querySelector('#themePane [data-name="Dark"]')`); await sleep(900);
    check(await evaluate(`!!document.querySelector('.toast[data-settings-undo]')`), 'settings: a theme change gave no message with Undo');
    await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);
    check(await evaluate(`!document.querySelector('.toast')`), 'settings: the Undo message of a theme change stayed after Settings closed');
    // search "caption": the Live captions card comes before the fold of caption settings
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    await evaluate(`(f => { f.focus(); f.value = 'caption'; f.dispatchEvent(new Event('input', { bubbles: true })); return 1; })(document.getElementById('settingsSearch'))`); await sleep(700);
    const order = await evaluate(`(() => { const visible = [...document.querySelectorAll('#settingsSections section:not([hidden], .is-filtered-out)')].filter(s => s.getClientRects().length).map(s => (s.querySelector('h3') || {}).textContent); return visible; })()`);
    check(order[0] === 'Live captions', 'settings: the search "caption" shows ' + JSON.stringify(order.slice(0, 3)) + ' first, not the Live captions card');
    await evaluate(`(f => { f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); return 1; })(document.getElementById('settingsSearch'))`); await sleep(500);
    // a search dot never changes the height of a page name in the side list
    await evaluate(`document.querySelector('#settingsNav button[data-page="devices"]').click(); 1`); await sleep(300);
    const heights = () => evaluate(`[...document.querySelectorAll('#settingsNav button')].map(b => Math.round(b.getBoundingClientRect().height))`);
    const before = await heights();
    await evaluate(`(f => { f.value = 'screen'; f.dispatchEvent(new Event('input', { bubbles: true })); return 1; })(document.getElementById('settingsSearch'))`); await sleep(600);
    const after = await heights();
    check(JSON.stringify(before) === JSON.stringify(after), 'settings: the side list changed height with search dots (' + JSON.stringify(before) + ' then ' + JSON.stringify(after) + ')');
    await evaluate(`(f => { f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); return 1; })(document.getElementById('settingsSearch'))`); await sleep(400);
    // Match the system: the theme follows the device's mode, a picked tile sets its side
    await emulateScheme('dark'); await waitFor(`matchMedia('(prefers-color-scheme: dark)').matches`, 10000); await sleep(400);   // (the page's media query follows the emulation on a rendering frame, which a busy shard can delay)
    await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(400);
    await click(`document.getElementById('themeAuto')`); await waitFor(`document.documentElement.dataset.theme === 'Dark'`, 10000); await sleep(400);
    check(await evaluate(`document.getElementById('themeAuto').checked`) === true, 'match the system: the switch is not on after a click on it');
    check(await evaluate(`document.documentElement.dataset.theme`) === 'Dark' && await evaluate(`document.querySelectorAll('#themePane .theme-side').length`) === 2, 'match the system: not on in a dark device (a moon and a sun on two tiles)');
    await emulateScheme('light'); await waitFor(`!matchMedia('(prefers-color-scheme: dark)').matches`, 10000); await waitFor(`document.documentElement.dataset.theme === 'Light'`, 10000);
    check(await evaluate(`document.documentElement.dataset.theme`) === 'Light', 'match the system: the theme did not follow a light device: ' + await evaluate(`document.documentElement.dataset.theme`));
    const savedLight = `(() => { const key = ((document.getElementById('deck').dataset.deckId || 'deck').replace(/[^\\w-]/g, '') || 'deck') + '-deck.themeAuto'; try { return (JSON.parse(localStorage.getItem(key)) || {}).light; } catch (e) { return null; } })()`;   // (the saved choice under this deck's key (02-state DECK_ID), not the hover try-out: a try-out also sets the theme)
    await click(`document.querySelector('#themePane [data-name="Swiss"]')`);
    const swissAt = await middle(`document.querySelector('#themePane [data-name="Swiss"]')`);
    for (let i = 0; i < 20 && await evaluate(savedLight) !== 'Swiss'; i++) {   // (the pointer leaves the tiles: the try-out of the tile under it (drawn again after the pick) ends, so storage holds the choice itself; a leave while the fade runs is ignored, so it comes back and leaves again)
      if (i && swissAt) { await mouse('mouseMoved', swissAt[0], swissAt[1], { button: 'none' }); await sleep(150); }
      await mouse('mouseMoved', 4, 4, { button: 'none' }); await sleep(350);
    }
    await sleep(300);
    check(await evaluate(savedLight) === 'Swiss', 'match the system: a click on the Swiss tile did not save it as the light side (saved: ' + await evaluate(savedLight) + ')');
    await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);
    const shown = await evaluate(`document.documentElement.dataset.theme`);
    check(shown === 'Swiss', 'match the system: a light tile did not become the light side (shown: ' + shown + ')');
    await emulateScheme('dark'); await waitFor(`matchMedia('(prefers-color-scheme: dark)').matches`, 10000); await waitFor(`document.documentElement.dataset.theme === 'Dark'`, 10000);
    check(await evaluate(`document.documentElement.dataset.theme`) === 'Dark', 'match the system: the dark side was lost after picking the light side');
    // round 238: Enter on a tile, then Tab to the next one before the fade's change ran: the next tile's try-out never turns Match the system off
    await emulateScheme('light'); await waitFor(`document.documentElement.dataset.theme === 'Swiss'`, 10000);
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('#themePane [data-name="Editorial"]').focus(); 1`); await sleep(600);
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await sleep(1500);
    await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);
    check(await evaluate(`document.documentElement.dataset.theme`) === 'Editorial', 'match the system: Enter then Tab did not keep Editorial as the light side: ' + await evaluate(`document.documentElement.dataset.theme`));
    await emulateScheme('dark'); await waitFor(`document.documentElement.dataset.theme === 'Dark'`, 10000);
    check(await evaluate(`document.documentElement.dataset.theme`) === 'Dark', 'match the system: Enter then Tab on a tile turned Match the system off (the next tile\'s try-out was read as the real state)');
    await emulateScheme('');
}

/** The part presenter. */
export async function presenter(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, errors, problems, viewport, press, middle, click, check, rect } = ctx;
    // ---- 9. The presenter view (round 210)
    const presenterAt = opened(problems, 'ui_r221_226 presenterAt', async (width, height, query) => {
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href + (query || '') });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
      return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
    });
    const geometry = selector => evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(document.querySelector(${JSON.stringify(selector)}))`);
    if (!await presenterAt(1366, 768, '?lang=nl')) problems.push('presenter nl: the presenter view did not open');
    else {
      const rows = await evaluate(`(n => [n.querySelector('.presenter-nav').getBoundingClientRect().top, n.querySelector('.presenter-tools').getBoundingClientRect().top, n.querySelector('.presenter-tools').getBoundingClientRect().bottom - n.querySelector('.presenter-nav').getBoundingClientRect().bottom])(document.querySelector('.presenter-controls'))`);
      check(Math.abs(rows[0] - rows[1]) < 12 && rows[2] < 12, 'presenter nl 1366: the tools wrap below Back / Next (' + JSON.stringify(rows) + ')');
    }
    if (await presenterAt(1366, 768, '?lang=fr')) {   // round 214: in French Coming up shows its titles when it has no room for pictures, never an empty band
      const band = await evaluate(`(u => u.classList.contains('has-room') || u.classList.contains('is-compact') || u.getBoundingClientRect().height < 30)(document.querySelector('.presenter-upnext'))`);
      check(band, 'presenter fr 1366: Coming up is an empty band');
    }
    // round 224 final: pressing Hold moves nothing (no tool button slides by a pixel, whatever the window's height): the whole toolbar and the cards, at two heights
    // round 225: EVERY visible element of the presenter view (not only the toolbar) keeps its rect when Hold or Start is pressed, at four window sizes; the live-state chips themselves are the one thing that may appear
    /** The differences between two lists of element rects (one line each, in page order): moved or resized lines, and lines that appeared (NEW) or went (GONE); never fails on lists of unequal length. */
    const rectChanges = (a, b) => { const out = []; for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) out.push(a[i] === undefined ? 'NEW ' + b[i] : b[i] === undefined ? 'GONE ' + a[i] : a[i] + ' -> ' + b[i].split(' ').slice(1).join(' ')); return out; };
    /** The status strip (round 245): the live frame is a ring that floats over the slide (position absolute), the strip keeps its rect, and the hold chip sits inside the strip, above the slide, never over it or the Next picture. */
    const liveFrame = () => evaluate(`(f => { const room = document.querySelector('.presenter-room'), r = room.getBoundingClientRect(), chip = document.querySelector('.presenter-state[data-state="hold"]:not([hidden])'), main = document.querySelector('.presenter-main').getBoundingClientRect(), next = document.querySelector('.presenter-preview-box').getBoundingClientRect();
      const c = chip && chip.getBoundingClientRect(), hit = b => !!c && b.width > 0 && c.left < b.right && b.left < c.right && c.top < b.bottom && b.top < c.bottom;
      return { floats: !f || f.hidden || getComputedStyle(f).position === 'absolute', strip: [r.x, r.y, r.width, r.height].map(Math.round).join(','), chip: !!c && c.top >= r.top - 1 && c.bottom <= r.bottom + 1 && c.bottom <= main.top + 1 && !hit(main) && !hit(next) }; })(document.querySelector('.presenter-live-frame'))`);
    const everyRect = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.presenter-time-sub') && !e.matches('.presenter-time-sub')) && !(e.closest('.scene') && !e.matches('.scene')) && !(e.closest('.presenter-room') && !e.matches('.presenter-room')) && !e.closest('.presenter-solo-hint, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-pace, .presenter-time-bar, .presenter-elapsed, .presenter-live-frame')).map((e, i) => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`);   // (round 245: the strip itself and the kept Set up row are measured too; only the chips inside the strip may come and go)
    for (const [width, height] of [[1366, 520], [1366, 768], [1920, 1080], [768, 1024]]) {
      if (!await presenterAt(width, height, '')) { problems.push('presenter hold ' + width + 'x' + height + ': the presenter view did not open'); continue; }
      const resting = JSON.parse(await everyRect()), frameResting = await liveFrame();
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(1000);
      const holding = JSON.parse(await everyRect()), frameHolding = await liveFrame();
      const moved = rectChanges(resting, holding);
      check(resting.length > 20 && resting.length === holding.length && !moved.length, 'presenter hold ' + width + 'x' + height + ': pressing Hold moved or resized ' + resting.length + '/' + holding.length + ' ' + moved.slice(0, 4).join(' | '));
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(500);   // (Release: the next size starts with the audience not held)
      check(frameHolding.chip && frameResting.floats && frameHolding.floats && frameResting.strip === frameHolding.strip, 'presenter hold ' + width + 'x' + height + ': the hold chip is not in the status strip above the slide, the live frame is in the flow of the page, or the strip moved: ' + JSON.stringify([frameResting, frameHolding]));
    }
    // round 225: Start moves nothing of the presenter view by a pixel (round 245: the kept Set up row keeps its closed "Set up ›" line, never an empty band)
    for (const [width, height] of [[1366, 768], [1920, 1080], [768, 1024]]) {
      await evaluate(`Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); 1`);   // (a fresh clock: the page must not write the running one back as it unloads)
     
      if (!await presenterAt(width, height, '')) { problems.push('presenter start ' + width + 'x' + height + ': the presenter view did not open'); continue; }
      const resting = JSON.parse(await everyRect());
      const rowShown = await evaluate(`!!document.querySelector('.presenter-setup:not([hidden])')`);
      await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(900);
      const running = JSON.parse(await everyRect());
      const moved = resting.filter(line => !running.includes(line)).concat(running.filter(line => !resting.includes(line)).map(line => 'NEW ' + line));
      check(rowShown && await evaluate(`!!document.querySelector('.presenter-setup:not([hidden])')`) && !moved.length, 'presenter start ' + width + 'x' + height + ': Start moved or resized ' + moved.slice(0, 4).join(' | ') + (rowShown ? '' : ' (the Set up row was not shown at rest)') + ' AFTER ' + running.filter(l => /presenter-top|time-sub|rows|speaker|setup-slot/.test(l)).join(' | '));
    }
    // round 225: a talk version that plays is named in the presenter view's top bar
    if (await presenterAt(1366, 768, '?route=v-5min')) check(await evaluate(`(c => !!c && !c.hidden && c.textContent.trim().length > 1 && c.getBoundingClientRect().right <= document.querySelector('.presenter-head').getBoundingClientRect().right)(document.querySelector('.presenter-route-button'))`), 'presenter route: the talk version that plays is not named in the top bar');
    else problems.push('presenter route: the presenter view did not open');
    // round 225: in a viewer's window the first Esc after B shows the slide again (as the guide says)
    await evaluate(`Storage.prototype.setItem = () => {}; sessionStorage.clear(); 1`);   // (no presenter view to come back)
    await call('Page.navigate', { url: pathToFileURL(page).href }); await waitFor(PAGE_STARTED, 60000); await sleep(1200);
    await evaluate(`document.body.focus(); 1`); await press('b'); await sleep(300);
    const blacked = await evaluate(`document.getElementById('deck').classList.contains('is-blank')`);
    await press('Escape'); await sleep(300);
    check(blacked && !await evaluate(`document.getElementById('deck').classList.contains('is-blank')`), 'viewer: the first Esc after B did not show the slide again (' + blacked + ')');
    if (!await presenterAt(1366, 768, '')) problems.push('presenter: the presenter view did not open');
    else {
      // round 225 final: Full screen sits next to Exit in the corner (two auto margins had put it in the middle of the bar); the button is added by hand when this browser has no full screen
      check(await evaluate(`(() => { const exit = document.querySelector('.presenter-exit'); let full = document.querySelector('.presenter-nav-fullscreen'); if (!full && !document.fullscreenEnabled) { full = document.createElement('button'); full.className = 'presenter-nav-fullscreen'; full.textContent = 'F'; exit.before(full); } return !!full && exit.getBoundingClientRect().left - full.getBoundingClientRect().right < 12; })()`), 'presenter 1366x768: Full screen is not next to Exit in the top bar');
      const names = ['.presenter-preview-box', '.presenter-top', '.presenter-controls', '.presenter-nav'];
      const before = await Promise.all(names.map(geometry));
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(1200);
      const after = await Promise.all(names.map(geometry));
      names.forEach((name, i) => check(before[i] && after[i] && before[i][1] === after[i][1] && before[i][3] === after[i][3], 'presenter hold: ' + name + ' moved or changed height (' + JSON.stringify([before[i], after[i]]) + ')'));
      check(await evaluate(`(s => { const r = s && s.getBoundingClientRect(), room = document.querySelector('.presenter-room').getBoundingClientRect(), main = document.querySelector('.presenter-main').getBoundingClientRect(), p = document.querySelector('.presenter-preview-box').getBoundingClientRect(), head = document.querySelector('.presenter-next-head').getBoundingClientRect(); const off = b => r.right <= b.left || b.right <= r.left || r.bottom <= b.top || b.bottom <= r.top; return !!r && !!s.closest('.presenter-room') && r.bottom <= main.top + 1 && r.top >= room.top - 1 && off(p) && off(head); })(document.querySelector('.presenter-state:not([hidden])'))`), 'presenter hold: the hold chip is not in the status strip above the slide, or covers the slide, the Next line or the Next picture (round 245)');
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(600);
      const nextColor = await evaluate(`getComputedStyle(document.querySelector('.presenter-nav-next')).backgroundColor`);
      check(/^rgb\(/.test(nextColor) && !/\//.test(nextColor), 'presenter: Next is see-through at rest (' + nextColor + ')');
      await evaluate(`document.querySelectorAll('.presenter-open-drawer')[1].click(); 1`); await sleep(900);
      const keys = await Promise.all(['.keys-drawer', '.presenter-head'].map(geometry));
      check(keys[0][1] >= keys[1][1] + keys[1][3], 'presenter keys: the key list starts at ' + keys[0][1] + ', over the top bar (ends at ' + (keys[1][1] + keys[1][3]) + ')');
      const small = await evaluate(`[...document.querySelectorAll('.presenter-head > button, .presenter-notes-label button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().height))`);
      await press('Escape');
      if (await presenterAt(2560, 1440, '')) {
        const big = await evaluate(`[...document.querySelectorAll('.presenter-head > button, .presenter-notes-label button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().height))`);
        check(Math.min(...big) > Math.min(...small), 'presenter 2560x1440: the top bar and notes buttons are no larger than at 1366 (' + Math.min(...big) + ' against ' + Math.min(...small) + ' px high)');
        // round 214: the empty band between the Speaker row and Coming up stays small at 2560x1440
        const gap = await evaluate(`(up => { let before = up.closest('.presenter-upnext').previousElementSibling; while (before && !before.getClientRects().length) before = before.previousElementSibling; return up.getBoundingClientRect().top - before.getBoundingClientRect().bottom; })(document.querySelector('.presenter-upnext-row'))`);   // (from the last row shown above Coming up: the Speaker row, or the checks row when it is there)
        check(gap < 80, 'presenter 2560x1440: ' + Math.round(gap) + ' px of empty room between the Speaker row and Coming up (80 at most)');
      }
      await viewport(1366, 768);
      // round 211: a text box of the Texts drawer has the keyboard. One Esc leaves the box and closes the drawer; leaving the presenter view by its X then raises no error
      if (await presenterAt(1366, 768, '')) {
        const before = errors.length;
        await press('t'); await sleep(600);
        await click(`document.querySelector('.texts-drawer textarea, .texts-drawer input[type="text"]')`); await sleep(300);
        await press('Escape'); await sleep(400);
        check(await evaluate(`!document.querySelector('.presenter-drawer.is-open') && !document.activeElement.closest('.presenter-drawer')`), 'presenter texts: one Esc did not leave the box and close the drawer');
        await press('t'); await sleep(600);
        await click(`document.querySelector('.texts-drawer textarea, .texts-drawer input[type="text"]')`); await sleep(300);
        await click(`document.querySelector('.presenter-exit')`); await sleep(1000);
        check(errors.length === before, 'presenter texts: closing the presenter view with a box focused raised ' + errors.slice(before, before + 2).join(' | '));
      }
      // round 216 final: a rehearsal stops the clock; Home (not a move on) leaves it stopped
      if (await presenterAt(1366, 768, '')) {
        const rehearse = `(e => { if (!e) return false; e.click(); return true; })(document.querySelector('.presenter-view [data-tool="rehearse"], .presenter-view .presenter-rehearse, .presenter-view [data-action="rehearse"]'))`;
        await press('ArrowRight'); await sleep(800);
        if (await evaluate(rehearse)) {
          await sleep(1200); await press('ArrowRight'); await sleep(2200, true); await press('ArrowRight'); await sleep(1200);
          await evaluate(rehearse); await sleep(1500);
          const paused = () => evaluate(`document.querySelector('.presenter-timer').classList.contains('is-paused')`);
          check(await paused(), 'presenter rehearsal: the clock did not stop with the rehearsal');
          await press('Home'); await sleep(2200, true);
          check(await paused(), 'presenter rehearsal: Home started the stopped clock again');
        } else problems.push('presenter rehearsal: no Rehearse button');
      }

      // round 217: opening and closing the presenter view ten times leaves no panel behind (elements off the page, listeners)
      if (await presenterAt(1366, 768, '')) {
        const memory = async () => {   // (taken with the view closed, and the list of elements the browser hands over is let go again: a held list keeps what was on the page alive)
          await evaluate(`new Promise(done => setTimeout(() => requestAnimationFrame(() => setTimeout(done, 0)), 400))`);   // (round 252: the same settle before both counts: the page's short timers (a fade out) have run, however slow the machine is)
          await call('HeapProfiler.collectGarbage'); await sleep(250); await call('HeapProfiler.collectGarbage');
          const proto = (await call('Runtime.evaluate', { expression: 'HTMLElement.prototype' })).result.result;
          const found = (await call('Runtime.queryObjects', { prototypeObjectId: proto.objectId })).result.objects;
          const counted = await call('Runtime.callFunctionOn', { objectId: found.objectId, functionDeclaration: 'function () { let n = 0, views = 0; for (const e of this) { try { if (!e.isConnected) { n++; if (e.classList.contains(\'presenter-view\')) views++; } } catch (x) { /* a prototype object */ } } return { n, views }; }', returnByValue: true });
          await call('Runtime.releaseObject', { objectId: found.objectId });
          const { n, views } = counted.result.result.value || {};
          return { detached: n, views, listeners: (await call('Memory.getDOMCounters')).result.jsEventListeners };
        };
        const cycle = async () => { await press('Escape'); await sleep(500); await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(900); };
        await cycle(); await cycle(); await press('Escape'); await sleep(500);   // (the first openings fill the caches that stay)
        const first = await memory();
        for (let i = 0; i < 10; i++) { await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(900); await press('Escape'); await sleep(500); }
        const last = await memory();
        check(Number.isFinite(first.detached) && last.detached <= first.detached + 40, 'presenter leak: ' + (last.detached - first.detached) + ' more elements off the page after 10 more openings (' + JSON.stringify([first, last]) + ')');
        check(last.views === 0, 'presenter leak: ' + last.views + ' closed presenter views still held in memory (round 252: an observer or a timer of the closed view keeps it alive)');
        check(last.listeners <= first.listeners + 60, 'presenter leak: ' + (last.listeners - first.listeners) + ' more listeners after 10 more openings');
      }
    }
}

/** The part presenter226. */
export async function presenter226(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, check } = ctx;
    // ---- round 226: presenter view fixes (Set up box fits and Esc closes only it, Hold label centred, next picture never under the time card at 960x540, More above toasts, Settings above the lesson bars, notes show the line of this screen)
    const presenterAt = opened(problems, 'ui_r221_226 presenterAt', async (width, height) => {
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await evaluate(`Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
      return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
    });
    if (!await presenterAt(1366, 768)) problems.push('presenter 226: the presenter view did not open');
    else {
      await evaluate(`document.querySelector('.presenter-setup-open').click(); 1`); await sleep(500);
      const box = await evaluate(`(b => ({ open: b.classList.contains('is-open'), clipped: b.scrollHeight - b.clientHeight }))(document.querySelector('.presenter-setup'))`);
      check(box.open && box.clipped <= 1, 'presenter 226: the open Set up box is cut by ' + box.clipped + ' px (the Camera row)');
      await press('Escape'); await sleep(400);
      check(await evaluate(`!!document.querySelector('.presenter-tools') && !document.querySelector('.presenter-setup.is-open')`), 'presenter 226: Esc did not close the Set up box and keep the presenter view');
      const centre = await evaluate(`(() => { const b = document.querySelector('.presenter-hold'); if (!b) return 99; const l = b.querySelector('.presenter-tool-label'), i = b.querySelector('.ic'), r = document.createRange(); r.selectNodeContents(l); const t = r.getClientRects()[0], c = x => x.left + x.width / 2; return Math.abs(c(t) - c(i.getBoundingClientRect())); })()`);
      check(centre <= 1.5, 'presenter 226: the Hold label is ' + centre.toFixed(1) + ' px off the centre of its icon');
      const zOf = selector => evaluate(`(e => e ? +getComputedStyle(e).zIndex || 0 : 0)(document.querySelector(${JSON.stringify(selector)}))`);
      check(await zOf('.settings-panel') >= 81, 'presenter 226: the Settings panel is not above the lesson overlays (z-index 80)');
      check(await zOf('.presenter-more-panel') > 50, 'presenter 226: the More list is not above the toasts (z-index 50)');
      check(await evaluate(`(p => ['on-keys', 'on-touch'].every(c => !!document.querySelector('#stage .scene.is-active aside.speaker-notes .' + c) || !!document.querySelector('.presenter-notes .' + c)))(1)`), 'presenter 226: the first notes have no on-keys / on-touch lines');
    }
    if (await presenterAt(960, 540)) {
      const over = await evaluate(`(() => { const p = document.querySelector('.presenter-preview-box'), t = document.querySelector('.presenter-top'); if (!p.getClientRects().length) return 0; return Math.max(0, p.getBoundingClientRect().bottom - t.getBoundingClientRect().top); })()`);
      check(over <= 1, 'presenter 226 at 960x540: the next picture runs ' + Math.round(over) + ' px under the time card');
      const off = await evaluate(`(c => c.getBoundingClientRect().bottom - innerHeight)(document.querySelector('.presenter-controls'))`);
      check(off <= 1, 'presenter 226 at 960x540: the controls are ' + Math.round(off) + ' px off the bottom of the window');
    } else problems.push('presenter 226: the presenter view did not open at 960x540');
    await viewport(1366, 768);
}

/** The part present227. */
export async function present227(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, check } = ctx;
    // ---- round 227: Coming up fills a tall presenter column (no dead band under the Speaker row), the black-screen label is one line at the bottom, a struck-out line is drawn above the words, the thank-you slide's words sit above the fireworks
    const open227 = async (width, height) => {
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await evaluate(`Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
      return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
    };
    if (!await open227(1920, 1080)) problems.push('present 227: the presenter view did not open at 1920x1080');
    else {
      const band = await evaluate(`(() => { const sp = document.querySelector('.presenter-speaker'), up = document.querySelector('.presenter-upnext > *:not([hidden])'); if (!sp || !up) return 9999; return Math.round(up.getBoundingClientRect().top - sp.getBoundingClientRect().bottom); })()`);
      check(band <= 40, 'present 227: a ' + band + ' px dead band between the Speaker row and Coming up at 1920x1080');
      await press('b'); await sleep(500);
      const label = await evaluate(`(c => { if (!c || c.hidden) return null; const r = c.getBoundingClientRect(), main = document.querySelector('.presenter-main').getBoundingClientRect(); return { words: c.textContent, inStrip: !!c.closest('.presenter-room'), above: r.bottom <= main.top + 1, oneLine: r.height <= 30, badge: getComputedStyle(document.querySelector('.presenter-main'), '::after').content }; })(document.querySelector('.presenter-state[data-state="blank"]'))`);
      check(label && /black/i.test(label.words) && label.inStrip && label.above && label.oneLine && label.badge === 'none', 'present 227: the black screen is not said in one line of the status strip above the slide (round 245: no label over the slide) ' + JSON.stringify(label));
    }
    if (await open227(1366, 768)) {
      const strike = await evaluate(`(() => { const scene = document.querySelector('#stage > section.scene.is-active'), p = document.createElement('p'); p.textContent = 'Crossed out'; p.setAttribute('data-reveal-step', '1'); p.setAttribute('data-reveal-effect', 'strike'); p.classList.add('is-revealed'); scene.appendChild(p); const c = getComputedStyle(p); const out = c.textDecorationLine + '|' + c.textDecorationColor + '|' + c.backgroundImage; p.remove(); return out; })()`);
      check(/line-through/.test(strike) && !/gradient/.test(strike) && !/rgba\(0, 0, 0, 0\)/.test(strike), 'present 227: a struck-out line is not drawn above the words (' + strike + ')');
      const above = await evaluate(`(c => c ? getComputedStyle(c).position + '|' + getComputedStyle(c).zIndex : 'none')(document.querySelector('#stage .scene[data-name="thanks"] .thanks-contact > div'))`);
      check(above === 'relative|1', 'present 227: the thank-you words are not above the fireworks (' + above + ')');
    } else problems.push('present 227: the page did not open at 1366x768');
    await viewport(1366, 768);
}

/** The part presenterReduced235. */
export async function presenterReduced235(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, emulateMedia, check } = ctx;
    // ---- round 235: the presenter view's layout with the system's "reduce motion" on (it changes how things move, never where they end up): the controls inside the window at 960x540, no dead band under the Speaker row at 1920x1080
    await emulateMedia('', 'reduce');
    const openAt = opened(problems, 'ui_r221_226 openAt', async (width, height) => {
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await evaluate(`Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
      return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
    });
    if (await openAt(960, 540)) {
      check(await evaluate(`matchMedia('(prefers-reduced-motion: reduce)').matches`), 'presenter reduced 235: the page does not see reduced motion');
      const over = await evaluate(`(() => { const p = document.querySelector('.presenter-preview-box'), t = document.querySelector('.presenter-top'); if (!p.getClientRects().length) return 0; return Math.max(0, p.getBoundingClientRect().bottom - t.getBoundingClientRect().top); })()`);
      check(over <= 1, 'presenter reduced 235 at 960x540: the next picture runs ' + Math.round(over) + ' px under the time card');
      const off = await evaluate(`(c => c.getBoundingClientRect().bottom - innerHeight)(document.querySelector('.presenter-controls'))`);
      check(off <= 1, 'presenter reduced 235 at 960x540: the controls are ' + Math.round(off) + ' px off the bottom of the window');
    } else problems.push('presenter reduced 235: the presenter view did not open at 960x540');
    if (await openAt(1920, 1080)) {
      const band = await evaluate(`(() => { const sp = document.querySelector('.presenter-speaker'), ck = document.querySelector('.presenter-checks'), up = document.querySelector('.presenter-upnext > *:not([hidden])'); if (!sp || !up) return 9999; const above = ck && ck.getClientRects().length && !ck.closest('.presenter-setup-slot') ? ck : sp; return Math.round(up.getBoundingClientRect().top - above.getBoundingClientRect().bottom); })()`);   /* (the "Animations off" row is a real row: the band is the room between Coming up and what is above it) */
      check(band <= 40, 'presenter reduced 235: a ' + band + ' px dead band between the Speaker row and Coming up at 1920x1080');
    } else problems.push('presenter reduced 235: the presenter view did not open at 1920x1080');
    await emulateMedia('', 'no-preference');
    await viewport(1366, 768);
}

/** The part settings224. */
export async function settings224(ctx) {
  const { page, evaluate, problems, viewport, press, check, freshPage } = ctx;
    // ---- round 224: a low presenter window (More panel inside the window, every tool in view, no tab of a closed drawer showing) and Settings ("/" and the empty search's shortcuts, a steady scrollbar gutter)
    const open = opened(problems, 'ui_r221_226 open', async (width, height) => {
      await viewport(width, height);
      if (!await freshPage()) return false;
      await sleep(1500); return true;
    });
    if (await open(1366, 520)) {
      await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
      await evaluate(`document.querySelector('.presenter-more').click(); 1`); await sleep(500);
      const panel = await evaluate(`(p => { const r = p.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), p.scrollHeight > p.clientHeight ? getComputedStyle(p).overflowY : 'fits']; })(document.querySelector('.presenter-more-panel'))`);
      check(panel[0] >= 0 && panel[1] <= 520 && panel[2] !== 'visible', 'presenter 1366x520: the More panel leaves the window (' + JSON.stringify(panel) + ')');
    } else problems.push('presenter 1366x520: did not start');
    if (await open(700, 500)) {
      await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
      const out = await evaluate(`[...document.querySelectorAll('.presenter-tools > button')].filter(b => b.getClientRects().length && b.getBoundingClientRect().right > innerWidth + 1).map(b => b.className).join(',')`);
      check(!out, 'presenter 700x500: tools cut off at the right edge (' + out + ')');
      const tab = await evaluate(`(b => !b || b.getBoundingClientRect().right <= 0)(document.querySelector('.texts-tabs [data-tab=images]'))`);
      check(tab, 'presenter 700x500: a tab of the closed Texts drawer shows at the left edge');
    } else problems.push('presenter 700x500: did not start');
    if (await open(1366, 768)) {
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      check(await evaluate(`getComputedStyle(document.getElementById('settingsSections')).scrollbarGutter.startsWith('stable')`), 'settings: the page list keeps its scrollbar gutter');
      await evaluate(`document.getElementById('settingsNav').querySelector('button').focus(); 1`); await press('/'); await sleep(300);
      check(await evaluate(`document.activeElement.id === 'settingsSearch' && !document.getElementById('settingsSearchSuggest').hidden && document.querySelectorAll('#settingsSearchSuggest button').length === 3`), 'settings: "/" does not go to Find a setting with three places to start');
      await evaluate(`document.querySelector('#settingsSearchSuggest button').click(); 1`); await sleep(300);
      check(await evaluate(`document.getElementById('settingsSearchSuggest').hidden && !!document.querySelector('.is-flash')`), 'settings: a place offered by the empty search is not shown and lit up');
    } else problems.push('settings 224: did not start');
}

/** The part editor225. */
export async function editor225(ctx) {
  const { page, evaluate, waitFor, problems, viewport, press, check, freshPage } = ctx;
    // ---- round 225 editor desk: Undo back to the opened file says so at once; the slide list has + New slide and one ⋯ (round 253); the View menu's two panel rows have different icons; More options rows have space between them
    await viewport(1366, 768);
    if (!await freshPage()) { problems.push('editor 225: the page did not start clean'); return; }
    await sleep(1500);
    await press('e'); await waitFor(`!!document.querySelector('.editor-canvas')`, 10000); await sleep(900);
    check(!await evaluate(`!!document.querySelector('.draft-ask')`), 'editor 225: the editor asks about a draft a part before left');
    await evaluate(`[...document.querySelectorAll('button')].find(b => /Look around|See the example/.test(b.textContent))?.click(); 1`); await sleep(500);
    const status = () => evaluate(`document.querySelector('.editor-status').classList.contains('is-unsaved')`);
    await evaluate(`document.querySelector('.editor-dock-head .editor-dock-more').click(); 1`); await sleep(300);   // (round 253: Duplicate is in the slide list's ⋯ menu)
    await evaluate(`document.querySelector('.editor-menu:not([hidden]) [data-menu="duplicate-slide"]').click(); 1`); await sleep(600);
    check(await status(), 'editor: a change did not show as not saved');
    await evaluate(`document.activeElement && document.activeElement.blur(); document.querySelector('[data-action=undo]').click(); 1`); await sleep(500);
    check(!await status(), 'editor: Undo back to the opened file still says Not saved yet half a second later');
    const actions = await evaluate(`({ bottom: [...document.querySelectorAll('.editor-slide-actions button')].filter(b => b.getClientRects().length).map(b => b.dataset.action), more: document.querySelectorAll('.editor-dock-head .editor-dock-more').length })`);
    check(actions.bottom.join() === 'add-slide' && actions.more === 1, 'editor: the slide list has not + New slide and one ⋯ for the slide actions (round 253): ' + JSON.stringify(actions));
    const gap = await evaluate(`(d => { d.open = true; const [a, b] = [...d.querySelectorAll(':scope > label.editor-check')].slice(0, 2).map(e => e.getBoundingClientRect()); return b.top - a.bottom; })(document.querySelector('details[data-more=slideTalk]'))`);
    check(gap >= 6, 'editor: the More options rows touch (' + gap + ' px between Hide and Extra slide)');
    await evaluate(`[...document.querySelectorAll('.editor-menubar button')].find(b => b.textContent.trim() === 'View')?.click(); 1`); await sleep(400);
    const icons = await evaluate(`['pin-left', 'pin-right'].map(id => (document.querySelector('[data-command="' + id + '"] svg') || {}).innerHTML || '')`);
    check(icons[0] && icons[1] && icons[0] !== icons[1], 'editor: View > the slide list and the settings panel rows share one icon');
    await press('Escape'); await sleep(300);
}

/** The part focus225. */
export async function focus225(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, check } = ctx;
    // ---- round 225: Focus mode (Ctrl+Shift+F): only the slide and a small bar; Esc leaves it; the bar's Next goes on
    await viewport(1366, 768);
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('focus 225: did not start'); return; }
    await sleep(1500);
    await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(1500);
    await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(1200);   // (a draft the part before left behind: discarded)
    if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 10000)) { problems.push('focus 225: the editor did not open'); return; }
    await sleep(900);
    await evaluate(`[...document.querySelectorAll('button')].find(b => /Look around|See the example/.test(b.textContent))?.click(); 1`); await sleep(600);
    const state = () => evaluate(`(() => { const e = document.querySelector('.editor'), b = document.querySelector('.editor-focus-bar'), shown = x => !!x && x.getClientRects().length > 0; return { open: !e.hidden, focus: e.classList.contains('is-focus'), bar: shown(b), slides: shown(document.querySelector('.editor-slides')), status: shown(document.querySelector('.editor-statusbar')), text: b ? b.querySelector('.focus-slide').textContent : '' }; })()`);
    const chord = () => evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true })); 1`);
    await chord(); await sleep(700);
    let at = await state();
    check(at.focus && at.bar && !at.slides && !at.status, 'focus 225: Ctrl+Shift+F did not leave only the slide and the bar: ' + JSON.stringify(at));
    check(await evaluate(`(() => { const bar = document.querySelector('.editor-focus-bar').getBoundingClientRect(), box = document.querySelector('.editor-stage-box').getBoundingClientRect(), form = document.querySelector('.editor-form'); return box.bottom <= bar.top + 1 && getComputedStyle(document.querySelector('.editor-focus-bar')).opacity >= .85 && (!form || !form.getClientRects().length); })()`), 'focus 225 final: the slide runs under the bar, the bar is faint, or the form view stays on');
    await evaluate(`document.querySelector('.editor-focus-bar [data-focus="next"]').click(); 1`); await sleep(500);
    check(/2/.test((await state()).text), 'focus 225: the bar\'s Next did not go to slide 2');
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); 1`); await sleep(700);
    at = await state();
    check(at.open && !at.focus && at.slides && at.status && !at.bar, 'focus 225: Esc did not bring the panels back (or closed the editor): ' + JSON.stringify(at));
    // round 226: with an element selected, one Esc also leaves Focus mode (the hint says so)
    await chord(); await sleep(700);
    const spot = await evaluate(`(() => { const e = document.querySelector('.editor-stage section.scene.is-active h1, .editor-stage section.scene.is-active h2, .editor-stage section.scene h2, .editor-stage section.scene h1'); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + Math.min(r.width / 2, 60), r.y + r.height / 2]; })()`);
    if (spot) {
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: spot[0], y: spot[1], button: 'left', clickCount: 1 }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: spot[0], y: spot[1], button: 'left', clickCount: 1 }); await sleep(500);
      await evaluate(`document.activeElement && document.activeElement.blur && document.activeElement.blur(); 1`);
      const picked = await evaluate(`!!document.querySelector('.editor-stage .is-editor-selected')`);
      await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); 1`); await sleep(700);
      at = await state();
      check(picked && at.open && !at.focus && at.slides, 'focus 226: Esc with a selected element did not leave Focus mode (selected ' + picked + '): ' + JSON.stringify(at));
    } else problems.push('focus 226: no heading to select on the slide');
}

/** The part wow225. */
export async function wow225(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, middle, mouse, click, check } = ctx;
    // ---- round 225 wow: the cover title rises word by word out of a mask, 80 ms apart; in + New slide a tile that rests under the pointer for half a second plays its click steps once and goes back to the still
    await viewport(1366, 768);
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('wow 225: did not start'); return; }
    await sleep(1500);
    const rise = await evaluate(`(() => { const parts = [...document.querySelector('section.scene[data-name="title"] h1.template-title').querySelectorAll('.split-part')]; const look = parts.map(p => getComputedStyle(p)); return { count: parts.length, name: look[0] && look[0].animationName, gap: look[1] ? parseFloat(look[1].animationDelay) - parseFloat(look[0].animationDelay) : 0 }; })()`);
    check(rise.count > 1 && rise.name === 'hero-word-in' && rise.gap >= 0.06 && rise.gap <= 0.07, 'wow 225: the cover title does not rise word by word 60 to 70 ms apart (round 297: 65 ms, on purpose): ' + JSON.stringify(rise));
    await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(1500);
    await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(1000);
    await evaluate(`[...document.querySelectorAll('button')].find(b => /Look around|See the example/.test(b.textContent))?.click(); 1`); await sleep(600);
    await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1400);
    const tile = `[...document.querySelectorAll('.editor-template-grid span')].find(t => t.textContent.trim() === 'Bullet points, one per click').closest('.layout-tile')`;
    const peeking = () => evaluate(`(t => ({ moving: !t.querySelector('.editor-thumb').classList.contains('still-slide'), pressed: !!t.querySelector('.layout-preview-pill[aria-pressed="true"]') }))(${tile})`);
    const at = await middle(tile + `.querySelector('.editor-thumb')`);
    if (!at) { problems.push('wow 225: the layout tile was not found'); return; }
    if (!await waitFor(`(g => { const v = g.getBoundingClientRect(); return [...g.querySelectorAll('.layout-tile:not([hidden])')].every(t => { const r = t.getBoundingClientRect(); return r.bottom < v.top - 300 || r.top > v.bottom + 300 || !!t.querySelector('.editor-thumb-stage > *'); }); })(document.querySelector('.editor-template-grid'))`, 15000)) problems.push('wow 225: the layout pictures near the view were not built');
    await evaluate(`new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => done(1)))))`);   // (the scroll above builds the pictures that came near, a few a frame: the pointer comes when they are drawn)
    // (timed by the page's own clock, round 252: the pointer comes from outside every tile (the middle less 40 px was still on this 252 px tile, so its half second
    //  had started a move earlier), and the page notes when the pointer enters and leaves the tile and when its thumbnail starts and stops playing)
    await mouse('mouseMoved', 5, 5, { button: 'none' });
    if (!await waitFor(`!document.querySelector('.editor-template-grid .editor-thumb:not(.still-slide)')`, 8000)) problems.push('wow 225: a tile still played with the pointer away from the grid');
    await evaluate(`(t => { const thumb = t.querySelector('.editor-thumb'), log = window.__peek = { over: [], out: [], play: [], still: [] }; let still = true;
      t.addEventListener('pointerover', e => { if (!t.contains(e.relatedTarget)) log.over.push(performance.now()); });
      t.addEventListener('pointerout', e => { if (!t.contains(e.relatedTarget)) log.out.push({ at: performance.now(), moving: !thumb.classList.contains('still-slide') }); });
      new MutationObserver(() => { const now = thumb.classList.contains('still-slide'); if (now === still) return; still = now; (now ? log.still : log.play).push({ at: performance.now(), pressed: !!t.querySelector('.layout-preview-pill[aria-pressed="true"]') }); }).observe(thumb, { attributes: true, attributeFilter: ['class'] }); })(${tile}); 1`);
    const peekLog = () => evaluate(`window.__peek`);
    await mouse('mouseMoved', at[0], at[1], { button: 'none' });
    const played = await waitFor(`window.__peek.play.length > 0`, 8000);
    let log = await peekLog();
    const after = log.over.length && log.play.length ? Math.round(log.play[0].at - log.over[0]) : -1;
    check(played && log.over.length === 1, 'wow 225: the tile did not play its steps under the pointer: ' + JSON.stringify(log));
    check(!played || after >= 500, 'wow 225: a tile played ' + after + ' ms after the pointer came, before half a second');
    check(!played || (after <= 950 && !log.play[0].pressed), 'wow 225: the tile did not play its steps after half a second under the pointer (' + after + ' ms), or its Preview button changed: ' + JSON.stringify(log));
    const stopped = await waitFor(`window.__peek.still.length > 0`, 8000);
    log = await peekLog();
    const ran = stopped && played ? Math.round(log.still[0].at - log.play[0].at) : -1, back = stopped ? Math.round(log.still[0].at - log.over[0]) : -1;
    check(stopped && ran >= 1000 && back <= 3250 && !log.out.length, 'wow 225: the tile did not play its steps (' + ran + ' ms) and return to its still about 1.5 seconds later (' + back + ' ms after the pointer came): ' + JSON.stringify(log));
    await mouse('mouseMoved', 5, 5, { button: 'none' }); await sleep(300);
    await mouse('mouseMoved', at[0], at[1], { button: 'none' });
    if (!await waitFor(`window.__peek.play.length > 1`, 8000)) problems.push('wow 225: the tile did not play again when the pointer came back: ' + JSON.stringify(await peekLog()));
    await mouse('mouseMoved', 5, 5, { button: 'none' }); await sleep(300);
    log = await peekLog();
    const left = log.out[log.out.length - 1], end = log.still[log.still.length - 1];
    check(!(await peeking()).moving && log.still.length === 2 && left && left.moving && end.at - left.at < 100, 'wow 225: leaving the tile did not stop the peek: ' + JSON.stringify(log));
}

/** The part editor226. */
export async function editor226(ctx) {
  const { page, viewport, evaluate, waitFor, check, startEditor, press } = ctx;
    // ---- round 226 editor: ▶ Play on the canvas ends with the editor
    await viewport(1366, 768);
    if (!await startEditor(1366, 768, false, page, 'numbers')) { check(false, 'editor226: the editor did not open'); return; }
    const STOP = `!!document.querySelector('.is-playing-preview')`;
    await evaluate(`(b => { b.dataset.action = 'play-slide'; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); })(document.createElement('button'))`);
    check(await waitFor(STOP, 4000), 'editor226: Play slide did not start playing on the canvas');
    await evaluate(`document.querySelector('.editor-bar [data-action="close"]').click(); 1`);
    check(await waitFor(`!document.getElementById('deck').classList.contains('is-editing')`, 6000), 'editor226: the editor did not close while the slide played');
    await evaluate(`document.body.focus(); 1`); await press('e');
    await waitFor(`!!document.querySelector('.editor-canvas section.scene')`, 10000);
    check(!await waitFor(STOP, 600), 'editor226: the slide still plays after the editor was closed and opened again');
}

/** The part check226. */
export async function check226(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, check } = ctx;
    // ---- round 226: Check my slides on the shipped demo finds no text without its Dutch or French translation, and the chapter bar's pointer target is 24 px high
    await evaluate(`(b => b && b.click())(document.querySelector('.presenter-exit')); try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`); await sleep(300);   // (the flows before may leave the presenter view open: it is closed, then its place is not kept)
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('check 226: did not start'); return; }
    await sleep(1500);
    await evaluate(`document.dispatchEvent(new MouseEvent('mousemove', { clientX: 600, clientY: 700, bubbles: true })); 1`); await sleep(500);   // (the bar waits while the pointer rests)
    const bar = await evaluate(`(() => { const bar = document.querySelector('.chapter-bar'), box = bar.getBoundingClientRect(), x = box.x + box.width / 2, at = dy => { const e = document.elementFromPoint(x, box.y + dy); return e === bar || bar.contains(e); }; after = getComputedStyle(bar, '::after'); return { above: at(-4), below: at(Math.min(box.height + 4, innerHeight - 1 - box.y)), target: Math.round(box.height - parseFloat(after.top) - parseFloat(after.bottom)), outside: at(-9) || (box.y + box.height + 9 < innerHeight && at(box.height + 9)), box: [box.x, box.y, box.width, box.height], deck: document.querySelector('.deck').className, el: String(document.elementFromPoint(x, box.y + 4).className) }; })()`);
    check(bar.above && bar.below && bar.target >= 24 && !bar.outside, 'check 226: the chapter bar is not a 24 px high target (round 292: it lies at the window\'s bottom edge, its target is checked inside the window): ' + JSON.stringify(bar));
    await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(1500);
    await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(1000);
    await evaluate(`[...document.querySelectorAll('button')].find(b => /Look around|See the example/.test(b.textContent))?.click(); 1`); await sleep(600);
    await evaluate(`[...document.querySelectorAll('.editor [role=tab], .editor-tabs button')].find(b => b.textContent.startsWith('All slides'))?.click(); 1`); await sleep(600);
    await evaluate(`document.querySelector('[data-action="check-deck"]')?.click(); 1`);
    if (!await waitFor(`!!document.querySelector('.editor-check-summary')`, 30000)) { problems.push('check 226: Check my slides gave no result'); return; }
    const summary = await evaluate(`document.querySelector('.editor-check-summary').textContent`);
    check(!/not translated|niet vertaald|non traduit/i.test(summary), 'check 226: the demo has texts not translated yet: ' + summary);
}

/** The part final226. */
export async function final226(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, middle, mouse, check } = ctx;
    // ---- round 226 final: a chapter bar segment is what the pointer hits (its hover card shows), (the show pack's Dutch words: tests/editor-text-key.test.mjs)
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('final 226: did not start'); return; }
    await sleep(1500);
    await evaluate(`document.dispatchEvent(new MouseEvent('mousemove', { clientX: 600, clientY: 700, bubbles: true })); 1`); await sleep(500);
    const seg = await evaluate(`(() => { const bar = document.querySelector('.controls .chapter-bar'), buttons = [...bar.querySelectorAll('button')]; buttons.forEach((b, i) => { if (i >= 12) b.classList.add('is-off-route'); }); bar.classList.remove('is-dense', 'is-long'); const b = buttons[3], r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { x: r.x + r.width / 2, y: r.y + r.height / 2, button: !!e && (e === b || b.contains(e)) }; })()`);
    check(seg.button, 'final 226: at the middle of a chapter bar segment the pointer hits something else than the segment');
    await mouse('mouseMoved', seg.x, seg.y, { button: 'none' }); check(await waitFor(`(b => b.matches(':hover') && getComputedStyle(b.querySelector('.chapter-tip')).opacity === '1')(document.querySelectorAll('.controls .chapter-bar button')[3])`, Math.max(3 * 600, 2000)),  'final 226: hovering a chapter bar segment shows no card'); await quiet(evaluate, 600);
}
