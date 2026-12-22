// ui_flows parts present244, present245, present246, present247 (presenting, rounds 244 to 247): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=present244 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { opened, dropExpected } from './helpers.mjs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';
import { quiet } from './quiet.mjs';

/** The part present244. */
export async function present244(ctx) {
  const { page, call, evaluate, waitFor, errors, send, problems, touchScreen, viewport, press, mouse, check } = ctx;
    // ---- Round 244 slides and presenting: the French Editorial cover, the hold chip at 768, the private search for screen readers, Esc with an audience,
    //      High contrast punchline, the HELD frame's words, the presenter's next words, and the main script loaded from a blob (compiled off the main thread)
    const openAt = opened(problems, 'ui_present244_247 openAt', async (width, height, query = '', before = '') => {
      await viewport(width, height);
      await touchScreen(false);
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); ${before} } catch (e) {} 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href + query });
      if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
      await quiet(evaluate, 1500); await evaluate(`document.body.focus(); 1`);
      return true;
    });
    const openPresenter = opened(problems, 'ui_present244_247 openPresenter', async (width, height, query = '') => { if (!await openAt(width, height, query)) return false; await press('p'); await waitFor(`!!document.querySelector('.presenter-tools')`, 8000); await quiet(evaluate, 1500); await sleep(300); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); });
    const clickTool = word => evaluate(`(b => { if (b) b.click(); return !!b; })([...document.querySelectorAll('.presenter-tools button')].find(b => b.textContent.trim() === ${JSON.stringify(word)}))`);
    // A8: the main script runs from a blob URL (the browser compiles it off the main thread); a browser that cannot make one runs it in place
    if (await openAt(1366, 768)) {
      const loaded = await evaluate(`(s => !!s && s.src.startsWith('blob:') && /^\\/\\* presentation-main\\.js: /.test(s.text) && s.text.length < 200 && !/deckRun/.test(s.text))(document.querySelector('script[data-deck-unpacked][src]'))`);
      check(loaded, 'present 244 A8 / 245 S11: the main script did not run from a blob URL, or its element still holds the whole code');
    } else problems.push('present 244 A8: the presentation did not start');
    for (const [label, broken] of [['no blob URL', `URL.createObjectURL = () => { throw new Error('test: no blob'); };`], ['a blob that cannot load', `URL.createObjectURL = () => 'blob:null/00000000-0000-0000-0000-000000000000';`]]) {
      const from = errors.length;
      const added = await call('Page.addScriptToEvaluateOnNewDocument', { source: broken });
      await call('Page.navigate', { url: pathToFileURL(page).href });
      const started = await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy') && !document.querySelector('p[data-deck-unpacked]')`, 30000);
      await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added.result.identifier });
      const inline = await evaluate(`[...document.querySelectorAll('script[data-deck-unpacked]')].map(s => s.hasAttribute('src') ? 'src' : 'inline').join(',')`);
      const kept = await evaluate(`[...document.querySelectorAll('script[data-deck-unpacked]')].map(s => s.text.length)`);
      check(started && inline === 'inline' && kept.length === 1 && kept[0] < 200, 'present 244 A8 / 245 S11: with ' + label + ' the main script did not start in place, or its element still holds the code (' + inline + ' ' + JSON.stringify(kept) + ')');
      dropExpected(errors, from, /blob|test: no/i);   // (only the errors this broken case makes on purpose; any other stays)
    }
    // S1: the French cover in the Editorial theme: the tagline wraps inside the text column, never over the theme's rule (slide x 1272)
    if (await openAt(1366, 768, '?lang=fr', `localStorage.setItem('presentation-deck.theme', JSON.stringify('Editorial'));`)) {
      const cover = await evaluate(`(s => { const r = s.getBoundingClientRect(), t = s.querySelector('.tagline').getBoundingClientRect(), k = r.width / 1600; return { theme: document.documentElement.dataset.theme, right: Math.round((t.right - r.left) / k), lines: Math.round(t.height / parseFloat(getComputedStyle(s.querySelector('.tagline')).lineHeight)) }; })(document.querySelector('#stage > section.scene.is-active'))`);
      check(cover.theme === 'Editorial' && cover.right <= 1181, 'present 244 S1: the French tagline crosses the Editorial rule ' + JSON.stringify(cover));
    } else problems.push('present 244 S1: the French cover did not open');
    // S6: High contrast: the punchline's key word has no glow and no swell
    if (await openAt(1366, 768, '?templates=1')) {
      const glow = await evaluate(`(() => { document.documentElement.dataset.theme = 'High contrast'; const k = document.querySelector('.fx-kinetic .key'); if (!k) return null; const c = getComputedStyle(k); return { shadow: c.textShadow, animation: c.animationName }; })()`);
      check(glow && glow.shadow === 'none' && glow.animation === 'none', 'present 244 S6: the kinetic key word glows in High contrast ' + JSON.stringify(glow));
    } else problems.push('present 244 S6: the layouts did not open');
    // S2: a tablet upright with a mouse, held: the hold chip's own Release is hidden (the Hold button says Release), nothing of the chip leaves the window
    if (await openPresenter(768, 1024)) {
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(900);
      const chip = await evaluate(`(c => c && { release: c.querySelector('.presenter-state-stop[data-stop="hold"]').getClientRects().length, out: [c, ...c.querySelectorAll('*')].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth - 1).map(e => e.className).slice(0, 3), tool: [...document.querySelectorAll('.presenter-tools button')].some(b => b.textContent.trim() === 'Release') })(document.querySelector('.presenter-state[data-state="hold"]'))`);
      check(chip && !chip.release && !chip.out.length && chip.tool, 'present 244 S2: at 768 x 1024 the hold chip still shows its own Release or sticks out of the window ' + JSON.stringify(chip));
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(500);
    } else problems.push('present 244 S2: the presenter view did not open at 768 x 1024');
    // S-feature: the next words: the next slide's first line of notes and the chapter's planned time, one quiet line under the cue (also on the tablet)
    for (const [width, height] of [[1366, 768], [768, 1024]]) {
      if (!await openPresenter(width, height)) { problems.push('present 244 S-feature: the presenter view did not open at ' + width); continue; }
      const words = await evaluate(`(l => { const scenes = [...document.querySelectorAll('#stage > section.scene')], next = scenes[[...scenes].indexOf(document.querySelector('#stage > section.scene.is-active')) + 1]; const first = next.querySelector('.speaker-notes p').textContent.replace(/\\s+/g, ' ').trim();
        const box = l.getBoundingClientRect(), q = l.querySelector('q'), qr = q ? [...q.getClientRects()].find(r => r.width > 40) : null, lineHigh = parseFloat(getComputedStyle(l).lineHeight);
        return { shown: !l.hidden && l.getClientRects().length > 0, quote: (q || {}).textContent || '', first, plan: (l.querySelector('.presenter-next-plan') || {}).textContent || '', twoLines: box.height <= 2 * lineHigh + 2, quoteSeen: !!qr && qr.width > 40 && qr.top < box.bottom - lineHigh / 2, inside: box.right <= innerWidth, title: l.title }; })(document.querySelector('.presenter-next-words'))`);
      check(words.shown && words.quote && words.first.startsWith(words.quote.replace(/…$/, '')) && /planned/.test(words.plan) && words.twoLines && words.quoteSeen && words.inside && words.title === words.plan + ' · ' + words.quote,   // (round 245 S5, S7: two lines where there is room, the quote seen beside the time chip at 768 too; the title has its separator)
        'present 244 S-feature: the next words are missing or wrong at ' + width + ' ' + JSON.stringify(words));
    }
    // S3, S4: the private search (Ctrl+F) is a combobox: the field names the active match, the count is said, the matches show the slide's own heading
    if (await openPresenter(1366, 768)) {
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await sleep(500);
      await call('Input.insertText', { text: 'numb' }); await sleep(600);
      const read = () => evaluate(`(i => { const list = document.getElementById(i.getAttribute('aria-controls')), active = document.getElementById(i.getAttribute('aria-activedescendant') || '-'); return { focused: document.activeElement === i, role: i.getAttribute('role'), listbox: !!list && list.getAttribute('role'), active: !!active && active.getAttribute('aria-selected') === 'true' && active.getAttribute('role') === 'option', activeId: active && active.id, status: (document.querySelector('.qa-status') || {}).textContent, names: [...document.querySelectorAll('.qa-result b')].map(b => b.textContent), tabStops: [...document.querySelectorAll('.qa-result')].filter(b => b.tabIndex >= 0).length }; })(document.querySelector('.qa-input'))`);
      const first = await read();
      await press('ArrowDown'); await sleep(200);
      const second = await read();
      check(first.focused && first.role === 'combobox' && first.listbox === 'listbox' && first.active && /^(1 slide|\d+ slides) found$/.test(first.status) && !first.tabStops && second.active && second.activeId !== first.activeId,
        'present 244 S3: the private search is not a combobox a screen reader follows ' + JSON.stringify([first, second]));
      check(first.names.some(name => /^\d+\. The numbers$/.test(name)) && !first.names.some(name => /See it$/.test(name)), 'present 244 S4: the typed matches show the chapter title, not the slide heading ' + JSON.stringify(first.names));
      await press('Escape'); await sleep(300);
    } else problems.push('present 244 S3: the presenter view did not open');
    // S5, S7: with an audience window connected (before Start) the first Esc only asks; Hold shows the hold screen's words readable under the corner picture
    if (await openPresenter(1366, 768)) {
      const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(400);
      await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(900);
      await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="audience"]')); 1` });
      const live = await waitFor(`(f => !!f && f.dataset.room === 'live')(document.querySelector('.presenter-main > .presenter-live-frame'))`, 10000);
      await press('Escape'); await sleep(2600); await evaluate(`document.body.focus(); 1`);   // (closes the Connect window; the chip it may show has gone again)
      await clickTool('Hold'); await sleep(900);
      const held = await evaluate(`(f => { const w = document.querySelector('.presenter-room .presenter-state[data-state="hold"] .presenter-state-word'), r = w.getBoundingClientRect(), room = document.querySelector('.presenter-room').getBoundingClientRect(), main = document.querySelector('.presenter-main').getBoundingClientRect();
        return { text: w.textContent, size: parseFloat(getComputedStyle(w).fontSize), above: r.bottom <= main.top + 1, inside: r.top >= room.top - 1 && r.bottom <= room.bottom + 1 && r.right <= room.right + 1, frameEmpty: !f.children.length, copies: [...document.querySelectorAll('.presenter-view *')].filter(e => e.children.length === 0 && /Hold screen: /.test(e.textContent)).length }; })(document.querySelector('.presenter-main > .presenter-live-frame'))`);
      check(live && /^Hold screen: /.test(held.text) && held.size >= 13 && held.above && held.inside && held.frameEmpty && held.copies === 1, 'present 244 S7: the hold screen\'s words are not said once, readable, in the status strip above the slide (round 245) ' + JSON.stringify(held));
      await clickTool('Release'); await sleep(700);
      await press('Escape'); await sleep(400);
      const asked = await evaluate(`({ open: !!document.querySelector('.presenter-tools'), chip: (c => !!c && !c.hidden)(document.querySelector('.presenter-esc-chip')) })`);
      await press('Escape'); await sleep(600);
      const left = await evaluate(`!document.querySelector('.deck.is-presenter')`);
      check(live && asked.open && asked.chip && left, 'present 244 S5: with an audience window connected before Start one Esc left the presenter view, or two did not ' + JSON.stringify({ live, asked, left }));
      for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    } else problems.push('present 244 S5: the presenter view did not open');
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
}

