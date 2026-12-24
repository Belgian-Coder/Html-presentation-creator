// ui_flows parts editor246, editor247, editor249, editor250 (the editor, rounds 246 to 250): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=editor246 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part editor246. */
export async function editor246(ctx) {
  const { page, folder, call, evaluate, waitFor, problems, press, middle, mouse, click, drag, check, startEditor } = ctx;
    // ---- Round 246 editor: Ctrl+Z while typing puts the caret back in the text (the next letters are typed, never keys), the fill chip keeps off the move grip, the turn dot never
    // lies on a handle and lines up with the middle handles, the ghost's words stay inside it, a press on the grip keeps the keyboard on the slide area, and a small window with a
    // mouse keeps the chips, the bar and the messages in one row under the top bar (nothing over the slide; 1366x768 unchanged)
    const deckFile = join(folder, 'editor246.html');
    const slidesHtml = '<section class="scene" data-name="e246-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li></ul></div></section>' +
      '<section class="scene" data-name="e246-free" data-title="Free"><div class="content"><h2>Free</h2></div><p class="text-box is-free" style="--x: 300px; --y: 400px; --w: 200px; --h: 100px">Card</p><p class="text-box is-free" style="--x: 1000px; --y: 600px; --w: 150px; --h: 80px">Side</p></section>' +
      '<section class="scene" data-name="e246-edges" data-title="Edges"><p class="text-box is-free" style="--x: 600px; --y: 0px; --w: 400px; --h: 100px">At the top</p><p class="text-box is-free" style="--x: 100px; --y: -60px; --w: 400px; --h: 100px">Hanging over the top</p><p class="text-box is-free" style="--x: -150px; --y: 700px; --w: 400px; --h: 100px">Past the left</p><p class="text-box is-free" style="--x: 1200px; --y: 0px; --w: 120px; --h: 100px">Narrow</p></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
    const typeKey = async letter => { const vk = letter.toUpperCase().charCodeAt(0); await call('Input.dispatchKeyEvent', { type: 'keyDown', key: letter, code: 'Key' + letter.toUpperCase(), windowsVirtualKeyCode: vk, text: letter }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: letter, code: 'Key' + letter.toUpperCase(), windowsVirtualKeyCode: vk }); await sleep(150); };
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    const pictures = count => evaluate(`(async () => { const out = []; for (let i = 0; i < ${count}; i++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 47 + ' 60% 50%)'; x.fillRect(0, 0, 400, 300); out.push(c.toDataURL()); } return out; })()`);
    const dropPictures = urls => evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(urls)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
      const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
    const box = text => `[...document.querySelectorAll('.editor-canvas .text-box.is-free')].find(e => e.textContent === ${JSON.stringify(text)})`;
    const clickAt = async (x, y) => { await mouse('mouseMoved', x, y, { button: 'none' }); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); await sleep(400); };
    const selectBox = async text => {   // a click on the part of the box that is on the slide
      const at = await evaluate(`(e => { const r = e.getBoundingClientRect(), s = document.querySelector('.editor-canvas section.scene').getBoundingClientRect(); const l = Math.max(r.left, s.left), t = Math.max(r.top, s.top), rr = Math.min(r.right, s.right), b = Math.min(r.bottom, s.bottom); return [(l + rr) / 2, (t + b) / 2]; })(${box(text)})`);
      await clickAt(at[0], at[1]); await blurText(); await sleep(200);
    };
    const copyRight = async (text, px) => {   // a Ctrl+drag `px` screen pixels to the right: a copy, and the ghost of the next one as far again
      const at = await middle(box(text));
      await mouse('mouseMoved', at[0], at[1], { button: 'none', modifiers: 2 }); await mouse('mousePressed', at[0], at[1], { modifiers: 2 });
      for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', at[0] + px * i / 20, at[1], { buttons: 1, modifiers: 2 }); await sleep(16); }
      await mouse('mouseReleased', at[0] + px, at[1], { modifiers: 2 }); await sleep(700);
    };
    // 1. E1: Ctrl+Z while typing in a heading: the caret is back in the heading, and the next letters are typed there (no key opens All slides)
    if (await startEditor(1366, 768, false, deckFile, 'e246-list')) {
      await click(`document.querySelector('.editor-canvas h2')`); await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await evaluate(`document.execCommand('insertText', false, ' now'); 1`); await sleep(300);
      await blurText(); await sleep(300);
      await click(`document.querySelector('.editor-canvas h2')`); await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await keyDown('z', 'KeyZ', 90, 2); await sleep(500);
      const back = await evaluate(`(a => ({ text: !!a && a.isContentEditable && a.matches('.editor-canvas h2'), words: document.querySelector('.editor-canvas h2').textContent }))(document.activeElement)`);
      for (const letter of 'wo') await typeKey(letter);
      await sleep(300);
      const after = await evaluate(`({ words: document.querySelector('.editor-canvas h2').textContent, window: !!document.querySelector('.editor-dialog:not([hidden])'), typing: !!document.activeElement && document.activeElement.isContentEditable })`);
      check(back.text && back.words === 'Three points' && after.words === 'Three pointswo' && !after.window && after.typing, 'editor246: after Ctrl+Z while typing the next letters were not typed in the text ' + JSON.stringify({ back, after }));
      await keyDown('z', 'KeyZ', 90, 2); await sleep(300);   // (Ctrl+Y the same way: still typing)
      await keyDown('y', 'KeyY', 89, 2); await sleep(500);
      check(await evaluate(`!!document.activeElement && document.activeElement.isContentEditable && !!document.activeElement.closest('.editor-canvas')`), 'editor246: after Ctrl+Y while typing the caret is not in a text');
    } else problems.push('editor246: the editor did not open for Ctrl+Z');
    // 2. E3 + E7 + E8 at 1366x768: a press on the move grip reaches the grip (not the fill chip) and keeps the keyboard on the slide area; the ghost's words stay inside the ghost
    if (await startEditor(1366, 768, false, deckFile, 'e246-free')) {
      await selectBox('Side'); await copyRight('Side', 90);   // (a small step: the chip under the ghost would reach under the copy, where its grip is)
      const grip = await evaluate(`(() => { const g = document.querySelector('.editor-selection .editor-move'), r = g.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { chip: !!document.querySelector('.editor-dup-fill:not([hidden])'), hit: !!at && !!at.closest('.editor-move'), at: at && at.className, x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      check(grip.chip && grip.hit, 'editor246: the fill chip lies on the move grip ' + JSON.stringify(grip));
      const label = await evaluate(`(g => { if (!g || g.hidden) return null; const after = getComputedStyle(g, '::after'), s = document.querySelector('.editor-canvas section.scene').getBoundingClientRect(), r = g.getBoundingClientRect();
        return { bare: g.classList.contains('is-bare'), shown: after.display !== 'none', width: parseFloat(after.width), height: parseFloat(after.height), ghostWidth: g.offsetWidth, ghostHeight: g.offsetHeight, inSlide: r.left >= s.left - 1 && r.right <= s.right + 1, text: g.dataset.label }; })(document.querySelector('.editor-dup-ghost'))`);
      check(label && label.inSlide && (!label.shown || (label.width <= label.ghostWidth && label.height <= label.ghostHeight + 1)) && /^Next Ctrl\+D/.test(label.text), 'editor246: the ghost\'s words leave the ghost ' + JSON.stringify(label));
      await clickAt(grip.x, grip.y);
      const focus = await evaluate(`(a => a === document.body || !a ? 'body' : a.closest('.editor-canvas') ? 'canvas' : a.className)(document.activeElement)`);
      check(focus === 'canvas', 'editor246: after a click on the move grip the keyboard is on ' + focus);
      await selectBox('Card'); await evaluate(`document.body.focus(); 1`);   // (no ghost now: the grip alone, the keyboard on the page before the press)
      await click(`document.querySelector('.editor-selection .editor-move')`);
      const focusCard = await evaluate(`(a => a === document.body || !a ? 'body' : a.closest('.editor-canvas') ? 'canvas' : a.className)(document.activeElement)`);
      check(focusCard === 'canvas', 'editor246: after a click on the move grip of a lone box the keyboard is on ' + focusCard);
    } else problems.push('editor246: the editor did not open on the free slide');
    // 3. E6: the turn dot never on a handle (a box at the top edge, one hanging over it, a narrow one), and in line with the middle handles of a box past the left edge
    if (await startEditor(1366, 768, false, deckFile, 'e246-edges')) {
      const parts = () => evaluate(`[...document.querySelectorAll('.editor-selection > *')].filter(x => x.getClientRects().length && getComputedStyle(x).display !== 'none').map(x => { const r = x.getBoundingClientRect(); return { kind: x.classList.contains('editor-rotate') ? 'rotate' : x.dataset.dir || 'grip', l: r.left, t: r.top, r: r.right, b: r.bottom }; })`);
      for (const text of ['At the top', 'Hanging over the top', 'Narrow', 'Past the left']) {
        await selectBox(text);
        const seen = await parts(), dot = seen.find(p => p.kind === 'rotate'), handles = seen.filter(p => p.kind !== 'rotate' && p.kind !== 'grip');
        const touching = dot ? handles.filter(h => h.l < dot.r + 2 && h.r > dot.l - 2 && h.t < dot.b + 2 && h.b > dot.t - 2).map(h => h.kind) : ['no dot'];
        check(!touching.length, 'editor246: the turn dot of "' + text + '" lies on or touches the handles ' + touching.join(', '));
        if (text === 'Past the left') {
          const n = handles.find(h => h.kind === 'n'), middle = p => (p.l + p.r) / 2;
          check(dot && n && Math.abs(middle(dot) - middle(n)) <= 1.5, 'editor246: the turn dot of a box past the left edge is not over the middle handles ' + JSON.stringify({ dot, n }));
        }
      }
    } else problems.push('editor246: the editor did not open on the edges slide');
    // 4. E5: at 683x384 the chips, the bar and the messages sit in one row under the top bar, never over the slide or each other; at 1366x768 there is no such row
    const floatingNow = () => evaluate(`(() => { const box = (name, e) => { const r = e.getBoundingClientRect(); return r.width && r.height ? { name, l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
      const parts = [...document.querySelectorAll('.editor-drop-choice, .editor-layout-chip, .editor-dup-fill:not([hidden])')].map(e => box(e.className, e)).concat([...document.querySelectorAll('.editor-quickbar:not([hidden])')].map(e => box('bar', e)), [...document.querySelectorAll('#deck > .toast:not(.is-waiting)')].map(e => box('toast: ' + e.textContent.slice(0, 30), e))).filter(Boolean);
      const slide = document.querySelector('.editor-stage-box').getBoundingClientRect(), on = (a, b) => a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1, found = [];
      parts.forEach((a, i) => { if (on(a, { l: slide.left, t: slide.top, r: slide.right, b: slide.bottom })) found.push(a.name + ' on the slide'); parts.slice(i + 1).forEach(b => { if (on(a, b)) found.push(a.name + ' on ' + b.name); }); });
      return { found, names: parts.map(p => p.name), tray: !!document.querySelector('.editor.is-tray .editor-tray') }; })()`);
    if (await startEditor(683, 384, false, deckFile, 'e246-list')) {
      await dropPictures(await pictures(3));
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 3 && !!document.querySelector('.editor-drop-choice') && !document.querySelector('.editor-drop-choice button:disabled')`, 12000); await sleep(800);
      const seen = await floatingNow();
      check(seen.tray && !seen.found.length && seen.names.some(name => /drop-choice/.test(name)) && seen.names.includes('bar'), 'editor246: at 683x384 floating parts lie over the slide or each other ' + JSON.stringify(seen));
      const hit = await evaluate(`(b => { const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!at && !!at.closest('[data-place="slide"]'); })(document.querySelector('.editor-drop-choice [data-place="slide"]'))`);
      check(hit, 'editor246: at 683x384 a click on New slide does not reach it');
    } else problems.push('editor246: the editor did not open at 683x384');
    if (await startEditor(683, 384, false, deckFile, 'e246-free')) {
      await selectBox('Card'); await copyRight('Card', 70);
      const fill = await floatingNow();
      check(fill.tray && !fill.found.length && fill.names.some(name => /dup-fill/.test(name)), 'editor246: at 683x384 the Ctrl+D fill chip lies over the slide ' + JSON.stringify(fill));
    } else problems.push('editor246: the editor did not open at 683x384 on the free slide');
    // 5. F2 (final review): at 683x384 with the AI panel open the tray is narrow: a message stays inside it (from 6 px in) and the quick bar keeps its room
    //    (round 247 E2: the message is one line, cut with "…", no longer capped at 45 % of the row, where even a short tip wrapped to three lines and hung under the row)
    if (await startEditor(683, 384, false, deckFile, 'e246-list')) {
      const opened = await evaluate(`(async () => { for (const m of document.querySelectorAll('.editor-menubar [data-menu-id]')) { m.click(); await new Promise(r => setTimeout(r, 250)); const c = document.querySelector('[data-command="ai-assistant"]'); if (c) { c.click(); return true; } } return false; })()`); await sleep(1200);
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(500);
      // (round 287: no tip shows while the AI assistant is open, so the message in the tray is Undo's: Esc leaves the typing, Ctrl+D a copy, Ctrl+Z its message, the quick bar stays)
      await keyDown('Escape', 'Escape', 27); await sleep(400); await keyDown('d', 'KeyD', 68, 2); await sleep(600); await keyDown('z', 'KeyZ', 90, 2); await sleep(900);
      const narrow = await evaluate(`(() => { const box = e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, w: r.width, t: r.top, b: r.bottom, h: r.height }; };
        return { assistant: !!document.querySelector('.editor.has-assistant'), tray: box(document.querySelector('.editor-tray')), toast: box(document.querySelector('#deck > .toast.in-tray:not(.is-waiting, .is-leaving)')), bar: box(document.querySelector('.editor-tray .editor-quickbar:not([hidden])')) }; })()`);
      const t = narrow.tray, m = narrow.toast;
      check(opened && narrow.assistant && t && t.w < 400 && m && m.l >= t.l + 5.5 && m.r <= t.r - 5.5 && m.h <= 36 && m.t >= t.t && m.b <= t.b && narrow.bar && narrow.bar.w >= 40 && narrow.bar.r <= m.l + 0.5,
        'editor246: at 683x384 with the AI panel open the message leaves the tray or takes the quick bar\'s room ' + JSON.stringify(narrow));
    } else problems.push('editor246: the editor did not open at 683x384 for the AI panel');
    if (await startEditor(1366, 768, false, deckFile, 'e246-list')) {
      await dropPictures(await pictures(3));
      await waitFor(`!!document.querySelector('.editor-drop-choice') && !document.querySelector('.editor-drop-choice button:disabled')`, 12000); await sleep(800);
      const wide = await evaluate(`({ tray: !!document.querySelector('.editor-tray'), bar: (b => b && getComputedStyle(b).position)(document.querySelector('.editor-quickbar:not([hidden])')), chooser: (c => c && getComputedStyle(c).position)(document.querySelector('.editor-drop-choice')) })`);
      check(!wide.tray && wide.bar === 'fixed' && wide.chooser === 'absolute', 'editor246: at 1366x768 the floating parts changed places ' + JSON.stringify(wide));
    } else problems.push('editor246: the editor did not open at 1366x768');
}

/** The part editor247. */
export async function editor247(ctx) {
  const { page, folder, call, evaluate, waitFor, problems, press, middle, mouse, click, drag, check, startEditor } = ctx;
    // ---- Round 247 editor: a tray that adapts instead of clipping (icon chips, one-line messages, a second line only when needed, laid out again when its width changes),
    // one undo model (the Form view as slide texts; the caret back where the undone typing began), the grip and turn dot of a small box, the ghost's words, the bar after a new selection
    const deckFile = join(folder, 'editor247.html');
    const slidesHtml = '<section class="scene" data-name="e247-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li></ul></div></section>' +
      '<section class="scene" data-name="e247-edges" data-title="Edges"><p class="text-box is-free" style="--x: 600px; --y: 780px; --w: 400px; --h: 120px">Bottom edge</p><p class="text-box is-free" style="--x: 1300px; --y: 780px; --w: 300px; --h: 120px">Corner</p><p class="text-box is-free" style="--x: 100px; --y: 100px; --w: 300px; --h: 100px">Short at the top</p></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
    const typeText = async text => { for (const letter of text) { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: letter, text: letter }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: letter }); await sleep(60); } };
    const clickAt = async (x, y) => { await mouse('mouseMoved', x, y, { button: 'none' }); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); await sleep(400); };
    const dropPictures = count => evaluate(`(async () => { const dt = new DataTransfer(); for (let i = 0; i < ${count}; i++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 47 + ' 60% 50%)'; x.fillRect(0, 0, 400, 300); dt.items.add(new File([await new Promise(done => c.toBlob(done))], 'photo-' + (i + 1) + '.png', { type: 'image/png' })); }
      const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
    // the tray's parts: every chooser button reachable by a click and inside the row, its name kept; the message one line, inside the row, over no control and not on the slide
    const trayNow = () => evaluate(`(() => { const R = e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, h: r.height }; };
      const tray = R(document.querySelector('.editor-tray')), slide = R(document.querySelector('.editor-stage-box')), toast = R(document.querySelector('#deck > .toast.in-tray:not(.is-waiting, .is-leaving)'));
      const on = (a, b) => a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1, inside = a => a.l >= tray.l - 0.5 && a.r <= tray.r + 0.5 && a.t >= tray.t - 0.5 && a.b <= tray.b + 0.5;
      const buttons = [...document.querySelectorAll('.editor-drop-choice button')].map(b => { const r = R(b), at = r && document.elementFromPoint((r.l + r.r) / 2, (r.t + r.b) / 2); return { name: (b.getAttribute('aria-label') || b.textContent).trim(), tip: b.title, hit: !!at && b.contains(at), inside: !!r && inside(r), onToast: !!r && !!toast && on(r, toast) }; });
      const bar = R(document.querySelector('.editor-tray .editor-quickbar:not([hidden])'));
      return { tray, buttons, tight: !!document.querySelector('.editor-tray.is-tight'), two: !!document.querySelector('.editor-tray.is-two-rows'), toast, toastInside: !!toast && inside(toast), toastOnSlide: !!toast && !!slide && on(toast, slide), toastOnBar: !!toast && !!bar && on(toast, bar), toastTip: (t => t && t.title)(document.querySelector('#deck > .toast.in-tray')) }; })()`);
    const trayFine = seen => seen.tray && seen.buttons.length === 4 && seen.buttons.every(b => b.hit && b.inside && !b.onToast) && seen.buttons.slice(0, 3).every(b => b.name && b.tip === b.name) &&
      (!seen.toast || (seen.toastInside && !seen.toastOnSlide && !seen.toastOnBar && seen.toast.h <= 36 && !!seen.toastTip));
    // 1. E1 + E2: at 683x384 with the AI panel open, three photos dropped: the chooser shrinks to icon buttons (names kept), nothing cut off, the message on one line in the row
    if (await startEditor(683, 384, false, deckFile, 'e247-list')) {
      const opened = await evaluate(`(async () => { for (const m of document.querySelectorAll('.editor-menubar [data-menu-id]')) { m.click(); await new Promise(r => setTimeout(r, 250)); const c = document.querySelector('[data-command="ai-assistant"]'); if (c) { c.click(); return true; } } return false; })()`); await sleep(1200);
      await dropPictures(3);
      await waitFor(`!!document.querySelector('.editor-drop-choice') && !document.querySelector('.editor-drop-choice button:disabled')`, 12000); await sleep(1000);
      const narrow = await trayNow();
      check(opened && narrow.tight && trayFine(narrow) && narrow.buttons.map(b => b.name).slice(0, 3).join('|') === 'On this slide|New slide|One slide per photo', 'editor247: at 683x384 with the AI panel the photo chooser is cut off or loses its names ' + JSON.stringify(narrow));
      // 2. E3: the AI panel closes: the row is laid out again for its new width (the message never stays over the widened chooser)
      await evaluate(`document.querySelector('.editor-assistant [data-ai="close"], .editor-assistant .ai-close, .editor-assistant button[aria-label^="Close"]')?.click(); 1`); await sleep(300);
      if (await evaluate(`!!document.querySelector('.editor-assistant:not([hidden])')`)) { await press('Escape'); await sleep(300); }
      await sleep(900);
      const wide = await trayNow();
      check(!await evaluate(`!!document.querySelector('.editor-assistant:not([hidden])')`) && wide.tray && wide.tray.r - wide.tray.l > narrow.tray.r - narrow.tray.l + 100 && trayFine(wide), 'editor247: after the AI panel closed the tray was not laid out again ' + JSON.stringify(wide));
      await waitFor(`!document.querySelector('#deck > .toast.in-tray')`, 12000); await sleep(600);
      const calm = await trayNow();
      check(!calm.tight && calm.buttons.length === 4 && calm.buttons.every(b => b.hit), 'editor247: with room again the chooser does not show its words ' + JSON.stringify(calm));
    } else problems.push('editor247: the editor did not open at 683x384');
    // 3. E2: a picture's tip at 683x384 (no panel) is one line inside the row
    if (await startEditor(683, 384, false, deckFile, 'e247-list')) {
      await dropPictures(1);
      await waitFor(`!!document.querySelector('#deck > .toast.in-tray')`, 8000); await sleep(600);
      const tip = await trayNow();
      check(tip.toast && tip.toastInside && !tip.toastOnSlide && !tip.toastOnBar && tip.toast.h <= 36, 'editor247: a tip in the tray is not one line inside it ' + JSON.stringify(tip));
    } else problems.push('editor247: the editor did not open at 683x384 for a tip');
    // 4. E4: the Form view: typing is one undo step that Ctrl+Z takes back whole (the slide too), the caret where the typing began; after Tab, Ctrl+Z still undoes (never redoes)
    const field = `[...document.querySelectorAll('.editor-form-card.is-current .editor-form-input')].find(e => /^Second point/.test(e.textContent))`;
    const formNow = () => evaluate(`(f => ({ field: f && f.textContent, slide: [...document.querySelectorAll('.editor-canvas li')].map(e => e.textContent).join('|'), focus: !!f && document.activeElement === f, caret: (s => s.rangeCount && f && f.contains(s.anchorNode) ? (r => { const b = document.createRange(); b.selectNodeContents(f); b.setEnd(r.startContainer, r.startOffset); return b.toString().length; })(s.getRangeAt(0)) : -1)(getSelection()) }))(${field})`);
    if (await startEditor(1366, 768, false, deckFile, 'e247-list')) {
      await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`); await sleep(1000);
      await click(field); await sleep(200);
      await evaluate(`(e => { const r = document.createRange(); r.selectNodeContents(e); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); })(${field}); 1`);
      await typeText(' hello'); await sleep(400);
      await keyDown('z', 'KeyZ', 90, 2); await sleep(800);
      const back = await formNow();
      check(back.field === 'Second point' && back.slide === 'First point|Second point' && back.focus && back.caret === 12, 'editor247: Ctrl+Z in the Form view did not take the typing back whole, with the caret where it began ' + JSON.stringify(back));
      await keyDown('y', 'KeyY', 89, 2); await sleep(800);
      const again = await formNow();
      check(again.field === 'Second point hello' && again.slide === 'First point|Second point hello', 'editor247: Ctrl+Y in the Form view did not bring the typing back ' + JSON.stringify(again));
      await keyDown('Tab', 'Tab', 9); await sleep(300);
      await keyDown('z', 'KeyZ', 90, 2); await sleep(800);
      const tabbed = await formNow();
      check(tabbed.slide === 'First point|Second point' && tabbed.field === 'Second point', 'editor247: after Tab, Ctrl+Z in the Form view did not undo the typing ' + JSON.stringify(tabbed));
    } else problems.push('editor247: the editor did not open for the Form view');
    // 5. E9: Ctrl+Z on the slide puts the caret where the typing began (letter 5), not after the undone letters
    if (await startEditor(1366, 768, false, deckFile, 'e247-list')) {
      const li = `document.querySelectorAll('.editor-canvas li')[1]`;
      await click(li); await click(li); await sleep(300);
      await evaluate(`(e => { const t = e.firstChild.nodeType === 3 ? e.firstChild : e.querySelector('*').firstChild, r = document.createRange(); r.setStart(t, 6); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); })(${li}); 1`);
      await typeText('xyz'); await sleep(300);
      await keyDown('z', 'KeyZ', 90, 2); await sleep(700);
      const caret = await evaluate(`(e => ({ text: e.textContent, caret: (s => s.rangeCount && e.contains(s.anchorNode) ? (r => { const b = document.createRange(); b.selectNodeContents(e); b.setEnd(r.startContainer, r.startOffset); return b.toString().length; })(s.getRangeAt(0)) : -1)(getSelection()) }))(document.querySelectorAll('.editor-canvas li')[1])`);
      check(caret.text === 'Second point' && caret.caret === 6, 'editor247: after Ctrl+Z the caret is not where the typing began ' + JSON.stringify(caret));
    } else problems.push('editor247: the editor did not open for the slide text');
    // 6. E5 + E6 + E7 at 683x384: the move grip and the turn dot touch no handle (a box at the slide's foot, one in its corner, a short one at the top); a Ctrl+drag from the middle of a
    // box small on screen copies it (no resize); the small ghost shows no words
    if (await startEditor(683, 384, false, deckFile, 'e247-edges')) {
      const box = text => `[...document.querySelectorAll('.editor-canvas .text-box.is-free')].find(e => e.textContent === ${JSON.stringify(text)})`;
      const parts = () => evaluate(`(() => { const all = [...document.querySelectorAll('.editor-selection > *')].filter(x => x.getClientRects().length && getComputedStyle(x).display !== 'none').map(x => { const r = x.getBoundingClientRect(); return { kind: x.classList.contains('editor-rotate') ? 'rotate' : x.classList.contains('editor-move') ? 'grip' : x.dataset.dir, l: r.left, t: r.top, r: r.right, b: r.bottom }; });
        const touch = (a, b) => a.l < b.r + 2 && a.r > b.l - 2 && a.t < b.b + 2 && a.b > b.t - 2, grip = all.find(p => p.kind === 'grip'), dot = all.find(p => p.kind === 'rotate'), handles = all.filter(p => p !== grip && p !== dot);
        return { grip: !!grip, dot: !!dot, gripOn: grip ? handles.concat(dot ? [dot] : []).filter(h => touch(grip, h)).map(h => h.kind) : [], dotOn: dot ? handles.filter(h => touch(dot, h)).map(h => h.kind) : [] }; })()`);
      for (const text of ['Bottom edge', 'Corner', 'Short at the top']) {
        const at = await middle(box(text)); await clickAt(at[0], at[1]); await evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`); await sleep(300);
        const seen = await parts();
        check(seen.grip && seen.dot && !seen.gripOn.length && !seen.dotOn.length, 'editor247: at 683x384 the grip or the turn dot of "' + text + '" touches ' + JSON.stringify(seen));
      }
      const count = () => evaluate(`document.querySelectorAll('.editor-canvas .text-box.is-free').length`);
      const before = await count(), at = await middle(box('Corner'));
      await mouse('mouseMoved', at[0], at[1], { button: 'none', modifiers: 2 }); await mouse('mousePressed', at[0], at[1], { modifiers: 2 });
      for (let i = 1; i <= 15; i++) { await mouse('mouseMoved', at[0] - 80 * i / 15, at[1], { buttons: 1, modifiers: 2 }); await sleep(16); }
      await mouse('mouseReleased', at[0] - 80, at[1], { modifiers: 2 }); await sleep(800);
      const copied = await evaluate(`({ count: document.querySelectorAll('.editor-canvas .text-box.is-free').length, sizes: [...document.querySelectorAll('.editor-canvas .text-box.is-free')].filter(e => e.textContent === 'Corner').map(e => e.style.getPropertyValue('--w') + 'x' + e.style.getPropertyValue('--h')) })`);
      check(copied.count === before + 1 && copied.sizes.every(size => size === '300pxx120px'), 'editor247: a Ctrl+drag from the middle of a small box did not copy it ' + JSON.stringify({ before, copied }));
      const ghost = await evaluate(`(g => g && !g.hidden ? { w: g.offsetWidth, bare: g.classList.contains('is-bare'), words: getComputedStyle(g, '::after').display !== 'none' } : null)(document.querySelector('.editor-dup-ghost'))`);
      check(ghost && ghost.bare && !ghost.words, 'editor247: the small Ctrl+D ghost shows words its copy\'s handles cover ' + JSON.stringify(ghost));
    } else problems.push('editor247: the editor did not open on the edges slide');
    // 7. E8: at 1920x1080 a click on a title: the selection bar is fully shown at first (its labels readable), however far the click is from it
    if (await startEditor(1920, 1080, false)) {   // (the first slide: its title far from where the bar goes)
      await click(`document.querySelector('.editor-canvas section.scene h1, .editor-canvas section.scene h2')`); await sleep(300);
      await evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
      const shown = [];
      for (const wait of [300, 1200]) { await sleep(wait); shown.push(await evaluate(`(b => { if (!b) return null; let o = 1; for (let p = b; p; p = p.parentElement) o *= +getComputedStyle(p).opacity; return +o.toFixed(2); })(document.querySelector('.editor-quickbar:not([hidden])'))`)); }
      check(shown.every(value => value === 1), 'editor247: right after a new selection the bar is faded ' + JSON.stringify(shown));
    } else problems.push('editor247: the editor did not open at 1920x1080');
}

/** The part editor249. */
export async function editor249(ctx) {
  const { here, page, folder, call, evaluate, waitFor, problems, press, middle, click, emulateMedia, check, startEditor, rect } = ctx;
    // ---- Round 249 editor: the status bar at 683x384, the touch panel's tabs at 1180x820, Check again under the summary, no grey mark on years and codes, one tip at a time,
    // smart placement on Insert (the biggest free part, Make room as one undo step, the ghost from the menu), plain menu names, 24 px handle targets, one subheading style, Ctrl+B
    const deckFile = join(folder, 'editor249.html');
    const words = Array(6).fill('Words fill this slide from one edge to the other edge, line after line, so nothing new finds a free place on it.').join(' ');
    const slidesHtml = '<section class="scene" data-name="e249-text" data-title="Text"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul><p>A plain line of text</p></div></section>' +
      '<section class="scene" data-name="e249-packed" data-title="Packed"><div class="content" style="width: 1472px"><h2>Every part of this slide holds words</h2><p style="font-size: 52px; line-height: 1.25">' + words + '</p></div></section>' +
      '<section class="scene" data-name="e249-years" data-title="Years"><div class="content"><h2>Plain words here</h2><ul class="big-list"><li>2025</li><li>EN</li><li>CC</li><li>More plain words</li></ul></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
    const insertFromMenu = (sub, id) => evaluate(`(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); document.querySelector('.editor-menubar [data-menu-id="insert"]').click(); await wait(300);
      const head = [...document.querySelectorAll('.menu-sub-head')].find(b => b.textContent.includes(${JSON.stringify(sub)})); if (head) { head.click(); await wait(300); }
      const row = document.querySelector('[data-command="${id}"]'); if (!row) return null; const rows = [...row.parentElement.querySelectorAll('[data-command]')].map(b => ({ label: b.querySelector('.menu-label').textContent.trim(), title: b.title }));
      window.__ghosts = 0; new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('editor-insert-ghost')) window.__ghosts++; }))).observe(document.body, { childList: true, subtree: true });
      row.click(); return rows; })()`);
    // the newest shape's box on the slide (slide pixels) and how much of the slide's words it covers
    const shapeNow = () => evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene'), el = [...s.querySelectorAll('.shape.is-free')].pop(), content = s.querySelector(':scope > .content'); if (!el) return { none: true, content: content.getAttribute('style') };
      const r = el.getBoundingClientRect(), sc = s.getBoundingClientRect(), k = sc.width / s.offsetWidth; let area = 0; const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT), range = document.createRange();
      for (let n = walker.nextNode(); n; n = walker.nextNode()) { if (!n.textContent.trim()) continue; range.selectNodeContents(n); for (const b of range.getClientRects()) area += Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)) * Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top)); }
      return { area: Math.round(area / k / k), x: Math.round((r.left - sc.left) / k), y: Math.round((r.top - sc.top) / k), r: Math.round((r.right - sc.left) / k), b: Math.round((r.bottom - sc.top) / k), w: s.offsetWidth, h: s.offsetHeight, chip: !!document.querySelector('.editor-room-chip .editor-room-make'),
        tips: [...document.querySelectorAll('#deck > .toast:not(.is-leaving)')].length, content: content.getAttribute('style'), shapes: s.querySelectorAll('.shape.is-free').length, ghosts: window.__ghosts || 0 }; })()`);
    // 1. E1: at 683x384 with a change not saved, the status bar fits: its last button inside the window, the short words shown and the whole sentence in the tooltip
    if (await startEditor(683, 384, false, deckFile, 'e249-text')) {
      await evaluate(`document.querySelector('.editor-dock-head .editor-dock-more').click(); document.querySelector('.editor-menu:not([hidden]) [data-menu="duplicate-slide"]').click(); 1`); await sleep(900);   // (Duplicate: in the slide list's ⋯ since round 253)
      const bar = await evaluate(`(() => { const b = document.querySelector('.editor-statusbar'), s = b.querySelector('.editor-status'), shown = [...s.children].filter(c => c.getClientRects().length), last = [...b.querySelectorAll('button')].filter(x => x.getClientRects().length).pop();
        return { over: b.scrollWidth - b.clientWidth, lastRight: last && Math.round(last.getBoundingClientRect().right), width: innerWidth, shown: shown.map(c => c.textContent), title: s.title, unsaved: s.classList.contains('is-unsaved') }; })()`);
      check(bar.unsaved && bar.over <= 0 && bar.lastRight <= bar.width && bar.shown.join('|') === 'Not saved' && /^Not saved yet/.test(bar.title), 'editor249: at 683x384 the status bar runs off the window or does not say Not saved ' + JSON.stringify(bar));
      // 2. E5: + New slide with a list layout: the layout tip and the element's first-time tip never show together
      await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
      await evaluate(`(b => b && b.click())(document.querySelector('.editor-template-grid [data-action="add-template"][data-template="template-bullets"]')); 1`); await sleep(2500);
      const tips = await evaluate(`({ chip: !!document.querySelector('.editor-layout-chip'), toasts: [...document.querySelectorAll('#deck > .toast:not(.is-leaving)')].map(t => t.textContent) })`);
      check(tips.chip && tips.toasts.length === 0, 'editor249: after + New slide two tips show at once ' + JSON.stringify(tips));
    } else problems.push('editor249: the editor did not open at 683x384');
    // 3. E2: a tablet lying down (1180x820, touch): the seven panel tabs all lie inside the panel
    if (await startEditor(1180, 820, true, deckFile, 'e249-text')) {
      const tabs = await evaluate(`(() => { const box = document.querySelector('.editor-tabs').getBoundingClientRect(); return { right: Math.round(box.right), tabs: [...document.querySelectorAll('.editor-tabs button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().right)), head: document.querySelector('.editor-panel .editor-dock-head > b')?.textContent }; })()`);
      check(tabs.tabs.length === 7 && tabs.tabs.every(right => right <= tabs.right + 0.5) && !!tabs.head, 'editor249: at 1180x820 a panel tab lies off the panel ' + JSON.stringify(tabs));
    } else problems.push('editor249: the editor did not open at 1180x820 (touch)');
    // 4. E6 (the feature) + E7-E9: Insert › Shapes › Rectangle: plain names in the menu; on a slide with room it covers no words, inside the safe zone, and a ghost flew from the menu
    if (await startEditor(1366, 768, false, deckFile, 'e249-text')) {
      const rows = await insertFromMenu('Shapes', 'insert-rect'); await sleep(900);
      check(!!rows && rows.length >= 19 && rows.every(row => !/^Insert|\(shape\)/.test(row.label) && /^Insert/.test(row.title)) && rows[0].label === 'Rectangle', 'editor249: the Shapes menu rows are not plain names ' + JSON.stringify(rows));
      const placed = await shapeNow();
      check(!placed.none && placed.area === 0 && placed.x >= 38 && placed.y >= 38 && placed.r <= placed.w - 38 && placed.b <= placed.h - 38 && !placed.chip && placed.ghosts === 1, 'editor249: Insert › Rectangle on a slide with room lies over its words or off the safe zone, or no ghost ' + JSON.stringify(placed));
      const names = await evaluate(`(async () => { document.querySelector('.editor-menubar [data-menu-id="insert"]').click(); await new Promise(r => setTimeout(r, 300)); const label = id => document.querySelector('[data-command="' + id + '"] .menu-label')?.textContent.trim(); const out = { image: label('insert-image') }; document.querySelector('.editor-menubar [data-menu-id="insert"]').click();
        out.deck = document.querySelector('.editor-tabs [data-tab="deck"]').title; out.code = document.querySelector('.editor-tabs [data-tab="code"]').title; return out; })()`);
      check(names.image === 'Picture from this computer…' && /^All slides: /.test(names.deck) && /^Code: /.test(names.code), 'editor249: Insert › Picture, or a tab\'s tooltip does not start with its own name ' + JSON.stringify(names));
      // 5. E10: the resize handles and the turn dot of the selected shape take a press 10 px from their middle (a 24 px target)
      const hits = await evaluate(`[...document.querySelectorAll('.editor-selection .editor-handle, .editor-selection .editor-rotate, .editor-selection .editor-move')].filter(h => h.getClientRects().length && getComputedStyle(h).display !== 'none').map(h => { const r = h.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; const at = (dx, dy) => { const e = document.elementFromPoint(x + dx, y + dy); return !!e && (e === h || h.contains(e)); }; return { kind: h.dataset.dir || h.className, size: Math.round(r.width), ok: at(0, 0) && at(-10, 0) && at(10, 0) && at(0, -10) && at(0, 10) }; })`);
      check(hits.length >= 9 && hits.every(h => h.ok), 'editor249: a selection handle has no 24 px target ' + JSON.stringify(hits.filter(h => !h.ok)));
      // 6. E11: the Element tab's subheads have the section heads' plain type
      const heads = await evaluate(`(() => { const h4 = document.querySelector('.editor-panel-body h4'), h5 = document.querySelector('.editor-panel-body .editor-subhead'); return h4 && h5 ? { h4: getComputedStyle(h4).fontFamily, h5: getComputedStyle(h5).fontFamily, upper: getComputedStyle(h5).textTransform } : null; })()`);
      check(heads && heads.h4 === heads.h5 && heads.upper === 'none', 'editor249: the panel has two styles of subheading ' + JSON.stringify(heads));
    } else problems.push('editor249: the editor did not open on the text slide');
    // 7. E6: on a slide full of words the shape keeps its size in the middle with a Make room chip (no tip beside it); Make room is one undo step that clears the words
    if (await startEditor(1366, 768, false, deckFile, 'e249-packed')) {
      await insertFromMenu('Shapes', 'insert-rect'); await sleep(900);
      const crowded = await shapeNow();
      check(crowded.chip && crowded.area > 0 && crowded.tips === 0, 'editor249: a full slide offers no Make room, or a tip shows beside it ' + JSON.stringify(crowded));
      await evaluate(`document.querySelector('.editor-room-make')?.click(); 1`); await sleep(900);
      const roomy = await shapeNow();
      check(!roomy.none && roomy.area === 0 && /width: \d+px; justify-self: start/.test(roomy.content || '') && roomy.x > roomy.w / 2 && !roomy.chip, 'editor249: Make room did not put the words left and the shape right ' + JSON.stringify(roomy));
      await keyDown('z', 'KeyZ', 90, 2); await sleep(700);
      const back = await shapeNow();
      check(back.shapes === 1 && back.content === 'width: 1472px' && back.area > 0, 'editor249: one Ctrl+Z did not take Make room back whole ' + JSON.stringify(back));
    } else problems.push('editor249: the editor did not open on the packed slide');
    // 8. E6: with reduced motion no ghost flies
    await emulateMedia('', 'reduce');
    if (await startEditor(1366, 768, false, deckFile, 'e249-text')) {
      await insertFromMenu('Shapes', 'insert-circle'); await sleep(900);
      const calm = await shapeNow();
      check(!calm.none && calm.ghosts === 0, 'editor249: with reduced motion a ghost still flew ' + JSON.stringify(calm));
    } else problems.push('editor249: the editor did not open with reduced motion');
    await emulateMedia('', 'no-preference');
    // 9. E12 + E3: Format › Bold says Ctrl+B, and Ctrl+B on a selected (not typed in) text makes it bold; Check again sits right under the summary line
    if (await startEditor(1366, 768, false, deckFile, 'e249-text')) {
      const key = await evaluate(`(async () => { document.querySelector('.editor-menubar [data-menu-id="format"]').click(); await new Promise(r => setTimeout(r, 300)); const row = document.querySelector('[data-command="bold"]'); const text = row ? row.textContent : null; document.querySelector('.editor-menubar [data-menu-id="format"]').click(); return text; })()`);
      check(/Ctrl\+B/.test(key || ''), 'editor249: Format › Bold shows no Ctrl+B ' + JSON.stringify(key));
      await click(`document.querySelector('.editor-canvas section.scene .content > p')`); await sleep(300);
      await evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`); await sleep(200);
      const before = await evaluate(`document.querySelector('.editor-canvas section.scene .content > p').outerHTML`);
      await keyDown('b', 'KeyB', 66, 2); await sleep(600);
      const after = await evaluate(`document.querySelector('.editor-canvas section.scene .content > p').outerHTML`);
      check(after !== before && /<(b|strong)\b|font-weight/.test(after), 'editor249: Ctrl+B on a selected text did not make it bold ' + JSON.stringify({ before, after }));
      await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'deck')?.click(); 1`); await sleep(500);
      await evaluate(`document.querySelector('[data-action="check-deck"]')?.click(); 1`);
      if (await waitFor(`!!document.querySelector('.editor-check-summary')`, 30000)) {
        const order = await evaluate(`(s => ({ next: s.nextElementSibling && s.nextElementSibling.querySelector('[data-action="check-deck"]') ? 'again' : s.nextElementSibling && s.nextElementSibling.className, count: document.querySelectorAll('[data-action="check-deck"]').length }))(document.querySelector('.editor-check-summary'))`);
        check(order.next === 'again' && order.count === 1, 'editor249: Check again is not right under the summary line ' + JSON.stringify(order));
      } else problems.push('editor249: Check my slides gave no result');
    } else problems.push('editor249: the editor did not open for Bold and Check');
    // 10. E4: the canvas in Dutch greys a text not translated yet, never a year or a short code in capitals
    if (await startEditor(1366, 768, false, deckFile, 'e249-years')) {
      await evaluate(`document.querySelector('.editor-lang-button').click(); 1`); await sleep(300);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-action="pick-language"][data-value="nl"]')); 1`); await sleep(900);
      const marks = await evaluate(`[...document.querySelectorAll('.editor-canvas section.scene li, .editor-canvas section.scene h2')].map(e => e.textContent.trim() + ':' + e.classList.contains('is-untranslated'))`);
      check(marks.join('|') === 'Plain words here:true|2025:false|EN:false|CC:false|More plain words:true', 'editor249: the untranslated mark is on a year or a code, or missing on words ' + JSON.stringify(marks));
    } else problems.push('editor249: the editor did not open on the years slide');
}

