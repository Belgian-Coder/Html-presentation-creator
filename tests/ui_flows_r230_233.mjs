// ui_flows parts presenter230, editor230, final230, english231, a11y232, final231, assistant232, assistant233, local232, layout233 (rounds 230 to 233): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=presenter230 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { opened } from './helpers.mjs';
import { quiet, presenterReady } from './quiet.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { openDeck, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';
import { sourceOf } from './helpers.mjs';

/** The part presenter230. */
export async function presenter230(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, send, problems, viewport, press, mouse, check } = ctx;
    // ---- Round 230 deferred: a slide change, Start and opening an extra window (the teleprompter, the reading window) move and resize nothing in the presenter view, at eight window sizes (Hold: the part above; phones: touch_flows).
    // The Extra windows chip appears with its Controls button, the panel stays shut until it is pressed, and then it floats over the column inside the screen.
    const frameNames = ['.presenter-view', '.presenter-main', '.presenter-notes-pane', '.presenter-notes', '.presenter-side', '.presenter-head', '.presenter-next-row', '.presenter-next-head', '.presenter-preview-box', '.presenter-top', '.presenter-setup-slot', '.presenter-rows', '.presenter-speaker', '.presenter-controls', '.presenter-nav', '.presenter-tools'];
    const frame = () => evaluate(`JSON.stringify(${JSON.stringify(frameNames)}.map(s => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return s + ' none'; const r = e.getBoundingClientRect(); return [s, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
    const moves = (a, b) => a.map((line, i) => line === b[i] ? '' : line + ' -> ' + b[i].split(' ').slice(1).join(' ')).filter(Boolean);
    for (const [width, height] of [[1366, 768], [1366, 560], [1920, 1080], [2560, 1440], [768, 1024], [683, 384]]) {
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('presenter 230 ' + width + 'x' + height + ': the page did not load'); continue; }
      await sleep(1500); await evaluate(`try { localStorage.clear(); } catch (e) {} document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
      if (!await evaluate(`!!document.querySelector('.presenter-tools')`)) { problems.push('presenter 230 ' + width + 'x' + height + ': the presenter view did not open'); continue; }
      const resting = await frame();
      await press('ArrowRight'); await sleep(900);
      const afterSlide = await frame();
      check(!moves(resting, afterSlide).length, 'presenter 230 ' + width + 'x' + height + ': a slide change moved or resized ' + moves(resting, afterSlide).slice(0, 3).join(' | '));
      await evaluate(`document.querySelector('.presenter-pause')?.click(); 1`); await sleep(900);
      const afterStart = await frame();
      check(!moves(afterSlide, afterStart).length, 'presenter 230 ' + width + 'x' + height + ': Start moved or resized ' + moves(afterSlide, afterStart).slice(0, 3).join(' | '));
      const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      for (const id of ['prompter', 'reading']) {
        await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"], .presenter-more')?.click(); 1`); await sleep(400);
        await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(700);
        await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="${id}"]')); 1` }); await sleep(2200);
        await evaluate(`document.querySelector('.connect-hub .close-x')?.click(); 1`); await sleep(500);
        const afterWindow = await frame();
        check(!moves(afterStart, afterWindow).length, 'presenter 230 ' + width + 'x' + height + ': opening the ' + id + ' window moved or resized ' + moves(afterStart, afterWindow).slice(0, 3).join(' | '));
        check(await evaluate(`(() => { const st = document.querySelector('.presenter-states'), sl = document.querySelector('.presenter-setup-slot'); if (!st || st.hidden || !st.getClientRects().length || !sl || sl.contains(st) || !sl.getClientRects().length) return true; const a = st.getBoundingClientRect(), b = sl.getBoundingClientRect(); return a.bottom <= b.top + 1 || a.top >= b.bottom - 1; })()`), 'presenter 230 ' + width + 'x' + height + ': after the ' + id + ' window opened the states strip covers the Set up row');
      }
      const chip = await evaluate(`(c => { const b = c && c.querySelector('.presenter-windows-toggle'), pop = document.querySelector('.presenter-window-pop'); return { shown: !!c && !c.hidden && c.getClientRects().length > 0, button: !!b && b.getClientRects().length > 0, popShut: !!pop && pop.hidden }; })(document.querySelector('.presenter-state[data-state="windows"]'))`);
      check(chip.shown && chip.button && chip.popShut, 'presenter 230 ' + width + 'x' + height + ': the Extra windows chip is not on, or its panel is open by itself ' + JSON.stringify(chip));
      if (chip.button) {
        const frameBefore = await frame();
        await evaluate(`document.querySelector('.presenter-windows-toggle').click(); 1`); await sleep(500);
        const pop = await evaluate(`(p => { const r = p.getBoundingClientRect(); return { open: !p.hidden && r.width > 0, inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, rows: [...p.querySelectorAll('.presenter-stage-row:not([hidden])')].length, focus: p.contains(document.activeElement) }; })(document.querySelector('.presenter-window-pop'))`);
        check(pop.open && pop.inside && pop.rows >= 1 && pop.focus, 'presenter 230 ' + width + 'x' + height + ': the panel of the extra windows does not open inside the screen with the focus in it ' + JSON.stringify(pop));
        check(!moves(frameBefore, await frame()).length, 'presenter 230 ' + width + 'x' + height + ': opening the panel of the extra windows moved or resized ' + moves(frameBefore, await frame()).slice(0, 3).join(' | '));
        await press('Escape'); await sleep(400);
        check(await evaluate(`document.querySelector('.presenter-window-pop').hidden && !!document.querySelector('.presenter-tools')`), 'presenter 230 ' + width + 'x' + height + ': Esc did not close the panel of the extra windows');
        await evaluate(`document.querySelector('.presenter-windows-toggle').click(); 1`); await sleep(400);
        const near = await evaluate(`(() => { const c = document.querySelector('.presenter-windows-toggle').closest('.presenter-state') || document.querySelector('.presenter-windows-toggle'), p = document.querySelector('.presenter-window-pop'); return { gap: Math.round(p.getBoundingClientRect().top - c.getBoundingClientRect().bottom) }; })()`);
        check(near.gap >= 0 && near.gap <= 24, 'presenter 230 ' + width + 'x' + height + ': the panel of the extra windows does not open under its chip (gap ' + near.gap + ' px)');
        await mouse('mouseMoved', 3, 3, { button: 'none' }); await mouse('mousePressed', 3, 3); await mouse('mouseReleased', 3, 3); await sleep(300);
        check(await evaluate(`document.querySelector('.presenter-window-pop').hidden`), 'presenter 230 ' + width + 'x' + height + ': a press outside did not close the panel of the extra windows');
      }
      for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    }
    // the ghost runner: a faint marker on the chapter time bar where the last kept rehearsal was at this moment
    await viewport(1366, 768);
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (await waitFor(PAGE_STARTED, 60000)) {
      await sleep(1200);
      await evaluate(`(() => { const slides = {}; document.querySelectorAll('#stage > section.scene').forEach(s => { slides[s.dataset.name] = { ms: 9000, steps: [], early: [], visits: [9000] }; }); localStorage.setItem('presentation-deck.rehearsals', JSON.stringify([{ at: Date.now() - 86400000, kind: 'rehearsal', totalMs: 9000 * Object.keys(slides).length, slides }])); return 1; })()`);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      await waitFor(PAGE_STARTED, 60000);
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
      const before = await evaluate(`document.querySelector('.presenter-time-bar').style.getPropertyValue('--ghost')`);
      await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(3500);
      const ghost = parseFloat(await evaluate(`document.querySelector('.presenter-time-bar').style.getPropertyValue('--ghost')`));
      check(before === '' && ghost > 0 && ghost < 0.5, 'presenter 230: the ghost runner of the last kept rehearsal is not on the time bar (before Start "' + before + '", after ' + ghost + ')');
      await evaluate(`localStorage.removeItem('presentation-deck.rehearsals'); 1`);
    } else problems.push('presenter 230: the page did not load for the ghost runner');
    // the operator window of a talk with cues: a live picture of the slide on show over the Now cards, and the next cues count their clicks
    await call('Page.navigate', { url: pathToFileURL(page).href });
    if (await waitFor(PAGE_STARTED, 60000)) {
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
      const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
      await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(400);
      await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(700);
      await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="operator"]')); 1` }); await sleep(3000);
      const target = (await send('Target.getTargets')).result.targetInfos.find(t => t.type === 'page' && !known.has(t.targetId));
      if (!target) problems.push('presenter 230: the operator window did not open');
      else {
        const { sessionId } = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).result;
        await sleep(1500);
        const op = (await send('Runtime.evaluate', { expression: `JSON.stringify({ pic: (p => !!p && !p.hidden && p.getClientRects().length > 0 && p.querySelector('.op-pic-stage') !== null)(document.querySelector('.op-now-pic')), clicks: [...document.querySelectorAll('.op-upcoming small')].map(e => e.textContent) })`, returnByValue: true }, sessionId)).result?.result?.value;
        const seen = op ? JSON.parse(op) : null;
        check(seen && seen.pic && seen.clicks.length > 0 && seen.clicks.every(text => /\d+ clicks? away/.test(text)), 'presenter 230: the operator window has no live picture of the slide on show or no clicks away on its next cues ' + op);
        await send('Target.closeTarget', { targetId: target.targetId }).catch(() => {});
      }
    }
    await call('Emulation.clearDeviceMetricsOverride');
}

