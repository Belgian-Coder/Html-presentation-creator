// ui_flows parts present241, present243, present242, final237 (presenting, rounds 241 to 243, and final237): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=present241 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { opened } from './helpers.mjs';
import { quiet } from './quiet.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openDeck, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part present241. */
export async function present241(ctx) {
  const { here, page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, middle, mouse, drag, check } = ctx;
    // ---- Round 241 presenting: the board on B / W, the tablet confidence monitor, reconnect on a short screen, 24 px targets, the venn glow, the reading view, Settings at 200%
    const openAt = opened(problems, 'ui_present241_243 openAt', async (width, height, query = '', hash = '', touch = false, screen = null) => {
      await call('Emulation.setDeviceMetricsOverride', Object.assign({ width, height, deviceScaleFactor: 1, mobile: touch }, screen ? { screenWidth: screen[0], screenHeight: screen[1] } : {}));
      await call('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 });
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); Storage.prototype.setItem = () => {}; } catch (e) {} 1`);   // (the page that goes writes nothing more: no talk place, clock or hold comes back)
      await call('Page.navigate', { url: pathToFileURL(page).href + query + hash });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await quiet(evaluate, 1500); await evaluate(`document.body.focus(); 1`);
      return true;
    });
    const openPresenter = opened(problems, 'ui_present241_243 openPresenter', async (width, height, touch = false, screen = null) => { if (!await openAt(width, height, '', '', touch, screen)) return false; await press('p'); await waitFor(`!!document.querySelector('.presenter-tools')`, 8000); await quiet(evaluate, 1500); await sleep(300); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); });
    const pressKey = async (key, code, keyCode) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: keyCode }); await call('Input.dispatchKeyEvent', { type: 'char', key, text: key }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode }); await sleep(250, true); };
    const lineOnStage = async () => { const box = await evaluate(`(r => [r.x, r.y, r.width, r.height])(document.getElementById('stage').getBoundingClientRect())`); await drag(box[0] + box[2] * .3, box[1] + box[3] * .4, box[0] + box[2] * .6, box[1] + box[3] * .5, 10); };
    // 1. B and W with the pen: the lines show on the board above the blank, the key list shows over it; the board's lines are its own
    for (const key of ['w', 'b']) {
      if (!await openAt(1366, 768)) { problems.push('present 241: the page did not open'); break; }
      await press(key); await press('d'); await lineOnStage();
      const board = await evaluate(`(() => { const layer = document.querySelector('.ink-layer'), r = layer.getBoundingClientRect(), path = layer.querySelector('path'); const p = path && path.getBoundingClientRect(); return { paths: layer.querySelectorAll('path').length, board: document.getElementById('stage').classList.contains('is-board'), top: p ? document.elementFromPoint(p.x + p.width / 2, p.y + p.height / 2)?.closest('.ink-layer') === layer : false, bg: getComputedStyle(layer).backgroundColor }; })()`);
      check(board.paths >= 1 && board.board && board.top && board.bg === (key === 'w' ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)'), 'present 241 PR1 ' + key.toUpperCase() + ' + pen: the line is not seen on the board ' + JSON.stringify(board));
      const above = await evaluate(`(() => { const stage = document.getElementById('stage'), parts = ['media-captions', 'cam-bubble', 'picture-popout'].map(name => { const e = document.createElement('div'); e.className = name; e.textContent = 'x'; stage.appendChild(e); return e; }); const seen = parts.filter(e => getComputedStyle(e).visibility !== 'hidden').map(e => e.className); parts.forEach(e => e.remove()); return seen; })()`);
      check(above.length === 0, 'final 241: stage parts show above the board on ' + key.toUpperCase() + ': ' + JSON.stringify(above));
      const offers = await evaluate(`(() => { document.getElementById('btnSettings').click(); const o = { pdf: !document.getElementById('btnPrintInk').hidden, clear: !document.getElementById('btnClearInk').hidden }; document.getElementById('btnCloseSettings').click(); return o; })()`); await sleep(300);
      check(!offers.pdf && offers.clear, 'final 241: with only the board\'s lines, Settings offers Save drawings as a PDF (it prints none) or no Clear ' + JSON.stringify(offers));
      await evaluate(`document.body.focus(); 1`);
      await pressKey('?', 'Slash', 191);
      const keys = await evaluate(`(e => { if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + 30)?.closest('.viewer-keys') === e; })(document.querySelector('.viewer-keys'))`);
      check(keys, 'present 241 PR1 ' + key.toUpperCase() + ': the key list does not show over the board');
      await press('Escape'); await press('Escape'); await press(key);
      const slide = await evaluate(`({ paths: document.querySelectorAll('.ink-layer path').length, board: document.getElementById('stage').classList.contains('is-board') })`);
      check(slide.paths === 0 && !slide.board, 'present 241 PR1: the board\'s lines stay on the slide after ' + key.toUpperCase() + ' ' + JSON.stringify(slide));
    }
    // 2. the tablet confidence monitor (768 x 1024 upright, a mouse): the time card on top, the slide and the notes the full width, no empty band over 24 px; Start and Hold move nothing (also at 1366)
    const BANDS = `(() => { const v = document.querySelector('.presenter-view'), pad = parseFloat(getComputedStyle(v).paddingTop), foot = parseFloat(getComputedStyle(v).paddingBottom), box = v.getBoundingClientRect();
      const items = [...v.querySelectorAll(':scope > *, .presenter-side > *')].filter(e => !e.matches('.presenter-side, .presenter-drawer, .presenter-window-pop, .presenter-phone-nav') && getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect()).filter(r => r.height > 0 && r.width > 0).sort((a, b) => a.top - b.top);
      let bottom = box.top + pad, worst = 0; items.forEach(r => { worst = Math.max(worst, r.top - bottom); bottom = Math.max(bottom, r.bottom); }); return Math.round(Math.max(worst, box.bottom - foot - bottom)); })()`;
    const PLACES = `[...document.querySelectorAll('.presenter-main, .presenter-top, .presenter-next-row, .presenter-notes-pane, .presenter-setup-slot, .presenter-speaker, .presenter-upnext, .presenter-controls, .presenter-tools > button')].map(e => (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())).join(' ')`;
    for (const [width, height] of [[768, 1024], [1366, 768]]) {
      if (!await openPresenter(width, height)) { problems.push('present 241 PR2: the presenter view did not open at ' + width); continue; }
      if (width === 768) {
        const look = await evaluate(`(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { top: r('.presenter-top').top < r('.presenter-main').top, notes: r('.presenter-notes-pane').top >= r('.presenter-main').bottom && r('.presenter-notes-pane').width > innerWidth * .9, notesHigh: Math.round(r('.presenter-notes-pane').height), over: document.querySelector('.presenter-view').scrollHeight - document.querySelector('.presenter-view').clientHeight }; })()`);
        check(look.top && look.notes && look.notesHigh >= 200 && look.over <= 0, 'present 241 PR2 768x1024: not a confidence monitor (time card on top, full-width notes under the slide) ' + JSON.stringify(look));
      }
      const band = await evaluate(BANDS);
      check(band <= 24, 'present 241 PR2 ' + width + 'x' + height + ': an empty band of ' + band + ' px in the presenter view');
      const before = await evaluate(PLACES);
      await evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`); await sleep(900, true);   // (a reload may have kept the running clock and the hold: talkResume)
      const started = await evaluate(PLACES);
      check(started === before, 'present 241 PR2 ' + width + ': Start moved or resized something\n  ' + before + '\n  ' + started);
      await evaluate(`document.querySelector('.presenter-state[data-state="hold"]:not([hidden])') || document.querySelector('.presenter-tools > .presenter-hold').click(); 1`); await sleep(900, true);
      const held = await evaluate(PLACES);
      check(held === started, 'present 241 PR2 ' + width + ': Hold moved or resized something\n  ' + started + '\n  ' + held);
      if (width === 1366) {   // PR6: Message and Release are 24 px targets
        const stops = await evaluate(`[...document.querySelectorAll('.presenter-states .presenter-state-stop')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().height))`);
        check(stops.length >= 2 && stops.every(h => h >= 24), 'present 241 PR6: Message or Release is under 24 px high ' + JSON.stringify(stops));
      }
    }
    // 2b. a phone: 390 x 844 has no band; More covers the Hold strip; 320 x 640 keeps the Next line clear of the tools; Spotlight fits its button at 320 and at 640 x 360
    if (await openPresenter(390, 844, true)) {
      const band = await evaluate(BANDS);
      check(band <= 24, 'present 241 PR2 390x844: an empty band of ' + band + ' px');
      await press('ArrowRight'); await sleep(800);
      await evaluate(`document.querySelector('.presenter-tools > .presenter-hold').click(); 1`); await sleep(800);
      await evaluate(`document.querySelector('.presenter-more').click(); 1`); await sleep(800);
      const sheet = await evaluate(`(() => { const strip = document.querySelector('.presenter-states:not([hidden])'), more = document.querySelector('.presenter-more-panel'); if (!strip) return 'no strip'; const r = strip.getBoundingClientRect(), m = more.getBoundingClientRect(), x = r.x + 20, y = r.y + r.height / 2; if (y < m.top || y > m.bottom || x < m.left || x > m.right) return 'ok'; return document.elementFromPoint(x, y)?.closest('.presenter-more-panel') ? 'ok' : document.elementFromPoint(x, y)?.className; })()`);   // (round 245: the strip is above the slide; where the sheet reaches it, the sheet is on top)
      check(sheet === 'ok', 'present 241 PR4 390x844: the Hold strip shows over the More sheet (' + sheet + ')');
    }
    for (const [width, height, touch] of [[320, 640, true], [640, 360, false]]) {
      if (!await openPresenter(width, height, touch)) continue;
      const fit = await evaluate(`(() => { const label = [...document.querySelectorAll('.presenter-tools > button .presenter-tool-label')].find(l => l.textContent === 'Spotlight'); const next = document.querySelector('.presenter-next-head').getBoundingClientRect(), tools = document.querySelector('.presenter-controls').getBoundingClientRect(); return { cut: label ? label.scrollWidth - label.clientWidth : -1, overlap: Math.round(next.bottom - tools.top) }; })()`);
      check(fit.cut === 0, 'present 241 PR4 ' + width + 'x' + height + ': Spotlight is cut in its button ' + JSON.stringify(fit));
      if (width === 320) check(fit.overlap <= 0, 'present 241 PR4 320x640: the tools cover the Next line ' + JSON.stringify(fit));
    }
    // 3. a short screen: Open (or Reconnect) in the check row opens the audience window even here
    if (await openPresenter(1280, 600, false, [1280, 600])) {
      const opened = await evaluate(`(() => { window.__opened = 0; window.open = () => { window.__opened++; return null; }; const row = document.querySelector('.presenter-checks'); row.insertAdjacentHTML('beforeend', '<button type="button" data-action="reconnect">Open</button>'); row.querySelector('[data-action="reconnect"]').click(); return window.__opened; })()`);
      check(opened === 1, 'present 241 PR3: Open in the check row did not open the audience window on a short screen (' + opened + ')');
    }
    // 4. 24 px targets: Coming up is one Tab stop with arrows; the time bar's chapters are 24 px wide; the rehearsal sheet's words
    if (await openPresenter(1366, 768)) {
      const tiles = await evaluate(`(() => { const t = [...document.querySelectorAll('.presenter-upnext-tile')]; return { count: t.length, stops: t.filter(b => b.tabIndex === 0).length }; })()`);
      check(tiles.count > 1 && tiles.stops === 1, 'present 241 PR6: Coming up is not one Tab stop ' + JSON.stringify(tiles));
      const slideBefore = await evaluate(`document.querySelector('.scene.is-active').dataset.name`);
      await evaluate(`(t => t && t.focus())(document.querySelector('.presenter-upnext-tile[tabindex="0"]')); 1`);
      await press('ArrowRight');
      const moved = await evaluate(`({ on: document.activeElement.matches('.presenter-upnext-tile') && [...document.querySelectorAll('.presenter-upnext-tile')].indexOf(document.activeElement) === 1, slide: document.querySelector('.scene.is-active').dataset.name })`);
      check(moved.on && moved.slide === slideBefore, 'present 241 PR6: → in Coming up did not move along the tiles (or changed the slide) ' + JSON.stringify(moved));
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(900);   // (with its text: the key that presses a button)
      check(await evaluate(`document.querySelector('.scene.is-active').dataset.name`) !== slideBefore, 'present 241 PR6: Enter on a Coming up tile did not go to that slide');
      const segs = await evaluate(`[...document.querySelectorAll('.presenter-time-seg')].map(s => Math.round(s.getBoundingClientRect().width))`);
      check(segs.length > 1 && segs.every(w => w >= 23.5), 'present 241 PR6: a chapter of the time bar is under 24 px wide ' + JSON.stringify(segs));
    }
    // 5. the venn: "Sweet spot" keeps 4.5:1 during the glow, in all 10 themes (the glow is a rim, the label's background never changes)
    if (await openAt(1366, 768, '?templates=1', '#template-venn')) {
      await waitFor(`document.querySelector('.scene.is-active').dataset.name === 'template-venn'`, 8000); await sleep(1200, true);
      await press('ArrowRight'); await sleep(1200, true); await press('ArrowRight'); await sleep(450, true);
      const glow = await evaluate(`(() => {
        const core = document.querySelector('.scene.is-active .venn-core'), inner = core.querySelector(':scope > div > div'), label = document.querySelector('.scene.is-active .venn-core-label');
        const themes = JSON.parse(document.getElementById('deckThemes').textContent).themes, root = document.documentElement, out = {};
        const px = css => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = css; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
        const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
        const ratio = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((p, q) => q - p); return (l1 + .05) / (l2 + .05); };
        const glowing = getComputedStyle(inner, '::after').animationName, filters = [core, core.firstElementChild, inner].map(e => getComputedStyle(e).filter).filter(f => f !== 'none');
        const lr = label.getBoundingClientRect(), cx = lr.x + lr.width / 2, cy = lr.y + lr.height / 2, corner = Math.hypot(lr.width / 2, lr.height / 2) / (document.getElementById('stage').getBoundingClientRect().width / 1600);
        Object.entries(themes).forEach(([name, tokens]) => { Object.entries(tokens).forEach(([k, v]) => root.style.setProperty(k, v)); out[name] = Math.round(ratio(px(getComputedStyle(inner).backgroundColor), px(getComputedStyle(label).color)) * 100) / 100; });
        return { glowing, filters, corner: Math.round(corner), out }; })()`);
      check(glow.glowing === 'fx-venn-glow' && !glow.filters.length && glow.corner < 96 && Object.values(glow.out).length === 10 && Object.values(glow.out).every(r => r >= 4.5), 'present 241 PR7: the venn label is under 4.5:1 during the glow ' + JSON.stringify(glow));
    }
    // 6. the reading view at 1366: type of 22 px or more, lines of about 70 characters, the column in the middle
    if (await openAt(1366, 768, '?view=reading')) {
      await sleep(800);
      const text = await evaluate(`(() => { const p = [...document.querySelectorAll('.rv-page > p:not(.rv-count)')][0], page = document.querySelector('.rv-page'), r = p.getBoundingClientRect(), pr = page.getBoundingClientRect(); const size = parseFloat(getComputedStyle(p).fontSize); const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(p).font; const ch = c.measureText('abcdefghijklmnopqrstuvwxyz ').width / 27; return { size: Math.round(size), chars: Math.round(r.width / ch), centre: Math.round(Math.abs((r.left + r.right) / 2 - (pr.left + pr.right) / 2)) }; })()`);
      check(text.size >= 22 && text.chars >= 55 && text.chars <= 85 && text.centre <= 20, 'present 241 PR8: the reading view at 1366 is not large, ~70 characters a line, in the middle ' + JSON.stringify(text));
    }
    // 7. Settings at 200% (675 x 308): Close stays in view (24 px or more) after Tab went deep into a page; the page list is a tab list
    if (await openAt(675, 308)) {
      await press('s'); await sleep(1000);
      for (let i = 0; i < 25; i++) await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }).then(() => call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }));
      await sleep(500);
      const close = await evaluate(`(() => { const shown = [document.getElementById('btnCloseSettings'), document.querySelector('.settings-pin-close')].filter(b => b && b.getClientRects().length).map(b => { const r = b.getBoundingClientRect(); return { w: r.width, h: r.height, hit: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b, label: b.getAttribute('aria-label') }; }).filter(b => b.hit && b.w >= 24 && b.h >= 24 && b.label); const nav = document.getElementById('settingsNav'), tab = nav.querySelector('[aria-selected="true"]'); return { close: shown.length, tablist: nav.getAttribute('role') === 'tablist' && !!tab && document.getElementById(tab.getAttribute('aria-controls'))?.getAttribute('role') === 'tabpanel' }; })()`);
      check(close.close >= 1 && close.tablist, 'present 241 PR5: Settings at 675x308 has no visible Close of 24 px, or its page list is no tab list ' + JSON.stringify(close));
      await press('Escape'); await sleep(500);
    }
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
}