/** The part editor250. */
export async function editor250(ctx) {
  const { here, page, folder, call, evaluate, problems, press, click, emulateScheme, check, startEditor, rect } = ctx;
    // ---- Round 250 editor: + New slide search (whole words, q&a, typos, new task words), a tip above the open timeline, Theme and colours… under the top bar, Insert › Chart
    // then Esc back to the slide, Replace all's undo names the slides, ↑ ↓ on one row, the tablet's chips in one row, the small window's tray row, the All slides timing group,
    // the ▾ beside Present, the grid's keys on request, no app keys behind a window, the Make room chip and command, and the notes under the slide (the feature)
    const deckFile = join(folder, 'editor250.html');
    const words = Array(6).fill('Words fill this slide from one edge to the other edge, line after line, so nothing new finds a free place on it.').join(' ');
    const slidesHtml = '<section class="scene" data-name="e250-a" data-title="Gamma A" data-estimate="5"><div class="content"><h2>Gamma one</h2><ul class="big-list"><li data-reveal-step="1">First click</li><li data-reveal-step="2">Second click</li><li data-reveal-step="3">Third click</li></ul></div>' +   // (round 251: "3: " makes a chip only on a slide with a click 3)
      '<aside class="speaker-notes"><p>Opening words for this slide.</p><p data-note-step="2">Said at the second click.</p></aside></section>' +
      '<section class="scene" data-name="e250-b" data-title="Gamma B"><div class="content"><h2>Gamma two</h2><p>Plain words</p></div></section>' +
      '<section class="scene" data-name="e250-c" data-title="Gamma C"><div class="content"><h2>Third slide</h2><p>Gamma three</p></div></section>' +
      '<section class="scene" data-name="e250-packed" data-title="Packed"><div class="content" style="width: 1472px"><h2>Every part of this slide holds words</h2><p style="font-size: 52px; line-height: 1.25">' + words + '</p></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
    const enter = async () => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(250); };
    const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
    if (await startEditor(1366, 768, false, deckFile, 'e250-a')) {
      // 1. E3: the + New slide search: a whole word before the start of a word, "q&a" one word, one typo forgiven, swot, risk and gantt find their layouts
      await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
      const firstFor = query => evaluate(`(async () => { const box = document.querySelector('.layout-finder input'); box.value = ${JSON.stringify('')}; box.dispatchEvent(new Event('input', { bubbles: true })); box.value = ${JSON.stringify(query)}; box.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 250));
        const shown = [...document.querySelectorAll('.editor-template-grid button[data-action="add-template"]:not([hidden])')].map(b => b.dataset.template); return { first: shown[0], count: shown.length, shown: shown.slice(0, 4) }; })()`);
      const found = {};
      for (const query of ['pros cons', 'q&a', 'chrat', 'timline', 'swot', 'risk', 'gantt']) found[query] = await firstFor(query);
      check(found['pros cons'].first === 'template-balance' && found['q&a'].first === 'template-question' && found.chrat.count > 0 && /chart/.test(found.chrat.first) && found.timline.count > 0 &&
        found.swot.first === 'template-matrix' && found.risk.first === 'template-matrix' && found.gantt.first === 'template-roadmap', 'editor250: the + New slide search puts the wrong layout first ' + JSON.stringify(found));
      for (let i = 0; i < 3 && await evaluate(`!document.querySelector('.editor-dialog').hidden`); i++) { await press('Escape'); await sleep(500); }   // (the first Esc empties the search)
      // 2. E6: Move up and Move down share a row of the slide actions
      await evaluate(`document.querySelector('.editor-dock-head .editor-dock-more').click(); 1`); await sleep(400);   // (round 253: the slide's actions are one ⋯ menu)
      const row = await evaluate(`[...document.querySelectorAll('.editor-menu:not([hidden]) [data-menu]')].map(b => b.dataset.menu)`);
      check(row.indexOf('slide-down') === row.indexOf('slide-up') + 1 && row.includes('slide-up'), 'editor250: Move up and Move down are not next to each other in the slide\'s menu ' + JSON.stringify(row));
      await press('Escape'); await sleep(300);
      // 3. E10: ▾ beside Present from this slide: a menu of the narrated play and the room's tools, Enter runs a row
      await click(`document.querySelector('.editor-present-more')`); await sleep(400);
      const menu = await evaluate(`({ role: document.querySelector('.editor-present-menu')?.getAttribute('role'), rows: [...document.querySelectorAll('.editor-present-menu [data-command]')].map(b => b.dataset.command), focus: document.activeElement.dataset.command, expanded: document.querySelector('.editor-present-more').getAttribute('aria-expanded') })`);
      check(menu.role === 'menu' && menu.rows.join(' ') === 'ready play rehearse play-narrated connect tech-check operator-window obs-window overlay-window' && menu.focus === 'ready' && menu.expanded === 'true', 'editor250: the ▾ beside Present has not the presenting rows ' + JSON.stringify(menu));
      await press('Escape'); await sleep(400);
      // 4. E1: a first-use tip stands above the open Animations timeline
      await evaluate(`document.querySelector('.editor [data-action="view-timeline"]')?.click(); 1`); await sleep(700);
      await click(`document.querySelector('.editor-canvas section.scene .content > h2')`); await sleep(900);
      // (round 287: with the Element tab in view the tip is that tab's first line, never a toast; either way it is seen whole and lies over no part of the timeline)
      const tip = await evaluate(`(t => { const line = document.querySelector('.editor-timeline').getBoundingClientRect(), p = document.querySelector('.editor-panel-body .editor-tip-line'), pr = p && p.getClientRects().length ? p.getBoundingClientRect() : null;
        const over = r => !!r && r.left < line.right - 1 && r.right > line.left + 1 && r.top < line.bottom - 1 && r.bottom > line.top + 1;
        return { open: document.querySelector('.editor').classList.contains('timeline-open'), tip: t && t.textContent.slice(0, 30), bottom: t && Math.round(t.getBoundingClientRect().bottom), top: Math.round(line.top),
          line: pr && p.textContent.slice(0, 30), lineOver: over(pr), lineSeen: !!pr && (at => !!at && p.contains(at))(document.elementFromPoint(pr.left + pr.width / 2, pr.top + pr.height / 2)) }; })([...document.querySelectorAll('#deck > .toast:not(.is-leaving)')].pop())`);
      check(tip.open && (!!tip.tip || !!tip.line) && (!tip.tip || tip.bottom <= tip.top) && (!tip.line || (tip.lineSeen && !tip.lineOver)), 'editor250: a tip lies over the open Animations timeline ' + JSON.stringify(tip));
      await evaluate(`document.querySelector('.editor [data-action="view-timeline"]')?.click(); 1`); await sleep(500);
    } else problems.push('editor250: the editor did not open at 1366x768');
    // 5. E2: Theme and colours… opens under the editor's top bar, named for what it is, with Customise open and no other pages; Settings is itself again afterwards
    if (await startEditor(1366, 768, false, deckFile, 'e250-a')) {
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="format"]').click(); 1`); await sleep(300);
      await evaluate(`document.querySelector('[data-command="theme-colours"]')?.click(); 1`); await sleep(900);
      const sheet = await evaluate(`({ top: Math.round(document.querySelector('.settings-panel.is-side-sheet .settings-card')?.getBoundingClientRect().top ?? -1), bar: Math.round(document.querySelector('.editor-bar').getBoundingClientRect().bottom), title: document.getElementById('settingsTitle').textContent,
        fold: document.getElementById('themeFold').open, nav: document.querySelector('.settings-nav').getClientRects().length, chips: document.querySelector('.settings-now').getClientRects().length })`);
      check(sheet.top >= sheet.bar && sheet.title === 'Theme and colours' && sheet.fold && !sheet.nav && !sheet.chips, 'editor250: Theme and colours… covers the top bar, or shows the whole of Settings ' + JSON.stringify(sheet));
      await press('Escape'); await sleep(500);
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="file"]').click(); 1`); await sleep(300);
      await evaluate(`document.querySelector('[data-command="settings"]')?.click(); 1`); await sleep(800);
      const again = await evaluate(`({ side: document.querySelector('.settings-panel').classList.contains('is-side-sheet'), title: document.getElementById('settingsTitle').textContent })`);
      check(!again.side && again.title === 'Settings', 'editor250: Settings after Theme and colours… is still the side sheet ' + JSON.stringify(again));
      await press('Escape'); await sleep(400);
      // 6. E4 + E11: Insert › Chart opens its grid (the keys folded away); Esc goes back to the slide, the new chart still selected
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="insert"]').click(); 1`); await sleep(300);
      await evaluate(`document.querySelector('[data-command="insert-chart"]').click(); 1`); await sleep(1500);
      const grid = await evaluate(`({ open: !!document.querySelector('.editor-dialog:not([hidden]) .data-grid'), keys: (d => d && { open: d.open, words: d.closest('.grid-part').querySelector(':scope > .editor-note').textContent.split(/\\s+/).length })(document.querySelector('.grid-keys')) })`);
      check(grid.open && grid.keys && !grid.keys.open && grid.keys.words < 35, 'editor250: the grid window shows the whole key list above the grid ' + JSON.stringify(grid));
      await press('Escape'); await sleep(900);
      const back = await evaluate(`({ dialog: !document.querySelector('.editor-dialog').hidden, focus: document.activeElement.className, chart: !!document.querySelector('.editor-canvas .is-editor-selected')?.closest('.chart, .chart-wrap, [data-chart]') || !!document.querySelector('.editor-canvas .is-editor-selected .chart') || /chart/.test(document.querySelector('.editor-canvas .is-editor-selected')?.className || '') })`);
      check(!back.dialog && /editor-canvas/.test(back.focus) && back.chart, 'editor250: after Insert › Chart and Esc the keyboard is not on the slide with the chart selected ' + JSON.stringify(back));
      // 7. F3: with a window open, Ctrl+M and Ctrl+B do nothing behind it
      await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1000);
      const before = await steps(), slides = await evaluate(`document.querySelectorAll('.editor-slide-list > li').length`);
      await keyDown('m', 'KeyM', 77, 2); await keyDown('b', 'KeyB', 66, 2); await sleep(400);
      const behind = { steps: await steps(), slides: await evaluate(`document.querySelectorAll('.editor-slide-list > li').length`), open: await evaluate(`!document.querySelector('.editor-dialog').hidden`) };
      check(behind.steps === before && behind.slides === slides && behind.open, 'editor250: Ctrl+M or Ctrl+B acted behind the open window ' + JSON.stringify({ before, slides, behind }));
      await press('Escape'); await sleep(400);
      // 8. E5: Replace all on several slides; Ctrl+Z says "(4 slides)", not the selected slide
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="edit"]').click(); 1`); await sleep(300);
      await evaluate(`document.querySelector('[data-command="find-replace"]').click(); 1`); await sleep(500);
      await evaluate(`(f => { f.value = 'Gamma'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('[data-find-field="find"]')); (f => { f.value = 'Delta'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('[data-find-field="replace"]')); 1`); await sleep(500);
      await evaluate(`document.querySelector('[data-find="replace-all"]').click(); 1`); await sleep(700);
      await evaluate(`document.activeElement.blur(); 1`); await keyDown('z', 'KeyZ', 90, 2); await sleep(500);
      const undone = await evaluate(`[...document.querySelectorAll('#deck > .toast')].map(t => t.textContent).join(' | ')`);
      check(/Replace text, [2-9] slides/.test(undone), 'editor250: the undo of Replace all does not say on how many slides ' + JSON.stringify(undone));
    } else problems.push('editor250: the editor did not open for Theme and colours');
    // 9. F1 + Make room as a command: Insert › Rectangle on a full slide offers Make room; another selection takes the chip away (no timer); Arrange › Make room still does it
    if (await startEditor(1366, 768, false, deckFile, 'e250-packed')) {
      await evaluate(`(async () => { document.querySelector('.editor-menubar [data-menu-id="insert"]').click(); await new Promise(r => setTimeout(r, 300)); const head = [...document.querySelectorAll('.menu-sub-head')].find(b => b.textContent.includes('Shapes')); if (head) { head.click(); await new Promise(r => setTimeout(r, 300)); } document.querySelector('[data-command="insert-rect"]').click(); })()`); await sleep(1200);
      const chip = await evaluate(`!!document.querySelector('.editor-room-chip .editor-room-make')`);
      await click(`document.querySelector('.editor-canvas section.scene .content > h2')`); await sleep(800);
      const gone = await evaluate(`!document.querySelector('.editor-room-chip')`);
      await evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
      await click(`document.querySelector('.editor-canvas section.scene .shape.is-free')`); await sleep(500);
      const row = await evaluate(`(async () => { document.querySelector('.editor-menubar [data-menu-id="arrange"]').click(); await new Promise(r => setTimeout(r, 300)); const r = document.querySelector('[data-command="make-room"]'); const out = r && { disabled: r.getAttribute('aria-disabled'), label: r.textContent.trim() }; if (r && !out.disabled) r.click(); return out; })()`); await sleep(900);
      const made = await evaluate(`document.querySelector('.editor-canvas section.scene > .content').getAttribute('style')`);
      check(chip && gone && row && !row.disabled && /justify-self: start/.test(made || ''), 'editor250: the Make room chip stays after another selection, or Arrange › Make room does not make room ' + JSON.stringify({ chip, gone, row, made }));
    } else problems.push('editor250: the editor did not open on the packed slide');
    // 10. E9: All slides › Timing holds the two times together; Footer and numbers is a group of its own
    if (await startEditor(1366, 768, false, deckFile, 'e250-a')) {
      await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'deck').click(); 1`); await sleep(600);
      const groups = await evaluate(`(() => { const heads = [...document.querySelectorAll('.editor-panel-body h4')]; const timing = heads.find(h => h.textContent.trim() === 'Timing'), footer = heads.find(h => h.textContent.trim() === 'Footer and numbers');
        const between = (a, b) => { const out = []; for (let n = a.nextElementSibling; n && n !== b; n = n.nextElementSibling) out.push(n.querySelector('[data-deck-field]')?.dataset.deckField || ''); return out; };
        const section = h => h.closest('section, .editor-section') || h.parentElement; const fields = s => [...s.querySelectorAll('[data-deck-field]')].map(f => f.dataset.deckField);
        return timing && footer ? { timing: fields(section(timing)), footer: fields(section(footer)) } : { heads: heads.map(h => h.textContent.trim()) }; })()`);
      check(groups.timing && groups.timing.includes('stagger') && groups.timing.includes('enterDelay') && !groups.timing.includes('footer') && groups.footer.includes('footer') && groups.footer.includes('progressLine') && !groups.footer.includes('stagger'), 'editor250: All slides does not group the timing apart from the footer ' + JSON.stringify(groups));
      // 11. The feature: Ctrl+Alt+N opens the notes under the slide; "2:" makes a chip; ▶ Play lights it at click 2; one Ctrl+Z per pause; F6 reaches them; it is kept
      await keyDown('n', 'KeyN', 78, 3); await sleep(600);
      const pane = await evaluate(`(p => ({ shown: p.getClientRects().length > 0, lines: [...p.querySelectorAll('.notes-line')].map(l => l.dataset.step + '|' + l.querySelector('.notes-text').textContent), chip: p.querySelector('.notes-line[data-step="2"] .notes-chip')?.textContent, time: p.querySelector('.notes-pane-time').textContent, long: p.querySelector('.notes-pane-time').classList.contains('is-long'),
        focus: document.activeElement.classList.contains('notes-text'), above: Math.round(document.querySelector('.editor-canvas-scroll').getBoundingClientRect().bottom) <= Math.round(p.getBoundingClientRect().top) + 1, label: p.querySelector('.notes-text')?.getAttribute('aria-label') }))(document.querySelector('.editor-notes-pane'))`);
      check(pane.shown && pane.lines.join('/') === '0|Opening words for this slide./2|Said at the second click.' && pane.chip === 'At click 2' && /^≈ 0:05 to say · planned 0:05$/.test(pane.time) && pane.focus && pane.above && /^Speaker notes, line 1/.test(pane.label || ''),
        'editor250: Ctrl+Alt+N did not open the notes under the slide with their lines and chip ' + JSON.stringify(pane));
      const start = await steps();
      await call('Input.insertText', { text: ' Then more' }); await sleep(200); await enter(); await call('Input.insertText', { text: '3:' }); await sleep(200); await call('Input.insertText', { text: ' At three, and many more words to say here so the time grows past the plan.' }); await sleep(1600);
      const typed = await evaluate(`({ lines: [...document.querySelectorAll('.editor-notes-pane .notes-line')].map(l => l.dataset.step + '|' + l.querySelector('.notes-text').textContent), long: document.querySelector('.notes-pane-time').classList.contains('is-long'), notes: [...document.querySelectorAll('.editor-canvas section.scene > .speaker-notes p')].map(p => (p.dataset.noteStep || '') + '|' + p.textContent) })`);
      check(typed.lines[1] && typed.lines[1].startsWith('3|At three') && typed.notes.some(n => n.startsWith('3|At three')) && typed.long, 'editor250: typing "3:" in the notes made no chip, or the slide does not have the line, or the time is not amber ' + JSON.stringify(typed));
      await keyDown('Backspace', 'Backspace', 8); await sleep(1300, true);   // (fixed: round 270: past the typing pause, so the first Backspace is written and the row is not redrawn under the next key)
      await evaluate(`(t => { t.focus(); const r = document.createRange(); r.setStart(t.firstChild, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })(document.querySelectorAll('.editor-notes-pane .notes-text')[1]); 1`);
      await keyDown('Backspace', 'Backspace', 8); await sleep(1600);
      const unchipped = await evaluate(`[...document.querySelectorAll('.editor-notes-pane .notes-line')].map(l => l.dataset.step)`);
      check(unchipped[1] === '0', 'editor250: Backspace at the start of a line did not take its chip away ' + JSON.stringify(unchipped));
      const beforeUndo = await steps();
      await keyDown('z', 'KeyZ', 90, 2); await sleep(700);
      const afterUndo = { steps: await steps(), lines: await evaluate(`[...document.querySelectorAll('.editor-notes-pane .notes-line')].map(l => l.dataset.step)`) };
      check(afterUndo.steps === beforeUndo - 1 && afterUndo.steps >= start && afterUndo.lines[1] === '3', 'editor250: one Ctrl+Z in the notes did not take back the last pause of typing ' + JSON.stringify({ start, afterUndo }));
      await keyDown('F6', 'F6', 117); await sleep(400);
      const f6 = await evaluate(`document.activeElement.closest('.editor-slides') ? 'list' : document.activeElement.closest('.editor-notes-pane') ? 'notes' : document.activeElement.className`);
      await keyDown('F6', 'F6', 117, 8); await sleep(400);
      const f6back = await evaluate(`document.activeElement.closest('.editor-notes-pane') ? 'notes' : document.activeElement.className`);
      check(f6 === 'list' && f6back === 'notes', 'editor250: F6 does not go from the notes to the slide list and Shift+F6 back ' + JSON.stringify({ f6, f6back }));
      await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'animations').click(); 1`); await sleep(500);
      await evaluate(`document.querySelector('[data-action="play-slide"]').click(); 1`); await sleep(900);
      for (let i = 0; i < 2; i++) { await evaluate(`document.querySelector('[data-action="play-click"]')?.click(); 1`); await sleep(500); }
      const lit = await evaluate(`[...document.querySelectorAll('.editor-notes-pane .notes-line.is-now')].map(l => l.dataset.step)`);
      check(lit.length === 1 && lit[0] === '2', 'editor250: ▶ Play at click 2 does not light the line of click 2 ' + JSON.stringify(lit));
      const kept = await evaluate(`localStorage.getItem('presentation-editor.notes-pane')`);
      check(/"open":true/.test(kept || ''), 'editor250: the notes under the slide are not kept open in this browser ' + JSON.stringify(kept));
      // the lines speak the slides' language and are plain text where the browser has it; the resize edge keeps a focus ring in forced colours
      const lines = await evaluate(`(t => ({ lang: t.lang, slides: document.querySelector('.editor-canvas section.scene')?.closest('[lang]')?.lang || document.documentElement.lang, editable: t.getAttribute('contenteditable') }))(document.querySelector('.editor-notes-pane .notes-text'))`);
      check(lines.lang && lines.lang === lines.slides && lines.editable === 'plaintext-only', 'editor250: the notes lines do not carry the slides\' language, or are not plain text in Chrome ' + JSON.stringify(lines));
      await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] }); await sleep(300);
      await evaluate(`document.querySelector('.notes-pane-resize').focus({ focusVisible: true }); 1`);
      const edge = await evaluate(`(e => ({ focused: document.activeElement === e, style: getComputedStyle(e).outlineStyle, width: parseFloat(getComputedStyle(e).outlineWidth), color: getComputedStyle(e).outlineColor }))(document.querySelector('.notes-pane-resize'))`);
      check(edge.focused && edge.style === 'solid' && edge.width >= 2 && !/rgba\(0, 0, 0, 0\)|transparent/.test(edge.color), 'editor250: the notes resize edge has no focus ring in forced colours ' + JSON.stringify(edge));
      await emulateScheme('');
    } else problems.push('editor250: the editor did not open for All slides and the notes');
    // 12. E7: a tablet at 1024x768: the + New slide chips in one row that scrolls
    if (await startEditor(1024, 768, true, deckFile, 'e250-a')) {
      await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
      const chips = await evaluate(`(s => ({ tops: [...new Set([...s.querySelectorAll('button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().top)))].length, scrolls: s.scrollWidth > s.clientWidth, fade: s.classList.contains('is-cut-right') }))(document.querySelector('.editor-template-tabs > .editor-segments'))`);
      check(chips.tops === 1 && chips.scrolls && chips.fade, 'editor250: at 1024x768 touch the layout chips wrap onto a second row ' + JSON.stringify(chips));
    } else problems.push('editor250: the editor did not open at 1024x768 (touch)');
    // 13. E8: at 683x384 the empty tray row names the open slide and offers Layout; a selection takes its place; no notes row in so small a window
    if (await startEditor(683, 384, false, deckFile, 'e250-b')) {
      const zoomed = await evaluate(`({ deck: ['is-zoom-reading', 'is-zoom-beside', 'is-phone-view'].filter(c => document.getElementById('deck').classList.contains(c)), tip: [...document.querySelectorAll('#deck > .toast')].map(t => t.textContent).filter(t => /Words beside the slide/.test(t)) })`);
      check(!zoomed.deck.length && !zoomed.tip.length, 'round 251: the editor opened in a window that looks zoomed in (683x384 in 1366x768) keeps the words beside the slide or their first-time tip ' + JSON.stringify(zoomed));
      const idle = await evaluate(`(r => r && { shown: r.getClientRects().length > 0, text: r.querySelector('.editor-tray-title').textContent, button: r.querySelector('.editor-tray-layout')?.textContent })(document.querySelector('.editor-tray-idle'))`);
      await click(`document.querySelector('.editor-canvas section.scene .content > h2')`); await sleep(700);
      const busy = await evaluate(`(r => r && r.getClientRects().length > 0)(document.querySelector('.editor-tray-idle'))`);
      check(idle && idle.shown && /^Slide \d+ of \d+ · Gamma B$/.test(idle.text) && idle.button === 'Layout' && busy === false, 'editor250: the empty tray row at 683x384 is blank, or stays beside the selection bar ' + JSON.stringify({ idle, busy }));
    } else problems.push('editor250: the editor did not open at 683x384');
}