/** The part editor230. */
export async function editor230(ctx) {
  const { page, folder, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, check, leavePage } = ctx;
    // ---- round 230 editor: Change layout twice keeps no example words as the author's, copies and the show pack follow the language shown (title, cue sheet, opening language), the show pack follows the language
    await viewport(1366, 768);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await leavePage(pathToFileURL(page).href + '?lang=nl');
    if (!await waitFor(PAGE_STARTED, 60000)) { problems.push('editor 230: the presentation did not open'); return; }
    await sleep(1500);
    await evaluate(`window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
      const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download, blob: window.__blobs[this.href] }); else ac.call(this); }; document.body.focus(); 1`);
    await press('e');
    if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);
    if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) { problems.push('editor 230: the editor did not open'); return; }
    await sleep(1500);
    if (await evaluate(`!!document.querySelector('.welcome-tile')`)) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(700); await press('Escape'); await sleep(500); }
    const askAction = async (text, card, choice) => {
      for (let tries = 0; tries < 4 && !await evaluate(`!!document.querySelector('.palette-input')`); tries++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(700); }
      await evaluate(`(i => { i.value = ${JSON.stringify(text)}; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`); await sleep(1500);
      if (!card) return;   // (round 287: Ctrl+K finds a copy as Share and export, opened at its card with the choice made; its Save makes the copy)
      if (!await waitFor(`(b => !!b && b.getClientRects().length > 0)(document.querySelector('.share-card[data-card="${card}"] [data-go]'))`, 8000)) { problems.push('editor 230: Ctrl+K "' + text + '" did not open Share and export at the ' + card + ' card'); return; }
      if (choice) check(await evaluate(`document.querySelector('.share-card[data-card="${card}"] [data-choice="${choice}"]').getAttribute('aria-pressed') === 'true'`), 'editor 230: Ctrl+K "' + text + '" did not pick the ' + choice + ' choice on its card');
      await evaluate(`document.querySelector('.share-card[data-card="${card}"] [data-go]').click(); 1`); await sleep(1500);
    };
    const fileText = name => evaluate(`(async () => { const f = window.__files.find(x => ${JSON.stringify(name)} === 'last' ? true : x.name.includes(${JSON.stringify(name)})); return f ? await f.blob.text() : null; })()`);
    // copies open in the language they were saved in, and their files are named by the talk's title, not by the generic word
    await askAction('view-only copy with notes', 'audience', 'notes');
    const view = await evaluate(`window.__files.length ? JSON.stringify({ name: window.__files[window.__files.length - 1].name, text: null }) : null`);
    const viewText = await fileText('last');
    check(viewText && /data-open-language="nl"/.test(viewText), 'editor 230: a view-only copy saved while the slides show Dutch does not open in Dutch');
    check(view && !/^Presentatie/i.test(JSON.parse(view).name), 'editor 230: a copy saved in Dutch is named with the generic word: ' + (view && JSON.parse(view).name));
    // the show pack in Dutch: the cue sheet lists Dutch titles and the title of the files is the talk's
    await askAction('show pack', 'elsewhere');
    if (await waitFor(`!!document.querySelector('.pack-save')`, 8000)) {
      await evaluate(`document.querySelector('.pack-save').click(); 1`);
      await waitFor(`window.__files.some(f => /\\.zip$/.test(f.name))`, 60000);
      const bytes = await evaluate(`(async () => { const f = window.__files.find(x => /\\.zip$/.test(x.name)); return f ? Array.from(new Uint8Array(await f.blob.arrayBuffer())).map(n => n.toString(16).padStart(2, '0')).join('') : null; })()`);
      if (!bytes) problems.push('editor 230: the show pack made no zip');
      else {
        writeFileSync(join(folder, 'pack230.zip'), Buffer.from(bytes, 'hex'));
        const read = execFileSync('python', ['-I', '-c', "import sys, zipfile\nz = zipfile.ZipFile(sys.argv[1])\nfor n in z.namelist():\n    if n.endswith('cue-sheet.html') or n.endswith('talk-with-notes.html'):\n        t = z.read(n).decode('utf-8')\n        print('FILE ' + n.split('/')[-1] + ' ' + ('OPEN-NL' if 'data-open-language=\"nl\"' in t else 'NO-OPEN') + ' ' + ('WELKOM' if '>Welkom<' in t else 'NO-WELKOM') + ' ' + ('WELCOME' if '>Welcome<' in t else 'NO-WELCOME') + ' ' + ('H1-GENERIC' if '<h1>Presentatie</h1>' in t else 'H1-OK'))", join(folder, 'pack230.zip')], { encoding: 'utf8' });
        check(/FILE .*cue-sheet.html .* WELKOM NO-WELCOME/.test(read), 'editor 230: the show pack\'s cue sheet in Dutch does not list the Dutch slide titles: ' + read.trim().replace(/\s+/g, ' '));
        check(/FILE .*cue-sheet.html .* H1-OK/.test(read), 'editor 230: the show pack\'s cue sheet is headed with the generic word: ' + read.trim().replace(/\s+/g, ' '));
      }
    } else problems.push('editor 230: the show pack window did not open');
    // Change layout twice: the first layout's example words are not the author's words
    await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`);
    await waitFor(`document.querySelectorAll('.editor-template-grid.is-layouts .layout-tile').length > 4`, 15000); await sleep(500);
    const textOfSlide = `(s => [...s.querySelectorAll('.content *')].filter(e => !e.children.length && e.textContent.trim()).map(e => e.textContent.trim()).join('|'))(document.querySelector('.editor-stage section.scene'))`;
    const pick = async name => { await evaluate(`document.querySelector('[data-action="add-template"][data-template="${name}"]').click(); 1`); await sleep(1200); };
    const changeTo = async name => {
      await askAction('Change layout'); await waitFor(`document.querySelectorAll('.editor-template-grid .layout-tile').length > 4`, 15000); await sleep(500);
      await pick(name);
    };
    await pick('template-big-number');
    const clean = await evaluate(textOfSlide);
    await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`);   // (round 292: the window empties its grid as it shuts, so + New slide opens it again for the next layout)
    await waitFor(`document.querySelectorAll('.editor-template-grid.is-layouts .layout-tile').length > 4`, 15000); await sleep(500);
    await pick('template-funnel'); await changeTo('template-morph-a'); await changeTo('template-big-number');
    const chained = await evaluate(textOfSlide), notes = await evaluate(`document.querySelector('.editor-stage section.scene .speaker-notes')?.textContent.trim() || ''`);
    check(!/Morph|main point|context|customer|Visitors|Conversion|Moves to/.test(chained) && /87%/.test(chained) && !notes, 'editor 230: Change layout twice keeps the first layout\'s example words: "' + chained.slice(0, 120) + '" notes "' + notes.slice(0, 60) + '" (a fresh slide of that layout: "' + clean.slice(0, 80) + '")');
}

