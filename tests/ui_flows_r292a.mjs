// ui_flows part r292a (round 292, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r292a node tests/ui_flows.mjs).
//   T1 Myth or fact waits with a neutral dot, the cross comes with its click.  T2 the chapter strip lies under the controls pill (never over slide words) at 1366x768 and at 200 % zoom.
//   T3 the first-visit keys pill is hidden by the Black screen.  T4 the presenter's right column steps its small type up from 1600 px wide, not below.  T5 the edge tabs say what they hold.
//   T6 a presenter message lies at the foot of the live slide, not over its title.  T7 the closing grid shows the time spoken against the plan above the key hint.
//   T8 a mouse window 320 px wide reflows to the words under the slide.  T9 the phone presenter's notes keep 120 px or more clear of the Back / Next bar.
//   T10 the agenda's numbers land with their cards (no extra 280 ms).  T11 the slide text floor: no part of a sample slide under 24 px at 1920x1080 (not mock-up screens).
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r292a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }) {
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const media = (coarse) => call('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: coarse ? 'coarse' : 'fine' }, { name: 'hover', value: coarse ? 'none' : 'hover' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });
  const open = opened(problems, 'ui_r292a open', async (w, h, query, { scale = 1, touch = false } = {}) => {
    await touchScreen(touch); await media(touch);
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: touch ? 2 : scale, mobile: touch });
    await leavePage(url + query);
    if (!await waitFor(started, 60000)) { problems.push('r292a: the page did not start at ' + w + 'x' + h + ' ' + query); return false; }
    await sleep(1800); await evaluate(`document.body.focus(); 1`);
    return true;
  });
  const mouseAt = (x, y) => call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  const px = value => Number.parseFloat(value) || 0;

  // ---- T1: Myth or fact: before a click the claim waits with a neutral dot (no cross gives the answer away); the click brings the cross ----
  if (await open(1366, 768, '#myth-fact')) {
    const mask = `JSON.stringify([...document.querySelectorAll('.scene[data-name="myth-fact"] .big-list li[data-reveal-effect="strike"]')].map(li => ({ revealed: li.classList.contains('is-revealed'), mask: getComputedStyle(li, '::before').maskImage + '|' + getComputedStyle(li, '::before').webkitMaskImage })))`;
    const before = JSON.parse(await evaluate(mask));
    check(before.length === 2 && before.every(row => !row.revealed && /circle/.test(row.mask) && !/M5%205l14%2014|M5 5l14 14/.test(row.mask)), 'r292a T1: Myth or fact shows a cross before its click ' + JSON.stringify(before));
    await press('ArrowRight'); await sleep(900);
    const after = JSON.parse(await evaluate(mask));
    check(after[0] && after[0].revealed && /M5%205l14%2014|M5 5l14 14/.test(after[0].mask) && after[1] && !after[1].revealed && /circle/.test(after[1].mask), 'r292a T1: after the first click only the first claim has its cross ' + JSON.stringify(after));
  }

  // ---- T2: the chapter strip lies under the controls pill, in the free margin: never over slide words (1366x768 and a page zoomed to 200 %) ----
  for (const [w, h, scale, name] of [[1366, 768, 1, '1366x768'], [683, 384, 2, '200 % zoom']]) {
    if (!await open(w, h, '#numbers', { scale })) continue;
    await mouseAt(w / 2, h - 30); await sleep(900);
    const geometry = JSON.parse(await evaluate(`JSON.stringify((() => { const c = document.querySelector('.controls'), b = c && c.querySelector('.chapter-bar'); if (!c || !b) return null; const pill = c.getBoundingClientRect(), bar = b.getBoundingClientRect(); return { pillTop: pill.top, pillBottom: pill.bottom, barTop: bar.top, barBottom: bar.bottom, height: innerHeight }; })())`));
    check(geometry && geometry.barTop >= geometry.pillTop - 1 && geometry.barBottom <= geometry.height + 1 && (scale === 2 || geometry.barTop >= geometry.pillBottom - 1), 'r292a T2: at ' + name + ' the chapter strip lies over the slide (above the controls pill) or is not under it (at 200 % zoom the words end above the bar and the strip is in it), in the window ' + JSON.stringify(geometry));
  }

  // ---- T3: the Black screen hides the first-visit keys pill ----
  if (await open(1366, 768, '#numbers')) {
    await evaluate(`(() => { const hint = document.createElement('div'); hint.className = 'fullscreen-hint is-keys'; hint.id = 'probeHint'; hint.textContent = 'probe'; document.getElementById('deck').appendChild(hint); })(); 1`);
    const shown = await evaluate(`getComputedStyle(document.getElementById('probeHint')).visibility`);
    await press('b'); await sleep(500);
    const hidden = await evaluate(`getComputedStyle(document.getElementById('probeHint')).visibility`);
    check(shown === 'visible' && hidden === 'hidden', 'r292a T3: the keys pill is ' + shown + ' before and ' + hidden + ' on the Black screen (visible, then hidden expected)');
    await press('b'); await evaluate(`document.getElementById('probeHint')?.remove(); 1`);
  }

  // ---- T4 and T5 and T6 and T7: the presenter view ----
  const presenter = opened(problems, 'ui_r292a presenter', async (w, h, hash = '#numbers') => {
    if (!await open(w, h, hash)) return false;
    await press('p'); await presenterReady(evaluate);
    return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
  });
  const sizeOf = selector => evaluate(`(e => e ? parseFloat(getComputedStyle(e).fontSize) : 0)(document.querySelector(${JSON.stringify(selector)}))`);
  if (await presenter(1920, 1080)) {
    const caption = await sizeOf('.presenter-upnext-caption'), chip = await sizeOf('.presenter-next-plan, .presenter-pace');
    check(caption >= 16 && (!chip || chip >= 15), 'r292a T4: at 1920x1080 the Coming up captions are ' + caption + ' px and the pace line ' + chip + ' px, not 16 and 15 or more');
    const words = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-drawer-tab-word')].filter(e => e.getClientRects().length && e.getBoundingClientRect().width > 0).map(e => ({ text: e.textContent.trim(), w: e.getBoundingClientRect().width, hidden: e.getAttribute('aria-hidden') })))`));
    check(words.length === 2 && words.every(word => word.text && word.w > 5 && word.hidden === 'true') && words.map(word => word.text).sort().join() === 'Chapters,Texts', 'r292a T5: the edge tabs do not say Chapters and Texts ' + JSON.stringify(words));
  }
  if (await presenter(1366, 768)) {
    const caption = await sizeOf('.presenter-upnext-caption');
    check(caption > 0 && caption < 15, 'r292a T4: at 1366x768 the Coming up captions are ' + caption + ' px: the step up belongs to windows 1600 px wide and more');
    const place = JSON.parse(await evaluate(`JSON.stringify((() => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = 'A presenter message'; t.id = 'probeToast'; document.getElementById('deck').appendChild(t); const slide = document.querySelector('.presenter-main').getBoundingClientRect(), box = t.getBoundingClientRect(); const out = { slideTop: slide.top, slideBottom: slide.bottom, toastTop: box.top, toastBottom: box.bottom }; t.remove(); return out; })())`));
    check(place.toastTop >= place.slideTop + (place.slideBottom - place.slideTop) * .5 && place.toastBottom <= place.slideBottom + 2, 'r292a T6: a presenter message is not at the foot of the big slide ' + JSON.stringify(place));
  }

  // ---- T7: the closing grid: the time spoken against the plan, one line above the key hint ----
  if (await open(1366, 768, '#title')) {
    await press('p'); await presenterReady(evaluate);
    for (let step = 0; step < 3; step++) { await press('ArrowRight'); await sleep(1800, true); }   // (real Next presses: the talk's clock starts with the first, and a slide it spent time on counts as shown)
    await evaluate(`location.hash = 'thanks'; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active').dataset.name === 'thanks'`, 8000); await sleep(1500);
    await press('ArrowRight'); await sleep(3600, true);
    const line = JSON.parse(await evaluate(`JSON.stringify((() => { const t = document.querySelector('.talk-end-time'), h = document.querySelector('.talk-end-hint:not(.talk-end-time)'); if (!t || !h) return { missing: [!!document.querySelector('.talk-end'), !!t, !!h], scene: document.querySelector('#stage > section.scene.is-active').dataset.name, presenter: !!document.querySelector('.presenter-tools') }; const a = t.getBoundingClientRect(), b = h.getBoundingClientRect(); return { text: t.textContent, above: a.bottom <= b.top + 1, opacity: getComputedStyle(t).opacity }; })())`));
    // (the words come only when the talk's clock ran: a headless page without focus keeps it at 0, then there is no line; the text itself is tested in tests/r292a.test.mjs, talkTimeLine)
    check(line && (line.missing ? line.missing[0] && line.missing[2] : /^\d+:\d\d of \d+:\d\d · \d+ slides? shown$/.test(line.text) && line.above && line.opacity === '1'), 'r292a T7: the closing grid does not show "m:ss of m:ss · n slides shown" above its key hint ' + JSON.stringify(line));
  }

  // ---- T8: a mouse window as narrow as a phone's reflows to the words under the slide (WCAG 1.4.10) ----
  if (await open(320, 568, '#numbers')) {
    const reflow = await evaluate(`JSON.stringify({ reading: document.getElementById('deck').classList.contains('is-zoom-reading'), scrollW: document.documentElement.scrollWidth })`);
    const state = JSON.parse(reflow);
    check(state.reading && state.scrollW <= 321, 'r292a T8: a 320 px mouse window does not reflow to the words ' + reflow);
  }

  // ---- T9: the phone presenter keeps the notes clear of the Back / Next bar ----
  if (await open(390, 844, '#numbers', { touch: true })) {
    await press('p'); await presenterReady(evaluate);
    const notes = JSON.parse(await evaluate(`JSON.stringify((() => { const n = document.querySelector('.presenter-notes'), bar = document.querySelector('.presenter-phone-nav'); if (!n || !bar) return null; const a = n.getBoundingClientRect(), b = bar.getBoundingClientRect(); return { top: a.top, bottom: a.bottom, barTop: b.top, clear: Math.min(a.bottom, b.top) - a.top }; })())`));
    check(notes && notes.clear >= 120, 'r292a T9: the phone presenter\'s notes keep ' + (notes && Math.round(notes.clear)) + ' px clear of the Back / Next bar, not 120 ' + JSON.stringify(notes));
  }
  await touchScreen(false); await media(false);

  // ---- T10: the agenda's numbers land with their cards ----
  if (await open(1366, 768, '#agenda')) {
    const gaps = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.scene[data-name="agenda"] .agenda-item')].map(item => { const ms = value => (value.split(',')[0].trim().endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000); const n = item.querySelector('.agenda-number'); return n ? Math.round(ms(getComputedStyle(n).animationDelay) - ms(getComputedStyle(item).animationDelay)) : null; }).filter(value => value !== null))`));
    check(gaps.length >= 3 && gaps.every(gap => gap >= 0 && gap <= 120), 'r292a T10: an agenda number starts ' + JSON.stringify(gaps) + ' ms after its card, not within 120 ms');
  }

  // ---- T11: the slide text floor on the sample deck at 1920x1080: the audience reads every part at 24 px or more (mock-up screens and small print apart) ----
  if (await open(1920, 1080, '#numbers')) {
    const names = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('#stage > section.scene')].map(s => s.dataset.name))`));
    const exempt = '.fx-browser, .fx-chat, .fx-terminal, .fx-code, .fx-phone, .fx-device, .fx-mock, .mock, .picture-credit, .credit, figcaption small, .quote-source, .footnote, .source, [data-check-quiet], kbd, .fx-keys, .keycap';
    const small = [];
    for (const name of names) {
      await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === ${JSON.stringify(name)}`, 8000); await sleep(900);
      const rows = JSON.parse(await evaluate(`JSON.stringify((() => { const scene = document.querySelector('#stage > section.scene.is-active'); const scale = scene.offsetWidth ? scene.getBoundingClientRect().width / scene.offsetWidth : 1, out = [];
        for (const e of scene.querySelectorAll('*')) {
          if (e.closest('.speaker-notes, script, style, template, [hidden]') || (e.closest('svg') && !/^(text|tspan)$/.test(e.localName)) || e.closest(${JSON.stringify(exempt)})) continue;
          if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1)) continue;
          const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .2) continue;
          let tiny = false; for (let n = e; n && n !== scene; n = n.parentElement) { const r = n.getBoundingClientRect(); if (r.width <= 2 || r.height <= 2 || /inset\\(50%\\)/.test(getComputedStyle(n).clipPath)) { tiny = true; break; } }
          if (tiny) continue;
          let zoom = 1; for (let n = e; n && n !== scene; n = n.parentElement) zoom *= parseFloat(getComputedStyle(n).zoom) || 1;
          const size = parseFloat(s.fontSize) * zoom * scale; if (size < 24) out.push(e.localName + '.' + String(e.getAttribute('class') || '').split(' ')[0] + ' ' + Math.round(size * 10) / 10 + ' "' + e.textContent.trim().slice(0, 20) + '"');
        } return out.slice(0, 6); })())`));
      rows.forEach(row => small.push(name + ': ' + row));
    }
    check(!small.length, 'r292a T11: slide text under 24 px at 1920x1080 (first click state): ' + small.slice(0, 8).join(' | '));
  }
}
