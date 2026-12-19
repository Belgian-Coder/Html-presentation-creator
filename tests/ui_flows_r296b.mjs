// ui_flows part r296b (round 296 B, the editor's first ten minutes review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r296b node tests/ui_flows.mjs).
//   D1 a drag on a picture of the layout that finds no other place there places it freely where it is let go (one undo step, said at once).
//   T2 Insert › Line of text gets the caret with its words selected: the first letters replace them.
//   N3 one name, Theme and colours, in Format, the All slides tab (one button) and the sheet's title, also after a theme is picked.
//   U5 with the sheet open, the first press on the top bar's Undo takes the picked theme back; Ctrl+Z in the sheet does too.
//   M6 the slide menu in groups (lines between them), Duplicate with motion, Delete last.   P7 picked slides: one line with Clear, no second About this; no ⋯ left after a delete.
//   C8 the chart's quick bar and grid button say Edit data…, the * rule is in sight.   E9 one Esc leaves the title of a new slide while the layout tip shows.
//   I10 Insert shows Picture from this computer…, Picture from the web… and Icon from the library… together.   Q4 the selection bar and a message stay off the notes and the slide's foot.
import { quiet } from './quiet.mjs';
export async function r296b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, page, drag, mouse }) {
  const menu = async (id, command) => {
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="${id}"]').click(); 1`); await sleep(300);
    const label = await evaluate(`(b => { if (!b) return null; const t = b.querySelector('.menu-label')?.textContent || b.textContent; b.click(); return t.trim(); })(document.querySelector('[data-command="${command}"]'))`);
    await sleep(600);
    return label;
  };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
  const key = async (k, code, keyCode, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: keyCode, modifiers }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: keyCode, modifiers }); await sleep(250); };
  const toast = () => evaluate(`[...document.querySelectorAll('#deck > .toast')].map(t => t.textContent).join(' | ')`);
  const addLayout = async template => {
    await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
    await menu('slide', 'add-slide');
    await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .layout-tile')`, 8000);
    await evaluate(`document.querySelector('.editor-dialog:not([hidden]) button[data-template="${template}"]').click(); 1`); await sleep(1400);
  };
  const box = selector => evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom) }; })(${selector})`);

  if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('r296b: the editor did not open'); return; }

  // ---- I10: the three sources of a picture side by side in Insert ----
  await evaluate(`document.querySelector('.editor-menubar [data-menu-id="insert"]').click(); 1`); await sleep(400);
  const sources = await evaluate(`(() => { const rows = [...document.querySelectorAll('.editor-menubar-menu [data-command]')].filter(b => b.getClientRects().length).map(b => b.dataset.command); const at = rows.indexOf('insert-image'); return { next: rows.slice(at, at + 3), label: document.querySelector('[data-command="insert-image"] .menu-label')?.textContent }; })()`);
  check(sources.next.join() === 'insert-image,insert-web-picture,insert-icon-library' && sources.label === 'Picture from this computer…', 'r296b I10: Insert does not show the picture sources side by side ' + JSON.stringify(sources));
  await key('Escape', 'Escape', 27);

  // ---- D1: a picture on an empty slide, dragged where the layout has no other place: placed freely, one undo step ----
  await addLayout('');
  await key('Escape', 'Escape', 27);
  await evaluate(`(() => { const c = HTMLInputElement.prototype.click; window.__r296bClick = c; HTMLInputElement.prototype.click = function () { if (this.type === 'file') { setTimeout(() => this.dispatchEvent(new Event('cancel')), 50); return; } return c.call(this); }; return 1; })()`);   // (round 306: Insert › Picture asks for the file first; cancelled, the place for a picture stays)
  await menu('insert', 'insert-image'); await sleep(800);
  await evaluate(`HTMLInputElement.prototype.click = window.__r296bClick; 1`);
  const picture = `document.querySelector('.editor-canvas section.scene .image-frame')`;
  const before = await box(picture), s0 = await steps();
  if (!before) problems.push('r296b D1: Insert › Picture put no picture on the empty slide');
  else {
    await drag(before.x + before.w / 2, before.y + before.h / 2, before.x + before.w / 2 + 6, before.y + before.h / 2, 4); await sleep(500);
    check(!await evaluate(`${picture}?.classList.contains('is-free')`) && await steps() === s0, 'r296b D1: a 6 px wobble on the picture took it out of the layout ' + JSON.stringify({ free: await evaluate(`${picture}?.classList.contains('is-free')`), steps: [s0, await steps()] }));
    await drag(before.x + before.w / 2, before.y + before.h / 2, before.x + before.w / 2 + 260, before.y + before.h / 2 - 40, 14); await sleep(600);
    const after = await box(picture), free = await evaluate(`${picture}?.classList.contains('is-free')`), said = await toast();
    check(free && after && Math.abs(after.x - before.x - 260) < 40 && await steps() === s0 + 1 && /Placed freely/.test(said), 'r296b D1: a drag on a picture of the layout did not place it freely where it was let go in one undo step ' + JSON.stringify({ before, after, free, steps: [s0, await steps()], said }));
    await key('z', 'KeyZ', 90, 2); await sleep(600);
    check(!await evaluate(`${picture}?.classList.contains('is-free')`), 'r296b D1: Ctrl+Z did not put the picture back in the layout');
  }

  // ---- T2: Insert › Line of text types at once ----
  await menu('insert', 'insert-text'); await sleep(700);
  const typing = await evaluate(`(a => ({ editable: !!a && a.isContentEditable, selected: String(getSelection()) }))(document.activeElement)`);
  await call('Input.insertText', { text: 'Hello' }); await sleep(300);
  const typed = await evaluate(`[...document.querySelectorAll('.editor-canvas section.scene p.subtitle')].map(p => p.textContent.trim())`);
  check(typing.editable && /line of text/i.test(typing.selected) && typed.includes('Hello'), 'r296b T2: Insert › Line of text does not start typing with its words selected ' + JSON.stringify({ typing, typed }));
  await key('Escape', 'Escape', 27); await key('Escape', 'Escape', 27);

  // ---- N3 and U5: one name for the theme sheet; the first Undo with it open takes the theme back ----
  const colour = () => evaluate(`getComputedStyle(document.documentElement).getPropertyValue('--color-background').trim() + '/' + getComputedStyle(document.getElementById('deck')).getPropertyValue('--color-accent').trim()`);
  const label = await menu('format', 'theme-colours'); await sleep(900);
  const title1 = await evaluate(`document.getElementById('settingsTitle').textContent`);
  const look0 = await colour(), u0 = await steps();
  await evaluate(`(t => t && t.click())([...document.querySelectorAll('#themePane .gallery-tile')].find(t => !t.classList.contains('is-current') && t.getClientRects().length)); 1`); await sleep(1200);
  const title2 = await evaluate(`document.getElementById('settingsTitle').textContent`), look1 = await colour();
  check(label === 'Theme and colours…' && title1 === 'Theme and colours' && title2 === 'Theme and colours' && look1 !== look0, 'r296b N3: the theme sheet is not named Theme and colours in the menu and its title, before and after a pick ' + JSON.stringify({ label, title1, title2, changed: look1 !== look0 }));
  const undo = await box(`document.querySelector('.editor-bar [data-action="undo"]')`);
  await mouse('mouseMoved', undo.x + undo.w / 2, undo.y + undo.h / 2, { button: 'none' }); await mouse('mousePressed', undo.x + undo.w / 2, undo.y + undo.h / 2); await mouse('mouseReleased', undo.x + undo.w / 2, undo.y + undo.h / 2); await sleep(1200);
  check(await colour() === look0 && await steps() === u0 && await evaluate(`document.getElementById('settingsPanel').hidden`), 'r296b U5: the first press on Undo with the theme sheet open did not take the theme back ' + JSON.stringify({ look0, now: await colour(), steps: [u0, await steps()] }));
  await menu('format', 'theme-colours'); await sleep(900);
  await evaluate(`(t => t && t.click())([...document.querySelectorAll('#themePane .gallery-tile')].find(t => !t.classList.contains('is-current') && t.getClientRects().length)); 1`); await sleep(1200);
  await evaluate(`document.querySelector('.settings-card').focus(); 1`);
  await key('z', 'KeyZ', 90, 2); await sleep(900);
  check(await colour() === look0 && !await evaluate(`document.getElementById('settingsPanel').hidden`), 'r296b U5: Ctrl+Z in the open theme sheet did not take the picked theme back ' + JSON.stringify({ look0, now: await colour() }));
  // a second pick with the sheet open, then Redo: the pick is a step first (the undone theme does not come back over it)
  await evaluate(`(t => t && t.click())([...document.querySelectorAll('#themePane .gallery-tile')].filter(t => t.getClientRects().length)[1]); 1`); await sleep(1200);
  const look2 = await colour();
  await evaluate(`document.querySelector('.settings-card').focus(); 1`);
  await key('Z', 'KeyZ', 90, 10); await sleep(900);
  check(await colour() === look2, 'r296b U5: Redo with the theme sheet open took the new pick away ' + JSON.stringify({ look2, now: await colour() }));
  await key('Escape', 'Escape', 27); await sleep(500);
  await evaluate(`document.querySelector('.editor-tabs button[data-tab="deck"]').click(); 1`); await sleep(500);
  const themeButtons = await evaluate(`[...document.querySelectorAll('.editor-panel-body [data-action="theme-settings"], .editor-panel-body [data-action="bar-theme"]')].map(b => b.textContent.trim())`);
  check(themeButtons.join() === 'Theme and colours…', 'r296b N3: the All slides tab has not one Theme and colours… button ' + JSON.stringify(themeButtons));

  // ---- M6: the slide menu in groups, plain words, Delete last ----
  await evaluate(`document.querySelector('.editor-slide-list > li[data-index="1"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 80, clientY: 200 })); 1`); await sleep(500);
  const rows = await evaluate(`[...document.querySelectorAll('.editor-menu:not([hidden]) > *')].map(n => n.tagName === 'HR' ? '-' : n.dataset.menu + '=' + n.querySelector('.menu-label')?.textContent)`);
  check(rows.filter(r => r === '-').length >= 2 && rows[rows.length - 1].startsWith('delete-slide') && rows[rows.length - 2] === '-' && rows.some(r => r === 'duplicate-glide=Duplicate with motion') && !rows.some(r => /glide$/.test(r)), 'r296b M6: the slide menu is not grouped with Delete apart at its end ' + JSON.stringify(rows));
  await key('Escape', 'Escape', 27);

  // ---- P7: picked slides: one line with Clear, no second About this ----
  await evaluate(`(() => { const l = document.querySelectorAll('.editor-slide-list > li[data-index]'); l[0].click(); [1, 2].forEach(i => l[i].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }))); return 1; })()`); await sleep(500);
  await evaluate(`document.querySelector('.editor-tabs button[data-tab="slide"]').click(); 1`); await sleep(500);
  const picked = await evaluate(`({ note: document.querySelector('.editor-panel-body [data-picked-note]')?.textContent || '', shown: !!document.querySelector('.editor-panel-body [data-picked-note]')?.getClientRects().length, about: [...document.querySelectorAll('.editor-panel-body .help-about')].filter(b => b.getClientRects().length && b.getBoundingClientRect().top < 300).length })`);
  check(/^Applies to the 3 selected slides \(not the title or name\)\. Clear$/.test(picked.note.trim()) && picked.shown && picked.about <= 1, 'r296b P7: the picked slides are not said once with Clear at the top of the Slide tab ' + JSON.stringify(picked));
  await evaluate(`document.querySelector('.editor-panel-body [data-action="clear-picks"]').click(); 1`); await sleep(500);
  check(!await evaluate(`!!document.querySelector('.editor-panel-body [data-picked-note]')`), 'r296b P7: Clear did not let go of the picked slides');

  // ---- P7: no ⋯ left over an empty place after the last slide is deleted (the pointer still on it) ----
  const count = await evaluate(`document.querySelectorAll('.editor-slide-list > li[data-index]').length`);
  await evaluate(`document.querySelector('.editor-slide-list > li[data-index="${count - 1}"]').scrollIntoView({ block: 'center' }); 1`); await sleep(300);
  const last = await box(`document.querySelector('.editor-slide-list > li[data-index="${count - 1}"] .editor-thumb')`);
  await mouse('mouseMoved', last.x + 20, last.y + 20, { button: 'none' }); await sleep(100); await mouse('mouseMoved', last.x + 26, last.y + 24, { button: 'none' }); await sleep(300);
  const dots = await box(`(b => b.hidden ? null : b)(document.querySelector('.slide-row-more'))`);
  if (!dots) problems.push('r296b P7: the slide list shows no ⋯ on the slide under the pointer');
  else {
    const press = async (x, y) => { await mouse('mouseMoved', x, y, { button: 'none' }); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); await sleep(500); };
    await press(last.x + 30, last.y + 26);   // (the slide picked by a click, the pointer stays on it: Delete from the keyboard)
    await key('Delete', 'Delete', 46); await sleep(700);
    const left = await evaluate(`(b => ({ hidden: b.hidden, slides: document.querySelectorAll('.editor-slide-list > li[data-index]').length }))(document.querySelector('.slide-row-more'))`);
    check(left.slides === count - 1 && left.hidden, 'r296b P7: the slide list\'s ⋯ stays over the place of a deleted slide ' + JSON.stringify({ count, left }));
  }

  // ---- C8: chart words; Q4: the bar off the notes ----
  await evaluate(`localStorage.setItem('presentation-editor.notes-pane', JSON.stringify({ open: true, height: 160, v: 2 })); 1`);
  await addLayout('template-chart');
  await menu('view', 'notes-pane'); if (!(await waitFor(`document.querySelector('.editor').classList.contains('has-notes-pane')`, Math.max(3 * 500, 2000)) && (await quiet(evaluate, 500), true))) { await menu('view', 'notes-pane'); await sleep(500); }
  await evaluate(`(c => c && c.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })))(document.querySelector('.editor-canvas section.scene .chart')); 1`);
  const chart = await box(`document.querySelector('.editor-canvas section.scene .chart')`);
  await mouse('mouseMoved', chart.x + chart.w / 2, chart.y + chart.h / 2, { button: 'none' }); await mouse('mousePressed', chart.x + chart.w / 2, chart.y + chart.h / 2); await mouse('mouseReleased', chart.x + chart.w / 2, chart.y + chart.h / 2); await sleep(800);
  const words = await evaluate(`({ bar: document.querySelector('.editor-quickbar [data-action="touch-numbers"]')?.textContent.trim(), grid: document.querySelector('.editor-panel-body .editor-grid-open')?.textContent.trim(), star: !!document.querySelector('.editor-panel-body [data-star-note]')?.getClientRects().length })`);
  check(words.bar === 'Edit data…' && words.grid === 'Edit data…' && words.star, 'r296b C8: the chart\'s data is not called Edit data… everywhere, or the * rule is not in sight ' + JSON.stringify(words));
  const bar = await box(`document.querySelector('.editor-quickbar')`), notes = await box(`document.querySelector('.editor-notes-pane')`);
  check(bar && notes && (bar.b <= notes.y || bar.y >= notes.b), 'r296b Q4: the selection bar lies on the notes under the slide ' + JSON.stringify({ bar, notes }));
  await evaluate(`document.querySelector('.editor-canvas').focus(); 1`);
  await key('d', 'KeyD', 68, 2); await sleep(500);   // (Ctrl+D: a message comes)
  await key('Escape', 'Escape', 27);
  await menu('edit', 'duplicate'); await sleep(400);
  const message = await box(`document.querySelector('#deck > .toast')`), slide = await box(`document.querySelector('.editor-canvas section.scene')`);
  check(!message || message.y >= Math.min(slide.b, notes.y) - 2, 'r296b Q4: a message covers the foot of the slide while the notes are open ' + JSON.stringify({ message, slide, notes }));

  // ---- E9: one Esc leaves the title of a new slide while the layout tip shows ----
  await evaluate(`localStorage.removeItem('presentation-editor.layoutTips'); 1`);
  await addLayout('template-cards');
  const fresh = await evaluate(`({ editing: !!document.activeElement?.isContentEditable, chip: !!document.querySelector('.editor-layout-chip'), toast: !!document.querySelector('#deck > .toast') })`);
  await key('Escape', 'Escape', 27); await sleep(300);
  const out = await evaluate(`({ editing: !!document.activeElement?.isContentEditable, textbar: !!document.querySelector('.editor-textbar:not([hidden])') })`);
  check(fresh.editing && !out.editing, 'r296b E9: one Esc did not leave the title of a new slide ' + JSON.stringify({ fresh, out }));
}