/** The part final230. */
export async function final230(ctx) {
  const { page, folder, PAGE_STARTED, call, evaluate, waitFor, send, problems, press, middle, mouse, emulateMedia, check, leavePage } = ctx;
    // ---- Round 230 final: Save as never writes the opening language into the author's own files; a Settings chip switch keeps the keyboard, stays while off and has its Undo; a shortcut under the revealed search at 683x384 works; the solo hint shows in the low layout; nothing in the bar runs below the window
    const load = async (width, height, extra = {}, query = '') => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false, ...extra });
      await call('Page.navigate', { url: query.startsWith('file:') ? query : pathToFileURL(page).href + query });
      const ok = await waitFor(PAGE_STARTED, 60000);
      await sleep(1500); await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} document.body.focus(); 1`);
      return ok;
    };
    // M1: Save as (Ctrl+Shift+S) and Ctrl+S write no data-open-language; a file that carries it loses it on its own save
    {
      const marked = join(folder, 'marked-open-language.html');
      writeFileSync(marked, readFileSync(page, 'utf8').replace('id="deck"', 'id="deck" data-open-language="nl"'));
      for (const [label, url] of [['a file of the author', ''], ['a file that carries the mark', pathToFileURL(marked).href]]) {
        if (!await load(1366, 768, {}, url || '?lang=nl')) { problems.push('final 230 M1: the page did not load (' + label + ')'); continue; }
        await evaluate(`window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
          const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download, blob: window.__blobs[this.href] }); else ac.call(this); }; document.body.focus(); 1`);
        await press('e');
        if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);
        if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) { problems.push('final 230 M1: the editor did not open (' + label + ')'); continue; }
        await sleep(1200);
        for (const [what, shift] of [['Save', false], ['Save as', true]]) {
          const count = await evaluate(`window.__files.length`);
          await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, shiftKey: ${shift}, bubbles: true })); 1`);
          if (!await waitFor(`window.__files.length > ${count}`, 20000)) { problems.push('final 230 M1: ' + what + ' wrote no file (' + label + ')'); continue; }
          const text = await evaluate(`(async () => { const f = window.__files[window.__files.length - 1]; return f ? await f.blob.text() : ''; })()`);
          check(!/<div[^>]*id="deck"[^>]*data-open-language=/.test(text) && !/data-open-language="[a-z]+"[^>]*id="deck"/.test(text), 'final 230 M1: ' + what + ' of ' + label + ' wrote data-open-language into the author\'s file');
        }
      }
    }
    // M2: Enter on the Calm motion chip: the switch turns, the chip stays (off), the keyboard stays on it, an Undo message appears; Undo brings it back
    await emulateMedia('', 'no-preference');   // (Calm motion starts from the system's setting: this part sets its own, whatever the machine says)
    if (await load(1366, 768)) {
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      await evaluate(`document.querySelector('#settingsNav button[data-page=look]').click(); 1`); await sleep(500);
      await evaluate(`(e => { if (!e.checked) e.click(); })(document.getElementById('calmMotion')); 1`); await sleep(600);
      await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); document.querySelector('#settingsNow .settings-chip[data-toggle="calmMotion"]')?.focus(); 1`); await sleep(200);
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', windowsVirtualKeyCode: 13 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(700);   // (a real Enter: it presses the focused button)
      const chip = await evaluate(`(c => ({ there: !!c, checked: c ? c.getAttribute('aria-checked') : null, focus: !!c && document.activeElement === c, off: !document.getElementById('calmMotion').checked, undo: !!document.querySelector('.toast button') }))(document.querySelector('#settingsNow .settings-chip[data-toggle="calmMotion"]'))`);
      check(chip.off && chip.there && chip.checked === 'false' && chip.focus && chip.undo, 'final 230 M2: Enter on the Calm motion chip: the chip stays off with the keyboard on it and an Undo message ' + JSON.stringify(chip));
      await evaluate(`document.querySelector('.toast button')?.click(); 1`); await sleep(700);
      check(await evaluate(`document.getElementById('calmMotion').checked`), 'final 230 M2: Undo of the chip switch did not turn Calm motion on again');
      await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(300);
    } else problems.push('final 230 M2: the page did not load');
    // M3 and N2: at 683x384 a shortcut under the revealed, empty search works with a mouse press; the first Esc folds the search, the next closes Settings
    if (await load(683, 384)) {
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      await evaluate(`document.getElementById('btnSettingsFind').click(); 1`); await sleep(500);
      await waitFor(`(() => { const b = [...document.querySelectorAll('.settings-card button')].find(b => /Rehearsals/.test(b.textContent) && b.getClientRects().length); const top = b ? b.getBoundingClientRect().top : null, same = b && window.__shortcutTop === top; window.__shortcutTop = top; return same; })()`, 8000);   // (B41: on a loaded machine the panel was still moving when the shortcut's place was read)
      const at = await evaluate(`(b => { if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, Math.round(r.top)]; })([...document.querySelectorAll('.settings-card button')].find(b => /Rehearsals/.test(b.textContent) && b.getClientRects().length))`);
      if (!at) problems.push('final 230 M3: no shortcut under the revealed search at 683x384');
      else {
        await mouse('mouseMoved', at[0], at[1], { button: 'none' }); await mouse('mousePressed', at[0], at[1]); await sleep(80);
        const during = await evaluate(`(b => b ? Math.round(b.getBoundingClientRect().top) : null)([...document.querySelectorAll('.settings-card button')].find(b => /Rehearsals/.test(b.textContent) && b.getClientRects().length))`);
        await mouse('mouseReleased', at[0], at[1]); await sleep(800);
        const result = await evaluate(`(h => h ? Math.round(h.getBoundingClientRect().top) : null)([...document.querySelectorAll('#settingsSections h3')].find(h => /Rehears/.test(h.textContent) && h.getClientRects().length))`);
        check(during !== null && Math.abs(during - at[2]) <= 1, 'final 230 M3: the shortcut jumped under the press (' + at[2] + ' -> ' + during + ')');
        check(result !== null && result >= 0 && result < 200, 'final 230 M3: a press on the shortcut did nothing (card top ' + result + ')');
      }
      await evaluate(`document.getElementById('btnSettingsFind').click(); 1`); await sleep(400);
      await press('Escape'); await sleep(400);
      check(await evaluate(`!document.getElementById('settingsPanel').hidden && document.getElementById('settingsSearch').getClientRects().length === 0`), 'final 230 N2: the first Esc did not fold the empty search and keep Settings open');
      await press('Escape'); await sleep(400);
      check(await evaluate(`document.getElementById('settingsPanel').hidden`), 'final 230 N2: the second Esc did not close Settings');
    } else problems.push('final 230 M3: the page did not load');
    // S1 and N1: a mouse in a 683x384 window gets the solo hint, in the kept Set up row, with its words in a title; N5: the bar's middle stays inside the bar
    if (await load(683, 384, { screenWidth: 683, screenHeight: 384 })) {
      await press('p'); await presenterReady(evaluate);
      const hint = await evaluate(`(h => { if (!h) return null; const r = h.getBoundingClientRect(), s = h.querySelector('span'); return { shown: h.getClientRects().length > 0 && getComputedStyle(h).display !== 'none' && r.height >= 20 && r.bottom <= innerHeight && r.right <= innerWidth + 1, title: !!s.title }; })(document.querySelector('.presenter-solo-hint'))`);
      check(!!hint && hint.shown && hint.title, 'final 230 S1: no solo hint shows at 683x384 with a mouse (or its words have no title) ' + JSON.stringify(hint));
    } else problems.push('final 230 S1: the page did not load');
    if (await load(683, 384, { screenWidth: 1366, screenHeight: 768 })) {
      await press('p'); await presenterReady(evaluate);
      const bar = await evaluate(`(() => { const n = document.querySelector('.presenter-phone-nav'), m = n && n.querySelector('.presenter-phone-mid'); if (!m) return null; const a = n.getBoundingClientRect(), b = m.getBoundingClientRect(); return { inside: b.top >= a.top - 1 && b.bottom <= a.bottom + 1 && b.bottom <= innerHeight, bar: [Math.round(a.top), Math.round(a.bottom)], mid: [Math.round(b.top), Math.round(b.bottom)] }; })()`);
      check(!!bar && bar.inside, 'final 230 N5: the middle of the Back / Next bar runs outside the bar or the window at 683x384 ' + JSON.stringify(bar));
    } else problems.push('final 230 N5: the page did not load');
    // (round 242: the part leaves no presenter view behind: the presenting page writes its place again as it leaves, so its storage is cleared after that, and the windows it opened are closed)
    await evaluate(`addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); 1`);
    { const self = ((await call('Target.getTargetInfo')).result || {}).targetInfo || {};
      for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && t.targetId !== self.targetId && /Presentation\.html/.test(t.url)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); }
    await leavePage(); await sleep(300);
    await call('Emulation.clearDeviceMetricsOverride');
}

/** The part english231. */
export async function english231(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, check } = ctx;
    // ---- Round 231: the interface is English only; ?lang=nl and ?lang=fr change the slides, never the controls, Settings or the presenter view
    const FOREIGN = /\b(Param[eè]tres|R[eé]glages|Langue|Fermer|Pr[eé]c[eé]dent|Suivant|Diapositive|Instellingen|Taal|Sluiten|Vorige|Volgende|Pauze|Notities|Sprekersweergave|Pr[eé]sentateur)\b/;
    const slideTitle = `[...document.querySelectorAll('#stage > section.scene')].slice(0, 3).map(x => x.textContent.replace(/\\s+/g, ' ').trim()).join(' / ')`;   // (the words of the first slides: they switch with the slide language)
    const englishTitle = (await (async () => {
      await viewport(1366, 768);
      await call('Page.navigate', { url: pathToFileURL(page).href + '?lang=en' });
      if (!await waitFor(PAGE_STARTED, 60000)) return null;
      await sleep(1200); return evaluate(slideTitle);
    })());
    for (const code of ['nl', 'fr']) {
      const where = 'english 231 ?lang=' + code;
      await call('Page.navigate', { url: pathToFileURL(page).href + '?lang=' + code });
      if (!await waitFor(PAGE_STARTED, 60000)) { problems.push(where + ': did not start'); continue; }
      await sleep(1500);
      check(await evaluate(`document.documentElement.getAttribute('lang') === ${JSON.stringify(code)}`), where + ': the slides keep their language in <html lang>');
      check(englishTitle !== null && await evaluate(slideTitle) !== englishTitle, where + ': the slide shows its translation');
      const bar = await evaluate(`JSON.stringify([document.getElementById('btnNext').getAttribute('aria-label'), document.getElementById('btnPrevious').getAttribute('aria-label'), document.querySelector('.controls').getAttribute('lang'), document.querySelector('.controls').getAttribute('aria-label')])`);
      check(JSON.parse(bar)[0] === 'Next' && JSON.parse(bar)[1] === 'Previous' && JSON.parse(bar)[2] === 'en' && !FOREIGN.test(bar), where + ': the controls bar is English and says lang="en" (' + bar + ')');
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      const settings = await evaluate(`JSON.stringify([document.getElementById('settingsPanel').getAttribute('lang'), document.querySelector('#languageSection h3').textContent, [...document.querySelectorAll('#languageSection .settings-note')].map(n => n.textContent).join(' '), document.getElementById('settingsPanel').innerText.slice(0, 1500)])`);
      const [panelLang, languageHeading, languageNote, panelText] = JSON.parse(settings);
      check(panelLang === 'en' && languageHeading === 'Language of the slides' && /interface stays in English/.test(languageNote) && !FOREIGN.test(panelText), where + ': Settings is English, its language choice is for the slides (' + panelLang + ' / ' + languageHeading + ')');
      await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);
      await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
      if (await evaluate(`!!document.querySelector('.presenter-tools')`)) {
        const words = await evaluate(`[...document.querySelectorAll('.presenter-nav button, .presenter-tools button')].map(b => (b.getAttribute('aria-label') || b.textContent).trim()).join(' | ')`);
        check(!FOREIGN.test(words) && /Next/.test(words), where + ': the presenter view buttons are English (' + words + ')');
      } else problems.push(where + ': the presenter view did not open');
    }
    await call('Emulation.clearDeviceMetricsOverride');
}

/** The part a11y232. */
export async function a11y232(ctx) {
  const { page, call, evaluate, waitFor, problems, viewport, press, check, leavePage } = ctx;
    // ---- Round 232 accessibility: a control's name starts with the words on it (WCAG 2.5.3), the pause for a self-running slide, Alt+D, one landmark each in the reading view
    const start = async (query = '', fresh = false) => {
      await viewport(1366, 768);
      if (fresh) await leavePage();   // (the first start is a fresh page: the part before may have left its presenter view or a stopped Storage in this tab)
      await call('Page.navigate', { url: pathToFileURL(page).href + query });
      return waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active, .reading-view')`, 60000);
    };
    const plain = text => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
    /** The controls `selector` finds whose accessible name does not start with their own visible words (the words are read from `words`, a function of the element). */
    const nameProblems = (selector, words) => evaluate(`(() => { const plain = ${plain.toString()}; const words = ${words}; return [...document.querySelectorAll(${JSON.stringify(selector)})].filter(e => e.getClientRects().length).filter(e => { const w = plain(words(e)); return w && !plain(e.getAttribute('aria-label') || '').startsWith(w); }).map(e => e.className + ': ' + e.getAttribute('aria-label') + ' / ' + plain(words(e))).slice(0, 3); })()`);
    if (!await start('', true)) { problems.push('a11y232: the presentation did not start'); }
    else {
      await sleep(1200);
      await press('p'); await presenterReady(evaluate);
      check(JSON.stringify(await nameProblems('.notes-smaller, .notes-bigger', 'e => e.textContent')) === '[]', 'a11y232: the notes A- and A+ names do not start with their visible text');
      check(JSON.stringify(await nameProblems('.presenter-upnext-tile', 'e => [...e.querySelectorAll(".presenter-upnext-caption > *")].map(part => part.textContent).join(" ")')) === '[]', 'a11y232: a Coming up tile name does not start with the number and title it shows');
      const labels = await evaluate(`[document.querySelector('.presenter-notes-pane').getAttribute('aria-label'), document.querySelector('.presenter-notes').getAttribute('aria-label')]`);
      check(labels[0] && labels[1] && labels[0] !== labels[1], 'a11y232: the two notes landmarks of the presenter view share one name (' + labels + ')');
      const seg = await evaluate(`(e => e ? Math.round(e.getBoundingClientRect().height) : -1)(document.querySelector('.presenter-time-seg'))`);
      check(seg >= 24, 'a11y232: a presenter time bar segment is ' + seg + ' px high (24 px press target)');
      await press('Escape'); await sleep(500);
    }
    if (await start('#title')) {
      await sleep(1200);
      // a slide that moves on by itself shows a Pause button (WCAG 2.2.2); a slide that does not has none
      await evaluate(`document.querySelector('section.scene[data-name="numbers"]').setAttribute('data-advance', '300'); location.hash = '#numbers'; 1`); await sleep(1400);
      check(await evaluate(`(b => !!b && !b.hidden && b.getClientRects().length > 0 && /Pause/.test(b.getAttribute('aria-label')))(document.getElementById('btnAutoplay'))`), 'a11y232: a slide with data-advance shows no Pause button');
      await evaluate(`document.getElementById('btnAutoplay')?.click(); 1`); await sleep(300);
      check(await evaluate(`(b => !!b && b.getAttribute('aria-pressed') === 'true' && /Resume/.test(b.getAttribute('aria-label')))(document.getElementById('btnAutoplay'))`), 'a11y232: Pause does not say it is paused');
      await evaluate(`document.getElementById('btnAutoplay')?.click(); location.hash = '#title'; 1`); await sleep(1200);
      check(await evaluate(`!document.getElementById('btnAutoplay') || document.getElementById('btnAutoplay').hidden`), 'a11y232: the Pause button stays on a slide that does not move on by itself');
      // Alt+D says the slide's words through the live region
      await evaluate(`document.body.focus(); 1`);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 1, key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 1, key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 }); await sleep(600);
      const said = await evaluate(`document.getElementById('srAnnouncer') ? document.getElementById('srAnnouncer').textContent : ''`);
      check(said.length > 10, 'a11y232: Alt+D said nothing (' + said + ')');
      // the editor: the language button and slide rows lead with their visible words
      await press('e'); await sleep(2200);
      check(JSON.stringify(await nameProblems('.editor-lang-button', 'e => e.querySelector(".lang-chip").textContent + " " + e.querySelector(".lang-name").textContent')) === '[]', 'a11y232: the editor language button name does not start with its visible words');
      check(JSON.stringify(await nameProblems('.editor-slide-list li[role=option], li[role=option][data-index]', 'e => (e.querySelector(".editor-chapter-label") ? e.querySelector(".editor-chapter-label").textContent + " " : "") + e.querySelector(".editor-slide-number").textContent + " " + e.querySelector(".editor-slide-title").textContent')) === '[]', 'a11y232: an editor slide row name does not start with its number and title');
      check(await evaluate(`[...document.querySelectorAll('.editor-panel-body h4')].every(h => h.getAttribute('aria-level') === '2')`), 'a11y232: the editor panel sections are not one level under the slide');
    } else problems.push('a11y232: the presentation did not start (2)');
    // the reading view: one main landmark, no stage landmark, captions are a log
    if (await start('?view=reading')) {
      await sleep(1200);
      const landmarks = await evaluate(`JSON.stringify({ main: document.querySelectorAll('main, [role=main]').length, stage: document.getElementById('stage').getAttribute('role'), captions: document.querySelector('.rv-captions').getAttribute('role'), region: !!document.querySelector('.reading-view[role=region]') })`);
      check(landmarks === '{"main":1,"stage":null,"captions":"log","region":false}', 'a11y232: the reading view landmarks are ' + landmarks);
    } else problems.push('a11y232: the reading view did not start');
    await call('Emulation.clearDeviceMetricsOverride');
}