/** The part present245. */
export async function present245(ctx) {
  const { here, page, call, evaluate, waitFor, send, problems, touchScreen, viewport, press, check, rect } = ctx;
    // ---- Round 245 slides and presenting: the one status strip for the room above the slide (S1, S2: its room always kept; Hold, Release, Start, Black, White and the first Next move nothing at four sizes;
    //      readable at 768 x 1024 and 683 x 384), no HELD without an audience window (S3), "After this slide" (S6), the private search's notes outside its listbox and its English labels (S8, S9), the rehearsal ghost
    const openAt = opened(problems, 'ui_present244_247 openAt', async (width, height, query = '', before = '') => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: Math.max(width, 1920), screenHeight: Math.max(height, 1080), deviceScaleFactor: 1, mobile: false });   // (a desktop screen: no mirrored phone)
      await touchScreen(false);
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); ${before} } catch (e) {} 1`);
      await call('Page.navigate', { url: pathToFileURL(page).href + query });
      if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
      await quiet(evaluate, 1500); await evaluate(`document.body.focus(); 1`);
      return true;
    });
    const openPresenter = opened(problems, 'ui_present244_247 openPresenter', async (width, height, query = '', before = '') => { if (!await openAt(width, height, query, before)) return false; await press('p'); await waitFor(`!!document.querySelector('.presenter-tools')`, 8000); await quiet(evaluate, 1500); await sleep(300); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); });
    const clickTool = word => evaluate(`(b => { if (b) b.click(); return !!b; })([...document.querySelectorAll('.presenter-tools button')].find(b => b.textContent.trim() === ${JSON.stringify(word)}))`);
    /** Every visible element of the presenter view as "tag.class x y w h" (the slide's own parts, the running numbers and the chips inside the strip left out: they may change; the strip itself is measured). */
    const rects = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.scene') && !e.matches('.scene')) && !(e.closest('.presenter-room') && !e.matches('.presenter-room')) && !(e.closest('.presenter-time-sub') && !e.matches('.presenter-time-sub')) && !e.closest('.presenter-solo-hint, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-time-bar, .presenter-live-frame, .presenter-upnext-tile, .qa-layer, .ink-layer')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
    const changes = (a, b) => a.filter(line => !b.includes(line)).map(line => 'GONE ' + line).concat(b.filter(line => !a.includes(line)).map(line => 'NEW ' + line));
    const strip = () => evaluate(`(() => { const room = document.querySelector('.presenter-room'), r = room.getBoundingClientRect(), main = document.querySelector('.presenter-main').getBoundingClientRect(), inside = [...room.querySelectorAll('*')].filter(e => e.getClientRects().length);
      return { rect: [r.x, r.y, r.width, r.height].map(Math.round).join(','), above: r.bottom <= main.top + 1, out: inside.filter(e => { const b = e.getBoundingClientRect(); return b.right > innerWidth + 1 || b.left < -1 || b.top < r.top - 1 || b.bottom > r.bottom + 1; }).map(e => e.className).slice(0, 3) }; })()`);
    // S1 S2 hard rule: Hold, Release, Start, Black, White and the first Next move nothing; the strip keeps its room above the slide
    const closeAudience = async known => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
    const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440], [768, 1024]]) {
      if (!await openPresenter(width, height)) { problems.push(`present 245 S1: the presenter view did not open at ${width}x${height}`); continue; }
      await sleep(3000);   // (the audience window the view opened answers, and the check row settles, before the places are measured)
      const rest = await rects(), place = await strip();
      check(place.above && !place.out.length && rest.some(line => line.startsWith('DIV.presenter-room ')), `present 245 S1 ${width}x${height}: the status strip is not above the slide or something of it leaves it ` + JSON.stringify(place));
      const steps = [['Hold', () => clickTool('Hold')], ['Release', () => clickTool('Release')], ['Start', () => evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`)],
        ['Black', () => press('b')], ['White', () => press('w')], ['Black off', () => press('w')]];
      for (const [name, act] of steps) {
        await act(); await sleep(900);
        const now = await rects(), moved = changes(rest, now), held = await strip();
        check(!moved.length && held.rect === place.rect && !held.out.length, `present 245 S1 ${width}x${height}: ${name} moved or resized ` + moved.slice(0, 4).join(' | ') + ' ' + JSON.stringify(held));
        if (name === 'Hold') check(await evaluate(`(c => !!c && c.getClientRects().length > 0 && !!c.closest('.presenter-room'))(document.querySelector('.presenter-state[data-state="hold"]:not([hidden])'))`), `present 245 S2 ${width}x${height}: no hold chip in the strip`);
        if (name === 'Black') check(await evaluate(`(c => !!c && c.getClientRects().length > 0 && /black/i.test(c.textContent))(document.querySelector('.presenter-room .presenter-state[data-state="blank"]:not([hidden])'))`), `present 245 S1 ${width}x${height}: the strip does not say the screen is black`);
      }
      // round 254: the clock ticking moves nothing: a large clock has digits of one width (tabular-nums), and its box keeps its place and size over three ticks
      const clockAt = () => evaluate(`(c => c && c.getClientRects().length ? { big: parseFloat(getComputedStyle(c).fontSize) > 24, tabular: /tabular-nums/.test(getComputedStyle(c).fontVariantNumeric), box: (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(c.getBoundingClientRect()), text: c.textContent.trim() } : null)(document.querySelector('.presenter-clock-box'))`);
      const ticks = [];
      for (let tick = 0; tick < 4; tick++) { ticks.push(await clockAt()); await sleep(1100); }
      check(ticks.every(one => one && (!one.big || one.tabular) && one.box === ticks[0].box), `present 254 S7 ${width}x${height}: the clock moved or resized as it ticked, or a large clock has no tabular digits ` + JSON.stringify(ticks));
      await closeAudience(own);
      if (!await openPresenter(width, height)) continue;
      await sleep(3000);
      const frame = `JSON.stringify([...document.querySelectorAll('.presenter-room, .presenter-main, .presenter-side > *, .presenter-notes-pane, .presenter-next-words, .presenter-preview-box, .presenter-tools > button')].filter(e => e.getClientRects().length).map(e => (r => e.className.toString().split(' ')[0] + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())))`;
      const first = JSON.parse(await evaluate(frame));
      await press('ArrowRight'); await sleep(1200);
      const next = JSON.parse(await evaluate(frame)), moved = changes(first, next);
      check(!moved.length, `present 245 S1 ${width}x${height}: the first Next moved or resized ` + moved.slice(0, 4).join(' | '));
      // S6: on a slide with clicks left the bridge line says the words are for after this slide
      const after = await evaluate(`(l => ({ after: (l.querySelector('.presenter-next-after') || {}).textContent || '', clicks: !document.querySelector('.presenter-clicks').hidden }))(document.querySelector('.presenter-next-words'))`);
      check(!after.clicks || after.after === 'After this slide:', `present 245 S6 ${width}x${height}: the bridge line quotes the next slide's notes while clicks are left, without "After this slide:" ` + JSON.stringify(after));
      await closeAudience(own);
    }
    // S2: readable at 768 x 1024 and 683 x 384: the hold message once, Message reachable, nothing past the window; S3: no audience window, no HELD
    for (const [width, height] of [[768, 1024], [683, 384]]) {
      if (!await openPresenter(width, height)) { problems.push(`present 245 S2: the presenter view did not open at ${width}x${height}`); continue; }
      await closeAudience(own); await sleep(1500);   // (S3: the audience window is closed again: the screen here is all there is)
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(900);
      const read = await evaluate(`(() => { const chip = document.querySelector('.presenter-room .presenter-state[data-state="hold"]'), word = chip.querySelector('.presenter-state-word'), message = chip.querySelector('.presenter-hold-edit'), r = word.getBoundingClientRect(), m = message.getBoundingClientRect(), tag = document.querySelector('.presenter-room-tag'), f = document.querySelector('.presenter-live-frame');
        return { words: word.textContent, width: Math.round(r.width), size: parseFloat(getComputedStyle(word).fontSize), message: Math.round(m.height), inside: m.right <= innerWidth && r.right <= innerWidth, tag: tag.hidden ? '' : tag.textContent, frame: !!f && !f.hidden }; })()`);
      check(/no audience window/.test(read.words) && read.width >= 120 && read.size >= 12 && read.message >= 24 && read.inside && !read.tag && !read.frame, `present 245 S2/S3 ${width}x${height}: the hold chip is not readable, or a HELD shows with no audience window ` + JSON.stringify(read));
      const place = await strip();
      check(place.above && !place.out.length, `present 245 S2 ${width}x${height}: the strip is not above the slide or something of it leaves it ` + JSON.stringify(place));
      // F2 (final review): several chips at once (hold, black, offline): the hold keeps its words, the others fold to their dot with their words in the tip, none is cut to nothing or leaves the strip
      await call('Network.enable'); await call('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }); await sleep(1200);
      await press('b'); await sleep(900);
      const many = JSON.parse(await evaluate(`JSON.stringify((() => { const strip = document.querySelector('.presenter-room > .presenter-states').getBoundingClientRect();
        return [...document.querySelectorAll('.presenter-room .presenter-state:not([hidden])')].map(c => { const w = c.querySelector('.presenter-state-word'), b = c.getBoundingClientRect();
          return { name: c.dataset.state, folded: c.classList.contains('is-folded'), tip: c.title, words: w.textContent, word: Math.round(w.getBoundingClientRect().width), cut: w.scrollWidth > w.clientWidth + 1, em: parseFloat(getComputedStyle(w).fontSize), inside: b.left >= strip.left - 1 && b.right <= strip.right + 1 && b.width >= 20 }; }); })())`));
      const holdChip = many.find(c => c.name === 'hold');
      check(many.length >= 3 && many.some(c => c.name === 'offline') && many.some(c => c.name === 'blank') && holdChip && holdChip.word >= 4.5 * holdChip.em - 1 && many.every(c => c.inside && (c.name === 'hold' || (c.folded ? c.tip === c.words : !c.cut))),
        `present 245 F2 ${width}x${height}: with hold, black and offline on, the hold should keep its words, the other chips fold to their dot (words in the tip) or show whole, none cut to nothing ` + JSON.stringify(many));
      await press('b'); await sleep(400);
      await call('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await sleep(800);
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(500);
      await closeAudience(own);
    }
    // the Esc chip is at the end of the strip, never over the slide
    if (await openPresenter(1366, 768)) {
      await evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`); await sleep(600);
      await press('Escape'); await sleep(250);
      const esc = await evaluate(`(c => { if (!c || c.hidden) return null; const r = c.getBoundingClientRect(), main = document.querySelector('.presenter-main').getBoundingClientRect(); return { inStrip: !!c.closest('.presenter-room'), above: r.bottom <= main.top + 1, words: c.textContent }; })(document.querySelector('.presenter-esc-chip'))`);
      check(esc && esc.inStrip && esc.above && /Esc again/.test(esc.words), 'present 245: the "Esc again" chip is not in the status strip above the slide ' + JSON.stringify(esc));
      await press('Escape'); await sleep(500);
    }
    await closeAudience(own);
    // S8, S9: no match: the note stands outside the listbox and the list is closed; in French the "Title ·" label says it is English
    if (await openPresenter(1366, 768, '?lang=fr')) {
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await sleep(500);
      const all = await evaluate(`({ expanded: document.querySelector('.qa-input').getAttribute('aria-expanded'), strangers: [...document.querySelector('.qa-results').children].filter(e => e.getAttribute('role') !== 'option').length, note: (n => !n.hidden && !n.closest('[role=listbox]'))(document.querySelector('.qa-empty')) })`);
      await call('Input.insertText', { text: 'zzqqxx' }); await sleep(600);
      const none = await evaluate(`({ expanded: document.querySelector('.qa-input').getAttribute('aria-expanded'), strangers: document.querySelector('.qa-results').children.length, note: (n => !n.hidden && !n.closest('[role=listbox]') && n.textContent)(document.querySelector('.qa-empty')), noteLang: document.querySelector('.qa-empty').closest('[lang]').getAttribute('lang') })`);
      await evaluate(`(i => { i.value = ''; i.dispatchEvent(new Event('input')); })(document.querySelector('.qa-input')); 1`); await call('Input.insertText', { text: 'pr' }); await sleep(600);
      const found = await evaluate(`(s => s && { lang: s.getAttribute('lang'), text: s.textContent, snippet: s.parentElement.closest('[lang]').getAttribute('lang') })(document.querySelector('.qa-result-words small > span'))`);
      check(all.expanded === 'true' && !all.strangers && all.note && none.expanded === 'false' && !none.strangers && none.note && none.noteLang === 'en', 'present 245 S8: the private search keeps a note inside its listbox or leaves it expanded without matches ' + JSON.stringify({ all, none }));
      check(found && found.lang === 'en' && /·$/.test(found.text) && found.snippet === 'fr', 'present 245 S9: the English "found in" label of a French match is not marked lang="en" ' + JSON.stringify(found));
      await press('Escape'); await sleep(300);
    } else problems.push('present 245 S8: the presenter view did not open in French');
    await closeAudience(own);
    // the rehearsal ghost: the last kept rehearsal (yesterday) is named before Start; after Start and Next its difference shows; the line was there from the start, so Start moves nothing
    const keep = `const slides = {}; document.querySelectorAll('#stage > section.scene').forEach(s => { slides[s.dataset.name] = { ms: 20000, steps: [], early: [], visits: [20000] }; }); localStorage.setItem('presentation-deck.rehearsals', JSON.stringify([{ at: Date.now() - 86400000, kind: 'rehearsal', totalMs: 520000, slides }]));`;
    if (await openPresenter(1366, 768, '', keep)) {
      await sleep(3000);   // (the check row settles first)
      const ready = await evaluate(`(l => l && { shown: !l.hidden && l.getClientRects().length > 0, text: l.textContent, inCard: !!l.closest('.presenter-top') })(document.querySelector('.presenter-ghost'))`);
      const rest = await rects();
      await evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`); await sleep(900);
      const started = await rects();
      await press('ArrowRight'); await sleep(1500);
      const after = await evaluate(`document.querySelector('.presenter-ghost').textContent`);
      check(ready && ready.shown && ready.inCard && ready.text === "Compared with yesterday's run" && /^[−+]?\d+:\d\d vs yesterday's run$/.test(after) && !changes(rest, started).length, 'present 245 ghost: the time card does not compare with the last kept rehearsal, or Start moved something ' + JSON.stringify({ ready, after, moved: changes(rest, started).slice(0, 3) }));
    } else problems.push('present 245 ghost: the presenter view did not open');
    await closeAudience(own);
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    await viewport(1366, 768);
}

/** The part present246. */
export async function present246(ctx) {
  const { page, call, evaluate, waitFor, send, problems, touchScreen, viewport, press, click, check, leavePage, rect } = ctx;
    // ---- Round 246 slides and presenting: short words before the dot (S1, S2), the hard rule at 683 x 384, the audience picture in the strip (S5),
    //      the strip watched again after a reopen (S7), the notes' room at 768 x 1024 (S9), the bridge line lit at the last click
    const openAt = opened(problems, 'ui_present244_247 openAt', async (width, height, query = '', before = '') => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: Math.max(width, 1920), screenHeight: Math.max(height, 1080), deviceScaleFactor: 1, mobile: false });   // (a desktop screen: no mirrored phone)
      await touchScreen(false);
      await leavePage(pathToFileURL(page).href + query);
      if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
      await sleep(1500); if (before) await evaluate(before + '; 1'); await evaluate(`document.body.focus(); 1`);
      return true;
    });
    const openPresenter = opened(problems, 'ui_present244_247 openPresenter', async (width, height, query = '', before = '') => { if (!await openAt(width, height, query, before)) return false; await press('p'); await waitFor(`!!document.querySelector('.presenter-tools')`, 8000); await quiet(evaluate, 1500); await sleep(300); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); });
    const rects = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.scene') && !e.matches('.scene')) && !(e.closest('.presenter-room') && !e.matches('.presenter-room')) && !(e.closest('.presenter-time-sub') && !e.matches('.presenter-time-sub')) && !e.closest('.presenter-solo-hint, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-time-bar, .presenter-live-frame, .presenter-upnext-tile, .qa-layer, .ink-layer')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
    const changes = (a, b) => a.filter(line => !b.includes(line)).map(line => 'GONE ' + line).concat(b.filter(line => !a.includes(line)).map(line => 'NEW ' + line));
    const frame = `JSON.stringify([...document.querySelectorAll('.presenter-room, .presenter-main, .presenter-side > *, .presenter-notes-pane, .presenter-next-words, .presenter-preview-box, .presenter-tools > button')].filter(e => e.getClientRects().length).map(e => (r => e.className.toString().split(' ')[0] + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())))`;
    const chips = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-room .presenter-state:not([hidden])')].map(c => { const w = c.querySelector('.presenter-state-word'), s = c.querySelector('.presenter-state-short'), strip = c.parentElement.getBoundingClientRect(), b = c.getBoundingClientRect();
      return { name: c.dataset.state, level: c.classList.contains('is-folded') ? 2 : c.classList.contains('is-short') ? 1 : 0, words: w.textContent, tip: c.title, short: s ? s.textContent : '', shortCut: !!s && s.scrollWidth > s.clientWidth + 1, wordCut: w.scrollWidth > w.clientWidth + 1, inside: b.left >= strip.left - 1 && b.right <= strip.right + 1 }; }))`).then(JSON.parse);
    const closeAudience = async known => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
    const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    // the hard rule at 683 x 384: Hold, Release, Start, Black, White and the first Next move and resize nothing
    if (await openPresenter(683, 384)) {
      await sleep(3000);
      const rest = await rects(), room = await evaluate(`(r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(document.querySelector('.presenter-room').getBoundingClientRect())`);
      const steps = [['Hold', () => evaluate(`document.querySelector('.presenter-hold').click(); 1`)], ['Release', () => evaluate(`document.querySelector('.presenter-hold').click(); 1`)], ['Start', () => evaluate(`(b => b.textContent.includes('Start') && b.click())(document.querySelector('.presenter-pause')); 1`)],
        ['Black', () => press('b')], ['White', () => press('w')], ['Black off', () => press('w')]];
      for (const [name, act] of steps) {
        await act(); await sleep(900);
        const moved = changes(rest, await rects()), now = await evaluate(`(r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(document.querySelector('.presenter-room').getBoundingClientRect())`);
        check(!moved.length && now === room, `present 246 683x384: ${name} moved or resized ` + moved.slice(0, 4).join(' | ') + ' ' + room + ' -> ' + now);
      }
      const first = JSON.parse(await evaluate(frame));   // (the first Next: the frame of the view, as present245 measures it; the cue's own words change)
      await press('ArrowRight'); await sleep(1200);
      const nextMoved = changes(first, JSON.parse(await evaluate(frame)));
      check(!nextMoved.length, 'present 246 683x384: the first Next moved or resized ' + nextMoved.slice(0, 4).join(' | '));
    } else problems.push('present 246: the presenter view did not open at 683x384');
    await closeAudience(own);
    // S2: black alone at 683 x 384 says "Black" (its short words), not a dot; S1: with hold and offline too, black never shows less than offline
    for (const [width, height] of [[683, 384], [1366, 768]]) {
      if (!await openPresenter(width, height)) { problems.push(`present 246 S1: the presenter view did not open at ${width}x${height}`); continue; }
      await sleep(2500);
      await press('b'); await sleep(900);
      const alone = (await chips()).find(c => c.name === 'blank');
      check(alone && alone.level < 2 && (alone.level === 0 ? !alone.wordCut : alone.short === 'Black' && !alone.shortCut && alone.tip === alone.words), `present 246 S2 ${width}x${height}: black alone folds to a dot or is cut ` + JSON.stringify(alone));
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(600);
      await call('Network.enable'); await call('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }); await sleep(1500);
      const many = await chips(), blank = many.find(c => c.name === 'blank'), offline = many.find(c => c.name === 'offline');
      check(blank && offline && blank.level <= offline.level && many.every(c => c.inside && (c.name === 'hold' || (c.level === 2 ? c.tip === c.words : c.level === 1 ? c.tip === c.words && !c.shortCut && !!c.short : !c.wordCut))),
        `present 246 S1 ${width}x${height}: with hold, black and offline on, black shows less than offline, or a chip is cut ` + JSON.stringify(many));
      await call('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await sleep(800);
      await press('b'); await sleep(300); await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(300);
      // S7: close and open the presenter view, then make the window smaller: the strip of the new view folds again
      if (width === 1366) {
        await press('Escape'); await sleep(300); await press('Escape'); await sleep(800); await press('p'); await sleep(1800);
        await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await press('b'); await sleep(900);
        await call('Emulation.setDeviceMetricsOverride', { width: 760, height: 768, screenWidth: 1920, screenHeight: 1080, deviceScaleFactor: 1, mobile: false }); await sleep(1500);
        const after = await chips();
        check(after.length >= 2 && after.every(c => c.inside && (c.name === 'hold' || (c.level === 0 ? !c.wordCut : c.tip === c.words))), 'present 246 S7: after a reopen and a smaller window the strip does not fold again ' + JSON.stringify(after));
        await press('b'); await sleep(300); await evaluate(`document.querySelector('.presenter-hold').click(); 1`);
      }
      await closeAudience(own);
    }
    // S5: with the private search open, what the audience sees is at the end of the strip, never over the Next picture
    if (await openPresenter(1366, 768)) {
      await sleep(2000);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await sleep(800);
      const inset = await evaluate(`(i => { if (!i || i.hidden || !i.getClientRects().length) return null; const r = i.getBoundingClientRect(), room = document.querySelector('.presenter-room').getBoundingClientRect(), p = document.querySelector('.presenter-preview-box').getBoundingClientRect();
        return { inStrip: !!i.closest('.presenter-room') && r.top >= room.top - 1 && r.bottom <= room.bottom + 1 && r.right <= room.right + 1, overNext: r.left < p.right && r.right > p.left && r.top < p.bottom && r.bottom > p.top, words: i.textContent.trim() }; })(document.querySelector('.presenter-audience-inset'))`);
      check(inset && inset.inStrip && !inset.overNext && /Audience sees/i.test(inset.words), 'present 246 S5: the audience picture is not in the strip, or lies over the Next picture ' + JSON.stringify(inset));
      await press('Escape'); await sleep(300);
    } else problems.push('present 246 S5: the presenter view did not open');
    await closeAudience(own);
    // S9: 768 x 1024: Coming up is one line of titles; the notes get the room for more lines
    if (await openPresenter(768, 1024)) {
      await sleep(2500);
      const room = await evaluate(`({ notes: Math.round(document.querySelector('.presenter-notes-pane').getBoundingClientRect().height), compact: document.querySelector('.presenter-upnext').classList.contains('is-compact'), pictures: [...document.querySelectorAll('.presenter-upnext-picture')].filter(e => e.getClientRects().length).length })`);
      check(room.notes >= 200 && room.compact && !room.pictures, 'present 246 S9 768x1024: the notes pane is still short or Coming up keeps its pictures ' + JSON.stringify(room));
    } else problems.push('present 246 S9: the presenter view did not open at 768x1024');
    await closeAudience(own);
    // the bridge line: a slide with clicks and a "→" line lights it at its last click, and nothing moves
    const bridge = `(s => { const a = s.querySelector('aside.speaker-notes'); const p = document.createElement('p'); p.textContent = '→ Now the numbers'; a.appendChild(p); })(document.querySelectorAll('#stage > section.scene')[1])`;
    if (await openPresenter(1366, 768, '', bridge)) {
      await sleep(2000); await press('ArrowRight'); await sleep(1200);
      const read = () => evaluate(`(l => ({ due: l.classList.contains('is-due'), bridge: !!l.querySelector('q.is-bridge'), clicks: document.querySelector('.presenter-clicks-count').textContent, rect: (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(l.getBoundingClientRect()) }))(document.querySelector('.presenter-next-words'))`);
      const start = await read(), rest = JSON.parse(await evaluate(frame));
      for (let k = 0; k < 6 && !(await read()).due; k++) { await press('ArrowRight'); await sleep(900); if (!(await evaluate(`document.querySelector('#stage > section.scene.is-active') === document.querySelectorAll('#stage > section.scene')[1]`))) break; }
      const last = await read(), moved = changes(rest, JSON.parse(await evaluate(frame)));
      check(start.bridge && !start.due && last.due && last.bridge && last.rect === start.rect && !moved.length, 'present 246 bridge: the "→" line is not lit at the last click, lit too early, or it moved something ' + JSON.stringify({ start, last, moved: moved.slice(0, 3) }));
    } else problems.push('present 246 bridge: the presenter view did not open');
    await closeAudience(own);
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    await viewport(1366, 768);
}


/** Round 247 slides and presenting, in two halves (`half` 1: the hard rule at five sizes; 2: the rest), each its own part. */
export async function present247(ctx, half) {
  const { page, call, evaluate, waitFor, send, problems, touchScreen, viewport, press, check, leavePage } = ctx;
    // ---- Round 247 slides and presenting: the hard rule at five sizes with Pause, Resume and Next too; one way to join a slide's words (S1); the Next label's fixed room (S3);
    //      the hold chip's short words (S4), a folded chip's words on focus (S5), the Paused and Over chips (S6), the buttons at the chip's size (S7), "After this slide:" whole (S8),
    //      the rehearsal legend (S9) and the bridge coach
    const openAt = opened(problems, 'ui_present244_247 openAt', async (width, height, query = '', before = '') => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: Math.max(width, 1920), screenHeight: Math.max(height, 1080), deviceScaleFactor: 1, mobile: false });   // (a desktop screen: no mirrored phone)
      await touchScreen(false);
      await leavePage(pathToFileURL(page).href + query);
      if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
      await sleep(1500); if (before) await evaluate(before + '; 1'); await evaluate(`document.body.focus(); 1`);
      return true;
    });
    const openPresenter = opened(problems, 'ui_present244_247 openPresenter', async (width, height, query = '', before = '') => { if (!await openAt(width, height, query, before)) return false; await press('p'); await waitFor(`!!document.querySelector('.presenter-tools')`, 8000); await quiet(evaluate, 1500); await sleep(300); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); });
    const rects = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.scene') && !e.matches('.scene')) && !(e.closest('.presenter-room') && !e.matches('.presenter-room')) && !(e.closest('.presenter-time-sub') && !e.matches('.presenter-time-sub')) && !e.closest('.presenter-solo-hint, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-time-bar, .presenter-live-frame, .presenter-upnext-tile, .qa-layer, .ink-layer, .presenter-state-tip')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
    const changes = (a, b) => a.filter(line => !b.includes(line)).map(line => 'GONE ' + line).concat(b.filter(line => !a.includes(line)).map(line => 'NEW ' + line));
    const frame = `JSON.stringify([...document.querySelectorAll('.presenter-room, .presenter-main, .presenter-side > *, .presenter-notes-pane, .presenter-next-words, .presenter-preview-box, .presenter-tools > button, .presenter-next-head .presenter-label')].filter(e => e.getClientRects().length).map(e => (r => e.className.toString().split(' ')[0] + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())))`;
    const roomRect = () => evaluate(`(r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(document.querySelector('.presenter-room').getBoundingClientRect())`);
    const insideStrip = () => evaluate(`(() => { const room = document.querySelector('.presenter-room').getBoundingClientRect(); return [...document.querySelectorAll('.presenter-room .presenter-state:not([hidden])')].every(c => { const b = c.getBoundingClientRect(); return b.left >= room.left - 1 && b.right <= room.right + 1 && b.top >= room.top - 1 && b.bottom <= room.bottom + 1; }); })()`);
    const pauseButton = word => evaluate(`(b => b.textContent.includes(${JSON.stringify(word)}) && (b.click(), true))(document.querySelector('.presenter-pause'))`);
    const closeAudience = async known => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
    const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    if (half === 1) {
    // the hard rule: Hold, Release, Start, Black, White, Pause, Resume and Next move or resize nothing outside the strip's fixed box, at five sizes; S6: Paused shows in the strip with Resume
    for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440], [768, 1024], [683, 384]]) {
      if (!await openPresenter(width, height)) { problems.push(`present 247: the presenter view did not open at ${width}x${height}`); continue; }
      await sleep(3000);
      const rest = await rects(), room = await roomRect();
      const steps = [['Hold', () => evaluate(`document.querySelector('.presenter-hold').click(); 1`)], ['Release', () => evaluate(`document.querySelector('.presenter-hold').click(); 1`)], ['Start', () => pauseButton('Start')],
        ['Black', () => press('b')], ['White', () => press('w')], ['Black off', () => press('w')], ['Pause', () => pauseButton('Pause')], ['Resume', () => pauseButton('Resume')], ['Pause again', () => pauseButton('Pause')], ['Resume in the chip', () => evaluate(`(b => b && (b.click(), true))(document.querySelector('.presenter-state[data-state="paused"] .presenter-state-stop'))`)]];
      for (const [name, act] of steps) {
        const paused = name === 'Pause' || name === 'Pause again';
        await act(); await sleep(900);
        const moved = changes(rest, await rects()), now = await roomRect(), inside = await insideStrip();
        check(!moved.length && now === room && inside, `present 247 hard rule ${width}x${height}: ${name} moved or resized something outside the strip ` + moved.slice(0, 4).join(' | ') + ' ' + room + ' -> ' + now + (inside ? '' : ' (a chip leaves the strip)'));
        const chip = await evaluate(`(c => c && !c.hidden && c.getClientRects().length > 0 ? { words: c.querySelector('.presenter-state-word').textContent, button: (c.querySelector('.presenter-state-stop') || {}).textContent || '', tip: c.title } : null)(document.querySelector('.presenter-room .presenter-state[data-state="paused"]'))`);
        check(paused ? !!chip && chip.words === 'Timer paused' && (chip.button === 'Resume' || /Timer paused/.test(chip.tip)) : !chip, `present 247 S6 ${width}x${height}: after ${name} the Paused chip is wrong ` + JSON.stringify(chip));
      }
      const first = JSON.parse(await evaluate(frame));
      for (let k = 0; k < 4; k++) {   // (S3: Next keeps the frame and the Next label's width, from "Next slide" to "3 clicks left" and back)
        await press('ArrowRight'); await sleep(1000);
        const moved = changes(first, JSON.parse(await evaluate(frame)));
        check(!moved.length, `present 247 hard rule / S3 ${width}x${height}: Next ${k + 1} moved or resized ` + moved.slice(0, 4).join(' | '));
      }
      if (width === 2560) {   // S7: Message and Release take the chip's size
        await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(800);
        const sizes = await evaluate(`(c => ({ word: parseFloat(getComputedStyle(c.querySelector('.presenter-state-word')).fontSize), buttons: [...c.querySelectorAll('button')].filter(b => b.getClientRects().length).map(b => parseFloat(getComputedStyle(b).fontSize)) }))(document.querySelector('.presenter-room .presenter-state[data-state="hold"]'))`);
        check(sizes.buttons.length && sizes.buttons.every(size => size >= sizes.word * .85), 'present 247 S7 2560x1440: the hold chip\'s buttons are much smaller than its words ' + JSON.stringify(sizes));
        await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(400);
      }
      await closeAudience(own);
    }
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);   // (the end of the first half: the page state every part leaves)
    await viewport(1366, 768);
    return;
    }
    // S4, S5: 683 x 384 with the audience window: Hold and Black: the hold says "Held…" with its whole words in its tip; Tab to a folded chip shows its words below the strip, Esc hides them and keeps the view
    if (await openPresenter(683, 384)) {
      await sleep(3000);
      await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await press('b'); await sleep(1000);
      const hold = await evaluate(`(c => ({ words: c.querySelector('.presenter-state-word').textContent, tip: c.title, cut: (w => w.scrollWidth > w.clientWidth + 1)(c.querySelector('.presenter-state-word')) }))(document.querySelector('.presenter-room .presenter-state[data-state="hold"]'))`);
      check(/^Held/.test(hold.words) && /^Hold screen/.test(hold.tip) && !hold.cut, 'present 247 S4 683x384: the hold chip is cut instead of taking its short words ' + JSON.stringify(hold));
      const rest = await rects();
      const tipped = await evaluate(`(() => { const c = [...document.querySelectorAll('.presenter-room .presenter-state[tabindex]:not([hidden])')].find(c => c.dataset.state === 'blank'); if (!c) return null; c.focus({ focusVisible: true }); return c.dataset.state; })()`);
      if (!tipped) { await press('Tab'); }
      await sleep(400);
      const tip = await evaluate(`(t => t && !t.hidden ? { words: t.textContent, below: t.getBoundingClientRect().top >= document.querySelector('.presenter-room').getBoundingClientRect().bottom, role: t.getAttribute('role') } : null)(document.querySelector('.presenter-state-tip'))`);
      const movedByTip = changes(rest, await rects());
      await press('Escape'); await sleep(400);
      const after = await evaluate(`({ tip: (t => !!t && !t.hidden)(document.querySelector('.presenter-state-tip')), view: !!document.querySelector('.presenter-tools') })`);
      check(tipped && tip && /black/i.test(tip.words) && tip.below && tip.role === 'tooltip' && !movedByTip.length && !after.tip && after.view, 'present 247 S5 683x384: a folded chip does not show its words on focus, the tip moves something, or Esc does not hide it ' + JSON.stringify({ tipped, tip, after, moved: movedByTip.slice(0, 3) }));
      await press('b'); await evaluate(`document.querySelector('.presenter-hold').click(); 1`); await sleep(300);
    } else problems.push('present 247 S4: the presenter view did not open at 683x384');
    await closeAudience(own);
    // S6: the talk past its planned time: "Over by m:ss" in the strip, its box keeps its width as the seconds go
    if (await openPresenter(1366, 768)) {
      await sleep(2000); await pauseButton('Start'); await sleep(600);
      await evaluate(`(real => { Date.now = () => real() + 4 * 3600000; })(Date.now.bind(Date)); 1`); await sleep(1800);
      const over = await evaluate(`(c => c && !c.hidden ? { words: c.querySelector('.presenter-state-word').textContent, time: c.querySelector('.presenter-over-time').textContent, width: Math.round(c.getBoundingClientRect().width) } : null)(document.querySelector('.presenter-room .presenter-state[data-state="over"]'))`);
      await sleep(2100);
      const later = await evaluate(`(c => c && { time: c.querySelector('.presenter-over-time').textContent, width: Math.round(c.getBoundingClientRect().width) })(document.querySelector('.presenter-room .presenter-state[data-state="over"]'))`);
      check(over && over.words === 'Over by' && /^\d+:\d\d$/.test(over.time) && later && later.time !== over.time && later.width === over.width && await insideStrip(), 'present 247 S6: no "Over by m:ss" chip, or its width changes with the seconds ' + JSON.stringify({ over, later }));
      // S1: Ctrl+F finds the agenda card's words with a space between its parts ("See it layouts that move")
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 }); await sleep(500);
      await call('Input.insertText', { text: 'see it layouts' }); await sleep(700);
      const found = await evaluate(`[...document.querySelectorAll('.qa-results [role=option]')].map(o => o.textContent.replace(/\\s+/g, ' '))`);
      check(found.length && found.some(line => /Three things to try/.test(line) && /See it layouts that move/.test(line)), 'present 247 S1: Ctrl+F does not find "See it layouts" on the agenda, or runs the card\'s parts together ' + JSON.stringify(found.slice(0, 3)));
      await press('Escape'); await sleep(300);
    } else problems.push('present 247 S6: the presenter view did not open');
    await closeAudience(own);
    // S2: the cover in en, nl and fr at 1366 x 768 and 683 x 384: no line starts with "·"
    const dotsAtLineStart = `(() => { const s = document.querySelector('#stage > section.scene[data-name="title"]'), bad = []; let n = 0; const w = document.createTreeWalker(s.querySelector('.content'), NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const t = w.currentNode; if (!t.parentElement.getClientRects().length) continue; for (let i = 0; i < t.data.length; i++) { if (t.data[i] !== '·') continue; n++; const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1); const dot = r.getBoundingClientRect();
        const line = t.parentElement.closest('div, p'), all = document.createRange(); all.selectNodeContents(line); const start = Math.min(...[...all.getClientRects()].filter(x => x.width > 0 && Math.abs(x.top - dot.top) < 4).map(x => x.left));
        if (dot.left <= start + 2) bad.push(line.textContent.trim().slice(0, 40)); } } return { n, bad }; })()`;
    for (const query of ['', '?lang=nl', '?lang=fr']) for (const [width, height] of [[1366, 768], [683, 384]]) {
      if (!await openAt(width, height, query)) { problems.push(`present 247 S2: the page did not open ${query} at ${width}x${height}`); continue; }
      await sleep(1500);
      const dots = await evaluate(dotsAtLineStart);
      check(dots.n >= 3 && !dots.bad.length, `present 247 S2 ${query || 'en'} ${width}x${height}: a line of the cover starts with "·" ` + JSON.stringify(dots));
    }
    // S8: 768 x 1024 on a slide with clicks: "After this slide:" is one line
    if (await openPresenter(768, 1024)) {
      await sleep(2000); await press('ArrowRight'); await sleep(1200);
      const after = await evaluate(`(a => a && (r => r.length)(a.getClientRects()))(document.querySelector('.presenter-next-after'))`);
      check(after === 1, 'present 247 S8 768x1024: "After this slide:" breaks over lines ' + after);
    } else problems.push('present 247 S8: the presenter view did not open at 768x1024');
    await closeAudience(own);
    // the bridge coach: a rehearsal that leaves a slide with a "→" line before it is due notes it; Settings › Rehearsals lists it under a colour legend (S9) and every block says its difference to the plan
    const bridge = `(s => { const a = s.querySelector('aside.speaker-notes'); const p = document.createElement('p'); p.textContent = '→ Now the numbers'; a.appendChild(p); })(document.querySelectorAll('#stage > section.scene')[0])`;   // (its planned 0:30: a Next after 2 s leaves the bridge 23 s early)
    if (await openPresenter(1366, 768, '', bridge)) {
      await sleep(2000);
      await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(1500);
      await press('Escape'); await sleep(200);
      await press('ArrowRight'); await sleep(2500); await press('ArrowRight'); await sleep(2500);
      await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(1200);
      const kept = await evaluate(`(list => list && list.length ? list[list.length - 1].slides : null)(JSON.parse(localStorage.getItem('presentation-deck.rehearsals') || 'null'))`);
      const first = kept && kept[await evaluate(`document.querySelectorAll('#stage > section.scene')[0].dataset.name`)];
      check(first && Array.isArray(first.bridges) && first.bridges.length === 1 && first.bridges[0].ms > 15000, 'present 247 bridge coach: leaving the first slide 20 s or more early is not noted with its bridge ' + JSON.stringify(first));
      await press('Escape'); await sleep(300); await press('Escape'); await sleep(800);
      await evaluate(`document.querySelectorAll('.toast, .rehearse-sheet').forEach(t => t.remove()); document.getElementById('btnSettings').click(); 1`); await sleep(1200);
      await evaluate(`document.querySelector('#settingsNav [data-page="talk"]').click(); 1`); await sleep(400);   // (round 253: Settings opens on Quick; the rehearsals are on Talk)
      await evaluate(`(v => v && v.scrollIntoView())(document.getElementById('rehearsalView')); 1`); await sleep(800);
      const view = await evaluate(`(v => ({ legend: [...v.querySelectorAll('.rehearsal-legend > span')].map(s => s.textContent), bridges: [...v.querySelectorAll('.rehearsal-bridges li')].map(li => li.textContent), head: (h => h && h.textContent)(v.querySelector('.rehearsal-bridges-head')), tips: [...v.querySelectorAll('.rehearsal-block:is(.is-ahead, .is-ontime, .is-behind)')].map(b => b.title).slice(0, 2) }))(document.getElementById('rehearsalView'))`);
      check(view.legend.length === 3 && /Shorter/.test(view.legend[0]) && /Within 0:10/.test(view.legend[1]) && /Longer/.test(view.legend[2]) && view.bridges.length === 1 && /“Now the numbers”, \d+:\d\d before it was due/.test(view.bridges[0]) && /^Bridges you left early \(1\)/.test(view.head) && view.tips.length && view.tips.every(tip => /against the plan\)$/.test(tip)),
        'present 247 S9 / bridge coach: the rehearsal report has no colour legend, no bridge list, or a block without its difference ' + JSON.stringify(view));
      await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(300);
    } else problems.push('present 247 bridge coach: the presenter view did not open');
    await closeAudience(own);
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    await viewport(1366, 768);
}
