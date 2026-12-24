// ui_flows parts fixes249, a11y252, zoom250 (the fixes of round 249, accessibility of round 252, zoom reading of rounds 250 and 251): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=fixes249 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { quiet, presenterReady } from './quiet.mjs';
import { pathToFileURL } from 'node:url';
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part fixes249. */
export async function fixes249(ctx) {
  const { page, FAKE_ASSISTANT, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, check, startEditor, openPanel, askNow } = ctx;
    // ---- Round 249 start-up, copies and AI: the chapter bar is named only after the first slide is up, the time plan rows are there (A1, A2); a copy with the
    //      slides only names no talk versions (A3); "What leaves with this copy" in Save a copy with the slides only…, Save one language… and the page cards of
    //      Share and export says what the written file holds and follows the choices; Undo of one AI change says how many are undone (A4); the browser's own
    //      model has no "Runs on" row (A5); Translate everything is the main button only while it has work (A6); its first progress replaces "Starting…" (A7);
    //      the Preview buttons of the Translations window are 24 px high (A8)
    const LABELS = `window.__s249 = { label: 0 }; (set => { Element.prototype.setAttribute = function (name, value) { if (!__s249.label && name === 'aria-label' && this.matches && this.matches('#chapterBar button')) __s249.label = performance.now(); return set.call(this, name, value); }; })(Element.prototype.setAttribute);`;   // (the moment of the write itself, not of an observer's later report)
    const { result: { identifier: labels } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: LABELS });
    try {
      await call('Page.navigate', { url: pathToFileURL(page).href });
      await waitFor(PAGE_STARTED, 60000); await waitFor(`__s249.label > 0`, 10000);
      await waitFor(`[...document.querySelectorAll('#chapterBar > .chapter-item > button')].every(b => b.getAttribute('aria-label'))`, 10000);   // (round 250 A8: named a slide at a time in free moments, all within a few seconds)
      const start = JSON.parse(await evaluate(`JSON.stringify({ label: __s249.label, ready: (performance.getEntriesByName('deck-ready')[0] || {}).startTime || 0, named: [...document.querySelectorAll('#chapterBar > .chapter-item > button')].map(b => b.getAttribute('aria-label') || ''), rows: document.querySelectorAll('#estimateInputs tr').length })`));
      check(start.ready > 0 && start.label >= start.ready, 'fixes249 A1/A2: the chapter bar was named before the first slide was up (its names style the whole page): ' + JSON.stringify({ label: start.label, ready: start.ready }));
      check(start.named.length > 3 && start.named.every(name => /^\d+\. \S/.test(name)), 'fixes249 A1: every segment of the chapter bar should be named after start-up: ' + JSON.stringify(start.named.slice(0, 4)));
      check(start.rows === 2 * start.named.length, 'fixes249 A1: the time plan should have its rows after start-up: ' + start.rows + ' rows for ' + start.named.length + ' slides');
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: labels }).catch(() => {}); }

    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_ASSISTANT });
    try {
      if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('fixes249: the editor did not open'); return; }
      await evaluate(`window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
        const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download, blob: window.__blobs[this.href] }); else ac.call(this); }; 1`);
      const shareThen = async selector => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500); await call('Input.insertText', { text: 'share and export' }); await sleep(600); await press('Enter'); await sleep(900); await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); document.querySelector(${JSON.stringify(selector)}).click(); 1`); await sleep(800); };   // (round 287: the copies are cards of Share and export, no rows of Ctrl+K: this opens the window and presses the card's button)
      const command = async words => { await evaluate(`document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500); await call('Input.insertText', { text: words }); await sleep(600); await press('Enter'); await sleep(800); };
      const openReceipt = async within => { await evaluate(`(d => { if (d) d.open = true; })(document.querySelector(${JSON.stringify(within + ' details.copy-receipt')})); 1`); return waitFor(`!!document.querySelector(${JSON.stringify(within + ' .copy-receipt-list')})`, 8000); };
      const receipt = within => evaluate(`(d => d ? d.querySelector('.copy-receipt-body').innerText : '')(document.querySelector(${JSON.stringify(within + ' details.copy-receipt')}))`);
      // the receipt of Save a copy with the slides only…, then the file that window writes
      await shareThen('.share-card[data-card=audience] [data-more]');
      await waitFor(`!!document.querySelector('.scope-save:not([disabled])')`, 8000);
      if (!await openReceipt('.scope-slides-box')) problems.push('fixes249: Save a copy with the slides only… has no receipt');
      const slidesReceipt = await receipt('.scope-slides-box');
      const shownSlides = await evaluate(`document.querySelectorAll('.copy-receipt-slides li').length`);
      const before = await evaluate(`window.__files.length`);
      await evaluate(`document.querySelector('.scope-save').click(); 1`);
      if (!await waitFor(`window.__files.length > ${before}`, 20000)) problems.push('fixes249: the copy with the slides only was not written');
      else {
        const text = await evaluate(`window.__files[window.__files.length - 1].blob.text()`);
        const assets = Object.keys(JSON.parse((/<script[^>]*id="deckAssets"[^>]*>([^]*?)<\/script>/.exec(text) || [0, '{}'])[1] || '{}'));
        const slides = await evaluate(`window.__files[window.__files.length - 1].blob.text().then(t => new DOMParser().parseFromString(t, 'text/html').querySelectorAll('#stage > section.scene').length)`);
        const [, kept] = /Pictures, videos and sounds: (\d+) of/.exec(slidesReceipt) || [];
        check(!/data-routes=/.test(text), 'fixes249 A3: a copy with the slides only still names the talk versions (data-routes)');
        check(new RegExp('^' + slides + ' slides').test(slidesReceipt) && shownSlides === slides && Number(kept) === assets.length && /Left out:.*speaker notes \(\d+ slides\).*/.test(slidesReceipt.replace(/\n/g, ' ')) && /the talk versions/.test(slidesReceipt) && /Languages of the slides: English, Nederlands, Français/.test(slidesReceipt),
          'fixes249 feature: the receipt of the slides-only copy should say what the file holds (' + slides + ' slides, ' + assets.length + ' files, no notes, no talk versions): ' + JSON.stringify({ slidesReceipt, shownSlides }));
      }
      // Save one language…: the receipt follows the language chosen
      await command('Save one language');
      if (!await waitFor(`!!document.querySelector('.saveone-language')`, 8000) || !await openReceipt('.reading-box')) problems.push('fixes249: Save one language… has no receipt');
      else {
        const original = await receipt('.reading-box');
        await evaluate(`(s => { s.value = 'nl'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.saveone-language')); 1`); await sleep(1200);
        const dutch = await receipt('.reading-box');
        check(/Languages of the slides: English\b/.test(original) && /Languages of the slides: Nederlands/.test(dutch) && /Opens in: Nederlands/.test(dutch) && /speaker notes/.test(dutch), 'fixes249 feature: Save one language… should say the one language it keeps and opens in: ' + JSON.stringify({ original, dutch }));
        await press('Escape'); await sleep(400);
      }
      // Show pack…: the talk copy keeps the notes and the presenter view, and leaves out the editor's parts
      await shareThen('.share-card[data-card=elsewhere] [data-go]');
      if (!await waitFor(`!!document.querySelector('.pack-save')`, 8000) || !await openReceipt('.reading-box')) problems.push('fixes249: the Show pack window has no receipt');
      else {
        const pack = await receipt('.reading-box');
        check(/^\d+ slides/.test(pack) && !/speaker notes \(/.test(pack) && /the slide layouts of \+ Slide/.test(pack) && /Opens in: English/.test(pack), 'fixes249 feature: the show pack\'s receipt should keep the notes and leave out the layouts: ' + JSON.stringify(pack));
        await press('Escape'); await sleep(400);
      }
      // Share and export: the audience card's receipt follows Slides only / with notes; a print card has none
      await command('Share and export');
      if (!await waitFor(`!!document.querySelector('.share-card[data-card="audience"] details.copy-receipt')`, 8000) || !await openReceipt('.share-card[data-card="audience"]')) problems.push('fixes249: the audience card of Share and export has no receipt');
      else {
        const only = await receipt('.share-card[data-card="audience"]');
        await evaluate(`document.querySelector('.share-card[data-card="audience"] [data-choice="notes"]').click(); 1`); await sleep(1500);
        const notes = await receipt('.share-card[data-card="audience"]');
        check(/speaker notes \(\d+ slides\)/.test(only) && !/speaker notes \(/.test(notes) && /the editor's own parts/.test(notes), 'fixes249 feature: the audience card\'s receipt should drop the notes for Slides only and keep them with notes: ' + JSON.stringify({ only, notes }));
        check(await evaluate(`!document.querySelector('.share-card[data-card="print"] details.copy-receipt') && !!document.querySelector('.share-card[data-card="colleague"] details.copy-receipt')`), 'fixes249 feature: a print card should have no receipt, a page card should');
        const size = await evaluate(`(s => s.getBoundingClientRect().height)(document.querySelector('.share-card[data-card="audience"] details.copy-receipt > summary'))`);
        check(size >= 24, 'fixes249 feature: the receipt\'s summary should be at least 24 px high: ' + size);
        await press('Escape'); await sleep(400);
      }
      // A5: the browser's own model: no "Runs on" row beside Ready
      await evaluate(`(b => b && b.click())(document.querySelector('[data-menu-id="ai"]')); 1`); await sleep(300);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-command="ai-status"]')); 1`);
      await waitFor(`[...document.querySelectorAll('.ai-model-facts dd')].some(d => d.textContent === 'Ready')`, 8000);
      const facts = await evaluate(`[...document.querySelectorAll('.ai-model-facts dt')].map(d => d.textContent).join(' | ')`);
      check(facts && !/Runs on/.test(facts), 'fixes249 A5: the browser\'s own model should have no "Runs on" row: ' + facts);
      await press('Escape'); await sleep(400);
      // A4: Undo of one AI change: the status line says how many of the changes are undone
      if (await openPanel()) {
        const count = await evaluate(`document.querySelectorAll('.editor-slide-list li').length`);
        let found = false;
        for (let at = 0; at < count && !found; at++) {
          await evaluate(`document.querySelectorAll('.editor-slide-list li')[${at}].click(); 1`); if (!(await waitFor(`document.querySelectorAll('.editor-stage ul > li').length >= 3`, Math.max(3 * 200, 2000)) && (await quiet(evaluate, 200), true))) continue;
          found = await askNow('Midpoint: add a point after the first point and rewrite the second') && await evaluate(`document.querySelectorAll('.ai-action-list input').length === 2`);
          if (!found) await evaluate(`document.querySelector('.editor-assistant [data-ai="stop"]')?.click(); 1`);
        }
        if (!found) problems.push('fixes249 A4: no slide took the two changes');
        else {
          await evaluate(`document.querySelectorAll('.ai-row.is-extra input:not(:checked)').forEach(box => box.click()); document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(900);
          const made = await evaluate(`document.querySelector('.editor-assistant .ai-progress').textContent`);
          await evaluate(`document.querySelector('.ai-changes [data-ai-undo]').click(); 1`); await sleep(800);
          const one = await evaluate(`document.querySelector('.editor-assistant .ai-progress').textContent`);
          check(made === '2 changes made. Ctrl+Z takes them all back.' && one === '1 of 2 changes undone.', 'fixes249 A4: the status line should follow Undo of one change: ' + JSON.stringify({ made, one }));
        }
        await press('Escape'); await sleep(300);
      } else problems.push('fixes249 A4: the AI assistant did not open');
      // A6, A7, A8: the Translations window into German
      await command('Translations');
      if (!await waitFor(`!!document.querySelector('.trans-table .trans-row')`, 15000)) { problems.push('fixes249: the Translations window did not open'); return; }
      await evaluate(`document.querySelector('[data-trans="io-menu"]').click(); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-trans="add"]').click(); 1`); await sleep(300);
      await evaluate(`(s => { s.value = 'de'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-choice')); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-trans="add-ok"]').click(); 1`); await sleep(1200);
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.trans-progress button')].find(b => b.dataset.code === 'de')); 1`); await sleep(800);
      const MAIN = `({ go: document.querySelector('[data-trans="machine"]').classList.contains('is-primary'), done: document.querySelector('.editor-dialog [data-action="close-dialog"]').classList.contains('is-primary') })`;
      const busy = JSON.parse(await evaluate(`JSON.stringify(${MAIN})`));
      const preview = await evaluate(`Math.min(...[...document.querySelectorAll('.trans-slide-tools button:not([hidden])')].map(b => b.getBoundingClientRect().height).filter(h => h > 0))`);
      await evaluate(`window.__said249 = []; new MutationObserver(() => window.__said249.push([document.querySelector('.trans-status').textContent, performance.now()])).observe(document.querySelector('.trans-status'), { childList: true, characterData: true, subtree: true }); 1`);
      await evaluate(`document.querySelector('[data-trans="machine"]').click(); 1`);
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Stop'`, 8000);
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 120000); await sleep(800);
      const said = await evaluate(`window.__said249`), idle = JSON.parse(await evaluate(`JSON.stringify(${MAIN})`));
      const starting = said.find(([text]) => /^Starting the translator/.test(text)), progress = said.find(([text]) => /^Slide \d+ of \d+: /.test(text));
      check(busy.go && !busy.done && !idle.go && idle.done, 'fixes249 A6: Translate everything should be the main button only while it has work, else Done: ' + JSON.stringify({ busy, idle }));
      check(starting && progress && progress[1] - starting[1] < 2000, 'fixes249 A7: the first progress should replace "Starting the translator…" at once, not seconds later: ' + JSON.stringify(said.slice(0, 4)));
      check(preview >= 24, 'fixes249 A8: the Preview buttons should be at least 24 px high: ' + preview);
      await press('Escape'); await sleep(400);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    await viewport(1366, 768);
}

/** The part a11y252. */
export async function a11y252(ctx) {
  const { page, call, evaluate, problems, touchScreen, press, mouse, click, check, freshPage } = ctx;
    // ---- Round 252 (a11y, a mouse): P5 Settings' page list at 200% text, P8 the hints of the words beside a zoomed slide say click and →, P10 Alt+R reads the slide aloud
    //      on a desktop page and is in the ? list, P11 the key list's title stays at the top of a low window.
    const at = async (width, height, scale = 1) => { await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }); await touchScreen(false); await sleep(700); };
    const stand = `(() => { window.__spoken = []; const fake = { speak(u) { __spoken.push(u.text); window.__u = u; }, cancel() {}, pause() {}, resume() {}, getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } }; })(); 1`;
    const altR = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82, modifiers: 1 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82, modifiers: 1 }); await sleep(300); };
    const question = async () => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: '?', code: 'Slash', text: '?', modifiers: 8, windowsVirtualKeyCode: 191 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: '?', code: 'Slash', modifiers: 8, windowsVirtualKeyCode: 191 }); await sleep(600); };
    // P5: 200% text: the page list is 420 px, its names on one line; 210 px at the usual size
    await at(1366, 768);
    await call('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
    try {
      if (!await freshPage()) { problems.push('a11y 252: the page did not start'); return; }
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(1200);
      const nav = await evaluate(`(() => { const rows = [...document.querySelectorAll('.settings-nav button')]; return { side: Math.round(document.querySelector('.settings-side').getBoundingClientRect().width), tall: rows.filter(b => b.getBoundingClientRect().height > 60).map(b => b.textContent.trim()) }; })()`);
      check(nav.side >= 400 && !nav.tall.length, 'a11y 252 P5: at 200% text the Settings page list is narrow or wraps its names ' + JSON.stringify(nav));
    } finally { await call('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } }); }
    if (!await freshPage()) { problems.push('a11y 252: the page did not start again'); return; }
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(1000);
    check(await evaluate(`Math.round(document.querySelector('.settings-side').getBoundingClientRect().width)`) === 210, 'a11y 252 P5: the Settings page list is no longer 210 px at the usual text size');
    await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);
    // P10: Alt+R on a desktop page reads the slide aloud (its sentence as a caption), again stops; the ? list has it
    await evaluate(stand);
    await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
    await altR();
    const read = await evaluate(`[__spoken.length, (window.__u && window.__u.onstart && (__u.onstart(), 1)) || 0, (document.querySelector('#stage .media-captions') || {}).textContent || '']`);
    check(read[0] > 0 && read[2].length > 0, 'a11y 252 P10: Alt+R does not read the slide aloud on a desktop page ' + JSON.stringify(read));
    await altR();
    check(await evaluate(`!((document.querySelector('#stage .media-captions') || {}).textContent || '').trim()`), 'a11y 252 P10: Alt+R again does not stop reading the slide');
    await question();
    check(await evaluate(`[...document.querySelectorAll('.viewer-keys .keys-group > div')].some(row => /Alt/.test(row.textContent) && /Read the slide aloud/.test(row.textContent))`), 'a11y 252 P10: the ? list has no Alt+R row on a desktop page');
    await press('Escape'); await sleep(300);
    // P11: a low window (683x384): the key list's title and Close stay at the top while the list scrolls
    await at(683, 384);
    await evaluate(`document.body.focus(); 1`); await question();
    const keys = await evaluate(`(async () => { const sheet = document.querySelector('.viewer-keys'), head = sheet && sheet.querySelector('.sheet-head'); if (!head) return null; sheet.scrollTop = sheet.scrollHeight; await new Promise(r => setTimeout(r, 200));
      const s = sheet.getBoundingClientRect(), h = head.getBoundingClientRect(); return { scrolls: sheet.scrollTop > 0, gap: Math.round(h.top - s.top), visible: h.bottom <= s.bottom }; })()`);
    check(keys && keys.scrolls && keys.gap >= -1 && keys.gap <= 2 && keys.visible, 'a11y 252 P11: the key list title scrolls away in a low window ' + JSON.stringify(keys));
    await press('Escape'); await sleep(300);
    // P8: the words beside a zoomed slide (200%, a mouse): the quiz says "Click your answer.", a slide with clicks to come "Press → or click Next for more."
    await at(683, 330, 2);
    await evaluate(`location.hash = '#quiz'; dispatchEvent(new Event('resize')); 1`); await sleep(1200);
    const hints = await evaluate(`[document.getElementById('deck').classList.contains('is-zoom-reading'), (document.querySelector('.phone-text .phone-vote-hint') || {}).textContent || '']`);
    const stepped = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].find(s => s.querySelectorAll('li[data-reveal-step]').length >= 2 && !s.querySelector('.fx-quiz, .fx-poll'))?.dataset.name || ''`);
    await evaluate(`location.hash = '#' + ${JSON.stringify(stepped)}; 1`); await sleep(1200);
    hints.push(await evaluate(`(document.querySelector('.phone-text .phone-more') || {}).textContent || ''`));
    check(hints[0] && hints[1] === 'Click your answer.' && /^Press \u2192 or click Next for more\.$/.test(hints[2]), 'a11y 252 P8: the words beside a zoomed slide say tap to a mouse ' + JSON.stringify(hints));
    await at(1366, 768);
    await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
}

/** The part zoom250. */
export async function zoom250(ctx) {
  const { page, call, evaluate, waitFor, problems, touchScreen, viewport, press, mouse, click, emulateScheme, check, freshPage } = ctx;
    // ---- Round 250: a laptop zoomed in (a mouse window at most 640 px wide) shows the slide's words large beside a small slide: 342x192 at 4 device px a CSS px (400%),
    //      words of 48 device px or more, no sideways scroll at 320, Tab goes slide, words, bar; the words follow Next and light up the click's lines; forced colours keep the rings;
    //      never in the presenter view, the editor or a narrated copy; Settings › Reading turns it off; 1366 is the normal page. Also P1 (the settings fields' ring in forced colours) and P4 (the search).
    const at = async (width, height, scale = 1) => { await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }); await touchScreen(false); await sleep(700); };   // (a laptop with a mouse: no touch left by a part before)
    const state = () => evaluate(`(() => { const d = document.getElementById('deck'), t = document.querySelector('.phone-text'), s = document.getElementById('stage').getBoundingClientRect(), r = t && t.getClientRects().length ? t.getBoundingClientRect() : null;
      return { zoom: d.classList.contains('is-zoom-reading'), beside: d.classList.contains('is-zoom-beside'), phone: d.classList.contains('is-phone-view'), stage: [Math.round(s.left), Math.round(s.width)], words: r ? [Math.round(r.left), Math.round(r.width)] : null, size: t ? parseFloat(getComputedStyle(t.querySelector('p, h2') || t).fontSize) : 0 }; })()`);
    await at(342, 192, 4);
    if (!await freshPage()) { problems.push('zoom 250: the page did not start'); return; }
    await sleep(1200);
    let now = await state();
    check(now.zoom && now.beside && now.phone && now.words && now.stage[1] <= 342 * .42 && now.words[0] >= now.stage[1] - 1 && now.size * 4 >= 48, 'zoom 250: at 342x192 (400%) the words are not beside a small slide, or under 48 device px ' + JSON.stringify(now));
    if (!now.words) { problems.push('zoom 250: no words beside the slide at 342x192, so the rest of the part cannot run'); return; }
    check(await evaluate(`/Words beside the slide/.test((document.querySelector('.toast') || {}).textContent || '')`), 'zoom 250: the one-time tip did not say what happened');
    // round 251 P2, P5, P10: at 400% the start line is "Press → to start" and not huge, the slide takes 30% of a low window, the bar is slim, the tip is a slim line above the bar
    const low = await evaluate(`(() => { const start = document.querySelector('.phone-text .phone-start'), bar = document.querySelector('.controls').getBoundingClientRect(), toast = document.querySelector('.toast'), t = toast && toast.getBoundingClientRect();
      return { start: start ? [start.textContent.trim(), parseFloat(getComputedStyle(start).fontSize)] : null, share: document.getElementById('deck').style.getPropertyValue('--zoom-share'), bar: [Math.round(bar.top), Math.round(bar.height)], tip: t ? [Math.round(t.top), Math.round(t.bottom), Math.round(t.height)] : null }; })()`);
    check(low.start && /^Press \u2192 to start$/.test(low.start[0]) && low.start[1] <= 22, 'zoom 251 P2/P5: the first slide\'s line at 400% is not "Press → to start" at 22 px or less ' + JSON.stringify(low));
    check(low.share === '30%' && low.bar[1] <= 42, 'zoom 251 P2: a window under 260 px high does not give the slide 30% and a slim bar ' + JSON.stringify(low));
    check(low.tip && low.tip[1] <= low.bar[0] + 1 && low.tip[2] <= 32 && low.tip[0] >= 192 / 2, 'zoom 251 P10: the first-time tip is not a slim line just above the bar ' + JSON.stringify(low));
    // the words follow Next, and a click's lines light up
    const stepped = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].find(s => s.querySelectorAll('li[data-reveal-step]').length >= 2 && !s.querySelector('.fx-quiz, .fx-poll'))?.dataset.name || ''`);
    await evaluate(`location.hash = ${JSON.stringify('#')} + ${JSON.stringify(stepped)}; 1`); await sleep(1200);
    const wordsLength = `(t => t ? t.textContent.length : -1)(document.querySelector('.phone-text'))`, before = await evaluate(wordsLength);   // (-1: no words box, which the checks below report)
    await evaluate(`document.body.focus(); 1`); await press('ArrowRight'); await sleep(900);
    const lit = await evaluate(`[...document.querySelectorAll('.phone-text .phone-now')].map(e => e.textContent.trim().slice(0, 30))`);
    check(stepped && before >= 0 && lit.length >= 1 && await evaluate(wordsLength) > before, 'zoom 250: the words did not follow a click on ' + stepped + ' or did not light up its lines ' + JSON.stringify(lit));
    check(await evaluate(`(e => getComputedStyle(e).borderLeftStyle === 'solid' && parseFloat(getComputedStyle(e).borderLeftWidth) >= 3)(document.querySelector('.phone-text .phone-now'))`), 'zoom 250: a lit line has no mark at its side');
    // round 251 FEATURE: Read aloud of the words (a stand-in voice): the row on top, each block its own utterance and language, the word being said underlined, Space pauses, the speed is kept, Next reads the new click, Alt+R stops
    await evaluate(`(() => { window.__spoken = []; window.__paused = false; window.__cancels = 0;
      const fake = { speak(u) { __spoken.push({ text: u.text, lang: u.lang, rate: u.rate }); window.__u = u; }, cancel() { __cancels++; }, pause() { __paused = true; }, resume() { __paused = false; }, getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } }; })(); 1`);
    await evaluate(`location.hash = ${JSON.stringify('#')} + ${JSON.stringify(stepped)}; dispatchEvent(new Event('resize')); 1`); await sleep(900);
    const row = await evaluate(`(r => r ? [r === r.parentElement.firstElementChild, r.querySelector('.phone-read-go').textContent.trim(), r.querySelector('.phone-read-speed').hidden] : null)(document.querySelector('.phone-text > .phone-read'))`);
    check(row && row[0] && row[1] === 'Read aloud' && row[2], 'zoom 251: the words have no Read aloud button at their top ' + JSON.stringify(row));
    await evaluate(`(li => li && li.setAttribute('lang', 'fr'))(document.querySelector('.phone-text li')); document.querySelector('.phone-read-go').click(); 1`); await sleep(200);
    const first = await evaluate(`(() => { const u = window.__u; if (!u) return null; u.onstart(); const word = u.text.split(/\\s/)[0]; u.onboundary({ name: 'word', charIndex: 0, charLength: word.length }); const s = document.querySelector('.phone-text .is-spoken');
      return { text: u.text.slice(0, 40), rate: u.rate, word, spoken: s ? s.textContent : '', underline: s ? getComputedStyle(s).textDecorationLine : '', button: document.querySelector('.phone-read-go').textContent.trim(), speed: !document.querySelector('.phone-read-speed').hidden }; })()`);
    check(first && first.spoken === first.word && /underline/.test(first.underline) && first.rate === 1 && first.button === 'Stop reading' && first.speed, 'zoom 251: Read aloud does not underline the word being said, or the row does not offer Stop and the speed ' + JSON.stringify(first));
    const langs = await evaluate(`(() => { for (let i = 0; i < 40 && window.__u; i++) { const before = __spoken.length; __u.onend(); if (__spoken.length === before) break; } return __spoken.map(u => u.lang); })()`);
    check(langs.includes('fr') && langs.some(lang => lang !== 'fr'), 'zoom 251: a block in French is not its own utterance in French ' + JSON.stringify(langs));
    await evaluate(`document.querySelector('.phone-read-go').click(); 1`); await sleep(150);   // (off, then on again from the start: the reading is live for Space)
    await evaluate(`__spoken = []; document.querySelector('.phone-read-go').click(); document.activeElement.blur(); document.body.focus(); 1`); await sleep(150);
    const slideBefore = await evaluate(`location.hash + ':' + (document.getElementById('slideCounter').textContent || '')`);
    await press(' '); await sleep(250);
    check(await evaluate(`__paused === true`) && await evaluate(`location.hash + ':' + (document.getElementById('slideCounter').textContent || '')`) === slideBefore, 'zoom 251: Space while the words are read does not pause, or it moved the talk');
    await press(' '); await sleep(250);
    check(await evaluate(`__paused === false`), 'zoom 251: Space again does not go on reading');
    await evaluate(`document.querySelector('.phone-read-speed').click(); 1`); await sleep(200);
    const speed = await evaluate(`[document.querySelector('.phone-read-speed').textContent.trim(), __spoken[__spoken.length - 1].rate, Object.entries(localStorage).filter(([k]) => /readAloud$/.test(k)).map(([, v]) => v).join()]`);
    check(speed[0] === '1.25\u00d7' && speed[1] === 1.25 && /1\.25/.test(speed[2]), 'zoom 251: the speed button does not go to 1.25× and keep it ' + JSON.stringify(speed));
    await evaluate(`document.body.focus(); 1`); await press('ArrowRight'); await sleep(900);
    const next = await evaluate(`(() => { const now = [...document.querySelectorAll('.phone-text .phone-now')].map(e => e.textContent.replace(/\\s+/g, ' ').trim()); const last = __spoken[__spoken.length - 1]; return { now, said: last && last.text.replace(/\\s+/g, ' ').trim(), rate: last && last.rate }; })()`);
    check(next.now.length && next.said && next.now.some(line => line.includes(next.said.slice(0, 12))) && next.rate === 1.25, 'zoom 251: Next while reading does not read the new click\'s lines at the kept speed ' + JSON.stringify(next));
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82, modifiers: 1 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82, modifiers: 1 }); await sleep(300);
    check(await evaluate(`document.querySelector('.phone-read-go').textContent.trim() === 'Read aloud' && !document.querySelector('.phone-text .is-spoken')`), 'zoom 251: Alt+R does not stop Read aloud of the words');
    await evaluate(`localStorage.removeItem(Object.keys(localStorage).find(k => /readAloud$/.test(k)) || 'x'); 1`);
    // Tab order: the slide (its picture button), then the words, then the bar
    await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
    const order = [];
    for (let i = 0; i < 4; i++) { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await sleep(150); order.push(await evaluate(`(e => e.classList.contains('phone-open-slide') ? 'slide' : e.classList.contains('phone-text') ? 'words' : e.closest('.controls') ? 'bar' : e.id || e.className || e.tagName)(document.activeElement)`)); }
    const firstWords = order.indexOf('words'), firstBar = order.indexOf('bar');
    check(order[0] === 'slide' && firstWords > 0 && firstBar > firstWords, 'zoom 250: Tab does not go slide, words, bar ' + JSON.stringify(order));
    // forced colours: the words' ring and a Settings field's ring (P1) stay
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] }); await sleep(300);
    await evaluate(`document.querySelector('.phone-text').focus({ focusVisible: true }); 1`);
    const ring = await evaluate(`(e => [getComputedStyle(e).outlineStyle, parseFloat(getComputedStyle(e).outlineWidth)])(document.querySelector('.phone-text'))`);
    check(ring[0] !== 'none' && ring[1] >= 2, 'zoom 250: the words lose their focus ring in forced colours ' + JSON.stringify(ring));
    await emulateScheme('');
    // no sideways scroll at 320 px
    await at(320, 180, 4);
    check(await evaluate(`document.documentElement.scrollWidth <= innerWidth && (t => t.scrollWidth <= t.clientWidth + 1)(document.querySelector('.phone-text'))`), 'zoom 250: the page or the words scroll sideways at 320 px');
    // a window higher than wide: the words under the slide
    await at(400, 700, 2);
    await evaluate(`window.__outerKept = window.__outerKept || { outerWidth: Object.getOwnPropertyDescriptor(window, 'outerWidth'), outerHeight: Object.getOwnPropertyDescriptor(window, 'outerHeight') }; Object.defineProperty(window, 'outerWidth', { configurable: true, get: () => innerWidth * 2 }); Object.defineProperty(window, 'outerHeight', { configurable: true, get: () => innerHeight * 2 }); dispatchEvent(new Event('resize')); 1`); await sleep(600);   // (round 251: the zoom is the smaller of the two ratios: a window higher than wide at 200% is a high window too)
    now = await state();
    check(now.zoom && !now.beside && now.words && now.words[0] === 0 && now.stage[1] >= 399, 'zoom 250: a narrow, high window does not put the words under the slide ' + JSON.stringify(now));
    await evaluate(`(d => { for (const k of ['outerWidth', 'outerHeight']) { if (d && d[k]) Object.defineProperty(window, k, d[k]); else delete window[k]; } })(window.__outerKept); dispatchEvent(new Event('resize')); 1`); await sleep(300);
    // never in a narrated copy
    await at(640, 360, 2);
    await evaluate(`document.getElementById('deck').setAttribute('data-narrated', ''); dispatchEvent(new Event('resize')); 1`); await sleep(600);
    check(!(await state()).zoom, 'zoom 250: a narrated copy shows the words beside the slide');
    await evaluate(`document.getElementById('deck').removeAttribute('data-narrated'); dispatchEvent(new Event('resize')); 1`); await sleep(600);
    check((await state()).zoom, 'zoom 250: 640x360 (200% of 1280x720) does not show the words beside the slide');
    // a narrow window at 100 % (its outer width the same as its inner width) is no zoom: the normal page
    await evaluate(`window.__outer = Object.getOwnPropertyDescriptor(window, 'outerWidth'); Object.defineProperty(window, 'outerWidth', { configurable: true, get: () => innerWidth }); dispatchEvent(new Event('resize')); 1`); await sleep(600);
    check(!(await state()).zoom, 'zoom 250: a narrow window at 100 % (outer width = inner width) shows the words beside the slide');
    await evaluate(`if (window.__outer) Object.defineProperty(window, 'outerWidth', window.__outer); else delete window.outerWidth; dispatchEvent(new Event('resize')); 1`); await sleep(600);
    check((await state()).zoom && await evaluate(`outerWidth > innerWidth`), 'zoom 250: back at 200 % the words beside the slide did not come back');
    // round 251 P1: 200% on a 1366 laptop (683 px wide) shows the words; P3: docked developer tools (only the width narrowed) do not; P4: Firefox (no zoom signal) by a small window
    await at(683, 330, 2);
    check((await state()).zoom, 'zoom 251 P1: 683x330 (200% of a 1366 laptop) does not show the words beside the slide');
    await evaluate(`Object.defineProperty(window, 'outerHeight', { configurable: true, get: () => innerHeight + 90 }); dispatchEvent(new Event('resize')); 1`); await sleep(600);
    check(!(await state()).zoom, 'zoom 251 P3: a window only narrowed (docked developer tools at 100%) shows the words beside the slide');
    await evaluate(`(d => { for (const k of ['outerWidth', 'outerHeight']) { if (d && d[k]) Object.defineProperty(window, k, d[k]); else delete window[k]; } })(window.__outerKept); dispatchEvent(new Event('resize')); 1`); await sleep(300);
    await call('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0' });
    await evaluate(`Object.defineProperty(window, 'outerWidth', { configurable: true, get: () => innerWidth + 16 }); Object.defineProperty(window, 'outerHeight', { configurable: true, get: () => innerHeight + 70 }); dispatchEvent(new Event('resize')); 1`); await sleep(600);
    check((await state()).zoom, 'zoom 251 P4: Firefox at 200% (683x330, no zoom signal) does not show the words beside the slide');
    await at(683, 520, 2); await evaluate(`dispatchEvent(new Event('resize')); 1`); await sleep(400);
    check(!(await state()).zoom, 'zoom 251 P4: Firefox in a window 520 px high shows the words beside the slide');
    await call('Emulation.setUserAgentOverride', { userAgent: '' });
    await evaluate(`(d => { for (const k of ['outerWidth', 'outerHeight']) { if (d && d[k]) Object.defineProperty(window, k, d[k]); else delete window[k]; } })(window.__outerKept); dispatchEvent(new Event('resize')); 1`);
    await at(640, 360, 2);
    const bar = await evaluate(`(([b, c, p]) => ({ bar: [Math.round(b.left), Math.round(b.right)], counter: Math.round(c.left), back: Math.round(p.right) }))(['chapterBar', 'slideCounter', 'btnPrevious'].map(id => document.getElementById(id).getBoundingClientRect()))`);
    check(bar.bar[0] >= bar.back && bar.bar[1] <= bar.counter, 'zoom 250: the progress strip runs under Back or the slide number in the slim bar ' + JSON.stringify(bar));
    // Settings › Reading: the switch (found by "text size"), off turns the layout off at once, on again brings it back; P4: colour and color find the same
    await evaluate(`document.body.focus(); 1`); await press('s'); await sleep(900);
    check(await evaluate(`!document.querySelector('.settings-panel').hidden`), 'zoom 250: S did not open Settings with the words beside the slide');
    const search = async words => { await evaluate(`(i => { i.value = ${JSON.stringify(words)}; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(500); return evaluate(`[...document.querySelectorAll('#settingsSections section')].filter(c => c.getClientRects().length && !c.classList.contains('is-filtered-out')).map(c => c.id || c.querySelector('h3')?.dataset.ui)`); };
    for (const words of ['text size', 'font size', 'larger', 'zoom']) { const found = await search(words); check(found.includes('readingSection'), 'zoom 250 P4: the settings search for "' + words + '" does not find Reading ' + JSON.stringify(found)); }
    const colour = await search('colour'), color = await search('color'), grey = await search('grey'), gray = await search('gray');
    check(colour.length >= 2 && JSON.stringify(colour) === JSON.stringify(color) && JSON.stringify(grey) === JSON.stringify(gray), 'zoom 250 P4: colour and color (or grey and gray) find different settings ' + JSON.stringify({ colour, color, grey, gray }));
    await search('');
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] }); await sleep(300);
    await evaluate(`document.querySelector('#settingsNav [data-page="talk"]').click(); document.querySelectorAll('.settings-card details').forEach(d => { d.open = true; }); 1`); await sleep(200);   // (round 253: the fields are on Talk, not Quick)
    const field = await evaluate(`(e => { if (!e) return ['no field']; e.focus(); return [document.activeElement === e, getComputedStyle(e).outlineStyle, parseFloat(getComputedStyle(e).outlineWidth), e.id]; })([...document.querySelectorAll('.settings-card input:is([type="number"], [type="text"], :not([type])), .settings-card select')].find(e => e.getClientRects().length))`);
    check(field[0] === true && field[1] !== 'none' && field[2] >= 2, 'zoom 250 P1: a Settings field has no focus ring in forced colours ' + JSON.stringify(field));
    await emulateScheme('');
    await search('words beside');
    const box = await evaluate(`(b => b ? [b.checked, b.getClientRects().length > 0] : null)(document.getElementById('zoomReading'))`);
    check(box && box[0] && box[1], 'zoom 250: Settings › Reading has no switch "At high zoom: words beside the slide", on by default ' + JSON.stringify(box));
    await evaluate(`document.getElementById('zoomReading').click(); 1`); await sleep(500);
    check(!(await state()).zoom, 'zoom 250: the switch off did not turn the words beside the slide off');
    await evaluate(`document.getElementById('zoomReading').click(); 1`); await sleep(500);
    check((await state()).zoom, 'zoom 250: the switch on did not bring the words back');
    await search(''); await press('Escape'); await sleep(500);
    // never in the editor or the presenter view
    await press('e'); await waitFor(`!!document.querySelector('.editor-canvas')`, 15000); await sleep(1200);
    check(await evaluate(`!getComputedStyle(document.querySelector('.phone-text')).display.includes('flex')`), 'zoom 250: the words beside the slide show in the editor');
    await press('Escape'); await evaluate(`(b => b && b.click())([...document.querySelectorAll('.editor button')].find(b => /^(Close|Done)/.test(b.textContent.trim()) && b.closest('.editor-bar, .editor-menubar, .editor-top')))`); await sleep(400);
    if (!await freshPage()) { problems.push('zoom 250: the page did not start again'); return; }
    await sleep(900); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
    check(await evaluate(`document.getElementById('deck').classList.contains('is-presenter')`) && !(await state()).zoom, 'zoom 250: the presenter view shows the words beside the slide');
    // back at 1366: the normal page
    if (!await freshPage()) { problems.push('zoom 250: the page did not start a third time'); return; }
    await at(1366, 768, 1); await sleep(500);
    now = await state();
    check(!now.zoom && !now.phone && now.stage[1] > 1300, 'zoom 250: back at 1366x768 the page is not the normal one ' + JSON.stringify(now));
    // round 251 P6: a click's line in another language is said in that language (a span with its lang in the live region)
    const stepSlide = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].find(s => [...s.querySelectorAll('[data-reveal-step="1"]')].some(e => e.textContent.trim().length > 3) && !s.querySelector('.fx-quiz, .fx-poll'))?.dataset.name || ''`);
    await evaluate(`location.hash = ${JSON.stringify('#')} + ${JSON.stringify(stepSlide)}; 1`); await sleep(1200);
    await evaluate(`(e => { e.setAttribute('lang', 'fr'); })([...document.querySelectorAll('#stage > section.scene.is-active [data-reveal-step="1"]')].find(e => e.textContent.trim().length > 3)); document.body.focus(); 1`);
    await press('ArrowRight'); await sleep(500);
    const said = await evaluate(`[...document.querySelectorAll('[role="status"][aria-live="polite"]')].map(r => r.innerHTML).filter(h => /lang="fr"/.test(h)).map(h => h.slice(0, 120))`);
    check(said.length === 1 && /<span lang="fr">/.test(said[0]), 'zoom 251 P6: a click\'s line in French is not said in French ' + JSON.stringify({ stepSlide, said }));
    // P7: reduced transparency: the bar and its strip are solid, no blur
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] }); await sleep(300);
    const glass = await evaluate(`[...document.querySelectorAll('.controls, .controls .chapter-bar')].map(e => { const st = getComputedStyle(e); return [st.backdropFilter, st.backgroundColor]; })`);
    check(glass.length === 2 && glass.every(([blur, colour]) => blur === 'none' && !/rgba\(.*,\s*0?\.\d+\)$/.test(colour) && !/ \/ /.test(colour)), 'zoom 251 P7: with reduced transparency the bar is still see-through or blurred ' + JSON.stringify(glass));
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });   // (back to the harness's start (browser.mjs launch): an empty list let this machine's own reduced motion leak into the parts after, round 310)
    await sleep(200);
    // P8: the settings search finds a plural ("animations") and "screen reader"; P9: Tab goes search, chips, Close, then the page tabs, and back
    await evaluate(`document.body.focus(); 1`); await press('s'); await sleep(900);
    const found = async words => { await evaluate(`(i => { i.value = ${JSON.stringify(words)}; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(500); return evaluate(`[...document.querySelectorAll('#settingsSections section')].filter(c => c.getClientRects().length && !c.classList.contains('is-filtered-out')).map(c => c.id || c.querySelector('h3')?.dataset.ui)`); };
    const animations = await found('animations'), reader = await found('screen reader');
    check(animations.includes('settings.calmHeading') && reader.includes('readingSection'), 'zoom 251 P8: the settings search for "animations" or "screen reader" misses its card ' + JSON.stringify({ animations, reader }));
    await found(''); await evaluate(`document.querySelector('#settingsNav button[data-page=look]').click(); document.getElementById('settingsSearch').focus(); 1`); await sleep(300);   // (round 255: Quick shows no chips (its tiles say the states): the order is checked on a page with chips)
    const tab = async back => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: back ? 8 : 0 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: back ? 8 : 0 }); await sleep(100); return evaluate(`(e => e.getAttribute('role') === 'tab' ? 'tab' : e.id === 'btnCloseSettings' ? 'close' : e.closest('#settingsNow') ? 'chip' : e.id === 'settingsSearch' ? 'search' : e.closest('.settings-page') ? 'page' : e.id || e.className)(document.activeElement)`); };
    const forward = []; for (let i = 0; i < 12; i++) { forward.push(await tab(false)); if (forward[forward.length - 1] === 'page') break; }
    const chips = forward.filter(name => name === 'chip').length, closeAt = forward.indexOf('close'), tabAt = forward.indexOf('tab');
    check(chips >= 1 && forward[0] === 'chip' && closeAt === chips && tabAt === closeAt + 1 && forward[tabAt + 1] === 'page', 'zoom 251 P9: Tab from the search does not go chips, Close, the page tab, then the page ' + JSON.stringify(forward));
    const backward = [await tab(true), await tab(true)];
    check(backward[0] === 'tab' && backward[1] === 'close', 'zoom 251 P9: Shift+Tab does not go back the same way ' + JSON.stringify(backward));
    await press('Escape'); await sleep(500);
    // P11: at 568x320 (a dense strip: the keyboard reaches its segments), a chapter tip near the window's edge stays inside the window
    await at(568, 320, 1);
    await evaluate(`window.__outerKept = window.__outerKept || { outerWidth: Object.getOwnPropertyDescriptor(window, 'outerWidth'), outerHeight: Object.getOwnPropertyDescriptor(window, 'outerHeight') }; Object.defineProperty(window, 'outerWidth', { configurable: true, get: () => innerWidth }); Object.defineProperty(window, 'outerHeight', { configurable: true, get: () => innerHeight }); dispatchEvent(new Event('resize')); 1`); await sleep(600);
    const tips = [];
    for (const at of [1, 2, 3, -3, -2]) {
      tips.push(await evaluate(`(() => { const all = document.querySelectorAll('#chapterBar > .chapter-item > button'), b = all[${at} < 0 ? all.length + ${at} : ${at}]; if (!b) return null; b.focus({ focusVisible: true }); const t = b.querySelector('.chapter-tip').getBoundingClientRect(); return [Math.round(t.left), Math.round(t.right), innerWidth]; })()`));
      await sleep(80);
    }
    check(tips.length >= 4 && tips.every(t => t && t[0] >= 0 && t[1] <= t[2]), 'zoom 251 P11: a chapter tip runs off the window at 568x320 ' + JSON.stringify(tips));
    await evaluate(`(d => { for (const k of ['outerWidth', 'outerHeight']) { if (d && d[k]) Object.defineProperty(window, k, d[k]); else delete window[k]; } })(window.__outerKept); 1`);
    await at(1366, 768, 1);
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
    await viewport(1366, 768);
}