/** The part final231. */
export async function final231(ctx) {
  const { page, call, evaluate, waitFor, problems, touchScreen, press, check } = ctx;
    // ---- Round 231 final: under ?lang=nl a slide never shows English words drawn by an effect (the what-if), and no slide words sit inside an English (lang="en") part of the
    //      interface: main view, presenter view (its drawers too), reading view and phone view. The words of the slides are found from their titles, headings and notes.
    const SLIDE_WORDS_UNDER_EN = `(() => {
      const words = new Set();
      document.querySelectorAll('#stage > section.scene').forEach(s => {
        if (s.dataset.title) words.add(s.dataset.title.trim());
        const h = s.querySelector('h1, h2'); if (h) words.add(h.textContent.trim().replace(/\\s+/g, ' '));
        const n = s.querySelector('aside.speaker-notes p'); if (n) words.add(n.textContent.trim().replace(/\\s+/g, ' ').slice(0, 30));
      });
      const list = [...words].filter(w => w.length >= 8), hits = [];
      const name = e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/)[0] : '');
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode, p = node.parentElement, t = node.nodeValue.replace(/\\s+/g, ' ').trim();
        if (!t || !p || p.closest('#stage, .scene, script, style, template, .stills, [hidden]')) continue;
        if (!list.some(w => t.includes(w) || (t.length >= 12 && w.includes(t)))) continue;
        const c = p.closest('[lang]');
        if (c && c.getAttribute('lang') === 'en') hits.push(name(p.parentElement || p) + ' > ' + name(p) + ' (lang=en on ' + name(c) + '): ' + t.slice(0, 40));
      }
      document.querySelectorAll('[aria-label]').forEach(el => {
        if (el.closest('#stage, .scene')) return;
        const a = el.getAttribute('aria-label'), c = el.closest('[lang]');
        if (list.some(w => a.includes(w)) && c && c.getAttribute('lang') === 'en') hits.push('[aria-label] ' + name(el) + ': ' + a.slice(0, 40));
      });
      return [...new Set(hits)];
    })()`;
    const startAt = opened(problems, 'r230_233 startAt', async (query, width = 1366, height = 768, touch = false) => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: touch ? 2 : 1, mobile: touch });
      await touchScreen(touch);
      await call('Page.navigate', { url: pathToFileURL(page).href + query });
      const started = await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active, .reading-view')`, 60000);
      await sleep(1800);
      return started;
    });
    const underEnglish = async where => { const hits = await evaluate(SLIDE_WORDS_UNDER_EN); check(!hits.length, where + ': slide words inside an English part: ' + hits.slice(0, 4).join(' | ')); };
    // M1: the what-if slide in Dutch draws its own words in Dutch (Baseline, Reset, "by" were English) and says their language
    if (await startAt('?lang=nl#what-if')) {
      for (let i = 0; i < 4; i++) { await press('ArrowRight'); await sleep(500); }
      await sleep(1500);
      const drawn = JSON.parse(await evaluate(`(e => JSON.stringify(e ? { text: e.textContent.replace(/\\s+/g, ' '), labels: [...e.querySelectorAll('[aria-label], [title]')].map(b => (b.getAttribute('aria-label') || '') + ' ' + (b.title || '')).join(' '), reset: (e.querySelector('.wi-reset')?.closest('[lang]') || {}).lang || '' } : null))(document.querySelector('section.scene.is-active .fx-what-if'))`));
      check(drawn && !/\b(by|baseline|reset|less|more)\b/i.test(drawn.text + ' ' + drawn.labels), 'final 231 what-if nl: English words drawn on the slide: ' + (drawn ? (drawn.text + ' ' + drawn.labels).match(/\b(by|baseline|reset|less|more)\b/ig) : 'no what-if'));
      check(drawn && drawn.reset === 'nl', 'final 231 what-if nl: the Reset button does not say lang="nl" (' + (drawn && drawn.reset) + ')');
    } else problems.push('final 231 what-if nl: did not start');
    // M2: main view, talk end, presenter view and its drawers
    if (await startAt('?lang=nl')) {
      await underEnglish('final 231 main view nl');
      await evaluate(`document.body.focus(); 1`); await press('ArrowRight'); await sleep(400);
      const said = await evaluate(`(r => r ? JSON.stringify([r.getAttribute('lang'), [...r.querySelectorAll('[lang=en]')].map(s => s.textContent).join(' '), r.textContent]) : '[]')(document.getElementById('srAnnouncer'))`);
      check(/Slide \d+ of \d+/.test(JSON.parse(said)[1] || '') && !JSON.parse(said)[1].includes(JSON.parse(said)[2].split('. Slide')[0]), 'final 231 announcer nl: "Slide N of M" says lang="en", the slide title does not (' + said + ')');
      await press('p'); await presenterReady(evaluate);
      await underEnglish('final 231 presenter view nl');
      check(await evaluate(`document.querySelector('.presenter-main')?.getAttribute('lang') === 'nl' && document.querySelector('.presenter-view')?.getAttribute('lang') === 'en'`), 'final 231 presenter view nl: the view says lang="en" and its slide area the slides\' language');
      await press('g'); await sleep(900);
      await underEnglish('final 231 presenter slides drawer nl');
      await press('Escape'); await sleep(400);
    } else problems.push('final 231 main view nl: did not start');
    if (await startAt('?view=reading&lang=nl')) await underEnglish('final 231 reading view nl');
    else problems.push('final 231 reading view nl: did not start');
    if (await startAt('?lang=nl', 390, 844, true)) {
      await call('Page.reload', {}); check(await waitFor(`document.getElementById('deck').classList.contains('is-phone-view')`, Math.max(3 * 3000, 2000)),  'final 231 phone view nl: the phone view did not start'); await quiet(evaluate, 3000);
      await underEnglish('final 231 phone view nl');
    } else problems.push('final 231 phone view nl: did not start');
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Emulation.clearDeviceMetricsOverride');
}