/** The part present243. */
export async function present243(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, send, touchScreen, viewport, press, middle, mouse, check, leavePage, problems } = ctx;
    // ---- Round 243 presenting: the live frame (LIVE / HELD), a recorded run's state, the quiet Live line, Esc after a drawer, the backup layout, Tab order, the edge tab, Coming up on a tablet, the chapter bar's hit, the punchline
    const openAt = opened(problems, 'ui_present241_243 openAt', async (width, height, query = '', hash = '') => {
      await viewport(width, height);
      await touchScreen(false);
      await leavePage(pathToFileURL(page).href + query + hash);
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await quiet(evaluate, 1500); await evaluate(`document.body.focus(); 1`);
      return true;
    });
    const openPresenter = opened(problems, 'ui_present241_243 openPresenter', async (width, height, query = '', hash = '') => { if (!await openAt(width, height, query, hash)) return false; await press('p'); await waitFor(`!!document.querySelector('.presenter-tools')`, 8000); await quiet(evaluate, 1500); await sleep(300); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); });
    const shown = selector => evaluate(`(e => !!e && !e.hidden && e.getClientRects().length > 0)(document.querySelector(${JSON.stringify(selector)}))`);
    const clickTool = word => evaluate(`(b => { if (b) b.click(); return !!b; })([...document.querySelectorAll('.presenter-tools button')].find(b => b.textContent.trim() === ${JSON.stringify(word)}))`);
    const sidePlaces = `[...document.querySelectorAll('.presenter-main, .presenter-top, .presenter-next-row, .presenter-setup-slot, .presenter-speaker, .presenter-upnext, .presenter-controls, .presenter-notes-pane')].map(e => (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())).join(' ')`;
    // S-feature: the presenter's slide is framed LIVE (red) while an audience window answers (round 243 final: never without one); Hold makes it HELD (amber) with the hold screen small in the corner; nothing moves
    if (await openPresenter(1366, 768)) {
      await press('ArrowRight'); await sleep(800, true);
      const alone = await evaluate(`(f => !!f && f.hidden && !f.dataset.room)(document.querySelector('.presenter-main > .presenter-live-frame'))`);
      check(alone, 'present 243 S-feature: the slide is ringed LIVE although no audience window is open');
      const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(400, true);
      await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(900, true);
      await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="audience"]')); 1` });
      await waitFor(`(f => !!f && f.dataset.room === 'live')(document.querySelector('.presenter-main > .presenter-live-frame'))`, 10000);
      await press('Escape'); await sleep(300, true); await evaluate(`document.body.focus(); 1`);
      await sleep(2500, true);   // (the audience window's first answers settle the connection row before the places are measured: what Hold may not move is measured with the audience connected)
      const live = await evaluate(`(f => f && { hidden: f.hidden, room: f.dataset.room, tag: document.querySelector('.presenter-room-tag').textContent, ring: getComputedStyle(f).boxShadow, size: (r => Math.round(r.width) + 'x' + Math.round(r.height))(document.querySelector('.presenter-room-tag').getBoundingClientRect()) })(document.querySelector('.presenter-main > .presenter-live-frame'))`);   // (round 245: the LIVE / HELD tag is in the status strip above the slide)
      const before = await evaluate(sidePlaces);
      await clickTool('Hold'); await sleep(900, true);
      const held = await evaluate(`(f => f && { room: f.dataset.room, tag: document.querySelector('.presenter-room-tag').textContent, size: (r => Math.round(r.width) + 'x' + Math.round(r.height))(document.querySelector('.presenter-room-tag').getBoundingClientRect()), hold: /^Hold screen: /.test((document.querySelector('.presenter-room .presenter-state[data-state="hold"]:not([hidden]) .presenter-state-word') || {}).textContent || '') && !f.children.length })(document.querySelector('.presenter-main > .presenter-live-frame'))`);   // (round 245: the hold screen's words once, in the strip; nothing inside the frame)
      const after = await evaluate(sidePlaces);
      await clickTool('Release'); await sleep(700, true);
      const back = await evaluate(`(f => f && f.dataset.room)(document.querySelector('.presenter-live-frame'))`);
      check(live && !live.hidden && live.room === 'live' && live.tag === 'Live' && /31, 158, 140/.test(live.ring) && !/198, 42, 47/.test(live.ring) && held && held.room === 'held' && held.tag === 'Held' && held.hold && live.size === held.size && before === after && back === 'live',
        'present 243 S-feature: the live frame (round 303: one teal line LIVE, amber HELD with the hold screen) or Hold moved something ' + JSON.stringify({ live, held, back, moved: before !== after && [before, after] }));
      for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    }
    // S2: Set up › Yes, record: a quiet "Recording run" state once the talk runs (not "Rehearsing")
    if (await openPresenter(1366, 768)) {
      await evaluate(`document.querySelector('.rehearse-ask-yes')?.click(); 1`); await sleep(300);
      await press('ArrowRight'); await sleep(900, true);
      const rec = await evaluate(`(s => s && { shown: !s.hidden && s.getClientRects().length > 0, word: s.querySelector('.presenter-state-word').textContent.trim(), rehearse: !document.querySelector('.presenter-state[data-state="rehearse"]').hidden })(document.querySelector('.presenter-state[data-state="recording"]'))`);   // (round 246: the chip also holds its short words for a short strip)
      check(rec && rec.shown && rec.word === 'Recording run' && !rec.rehearse, 'present 243 S2: a recorded run shows no "Recording run" state ' + JSON.stringify(rec));
    }
    // S3: the clock runs and a drawer is open: the Esc that closes it shows the chip, the next Esc leaves (two presses, not three)
    if (await openPresenter(1366, 768)) {
      await evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`); await sleep(600);
      await evaluate(`document.querySelector('.presenter-open-drawer[data-drawer="keys-drawer"]').click(); 1`); await sleep(600);
      const drawer = await evaluate(`!!document.querySelector('.keys-drawer.is-open')`);
      await press('Escape'); await sleep(300, true);
      const first = { open: !!await evaluate(`!!document.querySelector('.presenter-tools')`), drawer: await evaluate(`!!document.querySelector('.keys-drawer.is-open')`), chip: await shown('.presenter-esc-chip') };
      await press('Escape'); await sleep(400);
      const gone = !await evaluate(`!!document.querySelector('.presenter-tools')`);
      check(drawer && first.open && !first.drawer && first.chip && gone, 'present 243 S3: the Esc that closes a drawer does not show the chip, or a second Esc does not leave ' + JSON.stringify({ drawer, first, gone }));
    }
    // S4: ?templates=1: Next goes on from the backup layout (it is one layout among the others there)
    if (await openAt(1366, 768, '?templates=1', '#template-backup')) {
      const at = await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
      await press('ArrowRight'); await sleep(1200);
      const next = await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
      check(at === 'template-backup' && next !== at, 'present 243 S4: Next does nothing on the backup layout with ?templates=1 ' + JSON.stringify({ at, next }));
    }
    // S5 + S6: Tab meets the top bar before the notes' buttons; the Chapters edge tab ends at the window's edge (its focus ring whole)
    if (await openPresenter(1366, 768)) {
      const order = await evaluate(`(() => { const all = [...document.querySelectorAll('.presenter-view button, .presenter-view select, .presenter-view input')].filter(e => e.getClientRects().length && !e.disabled && e.tabIndex >= 0 && !e.closest('[inert], .presenter-drawer')); const at = s => all.findIndex(e => e.matches(s)); return { head: at('.presenter-head button'), notes: at('.notes-smaller') }; })()`);
      const tab = await evaluate(`(b => { const r = b.getBoundingClientRect(); return { right: Math.round(r.right), width: innerWidth }; })(document.querySelector('.chapters-drawer .presenter-drawer-tab'))`);
      check(order.head >= 0 && order.notes > order.head && tab.right <= tab.width, 'present 243 S5/S6: Tab order (top bar first) or the edge tab past the window ' + JSON.stringify({ order, tab }));
    }
    // S8: a tablet upright (768 x 1024, nl): Coming up shows a row of the next slides (round 246 S9: one line of their titles, so the notes get the room for more lines), never an empty band
    if (await openPresenter(768, 1024, '?lang=nl')) {
      await press('ArrowRight'); await sleep(1200);
      const strip = await evaluate(`(s => ({ compact: s.classList.contains('is-compact'), height: Math.round(s.getBoundingClientRect().height), tiles: [...s.querySelectorAll('.presenter-upnext-tile')].filter(t => t.getClientRects().length && t.getBoundingClientRect().width >= 60 && t.textContent.trim()).length, notes: Math.round(document.querySelector('.presenter-notes-pane').getBoundingClientRect().height), over: document.querySelector('.presenter-view').scrollHeight - document.querySelector('.presenter-view').clientHeight }))(document.querySelector('.presenter-upnext'))`);
      check(strip.compact && strip.height >= 46 && strip.tiles >= 3 && strip.notes >= 200 && strip.over <= 1, 'present 243 S8: Coming up is no row of the next slides at 768 x 1024, or the notes stay short ' + JSON.stringify(strip));
    }
    // S1: the chapter bar: a segment is no target of its own (pointer-events none); the bar's hit is at least 24 px high and its middle is the bar
    if (await openAt(1366, 768)) {
      await mouse('mouseMoved', 683, 700, { button: 'none' }); await sleep(500);
      const hit = await evaluate(`(() => { const bar = document.getElementById('chapterBar'), b = [...bar.querySelectorAll('button')].filter(x => x.getClientRects().length)[5], r = b.getBoundingClientRect(), after = getComputedStyle(bar, '::after'), top = parseFloat(after.top), bottom = parseFloat(after.bottom);
        const under = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), above = document.elementFromPoint(r.left + r.width / 2, bar.getBoundingClientRect().top - 4);
        return { segment: getComputedStyle(b).pointerEvents, high: Math.round(bar.getBoundingClientRect().height - top - bottom), middle: !!under && bar.contains(under), above: !!above && bar.contains(above) }; })()`);
      check(hit.segment === 'none' && hit.high >= 24 && hit.middle && hit.above, 'present 243 S1: the chapter bar is not one target of at least 24 px ' + JSON.stringify(hit));
    }
    // S7: the punchline: the accent word lands within about 1.3 s and glows once; a kinetic sentence's words are at most 240 ms apart
    if (await openAt(1366, 768, '?lang=fr', '#chapter-1')) {
      const land = await evaluate(`(() => { const parts = [...document.querySelectorAll('#stage > section.scene.is-active h2 .highlight .split-part')], last = parts[parts.length - 1], c = getComputedStyle(last), ms = v => v.split(',').map(x => parseFloat(x) * (x.trim().endsWith('ms') ? 1 : 1000)); return { names: c.animationName, ends: ms(c.animationDelay)[0] + ms(c.animationDuration)[0] }; })()`);
      check(/split-mask, split-glow/.test(land.names) && land.ends <= 1300, 'present 243 S7: the chapter heading\'s accent word lands late or does not glow ' + JSON.stringify(land));
    }
    if (await openAt(1366, 768, '', '#every-word')) {
      const kin = await evaluate(`(() => { const el = document.querySelector('#stage > section.scene.is-active .fx-kinetic'); return { step: getComputedStyle(el).getPropertyValue('--kin-step').trim() }; })()`);
      await sleep(1500, true);
      const landed = await evaluate(`document.querySelector('#stage > section.scene.is-active .fx-kinetic').classList.contains('fx-kinetic-landed')`);
      check(kin.step === '240ms' && landed, 'present 243 S7: the kinetic words are not 240 ms apart or the key word gets no glow ' + JSON.stringify({ kin, landed }));
    }
    // S8 at 1366: with the audience window connected the kept Set up row is no empty band (round 245: its "Set up ›" line stays, Live is the status strip's tag); Hold makes it Held, nothing moves
    if (await openPresenter(1366, 768)) {
      await evaluate(`[...document.querySelectorAll('button')].find(b => /Open audience window/.test(b.textContent))?.click(); 1`);
      await waitFor(`(t => !!t && !t.hidden && t.dataset.room === 'live')(document.querySelector('.presenter-room-tag'))`, 6000);
      await press('ArrowRight'); await sleep(900, true);
      const line = await evaluate(`(s => s && { shown: !s.hidden && s.getClientRects().length > 0, inSlot: !!s.closest('.presenter-setup-slot'), tag: document.querySelector('.presenter-room-tag').textContent })(document.querySelector('.presenter-setup-open'))`);
      const before = await evaluate(sidePlaces);
      await clickTool('Hold'); await sleep(900, true);
      const swapped = await evaluate(`({ tag: document.querySelector('.presenter-room-tag').dataset.room, hold: !document.querySelector('.presenter-state[data-state="hold"]').hidden })`);
      const after = await evaluate(sidePlaces);
      await clickTool('Release'); await sleep(600, true);
      check(line && line.shown && line.inSlot && line.tag === 'Live' && swapped.tag === 'held' && swapped.hold && before === after, 'present 243 S8: the kept row at 1366 is an empty band, the strip says no Live, or Hold moved something ' + JSON.stringify({ line, swapped, moved: before !== after }));
    }
    // (the part leaves no presenter view or audience window behind, as present242 does)
    await evaluate(`addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); 1`);
    { const self = ((await call('Target.getTargetInfo')).result || {}).targetInfo || {};
      for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && t.targetId !== self.targetId && /Presentation\.html/.test(t.url)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); }
}

/** The part present242. */
export async function present242(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, send, viewport, press, mouse, click, check, problems } = ctx;
    // ---- Round 242 presenting: talk-safe Esc, focus after Find and the drawers' keys, Ctrl+K, the audience's full screen pill, the Next picture as the slide opens, the phone's click count, the chapter bar's mouse target, one Hold at 200%
    const openAt = opened(problems, 'ui_present241_243 openAt', async (width, height, query = '', hash = '', touch = false) => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
      await call('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 });
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); Storage.prototype.setItem = () => {}; } catch (e) {} 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href + query + hash });
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await quiet(evaluate, 1500); await evaluate(`document.body.focus(); 1`);
      return true;
    });
    const openPresenter = opened(problems, 'ui_present241_243 openPresenter', async (width, height, hash = '') => { if (!await openAt(width, height, '', hash)) return false; await press('p'); await waitFor(`!!document.querySelector('.presenter-tools')`, 8000); await quiet(evaluate, 1500); await sleep(300); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); });
    const ctrlK = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(400, true); };
    const shown = selector => evaluate(`(e => !!e && !e.hidden && e.getClientRects().length > 0)(document.querySelector(${JSON.stringify(selector)}))`);
    const enter = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await call('Input.dispatchKeyEvent', { type: 'char', key: 'Enter', text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(400, true); };   // (a button pressed by the keyboard: its click comes with the char)
    const open = () => evaluate(`!!document.querySelector('.presenter-tools')`);
    // S1: nothing runs: one Esc closes; the clock runs: the first Esc shows the chip and keeps the view, it goes after 2 s, then two quick Escs close
    if (await openPresenter(1366, 768)) {
      await press('Escape');
      check(await waitFor(`!document.querySelector('.presenter-tools')`, 4000), 'present 242 S1: with the clock stopped, Esc does not close the presenter view');
    }
    if (await openPresenter(1366, 768)) {
      await evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`); await sleep(600);
      await press('Escape'); await sleep(200);
      const first = { open: await open(), chip: await shown('.presenter-esc-chip') };
      await sleep(2300, true);
      const later = { open: await open(), chip: await shown('.presenter-esc-chip') };
      await press('Escape'); await press('ArrowRight'); await press('Escape'); await sleep(200);
      const between = await open();
      await press('Escape');
      const closed = await waitFor(`!document.querySelector('.presenter-tools')`, 4000);
      check(first.open && first.chip && later.open && !later.chip && between && closed, 'present 242 S1: talk-safe Esc (chip, kept, chip gone after 2 s, another key between asks again, Esc Esc closes) ' + JSON.stringify({ first, later, between }));
    }
    // round 242 final: holding Esc (the key's repeats) never closes the view; the chip is said once through the live region, not as a status made with its words in it
    if (await openPresenter(1366, 768)) {
      await evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`); await sleep(600);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      for (let i = 0; i < 6; i++) { await sleep(60); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, autoRepeat: true }); }
      await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(300, true);
      const held = await evaluate(`({ open: !!document.querySelector('.presenter-tools'), role: (c => c && c.getAttribute('role'))(document.querySelector('.presenter-esc-chip')), hidden: (c => c && c.getAttribute('aria-hidden'))(document.querySelector('.presenter-esc-chip')), said: (r => r ? r.textContent : '')(document.getElementById('srAnnouncer')) })`);
      check(held.open && !held.role && held.hidden === 'true' && /Esc again/i.test(held.said), 'present 242 final: holding Esc closed the presenter view, or the chip is a status made with its words (not said once) ' + JSON.stringify(held));
      await press('Escape'); await sleep(400);
    }
    // S2 + S4: Find from More by the keyboard: Esc gives the keyboard back to More; Ctrl+K opens Find, Ctrl+K again closes it; "/" and Esc: never the body
    if (await openPresenter(1366, 768)) {
      await evaluate(`document.querySelector('.presenter-tools .presenter-more').focus(); 1`); await enter();
      await evaluate(`document.querySelector('.presenter-more-panel .presenter-search')?.focus(); 1`); await enter();
      const searching = await shown('.qa-search');
      await press('Escape'); await sleep(300);
      const back = await evaluate(`document.activeElement && document.activeElement.matches('.presenter-more') ? 'more' : document.activeElement.tagName + '.' + document.activeElement.className`);
      check(searching && back === 'more', 'present 242 S2: Esc in Find (opened from More) does not give the keyboard back to More: ' + back);
      await evaluate(`document.body.focus(); 1`);
      await ctrlK();
      const byK = await shown('.qa-search') && await evaluate(`document.activeElement.matches('.qa-input')`);
      await ctrlK();
      const closedK = !await shown('.qa-search') && await evaluate(`document.activeElement !== document.body`);
      check(byK && closedK, 'present 242 S4: Ctrl+K does not open and close the private Find in the presenter view ' + JSON.stringify({ byK, closedK }));
      // S3: G puts the keyboard on the current slide's card; the arrows move in the grid, not the talk; G again gives the keys back to the slides
      await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
      const before = await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
      await press('g'); await sleep(600);
      const onCard = await evaluate(`!!document.activeElement.closest('.slides-drawer') && document.activeElement.matches('.slide-card.is-current')`);
      await press('ArrowRight'); await sleep(300, true);
      const moved = await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`) !== before;
      await press('g'); await sleep(500);
      const after = await evaluate(`({ inDrawer: !!document.activeElement.closest('.presenter-drawer'), onButton: document.activeElement.matches('button') })`);
      check(onCard && !moved && !after.inDrawer && !after.onButton, 'present 242 S3: G does not move the keyboard into the slide list and back ' + JSON.stringify({ onCard, moved, after }));
    }
    // S7: the Next picture shows the next slide as it opens (coach: no tick shown) with a chip "4 clicks"
    if (await openPresenter(1366, 768, '#cockpit-timer')) {   // (round 254: the slide before coach)
      for (let i = 0; i < 8 && await evaluate(`document.querySelector('.presenter-next-row .presenter-label > span[data-ui]').dataset.ui !== 'presenter.nextLabel'`); i++) { await press('ArrowRight'); await sleep(400); }
      await sleep(800, true);
      const next = await evaluate(`(() => { const box = document.querySelector('.presenter-preview'), copy = box.querySelector(':scope > .presenter-preview-stage:last-of-type > section'), chip = box.querySelector('.presenter-preview-clicks');
        return { slide: copy && copy.dataset.name, revealed: copy ? copy.querySelectorAll('[data-reveal-step].is-revealed').length : -1, ticked: copy ? [...copy.querySelectorAll('[data-reveal-effect="tick"]')].filter(li => getComputedStyle(li, '::before').content.includes('✓')).length : -1, steps: copy ? copy.querySelectorAll('[data-reveal-step]').length : -1, chip: chip ? chip.textContent : '' }; })()`);
      check(next.slide === 'coach' && next.revealed === 0 && next.ticked === 0 && /^\d+ clicks?$/.test(next.chip), 'present 242 S7: the Next picture is not the next slide as it opens, with its clicks chip ' + JSON.stringify(next));
    }
    // S9: the chapter bar: the mouse 5 px under (at the window's edge: over) the slim bar (the 9 px segments are no target of their own) points at the nearest segment and a click goes there
    if (await openAt(1366, 768)) {
      await mouse('mouseMoved', 683, 700, { button: 'none' }); await sleep(500);
      const spot = await evaluate(`(() => { const bs = [...document.querySelectorAll('#chapterBar > .chapter-item > button')].filter(b => b.getClientRects().length), a = bs[9].getBoundingClientRect(), b = bs[10].getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(a.bottom + 5 < innerHeight ? a.bottom + 5 : a.top - 5) }; })()`);   // (round 292: the bar lies at the window's bottom edge: then 5 px over the segment, in the bar's target under the pill)
      await mouse('mouseMoved', spot.x, spot.y, { button: 'none' }); await sleep(300);
      const pointed = await evaluate(`[...document.querySelectorAll('#chapterBar > .chapter-item > button')].findIndex(b => b.classList.contains('is-pointed'))`);
      await mouse('mousePressed', spot.x, spot.y); await mouse('mouseReleased', spot.x, spot.y); await sleep(900);
      const at = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.classList.contains('is-active'))`);
      check(pointed === 10 && at === 10, 'present 242 S9: the mouse under the bar does not point at and go to the nearest segment ' + JSON.stringify({ pointed, at }));
    }
    // S5: the audience window's full screen pill hides over a black screen and the hold screen, and shows again after
    if (await openAt(1366, 768, '?audience=1')) {
      const look = () => evaluate(`(e => !!e && getComputedStyle(e).display !== 'none')(document.querySelector('.fullscreen-hint'))`);
      const plain = await look();
      await evaluate(`document.getElementById('deck').classList.add('is-blank'); 1`); await sleep(100); const black = await look();
      await evaluate(`document.getElementById('deck').classList.remove('is-blank'); const h = document.createElement('div'); h.className = 'hold-screen'; document.getElementById('deck').appendChild(h); 1`); await sleep(100); const held = await look();
      await evaluate(`document.querySelector('#deck > .hold-screen').remove(); 1`); await sleep(100); const again = await look();
      check(plain && !black && !held && again, 'present 242 S5: the audience full screen pill does not hide over black and hold ' + JSON.stringify({ plain, black, held, again }));
    }
    // S8: the phone viewer's bar counts the slide's parts ("part 2 of 5", round 243)
    if (await openAt(390, 844, '', '#coach', true)) {
      await press('ArrowRight'); await sleep(700);
      const counter = await evaluate(`document.getElementById('slideCounter').textContent`);
      check(/part 2 of \d/.test(counter), 'present 242 S8: the phone bar does not count the slide\'s parts: ' + counter);
    }
    // S10: 683 x 384 (a 1366 screen at 200%) with an audience window: Hold shows once (by the thumb); Hold moves nothing
    if (await openPresenter(683, 384)) {
      const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      await call('Runtime.evaluate', { userGesture: true, expression: `(b => b && b.click())([...document.querySelectorAll('.presenter-view button')].find(b => /Open audience window/.test(b.textContent))); 1` });
      await sleep(4000, true);
      const holds = await evaluate(`[...document.querySelectorAll('.presenter-tools > .presenter-hold, .presenter-phone-hold')].filter(e => e.getClientRects().length).map(e => e.className)`);
      const PLACES = `[...document.querySelectorAll('.presenter-main, .presenter-top, .presenter-next-row, .presenter-notes-pane, .presenter-tools > button, .presenter-phone-nav button')].filter(e => e.getClientRects().length).map(e => (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())).join(' ')`;
      const before = await evaluate(PLACES);
      await evaluate(`document.querySelector('.presenter-phone-hold').click(); 1`); await sleep(900, true);
      const held = await evaluate(PLACES);
      check(holds.length === 1 && /presenter-phone-hold/.test(holds[0]), 'present 242 S10: Hold shows ' + holds.length + ' times at 683x384 with an audience window ' + JSON.stringify(holds));
      check(held === before, 'present 242 S10: Hold moved or resized something at 683x384\n  ' + before + '\n  ' + held);
      await evaluate(`document.querySelector('.presenter-phone-hold').click(); 1`); await sleep(400);
      for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    }
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
}

/** The part final237. */
export async function final237(ctx) {
  const { page, folder, call, evaluate, waitFor, problems, press, check, startEditor, rect } = ctx;
    // ---- Round 237, final review: the + Insert search takes typed keys; a "No logo" slide has no logo in the picture export and the transition preview; Try again stays on the captions control; the past chapter marks differ from the current one
    const key = async (text, code, vk) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: text, code, text, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: text, code, windowsVirtualKeyCode: vk }); await sleep(60); };
    const html = readFileSync(page, 'utf8'), assetsAt = html.indexOf('id="deckAssets">') + 'id="deckAssets">'.length;
    const redLogo = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#e00"/></svg>').toString('base64');
    const logoFile = join(folder, 'final-logo.html');   // (a real logo, and the slide "numbers" without it)
    writeFileSync(logoFile, html.slice(0, assetsAt).replace('<img data-asset="img/logo-placeholder.svg" alt="Logo">', '<img data-asset="img/logo-real.svg" alt="Logo">').replace('data-name="numbers" ', 'data-name="numbers" data-hide-logo ') + '\n{"img/logo-real.svg": "data:image/svg+xml;base64,' + redLogo + '", ' + html.slice(assetsAt).replace(/^\s*\{/, ''));
    if (!await startEditor(1366, 768, false, logoFile, 'numbers')) { problems.push('final 237: the editor did not open'); return; }
    // 1. + Insert: real key presses in the search box type, filter, and leave the list open (arrows and letters alike)
    await evaluate(`document.querySelector('[data-action="insert-menu"], .editor-insert-button')?.click(); 1`); if (!(await waitFor(`!!document.querySelector('.insert-search')`, Math.max(3 * 700, 2000)) && (await quiet(evaluate, 700), true))) problems.push('final 237: the + Insert list has no search box');
    else {
      await evaluate(`document.querySelector('.insert-search').focus(); 1`);
      for (const [letter, vk] of [['q', 81], ['u', 85], ['o', 79]]) await key(letter, 'Key' + letter.toUpperCase(), vk);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
      await key('t', 'KeyT', 84); await sleep(300);
      const typed = await evaluate(`({ open: !!document.querySelector('.editor-insert-menu'), value: (document.querySelector('.insert-search') || {}).value, focused: document.activeElement === document.querySelector('.insert-search'), tiles: [...document.querySelectorAll('.editor-insert-menu .gallery-tile:not([hidden])')].map(t => t.title) })`);
      check(typed.open && typed.focused && typed.value === 'quto' && typed.tiles.length < 40, 'final 237: typing in the + Insert search (real key presses) closed the list or lost keys ' + JSON.stringify(typed));
      await press('Escape'); await sleep(500);
      check(await evaluate(`!document.querySelector('.editor-insert-menu')`), 'final 237: Esc in the + Insert search did not close the list');
    }
    // 2. a slide marked "No logo": the picture export and the transition preview build their stages without the logo
    await evaluate(`window.__stages = []; new MutationObserver(records => { for (const record of records) for (const node of record.addedNodes) { if (node.nodeType !== 1) continue; const found = node.matches('.stage') ? [node] : [...node.querySelectorAll('.stage.still-slide, .stage.editor-transition-preview')]; found.forEach(stage => { const logo = stage.querySelector(':scope > .logo'); window.__stages.push({ cls: stage.className, slide: stage.dataset.slide, hide: stage.hasAttribute('data-hide-logo'), logo: !!logo, opacity: logo ? getComputedStyle(logo).opacity : null }); }); } }).observe(document, { childList: true, subtree: true }); 1`);
    await evaluate(`document.querySelector('[data-action="preview-transition"]')?.click(); 1`); await sleep(800);
    await evaluate(`document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500);
    await call('Input.insertText', { text: 'Save slides as pictures' }); await sleep(600); await press('Enter'); await sleep(800);
    // (round 287: Ctrl+K finds the pictures as Share and export, opened at the Pictures card with its choice made; its Save opens the pictures window)
    if (await waitFor(`(b => !!b && b.getClientRects().length > 0 && document.querySelector('.share-card[data-card="images"] [data-choice="pictures"]').getAttribute('aria-pressed') === 'true')(document.querySelector('.share-card[data-card="images"] [data-go]'))`, 8000)) { await evaluate(`document.querySelector('.share-card[data-card="images"] [data-go]').click(); 1`); await sleep(800); }
    else problems.push('final 237: Ctrl+K "Save slides as pictures" did not open Share and export at the Pictures card with Pictures chosen');
    await evaluate(`(r => r && r.click())(document.querySelector('.reading-box input[name="scope"][value="current"]')); 1`); await sleep(200);
    await evaluate(`document.querySelector('.pic-go')?.click(); 1`);
    await waitFor(`window.__stages.some(s => /still-slide/.test(s.cls))`, 30000);
    const stages = await evaluate(`window.__stages`);
    const picture = stages.find(s => /still-slide/.test(s.cls)), preview = stages.find(s => /editor-transition-preview/.test(s.cls));
    check(picture && picture.slide === 'numbers' && picture.logo && picture.hide && picture.opacity === '0', 'final 237: the picture export shows the logo on a "No logo" slide ' + JSON.stringify(picture));
    check(preview && preview.slide === 'numbers' && preview.logo && preview.hide && preview.opacity === '0', 'final 237: the transition preview shows the logo on a "No logo" slide ' + JSON.stringify(preview));
    await sleep(1500); await press('Escape'); await sleep(300);
    // 3. the captions: the computer's own recognition fails; Try again stays on the control (Settings), after the message is gone, and works
    await evaluate(`localStorage.clear(); 1`);
    await openDeck({ call, waitFor }, page);
    await evaluate(`const R = window.SpeechRecognition; R.available = async () => 'available'; R.install = async () => true; window.__fail = () => { const r = window.__recognition; if (r && r.started) { r.started = false; r.onerror && r.onerror({ error: 'network' }); r.onend && r.onend(); } return !!r; }; 1`);
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(800);
    await evaluate(`(b => b && !b.checked && b.click())(document.getElementById('captionsOn')); 1`);
    const heard = await waitFor(`!!window.__recognition && window.__recognition.started`, 8000);
    check(heard, 'final 237: the captions did not start listening on this computer');
    if (heard) {
      await evaluate(`window.__fail(); 1`);
      await sleep(600);
      const failed = await evaluate(`(b => ({ shown: !!b && !b.hidden, label: b && b.textContent, status: document.getElementById('captionsState').textContent, toast: document.querySelectorAll('.toast').length }))(document.getElementById('btnCaptionsDownload'))`);
      check(failed.shown && failed.label === 'Try again' && /Press Try again/.test(failed.status), 'final 237: after the captions on this computer failed there is no Try again on the control ' + JSON.stringify(failed));
      await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`); await sleep(500);   // (the message is gone; the button is not)
      const later = await evaluate(`(b => !!b && !b.hidden && b.textContent === 'Try again')(document.getElementById('btnCaptionsDownload'))`);
      check(later, 'final 237: Try again left the captions control with the message');
      await evaluate(`document.getElementById('btnCaptionsDownload').click(); 1`);
      const again = await waitFor(`!!window.__recognition && window.__recognition.started && document.getElementById('btnCaptionsDownload').hidden`, 6000);
      check(again, 'final 237: Try again did not start the captions on this computer again');
    }
    // 4. the chapter bar: a past mark is not the current one, and every theme keeps 3:1 for it
    await openDeck({ call, waitFor }, page); await evaluate(`location.hash = 'numbers'; 1`); await sleep(1500);
    const marks = await evaluate(`(() => {
      document.head.insertAdjacentHTML('beforeend', '<style>*, *::before, *::after { transition: none !important; }</style>');
      const themes = JSON.parse(document.getElementById('deckThemes').textContent).themes, root = document.documentElement, out = {};
      const px = layers => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); layers.forEach(l => { x.fillStyle = l; x.fillRect(0, 0, 1, 1); }); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
      const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
      const ratio = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((p, q) => q - p); return (l1 + .05) / (l2 + .05); };
      const bar = document.querySelector('.controls .chapter-bar'), past = bar.querySelector('button.is-past'), current = bar.querySelector('button.is-current');
      if (!past || !current) return null;
      Object.entries(themes).forEach(([name, tokens]) => { Object.entries(tokens).forEach(([k, v]) => root.style.setProperty(k, v)); const base = tokens['--color-background'], barBg = getComputedStyle(bar).backgroundColor, a = getComputedStyle(past, '::before').backgroundColor, b = getComputedStyle(current, '::before').backgroundColor;
        out[name] = { ratio: Math.round(ratio(px([base, barBg, a]), px([base, barBg])) * 100) / 100, differs: a !== b || getComputedStyle(current, '::before').height !== getComputedStyle(past, '::before').height }; });
      return out; })()`);
    check(marks && Object.keys(marks).length === 10 && Object.values(marks).every(m => m.ratio >= 3 && m.differs), 'final 237: the past chapter marks are under 3:1 or look like the current one ' + JSON.stringify(marks));
}
