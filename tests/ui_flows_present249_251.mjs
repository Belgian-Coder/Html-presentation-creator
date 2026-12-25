// ui_flows parts present249, present250, present251 (presenting, rounds 249 to 251): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=present249 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';
import { quiet, presenterReady } from './quiet.mjs';


/** Round 249 slides and presenting, in two halves (`half` 1: the hard rule at five sizes with the phone's thumb bar (S1); 2: S2 to S8 and the phone view's words (S3)). */
export async function present249(ctx, half) {
  const { page, call, evaluate, waitFor, send, problems, touchScreen, viewport, press, middle, mouse, click, check, leavePage } = ctx;
    const openAt = opened(problems, 'ui_present249_251 openAt', async (width, height, query = '', touch = false) => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: Math.max(width, 1920), screenHeight: Math.max(height, 1080), deviceScaleFactor: 1, mobile: touch });
      await touchScreen(touch);
      await leavePage(pathToFileURL(page).href + query);
      if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
      await quiet(evaluate, 1500); await evaluate(`document.body.focus(); 1`);
      return true;
    });
    const openPresenter = opened(problems, 'ui_present249_251 openPresenter', async (width, height) => { if (!await openAt(width, height)) return false; await press('p'); await presenterReady(evaluate); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); });
    const rects = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.scene') && !e.matches('.scene')) && !(e.closest('.presenter-room') && !e.matches('.presenter-room')) && !(e.closest('.presenter-time-sub') && !e.matches('.presenter-time-sub')) && !e.closest('.presenter-solo-hint, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-time-bar, .presenter-live-frame, .presenter-upnext-tile, .qa-layer, .ink-layer, .presenter-state-tip')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
    const changes = (a, b) => a.filter(line => !b.includes(line)).map(line => 'GONE ' + line).concat(b.filter(line => !a.includes(line)).map(line => 'NEW ' + line));
    const frame = `JSON.stringify([...document.querySelectorAll('.presenter-room, .presenter-main, .presenter-side > *, .presenter-notes-pane, .presenter-next-words, .presenter-preview-box, .presenter-tools > button, .presenter-next-head .presenter-label, .presenter-phone-nav > *, .presenter-phone-hold')].filter(e => e.getClientRects().length).map(e => (r => e.className.toString().split(' ')[0] + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect())))`;
    const roomRect = () => evaluate(`(r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(document.querySelector('.presenter-room').getBoundingClientRect())`);
    const hold = `(b => b.click())([...document.querySelectorAll('.presenter-phone-hold, .presenter-hold')].find(b => b.getClientRects().length)); 1`;
    const pauseButton = word => evaluate(`(b => b.textContent.includes(${JSON.stringify(word)}) && (b.click(), true))(document.querySelector('.presenter-pause'))`);
    const closeAudience = async known => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
    const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    const reset = async () => { await touchScreen(false); await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`); await viewport(1366, 768); };
    if (half === 1) {
    // the hard rule: Hold, Release, Start, Black, White, Pause, Resume and Next move or resize nothing, at 1280 x 720, 1920 x 1080, 2560 x 1440, 768 x 1024 and 390 x 844 (the phone's thumb bar with Hold)
    for (const [width, height] of [[1280, 720], [1920, 1080], [2560, 1440], [768, 1024], [390, 844]]) {
      if (!await openPresenter(width, height)) { problems.push(`present 249: the presenter view did not open at ${width}x${height}`); continue; }
      await sleep(3000);
      if (width === 390) {   // S1: with the audience window, Hold and the count lie inside the 64 px bar, the count whole, "Audience" a dot (its word for a screen reader)
        const bar = await evaluate(`(n => { const r = n.getBoundingClientRect(), m = n.querySelector('.presenter-phone-mid').getBoundingClientRect(), c = n.querySelector('.presenter-phone-count'), l = n.querySelector('.presenter-phone-link');
          return { output: n.classList.contains('has-output'), inside: m.top >= r.top - .5 && m.bottom <= r.bottom + .5 && r.bottom <= innerHeight, count: c.scrollWidth <= c.clientWidth + 1 && c.getBoundingClientRect().bottom <= r.bottom + .5, dot: !l.hidden && l.getBoundingClientRect().width <= 12 && /Audience/.test(l.textContent), hold: Math.round(n.querySelector('.presenter-phone-hold').getBoundingClientRect().height) }; })(document.querySelector('.presenter-phone-nav'))`);
        check(bar.output && bar.inside && bar.count && bar.dot && bar.hold >= 40, 'present 249 S1 390x844: the thumb bar\'s middle runs below the bar or the window, the count is cut, or "Audience" takes the room ' + JSON.stringify(bar));
      }
      const rest = await rects(), room = await roomRect();
      const steps = [['Hold', () => evaluate(hold)], ['Release', () => evaluate(hold)], ['Start', () => pauseButton('Start')], ['Black', () => press('b')], ['White', () => press('w')], ['Black off', () => press('w')], ['Pause', () => pauseButton('Pause')], ['Resume', () => pauseButton('Resume')]];
      for (const [name, act] of steps) {
        await act(); await sleep(900);
        const moved = changes(rest, await rects()), now = await roomRect();
        check(!moved.length && now === room, `present 249 hard rule ${width}x${height}: ${name} moved or resized something ` + moved.slice(0, 4).join(' | ') + ' ' + room + ' -> ' + now);
      }
      const first = JSON.parse(await evaluate(frame));
      for (let k = 0; k < 3; k++) {
        await press('ArrowRight'); await sleep(1000);
        const moved = changes(first, JSON.parse(await evaluate(frame)));
        check(!moved.length, `present 249 hard rule ${width}x${height}: Next ${k + 1} moved or resized ` + moved.slice(0, 4).join(' | '));
      }
      // round 251: the Run of show's ahead/behind band (a wide window) stays inside the 24 px strip; three quick Nexts put the talk ahead
      const band = await evaluate(`(t => !t || !t.getClientRects().length ? null : (a => ({ kind: t.classList.contains('is-ahead') ? 'ahead' : t.classList.contains('is-behind') ? 'behind' : '', shown: a.display === 'flex', strip: Math.round(t.parentElement.getBoundingClientRect().height), top: a.top, bottom: a.bottom }))(getComputedStyle(t, '::after')))(document.querySelector('.runshow-track'))`);
      if (width >= 1280) check(band && band.kind === 'ahead' && band.shown && band.strip === 24 && band.top === '0px' && band.bottom === '0px', `present 249 hard rule ${width}x${height}: the ahead band is not drawn inside the 24 px Run of show strip ` + JSON.stringify(band));
      await closeAudience(own);
    }
    await reset();
    return;
    }
    if (half === 3) {
    // round 250: the hard rule at 1280 x 720 also across 9 -> 10 (the count's digits) and along the French slide titles (a two-line cue after a one-line one): Next and the live buttons move nothing
    const steady = frame.replace("'.presenter-room, .presenter-main,", "'.presenter-room, .presenter-main, .presenter-nav, .presenter-nav-count, .presenter-nav-next, .presenter-cue, .presenter-runshow, .presenter-top,");
    for (const query of ['', '?lang=fr']) {
      if (!await openAt(1280, 720, query + '#race')) { problems.push(`present 249 hard rule 9->10 ${query || 'en'}: the page did not open`); continue; }
      await press('p'); await presenterReady(evaluate);
      if (!await evaluate(`!!document.querySelector('.presenter-tools')`)) { problems.push(`present 249 hard rule 9->10 ${query || 'en'}: the presenter view did not open`); continue; }
      const first = JSON.parse(await evaluate(steady)), counts = [], lines = new Set();
      for (let k = 0; k < 14; k++) {
        await press('ArrowRight'); await sleep(900);
        const moved = changes(first, JSON.parse(await evaluate(steady)));
        const cue = await evaluate(`(c => { const r = document.createRange(); r.selectNodeContents(c); return { count: document.querySelector('.presenter-nav-count').textContent, lines: Math.min(2, new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size) }; })(document.querySelector('.presenter-cue'))`);   // (the lines its words take, one or two and more: the box keeps two either way)
        counts.push(cue.count); lines.add(cue.lines);
        check(!moved.length, `present 249 hard rule 1280x720 ${query || 'en'}: Next to ${cue.count} moved or resized ` + moved.slice(0, 4).join(' | '));
      }
      check(counts.includes('10 / 27') && counts.some(text => /^9 \//.test(text)), `present 249 hard rule 1280x720 ${query || 'en'}: the run did not cross 9 -> 10 ` + counts.join(', '));
      if (query) check(lines.size > 1, 'present 249 hard rule 1280x720 fr: no two-line cue after a one-line one on the way (the check proves nothing) ' + [...lines].join(','));
      const rest = await rects(), room = await roomRect();
      const tool = name => evaluate(`document.querySelector('.presenter-${name}').click(); 1`);   // (the buttons: a key would change the closed key list's "last key" box, which is no part of the view on show)
      for (const [name, act] of [['Hold', () => evaluate(hold)], ['Release', () => evaluate(hold)], ['Start', () => pauseButton('Start')], ['Black', () => tool('black')], ['White', () => tool('white')], ['White off', () => tool('white')], ['Pause', () => pauseButton('Pause')], ['Resume', () => pauseButton('Resume')]]) {
        await act(); await sleep(900);
        const moved = changes(rest, await rects()), now = await roomRect();
        check(!moved.length && now === room, `present 249 hard rule 1280x720 ${query || 'en'} on slide 10+: ${name} moved or resized something ` + moved.slice(0, 4).join(' | ') + ' ' + room + ' -> ' + now);
      }
      // round 251: the ahead/behind band of the Run of show: Next twice (ahead, teal, "+m:ss") and Back four times (behind, amber, "−m:ss") move nothing, the strip stays 24 px high, the band says nothing to a screen reader
      const band = `(t => { const a = getComputedStyle(t, '::after'), s = t.parentElement; return { kind: t.classList.contains('is-ahead') ? 'ahead' : t.classList.contains('is-behind') ? 'behind' : '', shown: a.display === 'flex', label: t.getAttribute('data-gap') || '', strip: Math.round(s.getBoundingClientRect().height),
        inside: (r => (b => r.left >= b.left - 1 && r.right <= b.right + 1)(s.getBoundingClientRect()))(t.getBoundingClientRect()), from: +s.style.getPropertyValue('--gap-from'), to: +s.style.getPropertyValue('--gap-to'), now: +s.style.getPropertyValue('--now'), plan: +s.style.getPropertyValue('--plan') }; })(document.querySelector('.runshow-track'))`;
      const bandRest = JSON.parse(await evaluate(steady));
      await waitFor(`(t => +t[0] * 60 + +t[1] >= 31)(document.querySelector('.presenter-timer').textContent.split(':'))`, 40000);   // (round 307: "ahead" is said, on the pace line and the band alike, only after the first 30 s)
      // (the behind label after "End of talk": see r307a P5)
      for (const [key, kind, sign] of [['ArrowRight', 'ahead', 'ahead'], ['ArrowLeft', 'behind', 'behind']]) {
        const trail = [];
        for (let k = 0; k < 16; k++) { await press(key); await sleep(1100); const now = await evaluate(band); trail.push(await evaluate(`document.querySelector('.presenter-nav-count').textContent`) + ' ' + now.now + '/' + now.plan); if (now.kind === kind && (now.label || kind === 'behind')) break; }   // (a slide with clicks takes more than one press; behind: back past the slide the timer started on)
        const seen = await evaluate(band), moved = changes(bandRest, JSON.parse(await evaluate(steady))), pace = await evaluate(`document.querySelector('.presenter-pace b').textContent`);   // (round 307: the band's words are the pace line's, and only while it says the same: going back keeps the plan at the furthest slide, so behind the needles is no "behind" there)
        check(seen.kind === kind && seen.shown && (new RegExp(sign + '$').test(pace) ? seen.label === pace && new RegExp('^\u2248 \\d+(\\.5)? (s|min) ' + sign + '$').test(seen.label) : kind === 'behind' && seen.label === '') && seen.strip === 24 && Math.abs(seen.from - Math.min(seen.now, seen.plan)) < .002 && Math.abs(seen.to - Math.max(seen.now, seen.plan)) < .002 && !moved.length,
          `present 249 hard rule 1280x720 ${query || 'en'}: the ${kind} band is wrong, the strip changed height, or it moved something ` + JSON.stringify(seen) + ' ' + trail.join(', ') + ' ' + moved.slice(0, 3).join(' | '));
      }
      await closeAudience(own);
    }
    await reset();
    return;
    }
    // S2: 768 x 1024 with a mouse: the Chapters and Texts edge tabs lie beside the notes, never over A+ or the scrollbar
    if (await openPresenter(768, 1024)) {
      await sleep(2000);
      const over = await evaluate(`(() => { const box = e => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        const tabs = [...document.querySelectorAll('.presenter-drawer-tab')].filter(t => t.getClientRects().length).map(box), parts = [document.querySelector('.presenter-notes-pane'), ...document.querySelectorAll('.presenter-notes-label button')].filter(e => e.getClientRects().length).map(box);
        return { tabs: tabs.length, overlaps: tabs.flatMap(t => parts.filter(p => hit(t, p)).map(p => Math.round(p.left) + ',' + Math.round(p.top))) }; })()`);
      check(over.tabs === 2 && !over.overlaps.length, 'present 249 S2 768x1024: an edge tab lies over the notes ' + JSON.stringify(over));
    } else problems.push('present 249 S2: the presenter view did not open at 768x1024');
    await closeAudience(own);
    // S4, S5: 2560 x 1440: Exit as large as the buttons beside it; a tool's name about 0.7 of its icon
    if (await openPresenter(2560, 1440)) {
      await sleep(2000);
      const big = await evaluate(`({ exit: Math.round(document.querySelector('.presenter-head > button.close-x').getBoundingClientRect().height), next: Math.round(document.querySelector('.presenter-head > .presenter-nav-fullscreen, .presenter-head > button:not(.close-x)').getBoundingClientRect().height),
        ratios: [...document.querySelectorAll('.presenter-tools > button')].filter(b => b.getClientRects().length && b.querySelector('.presenter-tool-label') && b.querySelector('.ic')).map(b => +(parseFloat(getComputedStyle(b.querySelector('.presenter-tool-label')).fontSize) / b.querySelector('.ic').getBoundingClientRect().width).toFixed(2)) })`);
      check(big.exit >= big.next - 1 && big.exit > 34 && big.ratios.length && big.ratios.every(r => r >= .6 && r <= .76), 'present 249 S4/S5 2560x1440: Exit stays small, or the tools\' names are not about 0.7 of their icons ' + JSON.stringify(big));
    } else problems.push('present 249 S4: the presenter view did not open at 2560x1440');
    await closeAudience(own);
    // S8: the pace line's "·" has 4.5:1 against the view (it is not faded)
    if (await openPresenter(1366, 768)) {
      await sleep(1500); await pauseButton('Start'); await sleep(600); await press('ArrowRight'); await sleep(1500);
      const dot = await evaluate(`(() => { const lum = c => { const [r, g, b] = c.match(/[\\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
        const s = [...document.querySelectorAll('.presenter-pace span')].find(e => e.textContent.includes('·') && e.getClientRects().length); if (!s) return null; let o = 1; for (let e = s; e; e = e.parentElement) o *= +getComputedStyle(e).opacity;
        const a = lum(getComputedStyle(s).color), b = lum(getComputedStyle(document.querySelector('.deck')).backgroundColor); return { opacity: o, ratio: +((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2) }; })()`);
      check(dot && dot.opacity === 1 && dot.ratio >= 4.5, 'present 249 S8: the pace line\'s dot is faded or under 4.5:1 ' + JSON.stringify(dot));
    } else problems.push('present 249 S8: the presenter view did not open');
    await closeAudience(own);
    // S6: the cover in en, nl and fr: no line starts or ends with "·"
    const dotsAtEdges = `(() => { const s = document.querySelector('#stage > section.scene[data-name="title"]'), bad = []; let n = 0; const w = document.createTreeWalker(s.querySelector('.content'), NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const t = w.currentNode; if (!t.parentElement.getClientRects().length) continue; for (let i = 0; i < t.data.length; i++) { if (t.data[i] !== '·') continue; n++; const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1); const dot = r.getBoundingClientRect();
        const line = t.parentElement.closest('div, p'), all = document.createRange(); all.selectNodeContents(line); const rs = [...all.getClientRects()].filter(x => x.width > 0 && Math.abs(x.top - dot.top) < 4);
        if (dot.left <= Math.min(...rs.map(x => x.left)) + 2 || dot.right >= Math.max(...rs.map(x => x.right)) - 2) bad.push(line.textContent.trim().slice(0, 40)); } } return { n, bad }; })()`;
    for (const query of ['', '?lang=nl', '?lang=fr']) {
      if (!await openAt(1366, 768, query)) { problems.push(`present 249 S6: the page did not open ${query}`); continue; }
      await sleep(1500);
      const dots = await evaluate(dotsAtEdges);
      check(dots.n >= 3 && !dots.bad.length, `present 249 S6 ${query || 'en'}: a line of the cover starts or ends with "·" ` + JSON.stringify(dots));
    }
    // S7: 1280 x 720 with a mouse: the slim bar of slide marks is one target 24 px high and more; a click on a mark goes to its slide
    if (await openAt(1280, 720)) {
      await evaluate(`document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 640, clientY: 600 })); 1`); await sleep(600);
      const bar = await evaluate(`(() => { const b = document.querySelector('.controls .chapter-bar'), s = [...b.querySelectorAll('button')][4].getBoundingClientRect(), x = s.left + s.width / 2, y = s.top + s.height / 2;
        const at = dy => { const e = document.elementFromPoint(x, y + dy); return !!e && (e === b || b.contains(e)); }; const r = b.getBoundingClientRect(), after = getComputedStyle(b, '::after'); return { x, y, up: at(-11), down: at(Math.min(11, innerHeight - 1 - y)), mid: at(0), target: Math.round(r.height - parseFloat(after.top) - parseFloat(after.bottom)) }; })()`);   // (round 292: the bar lies at the window's bottom edge: below it, the window's last row)
      if (bar.mid) { await mouse('mouseMoved', bar.x, bar.y - 10, { button: 'none' }); await mouse('mousePressed', bar.x, bar.y - 10); await mouse('mouseReleased', bar.x, bar.y - 10); await sleep(1200); }
      const index = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.classList.contains('is-active'))`);
      check(bar.up && bar.down && bar.mid && bar.target >= 24 && index === 4, 'present 249 S7 1280x720: the slide marks\' bar is not a 24 px target, or a click 10 px above a mark does not go to its slide ' + JSON.stringify({ bar, index }));
    } else problems.push('present 249 S7: the page did not open at 1280x720');
    // S3: a phone held upright (390 x 844, a finger): the phone view shows the words of the click on show, in 16 px and more; the cover says Swipe, never a key
    //     (round 253: the cover's "In this talk" label is a small eyebrow of the interface, like "Up next", not the slide's words; its chapter rows are counted)
    if (await openAt(390, 844, '', true)) {
      await sleep(1500);
      const words = () => evaluate(`(b => b ? { on: document.getElementById('deck').classList.contains('is-phone-view'), text: b.innerText.replace(/\\s+/g, ' '), small: [...b.querySelectorAll('h2:not(.phone-chapters-title), p:not(.phone-next, .phone-eyebrow, .phone-upcoming-title), li')].filter(e => e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 16).length,
        keys: [...document.querySelectorAll('#stage > section.scene.is-active .on-keys')].some(e => e.getClientRects().length) } : null)(document.querySelector('.phone-text'))`);
      const cover = await words();
      await evaluate(`location.hash = '#three-in-one'; 1`); await sleep(1500);
      const before = await words(); await press('ArrowRight'); await sleep(1200); const after = await words();
      check(cover && cover.on && /Swipe/.test(cover.text) && !/Press|E to edit/.test(cover.text) && !cover.keys && !cover.small && before && after && !after.small && after.text.length > before.text.length && /Notes/.test(after.text) && !/Notes/.test(before.text),
        'present 249 S3 390x844: the phone view does not give the click\'s words in 16 px and more, or the cover names a key ' + JSON.stringify({ cover, before: before && before.text.slice(0, 80), after: after && after.text.slice(0, 80) }));
    } else problems.push('present 249 S3: the page did not open at 390x844');
    await reset();
}