/** The part assistant232. */
export async function assistant232(ctx) {
  const { page, FAKE_ASSISTANT, call, evaluate, waitFor, problems, viewport, press, middle, mouse, click, drag, check, startEditor, openPanel, rect, askNow } = ctx;
    // ---- Round 232: the AI assistant is a docked panel beside the slide (not over the slide list, the slide or the status bar), Esc closes it and gives the keyboard back,
    //      a selection is its scope, Translate writes data-tr-<code> only (one undo step), the change list has Show and Undo per change; a bottom sheet on a phone
    const { result: { identifier: assistantStub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_ASSISTANT });
    if (!await startEditor(1366, 768, false)) problems.push('assistant232: the editor did not open');
    else if (!await openPanel()) problems.push('assistant232: the AI assistant panel did not open');
    else {
      const panel = await rect('.editor-assistant'), canvas = await rect('.editor-canvas'), list = await rect('.editor-slides'), status = await rect('.editor-statusbar'), view = await evaluate('innerWidth');
      check(panel.right <= view + 1 && panel.left >= canvas.right - 2, `assistant232: at 1366x768 the panel (${Math.round(panel.left)}-${Math.round(panel.right)}) is not beside the slide area (ends ${Math.round(canvas.right)})`);
      check(panel.left >= list.right - 1 && panel.bottom <= status.top + 1, 'assistant232: the panel covers the slide list or the status bar');
      check(canvas.width >= 600, `assistant232: the slide area is ${Math.round(canvas.width)} px wide beside the panel at 1366 (600 or more expected)`);
      check(await evaluate(`(p => p.getAttribute('role') === 'region' && !!document.getElementById(p.getAttribute('aria-labelledby')))(document.querySelector('.editor-assistant'))`), 'assistant232: the panel is not a labelled region');
      check(await evaluate(`document.activeElement === document.querySelector('.editor-assistant textarea')`), 'assistant232: the ask field did not take the keyboard');
      check(await evaluate(`!!document.querySelector('.ai-model-name').textContent && !!document.querySelector('.ai-model-state').textContent && document.querySelector('.ai-model-state').getAttribute('role') === 'status'`), 'assistant232: the model line (name and state) is missing');
      check(await evaluate(`document.querySelectorAll('.ai-chip').length === 3 && /Translate to/.test(document.querySelectorAll('.ai-chip')[2].textContent)`), 'assistant232: the quick-start chips are missing');
      check(await evaluate(`document.querySelector('.ai-scope-select').value === 'slide' && /slide/.test(document.querySelector('.ai-looked').textContent)`), 'assistant232: with nothing selected the scope is not This slide');
      // Wider and Narrower: a click, no drag (a single pointer way to set the width); Home and End on the edge
      const widthBefore = (await rect('.editor-assistant')).width;
      await evaluate(`document.querySelector('.editor-assistant [data-ai="wider"]').click(); 1`); await sleep(300);
      const widthWider = (await rect('.editor-assistant')).width;
      await evaluate(`document.querySelector('.editor-assistant [data-ai="narrower"]').click(); 1`); await sleep(300);
      check(widthWider > widthBefore + 20 && Math.abs((await rect('.editor-assistant')).width - widthBefore) < 2, `assistant232: Wider and Narrower did not change the width (${Math.round(widthBefore)} -> ${Math.round(widthWider)})`);
      // Esc closes and the keyboard leaves the panel
      await press('Escape'); await sleep(400);
      check(await evaluate(`!!document.querySelector('.editor-assistant')?.hidden && !document.querySelector('.editor-assistant').contains(document.activeElement) && document.activeElement !== document.body && !document.querySelector('.editor').classList.contains('has-assistant')`), 'assistant232: Esc did not close the panel and give the keyboard back');
      // a selection becomes the scope; Translate writes only data-tr-de, one Undo takes it back
      await openPanel();
      const heading = await evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + 24, r.y + r.height / 2]; })(document.querySelector('.editor-stage h1, .editor-stage h2'))`);
      if (heading) {
        await mouse('mousePressed', heading[0], heading[1], { clickCount: 1 }); await mouse('mouseReleased', heading[0], heading[1], { clickCount: 1 }); await sleep(700);
        const before = await evaluate(`(e => [e.textContent.trim(), e.getAttribute('data-tr-de')])(document.querySelector('.editor-stage .is-editor-selected'))`);
        await evaluate(`document.querySelector('.editor-assistant textarea').focus(); 1`);
        const found = await askNow('Translate to German');
        check(found, 'assistant232: Translate to German gave no proposal');
        check(await evaluate(`document.querySelector('.ai-scope-select').value === 'selection' && /Looked at/.test(document.querySelector('.ai-looked').textContent)`), 'assistant232: a selected text is not the scope');
        check(await evaluate(`(t => /Translate (slide|.+ on slide)/.test(t) && !/Translate .*\\(\\d+ texts\\)/.test(t) && !/\\d+ texts in /.test(t) && /\\b1 text in /.test(t))(document.querySelector('.ai-actions').textContent)`), 'assistant232: a selection translated more than its own text (' + await evaluate(`document.querySelector('.ai-actions').textContent`) + ')');
        await evaluate(`document.querySelector('[data-ai="apply"]')?.click(); 1`); await sleep(800);
        const after = await evaluate(`(e => [e.textContent.trim(), e.getAttribute('data-tr-de')])(document.querySelector('.editor-stage .is-editor-selected') || document.querySelector('.editor-stage [data-tr-de]'))`);
        check(after && after[1] && /^de_/i.test(after[1]) && after[0] === before[0], 'assistant232: Translate did not write data-tr-de beside the untouched original (' + JSON.stringify(after) + ')');
        check(await evaluate(`!!document.querySelector('.ai-changes [data-ai-show]') && !!document.querySelector('.ai-changes [data-ai-undo]')`), 'assistant232: the change list has no Show and Undo');
        await viewport(1366, 768);
        const shot = await call('Page.captureScreenshot', { format: 'png' });
        if (process.env.ASSISTANT_SHOTS) writeFileSync(join(process.env.ASSISTANT_SHOTS, 'assistant-changes-1366.png'), Buffer.from(shot.result.data, 'base64'));
        // Show goes to the slide: select another slide first, then Show brings the first one back
        await evaluate(`document.querySelectorAll('.editor-slide-list li')[1]?.click(); 1`); await sleep(500);
        await evaluate(`document.querySelector('.ai-changes [data-ai-show]')?.click(); 1`); check(await waitFor(`/Slide 1 \\/ /.test(document.querySelector('.editor-statusbar').textContent) && !!document.querySelector('.editor-stage .is-editor-selected')`, Math.max(3 * 700, 2000)),  'assistant232: Show did not open the slide and select the text'); await quiet(evaluate, 700);
        // Undo of this one change
        await evaluate(`document.querySelector('.ai-changes [data-ai-undo]')?.click(); 1`); await sleep(700);
        check(await evaluate(`![...document.querySelectorAll('.editor-stage [data-tr-de]')].some(e => /^de_/i.test(e.getAttribute('data-tr-de') || '')) && !!document.querySelector('.ai-changes .ai-undone')`), 'assistant232: Undo of the change left data-tr-de behind');
      } else problems.push('assistant232: no heading to select');
      // Make this shorter: a rewrite, one undo step takes it all back
      await openPanel();
      await evaluate(`document.querySelector('.editor-slide-list li')?.click(); 1`); await sleep(400);
      await evaluate(`document.querySelector('.ai-chip:nth-child(2)')?.click(); 1`);
      check(await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]')`, 12000), 'assistant232: Make this shorter gave no proposal');
      // (round 293: a new proposal no longer unfolds the ask field over its rows on a 768 px window: the keyboard goes to the proposal's heading then; with the field shown it stays in the field. Never the page.)
      check(await evaluate(`(f => f && f.getClientRects().length ? document.activeElement === f : document.activeElement === document.querySelector('.editor-assistant .ai-actions .ai-heading'))(document.querySelector('.editor-assistant textarea'))`), 'assistant232: after a quick-start chip the keyboard is not in the ask field (shown) or on the proposal (field folded): ' + await evaluate(`(e => e ? e.tagName + '.' + e.className + ' composeShown=' + !!document.querySelector('.ai-compose').getClientRects().length : 'none')(document.activeElement)`));
      check(await evaluate(`(i => !!i && i.getBoundingClientRect().width < 40)(document.querySelector('.ai-action-list input[type="checkbox"]'))`), 'assistant232: the tick boxes of the proposal are stretched to the full width');
      check(await evaluate(`!document.querySelector('[data-ai="ask"]').disabled && document.querySelector('[data-ai="stop"]').hidden`), 'assistant232: after the answer Ask is not ready or Stop is still shown');
      await evaluate(`document.querySelector('[data-ai="apply"]')?.focus(); document.querySelector('[data-ai="apply"]')?.click(); 1`); await sleep(800);
      check(await evaluate(`document.activeElement === document.querySelector('.ai-changes .ai-heading')`), 'assistant232: after Apply the keyboard did not go to the list of changes');
      check(await evaluate(`[...document.querySelectorAll('.editor-stage *')].some(e => e.textContent.trim() === 'Short words')`), 'assistant232: Apply did not put the new words on the slide');
      await evaluate(`(b => { b?.focus(); b?.click(); })(document.querySelector('.ai-changes [data-ai-undo]')); 1`); await sleep(700);
      check(await evaluate(`![...document.querySelectorAll('.editor-stage *')].some(e => e.textContent.trim() === 'Short words')`), 'assistant232: Undo of one change left the new words');
      check(await evaluate(`document.activeElement === document.querySelector('.ai-changes .ai-heading') && /one step at a time/.test(document.querySelector('.ai-changes .editor-note').textContent)`), 'assistant232: after Undo the keyboard did not stay in the list, or the note still says Ctrl+Z takes back all');
      // the list follows Ctrl+Z and Redo: the first Ctrl+Z takes back the Undo step (the change is done again), the second takes back Apply
      await evaluate(`document.querySelector('.editor-assistant .ai-changes .ai-heading')?.blur(); document.body.focus(); 1`);
      const ctrlZ = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(900); };
      await ctrlZ();
      check(await evaluate(`!!document.querySelector('.ai-changes [data-ai-undo]') && !document.querySelector('.ai-changes .is-undone')`), 'assistant232: Ctrl+Z of the Undo step left the change listed as undone');
      await ctrlZ();
      check(await evaluate(`!!document.querySelector('.ai-changes .is-undone') && !document.querySelector('.ai-changes [data-ai-undo]')`), 'assistant232: Ctrl+Z of Apply left its changes listed as active');
      await press('Escape'); await sleep(300);
    }
    // Round 233: a timing plan over every slide is ONE undo step that takes every slide's time back, and Redo does it again; a point added in the middle of a list leaves the earlier changes' Undo working
    if (await startEditor(1366, 768, false) && await openPanel()) {
      const times = async () => { const all = []; const count = await evaluate(`document.querySelectorAll('.editor-slide-list li').length`); for (let at = 0; at < count; at++) { await evaluate(`document.querySelectorAll('.editor-slide-list li')[${at}].click(); 1`); await sleep(180); all.push(await evaluate(`document.querySelector('.editor-stage section.scene')?.getAttribute('data-estimate')`)); } return all.join(','); };
      const keyZ = async (modifiers, key, code, vk) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(900); };
      const was = await times();
      await evaluate(`(select => { select.value = 'deck'; select.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.ai-scope-select')); 1`);
      check(await askNow('Plan a 10-minute talk'), 'assistant233: "Plan a 10-minute talk" gave no timing plan');
      check(await evaluate(`/minutes/.test(document.querySelector('.ai-progress').textContent) && !/\\b1 minutes/.test(document.querySelector('.ai-progress').textContent)`), 'assistant233: the plan line does not say the minutes');
      await evaluate(`document.querySelector('[data-ai="apply"]')?.click(); 1`); await sleep(800);
      const planned = await times();
      check(planned !== was && planned.split(',').every(value => Number(value) % 5 === 0), 'assistant233: the plan did not change the times (' + was + ' -> ' + planned + ')');
      await evaluate(`document.activeElement?.blur(); document.body.focus(); 1`);
      await keyZ(2, 'z', 'KeyZ', 90);
      check(await times() === was, 'assistant233: Ctrl+Z did not give every slide its time back (' + was + ' expected, ' + await times() + ')');
      await keyZ(2, 'y', 'KeyY', 89);
      check(await times() === planned, 'assistant233: Redo did not give every slide its planned time again (' + planned + ' expected, ' + await times() + ')');
      await press('Escape'); await sleep(300);
    } else problems.push('assistant233: the editor or the panel did not open for the timing plan');
    if (await startEditor(1366, 768, false) && await openPanel()) {   // a point inserted in the middle of a list: the earlier rewrite is still found by its own Undo
      const count = await evaluate(`document.querySelectorAll('.editor-slide-list li').length`);
      let found = false;
      for (let at = 0; at < count && !found; at++) {   // (a slide with a list of three points where the model's two changes both come)
        await evaluate(`document.querySelectorAll('.editor-slide-list li')[${at}].click(); 1`); if (!(await waitFor(`document.querySelectorAll('.editor-stage ul > li').length >= 3`, Math.max(3 * 200, 2000)) && (await quiet(evaluate, 200), true))) continue;
        found = await askNow('Midpoint: add a point after the first point and rewrite the second') && await evaluate(`document.querySelectorAll('.ai-action-list input').length === 2`);
        if (!found) await evaluate(`document.querySelector('.editor-assistant [data-ai="stop"]')?.click(); 1`);
      }
      if (!found) problems.push('assistant233: no slide with a list of three points took the two changes');
      else {
        await evaluate(`document.querySelectorAll('.ai-row.is-extra input:not(:checked)').forEach(box => box.click()); 1`);   // (round 242: a row the request did not name starts unticked; ticked by hand, as a person applies it anyway)
        await evaluate(`document.querySelector('[data-ai="apply"]')?.click(); 1`); await sleep(800);
        check(await evaluate(`/Inserted point/.test(document.querySelector('.editor-stage').textContent) && /Changed second/.test(document.querySelector('.editor-stage').textContent)`), 'assistant233: Apply did not make both changes');
        await evaluate(`[...document.querySelectorAll('.ai-changes li')].find(li => /Inserted point/.test(li.textContent))?.querySelector('[data-ai-undo]')?.click(); 1`); await sleep(700);   // (the point first, then the rewrite: out of order)
        check(await evaluate(`!/Inserted point/.test(document.querySelector('.editor-stage').textContent) && /Changed second/.test(document.querySelector('.editor-stage').textContent)`), 'assistant233: the Undo of the inserted point did not work');
        await evaluate(`[...document.querySelectorAll('.ai-changes li')].find(li => /Changed second/.test(li.textContent))?.querySelector('[data-ai-undo]')?.click(); 1`); await sleep(700);
        check(await evaluate(`!/Changed second/.test(document.querySelector('.editor-stage').textContent) && !/Inserted point/.test(document.querySelector('.editor-stage').textContent)`), 'assistant233: the Undo of the rewrite did not work after the point was inserted and undone');
      }
      await press('Escape'); await sleep(300);
    } else problems.push('assistant233: the editor or the panel did not open for the inserted point');
    // 200% zoom on a 1366x768 laptop is a 683x384 window: the conversation keeps a few lines and the proposal's Apply can be reached
    if (await startEditor(683, 384, false)) {
      if (await openPanel()) {
        const field = await rect('.editor-assistant textarea'), sheet = await rect('.editor-assistant');
        check(field && sheet && field.top >= sheet.top - 1 && field.bottom <= sheet.bottom + 1 && field.bottom <= 385, `assistant233: at 200% zoom the ask field needs scrolling (${field && Math.round(field.top)}-${field && Math.round(field.bottom)} in a panel ${sheet && Math.round(sheet.top)}-${sheet && Math.round(sheet.bottom)})`);
        await evaluate(`document.querySelector('.ai-chip:nth-child(2)')?.click(); 1`);
        check(await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]')`, 12000), 'assistant232: at 200% zoom the proposal did not come');
        const body = await rect('.ai-body');
        check(body && body.height >= 80, `assistant232: at 200% zoom the conversation is ${body && Math.round(body.height)} px tall (80 or more expected)`);
        await evaluate(`document.querySelector('[data-ai="apply"]')?.scrollIntoView({ block: 'nearest' }); 1`); await sleep(300);
        const apply = await rect('[data-ai="apply"]'), box = await rect('.editor-assistant');
        check(apply && box && apply.top >= box.top - 1 && apply.bottom <= box.bottom + 1 && apply.bottom <= 385 && apply.height > 10, `assistant232: at 200% zoom Apply cannot be reached (${apply && Math.round(apply.top)}-${apply && Math.round(apply.bottom)} in a panel ${box && Math.round(box.top)}-${box && Math.round(box.bottom)})`);
        await press('Escape'); await sleep(300);
      } else problems.push('assistant232: the panel did not open at 200% zoom');
    } else problems.push('assistant232: the editor did not open at 683x384');
    // a phone: the panel is a bottom sheet
    if (await startEditor(390, 844, true)) {
      if (await openPanel()) {
        const sheet = await rect('.editor-assistant');
        check(sheet.left <= 1 && sheet.right >= 389 && sheet.bottom <= 845 && sheet.top > 100, `assistant232: on a phone the panel is not a bottom sheet (${Math.round(sheet.left)},${Math.round(sheet.top)} ${Math.round(sheet.width)}x${Math.round(sheet.height)})`);
        const reached = new Set();
        for (let at = 0; at < 50; at++) { await press('Tab'); reached.add(await evaluate(`(e => (e.closest('.editor-assistant, .editor-bar, .editor-statusbar, .editor-form, .editor-canvas') || { className: 'other' }).className.split(' ')[0])(document.activeElement)`)); }
        check(!reached.has('editor-form') && !reached.has('editor-canvas'), 'assistant233: on a phone the keyboard reaches the editor parts under the sheet (' + [...reached].join(', ') + ')');
        await evaluate(`document.querySelector('.editor-assistant textarea').focus(); 1`);
        await press('Escape'); await sleep(300);
        check(await evaluate(`!!document.querySelector('.editor-assistant')?.hidden`), 'assistant232: Esc did not close the sheet on a phone');
        check(await evaluate(`!document.querySelector('[data-ai-inert]') && !document.querySelector('.editor-form').inert`), 'assistant233: the parts under the sheet stay inert after it closed');
      } else problems.push('assistant232: the panel did not open on a phone');
    } else problems.push('assistant232: the editor did not open on a phone');
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Emulation.clearDeviceMetricsOverride');
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: assistantStub }).catch(() => {});
}

/** The part assistant233. */
export async function assistant233(ctx) {
  const { FAKE_ASSISTANT, call, evaluate, waitFor, problems, press, mouse, check, startEditor, openPanel, askNow } = ctx;
    const { result: { identifier: assistantStub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_ASSISTANT });
    // Round 233 fixes: Stop says "Stopped."; a rewrite keeps the bold of the words that stay; with a translation on the canvas the assistant writes data-tr-nl, never the original,
    //   and refuses a new slide; Undo of a new slide the person edited since refuses; the conversation takes the keyboard
    if (await startEditor(1366, 768, false) && await openPanel()) {
      check(await evaluate(`document.querySelector('.editor-assistant .ai-body').tabIndex === 0`), 'assistant233: the conversation cannot take the keyboard (tabindex)');
      await evaluate(`(t => { t.value = 'slow answer please'; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.editor-assistant [data-ai="ask"]').click(); })(document.querySelector('.editor-assistant textarea')); 1`);
      await sleep(700);
      await evaluate(`document.querySelector('.editor-assistant [data-ai="stop"]').click(); 1`); check(await waitFor(`document.querySelector('.editor-assistant .ai-progress').textContent === 'Stopped.'`, Math.max(3 * 500, 2000)),  'assistant233: Stop left the status at "' + await evaluate(`document.querySelector('.editor-assistant .ai-progress').textContent`) + '" (Stopped. expected)'); await quiet(evaluate, 500);
      const kept = await evaluate(`(() => { const box = document.createElement('p'); box.innerHTML = 'Costs <b>rise</b> fast'; ${[sourceOf('aiNodePoint'), sourceOf('aiRangeAt'), sourceOf('aiChangedRange'), sourceOf('aiDropEmptyFormatting'), sourceOf('aiPlaceFormatting'), sourceOf('aiRewriteIn')].join('\n')}
        aiRewriteIn(box, 'Costs rise slowly today'); const one = box.innerHTML; aiRewriteIn(box, 'Prices rise slowly today'); return one + ' | ' + box.innerHTML; })()`);
      check(kept === 'Costs <b>rise</b> slowly today | Prices <b>rise</b> slowly today', 'assistant233: a rewrite did not keep the bold of the words that stay (' + kept + ')');
      const emptied = await evaluate(`(() => { const box = document.createElement('p'); box.innerHTML = 'Costs <b>rise</b> fast'; ${[sourceOf('aiNodePoint'), sourceOf('aiRangeAt'), sourceOf('aiChangedRange'), sourceOf('aiDropEmptyFormatting'), sourceOf('aiPlaceFormatting'), sourceOf('aiRewriteIn')].join('\n')}
        aiRewriteIn(box, 'Costs fast'); return box.innerHTML; })()`);
      check(emptied === 'Costs fast', 'assistant233: deleting a bold word left an empty element (' + emptied + ')');
      // a new slide, edited by hand, is not removed by its Undo
      const slides = await evaluate(`document.querySelectorAll('.editor-slide-list li').length`);
      if (await askNow('Make a new slide about it')) {
        await evaluate(`document.querySelector('[data-ai="apply"]')?.click(); 1`); await sleep(900);
        const grown = await evaluate(`document.querySelectorAll('.editor-slide-list li').length`);
        check(grown > slides, 'assistant233: Apply did not add the new slide');
        await evaluate(`[...document.querySelectorAll('.ai-changes li')].find(li => /Made by the assistant/.test(li.textContent))?.querySelector('[data-ai-show]')?.click(); 1`); await sleep(800);   // (Show opens the new slide)
        const title = await evaluate(`(e => { if (!e) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(document.querySelector('.editor-stage h1, .editor-stage h2'))`);
        if (title) {
          await mouse('mousePressed', title[0], title[1], { clickCount: 2 }); await mouse('mouseReleased', title[0], title[1], { clickCount: 2 }); await sleep(400);
          await press('End'); await call('Input.insertText', { text: ' by hand' }); await sleep(300);
          await evaluate(`document.activeElement?.blur(); 1`); check(await waitFor(`/by hand/.test(document.querySelector('.editor-stage').textContent)`, Math.max(3 * 700, 2000)),  'assistant233: typing on the new slide did not work'); await quiet(evaluate, 700);
          await evaluate(`[...document.querySelectorAll('.ai-changes li')].find(li => /Made by the assistant/.test(li.textContent))?.querySelector('[data-ai-undo]')?.click(); 1`); await sleep(700);
          check(await evaluate(`document.querySelectorAll('.editor-slide-list li').length`) === grown, 'assistant233: Undo removed a new slide the person had edited since');
          check(await evaluate(`/changed in the meantime/.test(document.querySelector('.toast:last-of-type')?.textContent || document.body.textContent)`), 'assistant233: Undo of the edited new slide did not say why it refused');
        } else problems.push('assistant233: the new slide has no heading to edit');
      } else problems.push('assistant233: "Make a new slide" gave no proposal');
      await press('Escape'); await sleep(300);
    } else problems.push('assistant233: the editor or the panel did not open for the Stop and bold checks');
    if (await startEditor(1366, 768, false)) {
      await evaluate(`document.querySelector('.editor-slide-list li')?.click(); 1`); await sleep(400);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500);
      await call('Input.insertText', { text: 'Show the next language of the slides' }); await sleep(500); await press('Enter'); await sleep(1200);
      const original = 'HTML presentation creator&nbsp;· demo';   // (data-tr-orig holds the original as HTML; round 247 put a no-break space before the dot)
      if (await evaluate(`!!document.querySelector('.editor-stage [data-tr-orig]')`) && await openPanel()) {
        await evaluate(`document.querySelector('.ai-chip:nth-child(2)')?.click(); 1`);
        check(await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]')`, 12000), 'assistant233: with a translation shown, Make this shorter gave no proposal');
        await evaluate(`document.querySelector('[data-ai="apply"]')?.click(); 1`); await sleep(900);
        const shown = await evaluate(`JSON.stringify([...document.querySelectorAll('.editor-stage [data-tr-orig]')].filter(e => e.textContent.trim() === 'Short words').map(e => e.getAttribute('data-tr-orig')))`);
        check(JSON.parse(shown).length === 1 && JSON.parse(shown)[0] === original, 'assistant233: with a translation shown, the rewrite did not go into the translation beside the untouched original (' + shown + ')');
        await evaluate(`document.querySelector('.ai-changes [data-ai-undo]')?.click(); 1`); await sleep(700);
        check(await evaluate(`![...document.querySelectorAll('.editor-stage *')].some(e => e.textContent.trim() === 'Short words')`), 'assistant233: Undo of a rewrite in the translation left the new words');
        await evaluate(`(t => { t.value = 'Add a new slide about costs'; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.editor-assistant [data-ai="ask"]').click(); })(document.querySelector('.editor-assistant textarea')); 1`);
        check(await waitFor(`/switch the canvas/.test(document.querySelector('.editor-assistant .ai-progress').textContent)`, Math.max(3 * 1500, 2000)),  'assistant233: a new slide while a translation is shown was not refused with the reason (' + await evaluate(`document.querySelector('.editor-assistant .ai-progress').textContent`) + ')'); await quiet(evaluate, 1500);
        await press('Escape'); await sleep(300);
      } else problems.push('assistant233: the canvas did not show a translation, or the panel did not open');
    } else problems.push('assistant233: the editor did not open for the translation checks');
    await call('Emulation.clearDeviceMetricsOverride');
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: assistantStub }).catch(() => {});
}