/** Round 250 slides and presenting: the translated default title (S3), one wording on the last slide (S4), Coming up keeps its room (S6), the rehearsal message under the strip (S7),
    a phone's side column without scrolling (S9), the Run of show strip (press, leave out, put back; hidden at 768 and 390). */
export async function present250(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, send, problems, touchScreen, viewport, press, mouse, click, check, leavePage } = ctx;
      const openAt = opened(problems, 'ui_present249_251 openAt', async (width, height, query = '', touch = false) => {
        await call('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: Math.max(width, 1920), screenHeight: Math.max(height, 1080), deviceScaleFactor: 1, mobile: touch });
        await touchScreen(touch);
        await leavePage(pathToFileURL(page).href + query);
        if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
        await quiet(evaluate, 1500); await evaluate(`document.body.focus(); 1`);
        return true;
      });
      const presenterAt = opened(problems, 'ui_present249_251 presenterAt', async (width, height, query = '', touch = false) => { if (!await openAt(width, height, query, touch)) return false; await press('p'); await presenterReady(evaluate); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); });
      const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
      const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      const box = selector => `(e => e && e.getClientRects().length ? (r => [r.left, r.top, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect()) : '')(document.querySelector(${JSON.stringify(selector)}))`;
      // S3: Dutch and French: the tab says the talk's first heading, never the translated default "Presentatie" or "Présentation"
      for (const query of ['?lang=nl', '?lang=fr']) {
        if (!await openAt(1366, 768, query)) { problems.push('present 250 S3: the page did not open ' + query); continue; }
        const title = await evaluate(`document.title`);
        check(title && !/^Pr[eé]sentati/.test(title), `present 250 S3 ${query}: the tab shows the translated default title ` + JSON.stringify(title));
      }
      // S4: the last slide at 1280 x 720: the chip, the Next button's name and the picture all say Show all slides (round 303: the picture is an "End of the talk" card that says so)
      if (await presenterAt(1280, 720, '#thanks')) {
        await sleep(800);
        const last = await evaluate(`({ chip: document.querySelector('.presenter-clicks-count').textContent, chipShown: !document.querySelector('.presenter-clicks').hidden, next: document.querySelector('.presenter-nav-next').getAttribute('aria-label'),
          tip: document.querySelector('.presenter-nav-next').title, cue: document.querySelector('.presenter-cue').textContent, card: (g => g ? g.textContent : '')(document.querySelector('.presenter-preview-all')),
          gridName: (g => g && g.getAttribute('aria-label'))(document.querySelector('.presenter-preview-all')), fits: (c => c.scrollWidth <= c.clientWidth + 1)(document.querySelector('.presenter-clicks')) })`);
        check(last.chipShown && last.chip === 'Show all slides' && last.next === 'Next: show all slides' && last.tip === 'Show all slides' && !/zoom/i.test(last.cue) && /^End of the talk/.test(last.card) && /all 27 slides, for questions/.test(last.card) && last.gridName === 'Show all slides' && last.fits,
          'present 250 S4 1280x720: the last slide does not say Show all slides everywhere ' + JSON.stringify(last));
        await press('ArrowLeft'); await sleep(900);
        check(await evaluate(`document.querySelector('.presenter-nav-next').getAttribute('aria-label')`) === 'Next', 'present 250 S4: back on the slide before, Next is not called Next again');
      } else problems.push('present 250 S4: the presenter view did not open at 1280x720');
      await closeOthers();
      // S6: 768 x 1024 with a mouse: Next onto the last slide keeps Coming up's room: Hold and the time card stay where they were
      if (await presenterAt(768, 1024, '#next')) {
        await sleep(800);
        const where = () => evaluate(`[${box('.presenter-hold')}, ${box('.presenter-top')}, ${box('.presenter-controls')}].join(' | ')`);
        const before = await where(); await press('ArrowRight'); await sleep(1200);
        const index = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.classList.contains('is-active'))`);
        const after = await where();
        check(index === 26 && before === after, 'present 250 S6 768x1024: Next onto the last slide moved Hold, the time card or the tools ' + JSON.stringify({ index, before, after }));
      } else problems.push('present 250 S6: the presenter view did not open at 768x1024');
      await closeOthers();
      // S7: 1280 x 720: the "Rehearsal started" message lies under the status strip, never over its Rehearsing / Stop chip
      if (await presenterAt(1280, 720)) {
        await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(900);
        // (round 307: the note is the Rehearsing chip's own words, not a toast: it stays inside the status strip and covers no other chip, the notes or the slide)
        const over = await evaluate(`(() => { const room = document.querySelector('.presenter-room').getBoundingClientRect(), chips = [...document.querySelectorAll('.presenter-room .presenter-state:not([hidden])')].filter(e => e.getClientRects().length), mine = chips.find(c => c.dataset.state === 'rehearse');
          if (!mine) return null; const a = mine.getBoundingClientRect(), hit = b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top, other = s => (e => e ? hit(e.getBoundingClientRect()) : false)(document.querySelector(s));
          return { text: mine.textContent.slice(0, 30), toasts: [...document.querySelectorAll('.toast')].filter(e => e.getClientRects().length && /Rehearsal started/.test(e.textContent)).length, chips: chips.length, over: chips.filter(c => c !== mine && hit(c.getBoundingClientRect())).length, inside: a.top >= room.top - 1 && a.bottom <= room.bottom + 1 && a.left >= room.left - 1 && a.right <= room.right + 1, notes: other('.presenter-notes-pane'), slide: other('.presenter-main') }; })()`);
        check(over && /Rehearsal started/.test(over.text) && !over.toasts && over.chips > 0 && !over.over && over.inside && !over.notes && !over.slide, 'present 250 S7 1280x720: the rehearsal note covers the status strip, the notes or the slide, or is a toast again ' + JSON.stringify(over));
        await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(800);
        await evaluate(`(b => b && b.click())([...document.querySelectorAll('.rehearsal-sheet button')].pop()); 1`); await sleep(300);
      } else problems.push('present 250 S7: the presenter view did not open at 1280x720');
      await closeOthers();
      // S9: a phone upright (390 x 844, a finger): the side column needs no scrolling, and the speaker box is one line, also on the last slide
      if (await presenterAt(390, 844, '', true)) {
        const side = () => evaluate(`(s => ({ extra: s.scrollHeight - s.clientHeight, lines: [...document.querySelectorAll('.presenter-speaker > div')].filter(e => e.getClientRects().length).map(e => e.textContent.trim()) }))(document.querySelector('.presenter-side'))`);
        const first = await side();
        await evaluate(`location.hash = '#thanks'; 1`); await sleep(1500);
        const end = await side();
        check(first.extra <= 0 && end.extra <= 0 && end.lines.length === 1 && end.lines.every(Boolean), 'present 250 S9 390x844: the side column scrolls, or the speaker box shows an empty line ' + JSON.stringify({ first, end }));
      } else problems.push('present 250 S9: the presenter view did not open at 390x844');
      await touchScreen(false);
      await closeOthers();
      // Run of show at 1280 x 720: one segment per chapter in one 24 px strip (each a 24 px target, its bar drawn inside) above the status strip and the slide; a press goes to the chapter; a hatched chapter ahead asks first, leaves it out and puts it back
      if (await presenterAt(1280, 720)) {
        const strip = await evaluate(`(s => { const r = s.getBoundingClientRect(), room = document.querySelector('.presenter-room').getBoundingClientRect(), slide = document.querySelector('.presenter-main').getBoundingClientRect(), segs = [...s.querySelectorAll('.runshow-seg')];
          return { h: Math.round(r.height), above: r.bottom <= room.top + .5 && r.bottom <= slide.top, left: Math.round(r.left - slide.left), width: Math.round(r.width - slide.width), segs: segs.length, hatched: segs.filter(e => e.classList.contains('is-optional')).length,
            names: segs.map(e => e.getAttribute('aria-label') || '').filter(n => !/\\d:\\d\\d/.test(n)), tabs: segs.filter(e => e.tabIndex === 0).length, role: s.getAttribute('role'), label: s.getAttribute('aria-label'),
            targets: segs.map(e => Math.round(e.getBoundingClientRect().height)).filter(h => h < 24).length, barsInside: segs.every(e => (b => parseFloat(b.top) >= 0 && parseFloat(b.top) + parseFloat(b.height) <= e.getBoundingClientRect().height)(getComputedStyle(e, '::before'))) }; })(document.querySelector('.presenter-runshow'))`);
        check(strip.h === 24 && !strip.targets && strip.barsInside && strip.above && strip.left === 0 && strip.width === 0 && strip.segs >= 5 && strip.hatched === 2 && !strip.names.length && strip.tabs === 1 && strip.role === 'group' && /Run of show/.test(strip.label), 'present 250 run of show 1280x720: the strip is not one 24 px row of chapters (24 px targets, the bars inside) above the slide ' + JSON.stringify(strip));
        const segAt = at => `document.querySelectorAll('.runshow-seg')[${at}]`;
        const plainAt = await evaluate(`[...document.querySelectorAll('.runshow-seg')].findIndex((e, k) => k > 0 && !e.classList.contains('is-optional'))`);
        await click(segAt(plainAt)); await sleep(1200);
        const went = await evaluate(`({ current: [...document.querySelectorAll('.runshow-seg')].findIndex(e => e.classList.contains('is-current')), ask: !document.querySelector('.runshow-ask').hidden, count: document.querySelector('.presenter-nav-count').textContent })`);
        check(went.current === plainAt && !went.ask, 'present 250 run of show: a press on a chapter does not go to it ' + JSON.stringify({ plainAt, went }));
        await evaluate(`location.hash = '#title'; 1`); await sleep(1200);
        await evaluate(`${segAt(plainAt)}.focus(); 1`);
        for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) });   // (a real Enter, with its character: it presses the focused button)
        await sleep(1200);
        const keyed = await evaluate(`document.querySelector('.presenter-nav-count').textContent`);
        check(keyed === went.count, 'present 250 run of show: Enter on a chapter does not go to its first slide (or goes on with Next as well) ' + JSON.stringify({ keyed, mouse: went.count }));
        await evaluate(`location.hash = '#title'; 1`); await sleep(1200);
        const hatchedAt = await evaluate(`[...document.querySelectorAll('.runshow-seg')].findIndex(e => e.classList.contains('is-optional'))`), left = `(t => { const m = /(\\d+):(\\d\\d)/.exec(t); return m ? +m[1] * 60 + +m[2] : -1; })(document.querySelector('.presenter-countdown').textContent)`, total = await evaluate(left);
        await click(segAt(hatchedAt)); await sleep(600);
        const ask = await evaluate(`(b => ({ open: !b.hidden, words: [...b.querySelectorAll('button')].map(x => x.textContent), focused: b.contains(document.activeElement), inside: (r => r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight)(b.getBoundingClientRect()) }))(document.querySelector('.runshow-ask'))`);
        check(ask.open && /^Leave out \(saves \d+:\d\d\)$/.test(ask.words[0]) && ask.words.includes('Go there') && ask.focused && ask.inside, 'present 250 run of show: a press on a hatched chapter does not ask first ' + JSON.stringify(ask));
        await evaluate(`document.activeElement.click(); 1`); await sleep(1200);
        const out = await evaluate(`({ out: document.querySelectorAll('.runshow-seg')[${hatchedAt}].classList.contains('is-out'), count: ${left}, h: Math.round(document.querySelector('.presenter-runshow').getBoundingClientRect().height) })`);
        check(out.out && Math.abs(total - out.count) < 30 && out.h === 24, 'present 250 run of show: Leave out did not leave the chapter out, or took its time off the countdown (the end of the talk stays) ' + JSON.stringify({ total, out }));
        await click(segAt(hatchedAt)); await sleep(600);
        const back = await evaluate(`[...document.querySelectorAll('.runshow-ask button')].map(x => x.textContent)`);
        await evaluate(`document.activeElement.click(); 1`); await sleep(1200);
        const restored = await evaluate(`({ out: document.querySelectorAll('.runshow-seg')[${hatchedAt}].classList.contains('is-out'), count: ${left} })`);
        check(back[0] === 'Put back' && !restored.out && Math.abs(restored.count - out.count) < 30, 'present 250 run of show: Put back did not bring the chapter back ' + JSON.stringify({ back, restored, total }));
        await click(segAt(hatchedAt)); await sleep(500); await press('Escape'); await sleep(400);
        check(await evaluate(`document.querySelector('.runshow-ask').hidden && document.activeElement === document.querySelectorAll('.runshow-seg')[${hatchedAt}]`), 'present 250 run of show: Esc does not close the question and give the keyboard back to its chapter');
      } else problems.push('present 250 run of show: the presenter view did not open at 1280x720');
      await closeOthers();
      // Run of show in the slides' colours with a light theme: every speaker colour keeps 3:1 on the background behind the strip
      if (await openAt(1280, 720)) {
        await evaluate(`localStorage.setItem('presentation-deck.theme', JSON.stringify('Light')); localStorage.setItem('presentation-deck.presenterLook', 'true'); 1`);
        await call('Page.navigate', { url: pathToFileURL(page).href });
        if (await waitFor(PAGE_STARTED, 60000)) { await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate); }
        const look = await evaluate(`(() => { const strip = document.querySelector('.presenter-runshow'); if (!strip || !strip.getClientRects().length) return null;
          const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
          const rgb = c => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
          const lum = ([r, g, b]) => [r, g, b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, k) => sum + v * [.2126, .7152, .0722][k], 0);
          let back = strip; while (back && rgb(getComputedStyle(back).backgroundColor)[3] < 255) back = back.parentElement;
          const ground = rgb(back ? getComputedStyle(back).backgroundColor : '#fff'), lg = lum(ground);
          const ratios = [0, 1, 2, 3, 4, 5].map(k => { const probe = document.createElement('i'); probe.style.backgroundColor = 'var(--runshow-speaker-' + k + ')'; strip.appendChild(probe); const c = rgb(getComputedStyle(probe).backgroundColor); probe.remove(); const l = lum(c); return Math.round((Math.max(l, lg) + .05) / (Math.min(l, lg) + .05) * 100) / 100; });
          return { match: document.getElementById('deck').dataset.presenterLook, light: lg > .5, ratios }; })()`);
        check(look && look.match === 'match' && look.light && look.ratios.every(r => r >= 3), 'present 250 run of show: in the slides\' colours with the Light theme a speaker colour is under 3:1 ' + JSON.stringify(look));
        await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
      } else problems.push('present 250 run of show: the page did not open for the slides\' colours');
      await closeOthers();
      for (const [width, height, touch] of [[768, 1024, false], [390, 844, true]]) {
        if (!await presenterAt(width, height, '', touch)) { problems.push(`present 250 run of show: the presenter view did not open at ${width}x${height}`); continue; }
        check(await evaluate(`!document.querySelector('.presenter-runshow').getClientRects().length`), `present 250 run of show ${width}x${height}: the strip shows in a narrow window`);
        await closeOthers();
      }
      await touchScreen(false);
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
      await viewport(1366, 768);
}

/** Round 251 slides and presenting: Next after the talk ended (S1) and the one wording on the last Next (S5), the cue sheet's notes column (S2), the Run of show's past and left-out
    chapters at 3:1 (S3, both looks), the no-audience hint over Set up (S4), Coming up's two-line captions at 1280 x 720 (S6), and the ahead/behind band without motion when less motion is asked. */
export async function present251(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, send, problems, touchScreen, viewport, press, mouse, click, emulateMedia, check, leavePage } = ctx;
      const openAt = opened(problems, 'ui_present249_251 openAt', async (width, height, query = '', screen = null) => {
        await call('Emulation.setDeviceMetricsOverride', { width, height, screenWidth: screen ? screen[0] : Math.max(width, 1920), screenHeight: screen ? screen[1] : Math.max(height, 1080), deviceScaleFactor: 1, mobile: false });
        await touchScreen(false);
        await leavePage(pathToFileURL(page).href + query);
        if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
        await quiet(evaluate, 1500); await evaluate(`document.body.focus(); 1`);
        return true;
      });
      const presenterAt = opened(problems, 'ui_present249_251 presenterAt', async (width, height, query = '', screen = null) => { if (!await openAt(width, height, query, screen)) return false; await press('p'); await presenterReady(evaluate); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); });
      const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
      // a colour's contrast against the first solid background behind `element` (colour-mix and color() values read through a canvas)
      const CONTRAST = `const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
        const rgb = c => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
        const lum = ([r, g, b]) => [r, g, b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, k) => sum + v * [.2126, .7152, .0722][k], 0);
        const ground = element => { let back = element; while (back && rgb(getComputedStyle(back).backgroundColor)[3] < 255) back = back.parentElement; return lum(rgb(back ? getComputedStyle(back).backgroundColor : '#fff')); };
        const ratio = (colour, element) => { const a = lum(rgb(colour)), b = ground(element); return Math.round((Math.max(a, b) + .05) / (Math.min(a, b) + .05) * 100) / 100; };`;
      // S5 and S1: the last slide's Next is named "Next: show all slides" with the tip "Show all slides"; after the talk ended it is muted, the same size, "Next (talk ended): Esc goes back to the last slide" (the name holds the visible word, WCAG 2.5.3)
      if (await presenterAt(1280, 720, '#thanks')) {
        await sleep(800);
        const next = () => evaluate(`(b => ({ box: (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(b.getBoundingClientRect()), disabled: b.getAttribute('aria-disabled'), name: b.getAttribute('aria-label'), tip: b.title,
          bg: getComputedStyle(b).backgroundColor, chipTip: document.querySelector('.presenter-clicks').title }))(document.querySelector('.presenter-nav-next'))`);
        const last = await next();
        check(last.name === 'Next: show all slides' && last.tip === 'Show all slides' && !last.chipTip && last.disabled === null, 'present 251 S5: the last Next does not show one wording, Show all slides ' + JSON.stringify(last));
        await press('ArrowRight'); await sleep(1800);
        const ended = await next();
        check(ended.disabled === 'true' && ended.name === 'Next (talk ended): Esc goes back to the last slide' && ended.tip === ended.name && ended.box === last.box && ended.bg !== last.bg,
          'present 251 S1: after the talk ended Next is not muted, named for Esc, or changed size ' + JSON.stringify({ last, ended }));
        await press('Escape'); await sleep(1500);
        const back = await next();
        check(back.disabled === null && back.name === 'Next: show all slides' && back.box === last.box, 'present 251 S1: back on the last slide Next is not Next again ' + JSON.stringify(back));
        // S2: the cue sheet's columns on an A4 page with pictures: the notes get 74 mm and more
        const notes = await evaluate(`(() => { const sheet = document.createElement('section'); sheet.className = 'cue-sheet'; sheet.style.cssText = 'position:absolute;left:0;top:0;width:190mm;visibility:hidden';
          sheet.innerHTML = '<table class="cue-table"><colgroup>' + ['cue-number', 'cue-thumb-cell', 'cue-title', 'cue-clicks', 'cue-notes', 'cue-time'].map(n => '<col class="' + n + '-col">').join('') + '</colgroup><tbody><tr>' + '<td>x</td>'.repeat(6) + '</tr></tbody></table>';
          document.querySelector('.presenter-view').appendChild(sheet); const mm = Math.round(sheet.querySelectorAll('td')[4].getBoundingClientRect().width * 25.4 / 96); sheet.remove(); return mm; })()`);
        check(notes >= 74, 'present 251 S2: the cue sheet\'s notes column is narrower than 74 mm ' + notes);
      } else problems.push('present 251 S1: the presenter view did not open at 1280x720');
      await closeOthers();
      // S3: past chapters and a chapter left out keep 3:1 on the view's background, without opacity, in the presenter's own colours and in the slides' colours with the Light theme
      for (const look of ['own', 'match']) {
        if (!await openAt(1280, 720)) { problems.push('present 251 S3: the page did not open'); continue; }
        if (look === 'match') {
          await evaluate(`localStorage.setItem('presentation-deck.theme', JSON.stringify('Light')); localStorage.setItem('presentation-deck.presenterLook', 'true'); 1`);
          await call('Page.navigate', { url: pathToFileURL(page).href });
          if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('present 251 S3: the page did not reopen'); continue; }
          await quiet(evaluate, 1500); await evaluate(`document.body.focus(); 1`);
        }
        await press('p'); await presenterReady(evaluate);
        const hatchedAt = await evaluate(`[...document.querySelectorAll('.runshow-seg')].findIndex(e => e.classList.contains('is-optional'))`);
        await click(`document.querySelectorAll('.runshow-seg')[${hatchedAt}]`); await sleep(600);
        await evaluate(`(b => b && b.click())(document.querySelector('.runshow-ask button[data-do="out"]')); 1`); await sleep(1200);
        await evaluate(`location.hash = '#thanks'; 1`); await sleep(1800);
        const seen = await evaluate(`(() => { ${CONTRAST}
          const segs = [...document.querySelectorAll('.runshow-seg')], strip = document.querySelector('.presenter-runshow'), out = segs.find(e => e.classList.contains('is-out')), past = segs.filter(e => e.classList.contains('is-past') && !e.classList.contains('is-out'));
          const before = e => getComputedStyle(e, '::before');
          return { look: document.getElementById('deck').dataset.presenterLook || 'own', past: past.map(e => ratio(before(e).backgroundColor, strip)), pastOpacity: past.map(e => before(e).opacity), out: out ? ratio(before(out).borderTopColor, strip) : 0, outOpacity: out ? before(out).opacity : '', outDashed: out ? before(out).borderTopStyle : '' }; })()`);
        check(seen.past.length >= 3 && seen.past.every(r => r >= 3) && seen.pastOpacity.every(o => o === '1') && seen.out >= 3 && seen.outOpacity === '1' && seen.outDashed === 'dashed',
          `present 251 S3 ${look}: a past or left-out chapter of the Run of show is under 3:1 or faded with opacity ` + JSON.stringify(seen));
        await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
        await closeOthers();
      }
      // S4: the no-audience hint (a small screen with a mouse) makes the Set up box under it inert; the box takes the keyboard again when the hint goes
      if (await presenterAt(1000, 700, '', [600, 800])) {
        await sleep(600);
        const hint = await evaluate(`(h => h ? { inSlot: h.parentElement.classList.contains('presenter-setup-slot'), setupInert: (s => s ? s.inert : null)(h.parentElement.querySelector(':scope > .presenter-setup')), focusInSetup: !!document.activeElement.closest('.presenter-setup') } : null)(document.querySelector('.presenter-solo-hint'))`);
        check(hint && (!hint.inSlot || hint.setupInert === true) && !hint.focusInSetup, 'present 251 S4: the hint covers a Set up box that still takes presses or the keyboard ' + JSON.stringify(hint));
        await evaluate(`document.querySelector('.presenter-solo-hint button').click(); 1`); await sleep(1500);
        const after = await evaluate(`({ hint: !!document.querySelector('.presenter-solo-hint'), inert: [...document.querySelectorAll('.presenter-setup')].some(s => s.inert) })`);
        check(!after.hint && !after.inert, 'present 251 S4: the Set up box stays inert after the hint went ' + JSON.stringify(after));
      } else problems.push('present 251 S4: the presenter view did not open on a small screen');
      await closeOthers();
      // S6: Coming up at 1280 x 720: every caption two lines high, a long title on two lines (not cut after one), the tiles stay put along the talk
      if (await presenterAt(1280, 720, '#title')) {
        await sleep(1500);
        const tiles = () => evaluate(`(() => { const caps = [...document.querySelectorAll('.presenter-upnext-caption')].filter(c => c.getClientRects().length); return { room: document.querySelector('.presenter-upnext').classList.contains('has-room'),
          heights: caps.map(c => Math.round(c.getBoundingClientRect().height)), line: caps.length ? parseFloat(getComputedStyle(caps[0]).lineHeight) : 0, twoLines: caps.some(c => (s => s && s.getBoundingClientRect().height > parseFloat(getComputedStyle(c).lineHeight) * 1.5)(c.querySelector(':scope > :not(b)'))),
          boxes: [...document.querySelectorAll('.presenter-upnext-tile')].filter(t => t.getClientRects().length).map(t => (r => [r.x, r.y, r.width, r.height].map(Math.round).join(','))(t.getBoundingClientRect())).join(' ') }; })()`);
        let twoLines = false, uneven = [], moved = [];
        const first = await tiles();
        for (let k = 0; k < 10; k++) {
          const now = await tiles();
          twoLines = twoLines || now.twoLines;
          if (new Set(now.heights).size > 1 || now.heights.some(h => Math.abs(h - now.line * 2) > 1)) uneven.push(now.heights.join(','));
          if (now.boxes !== first.boxes) moved.push(now.boxes);
          await press('ArrowRight'); await sleep(900);
        }
        check(first.heights.length >= 3 && twoLines && !uneven.length && !moved.length, 'present 251 S6 1280x720: Coming up\'s captions are not two lines high, no long title wraps, or the tiles moved ' + JSON.stringify({ first, uneven: uneven.slice(0, 2), moved: moved.slice(0, 2) }));
        // I18: what moves each second (needles, band, its label, the time bar's marks) has no transition: it laid the page out every frame
        const moving = await evaluate(`[['.presenter-runshow', '::before'], ['.presenter-runshow', '::after'], ['.runshow-track', '::before'], ['.runshow-track', '::after'], ['.presenter-time-bar', '::before'], ['.presenter-time-bar', '::after']].map(([s, p]) => { const e = document.querySelector(s); if (s === '.presenter-time-bar') { e.style.setProperty('--tick', '.5'); e.style.setProperty('--ghost', '.4'); } return s + p + ' ' + getComputedStyle(e, p).transitionDuration; })`);
        check(moving.every(m => m.endsWith(' 0s')), 'present 251 I18: a needle, band or time bar mark has a transition again ' + JSON.stringify(moving));
      } else problems.push('present 251 S6: the presenter view did not open at 1280x720');
      await closeOthers();
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
      await viewport(1366, 768);
}