/** The part local232. */
export async function local232(ctx) {
  const { page, call, evaluate, waitFor, errors, send, problems, press, check, leavePage } = ctx;
    // ---- Round 232 local AI model: AI > On-device AI offers the local model beside Chrome's own; with no files kept it says "Not set up" and what to pick, and Chrome's model stays the choice until the person picks
    const self = ((await call('Target.getTargetInfo')).result || {}).targetInfo || {};
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && t.targetId !== self.targetId && /Presentation\.html\?/.test(t.url)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});   // (an earlier part may leave an audience or extra window open: the editor rightly will not open while one is)
    await leavePage(); await sleep(200);
    await evaluate(`try { localStorage.removeItem('deck-local-ai.provider'); indexedDB.deleteDatabase('deck-local-ai'); } catch (e) {} 1`);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('local 232: the presentation did not start'); return; }
    await evaluate(`localStorage.clear(); sessionStorage.clear(); addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); 1`);   // (a part before may have presented in this tab, and a reloaded presenting window opens its presenter view again on purpose)
    if (!await openDeck({ call, waitFor }, page)) { problems.push('local 232: the presentation did not start again'); return; }
    await sleep(1200);
    let editorOpen = false;
    for (let attempt = 0; attempt < 3 && !editorOpen; attempt++) {   // (an earlier part may leave a dialog or the focus elsewhere: Escape, then E again)
      if (attempt) { await press('Escape'); await sleep(400); }
      await evaluate(`document.body.focus(); 1`); await press('e');
      editorOpen = await waitFor(`!!document.querySelector('#editorMenu-ai')`, 10000);
    }
    if (!editorOpen) {
      await evaluate(`window.__k = []; addEventListener('keydown', e => window.__k.push('win:' + e.key + ':' + e.defaultPrevented), false); document.addEventListener('keydown', e => window.__k.push('cap:' + e.key + ':' + (e.target && e.target.nodeName)), true); 1`);
      await press('e'); await sleep(500);
      problems.push('DIAG ' + await evaluate(`JSON.stringify({ k: window.__k, toast: [...document.querySelectorAll('.toast, [class*=toast]')].map(t => t.className + '=' + t.textContent.slice(0, 80)).slice(0, 3), deck: document.querySelector('#deck').className, html: document.documentElement.className, attrs: [...document.querySelector('#deck').attributes].map(a => a.name).join(' ') })`));
    }
    if (!editorOpen) { problems.push('local 232: the editor did not open: ' + await evaluate(`JSON.stringify({ dialogs: [...document.querySelectorAll('dialog[open], [role=dialog]')].filter(d => d.getClientRects().length).map(d => d.className).slice(0, 3), presenter: !!document.querySelector('.presenter-view:not([hidden])'), active: document.activeElement && document.activeElement.className, url: location.href, body: document.body.className.slice(0, 200), editor: !!document.querySelector('.editor-menubar'), menus: [...document.querySelectorAll('.editor-menubar [id^=editorMenu-]')].map(m => m.id).join(' '), focus: document.hasFocus(), visible: document.visibilityState, scenes: document.querySelectorAll('#stage > section.scene').length })`) + ' errors: ' + errors.slice(-3).join(' | ')); return; }
    await sleep(500);
    await evaluate(`document.querySelector('#editorMenu-ai').click(); 1`); await sleep(300);
    await evaluate(`(b => b && b.click())(document.querySelector('.editor-menubar-menu [data-command="ai-status"]'))`); await sleep(700);
    const facts = () => evaluate(`(box => box ? JSON.stringify({ radios: [...box.querySelectorAll('input[name="ai-provider"]')].map(r => [r.value, r.checked]), rows: [...box.querySelectorAll('.ai-model-facts dd')].map(d => d.textContent), files: !!box.querySelector('[data-ai-local-files]'), filesShown: !!box.querySelector('.ai-local-set') && !box.querySelector('.ai-local-set').hidden, text: box.innerText }) : '')(document.querySelector('.ai-provider'))`);
    const first = JSON.parse(await facts() || '{}');
    check(first.radios && first.radios.length === 2 && first.radios[0][1] && !first.radios[1][1], 'local 232: the window should offer Chrome built-in (chosen) and the local model: ' + JSON.stringify(first.radios));
    check(first.files && !first.filesShown, 'local 232: the file picker should stay hidden while Chrome built-in is chosen');
    await evaluate(`(r => r.click())(document.querySelector('input[name="ai-provider"][value="local"]'))`); await sleep(600);
    await waitFor(`(box => !!box && !!box.querySelector('.ai-local-set') && !box.querySelector('.ai-local-set').hidden && /runtime pack/i.test(box.innerText))(document.querySelector('.ai-provider'))`, 20000);   // (r266 T1: with 18 browsers starting together the window draws its file lines later than 0.6 s; the check below is unchanged)
    const second = JSON.parse(await facts() || '{}');
    check(second.radios && second.radios[1][1] && second.rows && second.rows.length === 3 && second.rows[2] === 'Not set up', 'local 232: with no files the local model should be chosen and say "Not set up" (no "Model from" row since round 242): ' + JSON.stringify(second));
    check(second.filesShown && /runtime pack/i.test(second.text) && /\.gguf/.test(second.text), 'local 232: the window should say to pick the runtime pack and a .gguf file');
    check(await evaluate(`(box => !!box.querySelector('dl.ai-model-facts') && !box.querySelector('dl [aria-live], dl progress, dl p') && !box.querySelector('dl').hasAttribute('aria-live') && box.querySelector('.ai-model-live').getAttribute('role') === 'status' && box.querySelector('.ai-model-live').textContent === 'Not set up')(document.querySelector('.ai-provider'))`), 'local 232: the facts list must not be live (one status line says the state) and hold no progress or paragraph');
    check(await evaluate(`[...document.querySelectorAll('.ai-provider .ai-choice input')].every(i => i.getBoundingClientRect().width < 40)`), 'local 232: the radios and the CPU-only checkbox must not stretch');
    await press('Escape'); await sleep(300);
    await evaluate(`document.querySelector('#editorMenu-ai').click(); 1`); await sleep(400);
    check(await evaluate(`!!document.querySelector('.editor-menubar-menu [data-command="ai-assistant"]')`), 'local 232: with the local model chosen and not set up, AI > AI assistant must stay in the menu');
    await press('Escape'); await sleep(200);
    await evaluate(`document.querySelector('#editorMenu-ai').click(); 1`); await sleep(300);
    await evaluate(`(b => b && b.click())(document.querySelector('.editor-menubar-menu [data-command="ai-status"]'))`); await sleep(600);
    await evaluate(`(r => r.click())(document.querySelector('input[name="ai-provider"][value="builtin"]'))`); await sleep(400);
    const third = JSON.parse(await facts() || '{}');
    check(third.rows && third.rows[0] === 'Gemini Nano (Chrome)', 'local 232: Chrome built-in should name Gemini Nano (Chrome): ' + JSON.stringify(third.rows));
    await press('Escape'); await sleep(300);
}

/** The part layout233. */
export async function layout233(ctx) {
  const { page, call, evaluate, waitFor, send, problems, press, mouse, check, leavePage } = ctx;
    // ---- Round 233: the chapter bar's ticks have a 24 px square of their own (2.5.8); at 683x384 (1366x768 at 200% zoom) the editor's top and status bars fit the width (1.4.10); a section heading's button is 24 px high
    const self = ((await call('Target.getTargetInfo')).result || {}).targetInfo || {};
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && t.targetId !== self.targetId && /Presentation\.html\?/.test(t.url)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    await leavePage(); await sleep(200);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('layout 233: the presentation did not start'); return; }
    await evaluate(`localStorage.clear(); sessionStorage.clear(); 1`);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('layout 233: the presentation did not start again'); return; }
    await sleep(1200);
    await mouse('mouseMoved', 683, 740, { button: 'none' }); await sleep(900);
    const ticks = await evaluate(`(bar => !bar ? null : { dense: bar.classList.contains('is-dense'), small: [...bar.querySelectorAll('button')].filter(b => b.getClientRects().length).filter(b => { const s = getComputedStyle(b, '::after'); return parseFloat(s.width) < 24 || parseFloat(s.height) < 24; }).length })(document.querySelector('.controls .chapter-bar'))`);
    check(ticks && ticks.small === 0, 'layout 233: the chapter bar ticks have no 24 px hit area ' + JSON.stringify(ticks));
    await call('Emulation.setDeviceMetricsOverride', { width: 683, height: 384, deviceScaleFactor: 1, mobile: false, screenWidth: 683, screenHeight: 384 }); await sleep(600);
    let editorOpen = false;
    for (let attempt = 0; attempt < 3 && !editorOpen; attempt++) {
      if (attempt) { await press('Escape'); await sleep(400); }
      await evaluate(`document.body.focus(); 1`); await press('e');
      editorOpen = await waitFor(`!!document.querySelector('.editor-statusbar')`, 8000);
    }
    if (!editorOpen) { problems.push('layout 233: the editor did not open at 683x384'); await call('Emulation.clearDeviceMetricsOverride'); return; }
    await sleep(1200);
    await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(600);
    const fit = await evaluate(`(() => { const vw = innerWidth, out = [...document.querySelectorAll('.editor-bar *, .editor-statusbar *')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').filter(e => { const r = e.getBoundingClientRect(); return r.right > vw + 0.5 || r.left < -0.5; }).map(e => (e.className.baseVal === undefined ? e.className : e.tagName) + ' ' + Math.round(e.getBoundingClientRect().left) + '-' + Math.round(e.getBoundingClientRect().right)).slice(0, 5);
      const box = s => { const e = document.querySelector(s); return e && e.scrollWidth > e.clientWidth + 1 ? s + ' ' + e.scrollWidth + '>' + e.clientWidth : ''; };
      return { out, scrolls: [box('.editor-bar'), box('.editor-statusbar')].filter(Boolean), page: document.documentElement.scrollWidth > vw }; })()`);
    check(!fit.out.length && !fit.scrolls.length && !fit.page, 'layout 233: at 683x384 the editor runs past the screen edge ' + JSON.stringify(fit));
    await call('Emulation.clearDeviceMetricsOverride'); await sleep(900);
    const toggles = await evaluate(`[...document.querySelectorAll('.editor-panel .editor-section-toggle')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().height * 10) / 10)`);
    check(toggles.length > 0 && toggles.every(h => h >= 24), 'layout 233: a section heading button is under 24 px high ' + JSON.stringify(toggles.slice(0, 6)));
}
