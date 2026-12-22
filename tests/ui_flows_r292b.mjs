// ui_flows part r292b (round 292 B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r292b node tests/ui_flows.mjs Presentation.html).
//   Four groups, one per fixer: w1 canvas (Place all freely, Group, Align, auto Height, A+ after undo, Highlight colour, notes, toasts, quickbar);
//   w2 speed and the side panel (slide list in place, grid emptied, big-deck theme, Chapter field, cards, time chip Fit...);
//   w3 menus, Share and export, Make this file smaller, the draft question, Welcome, slugs; w4 Find bar, layout search, Zoom detail, Code layout.

// ==== group w1 ====
// ui_flows part r292bw1 (round 292 B, fixer 1): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r292bw1 node tests/ui_flows.mjs).
//   P1 several picked layout elements: Place all freely (one undo step), Ctrl+G groups them (one step), Align greyed with a reason while they sit in the layout.
//   P3 Layout Height empty with "auto" for an auto-height element; Auto height always offered.   P4 A+ after Undo and Redo steps from the real size.
//   P5 the Highlight colour label and its swatch.   P6 the notes field's lang is the slide language.   P7 the notes pane handle is 24 px.   P8 a toast stays low.

/** The part, with the helpers of ui_flows.mjs. */
async function r292bw1({ call, evaluate, waitFor, sleep, check, problems, startEditor, click }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps)`);
  const pressAt = async (sel, modifiers) => {
    const at = await evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + 6, r.y + 6]; })(${sel})`);
    if (!at) return;   // (the card's own corner: a press on its words takes the words)
    for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1, modifiers });
    await sleep(300);
  };
  const shiftClick = sel => pressAt(sel, 8), cornerClick = sel => pressAt(sel, 0);

  if (!await startEditor(1366, 768, false)) { problems.push('r292bw1: the editor did not open at 1366 x 768'); return; }

  // ---- P4: A+ on the cover title, Undo, Redo, A+ again: one step bigger each time, never off the slide ----
  const titleSel = `document.querySelector('.editor-canvas section.scene.is-active h1, .editor-canvas section.scene h1')`;
  const px = () => evaluate(`parseFloat(getComputedStyle(${titleSel}).fontSize)`);
  await click(titleSel); await sleep(500);
  await key('Escape', 'Escape', 27); await sleep(200);
  await click(titleSel); await sleep(400);
  const base = await px();
  const bigger = async () => { await evaluate(`(b => b && b.click())(document.querySelector('.editor-quickbar [data-action="bar-bigger"]'))`); await sleep(500); };
  const hasA = await evaluate(`!!document.querySelector('.editor-quickbar [data-action="bar-bigger"]')`);
  if (!hasA) { problems.push('r292bw1 P4: no A+ button found (the test proves nothing)'); }
  else {
    await bigger(); const one = await px();
    await key('z', 'KeyZ', 90, 2); await sleep(600);
    await key('y', 'KeyY', 89, 2); await sleep(600);
    await bigger(); const two = await px();
    check(one > base && two > one && two < one * 1.4, 'r292bw1 P4: A+ after Undo and Redo jumped ' + JSON.stringify({ base, one, two }));
  }
  await key('Escape', 'Escape', 27); await sleep(200);

  // ---- P1: a slide with two parts in the layout ----
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('m', 'KeyM', 77, 2);
  if (!await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')`, 5000)) { problems.push('r292bw1 P1: Ctrl+M did not open + New slide'); return; }
  await evaluate(`(i => { i.focus(); i.value = 'cards with icons'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')); 1`); await sleep(600);
  await key('Enter', 'Enter', 13); await sleep(1500);
  const parts = `[...document.querySelectorAll('.editor-canvas section.scene.is-active .cards > .card')].filter(e => e.getClientRects().length)`;
  const count = await evaluate(`${parts}.length`);
  if (count < 2) { problems.push('r292bw1 P1: fewer than two cards in the layout (the test proves nothing)'); }
  else {
    await cornerClick(`${parts}[0]`);
    await key('Escape', 'Escape', 27); await sleep(100);
    await cornerClick(`${parts}[0]`);
    await shiftClick(`${parts}[1]`);
    const picked = await evaluate(`!!document.querySelector('[data-action="free-all"]') || !!document.querySelector('[data-action="align-left"]')`);
    const align = await evaluate(`(b => b && { off: b.disabled, why: b.title })(document.querySelector('[data-action="align-left"]'))`);
    check(picked && align && align.off && /placed freely/i.test(align.why), 'r292bw1 P1: Align is not greyed with a reason while the picked parts sit in the layout ' + JSON.stringify(align));
    const before = await steps();
    await evaluate(`(b => b && b.click())(document.querySelector('[data-action="free-all"]'))`); await sleep(700);
    const freed = await evaluate(`${parts}.filter(e => e.classList.contains('is-free')).length`);   // (two of the three cards were picked)
    check(freed === 2 && await steps() === before + 1, 'r292bw1 P1: Place all freely did not free both in one undo step ' + JSON.stringify({ freed, steps: await steps(), before }));
    await key('z', 'KeyZ', 90, 2); await sleep(600);
    check(await evaluate(`${parts}.filter(e => e.classList.contains('is-free')).length`) === 0, 'r292bw1 P1: Undo did not put both back in the layout');
    // Ctrl+G with both still in the layout: placed freely and grouped in one step
    await cornerClick(`${parts}[0]`); await key('Escape', 'Escape', 27); await sleep(100);
    await cornerClick(`${parts}[0]`);
    await shiftClick(`${parts}[1]`);
    const b2 = await steps();
    await key('g', 'KeyG', 71, 2); await sleep(900);
    const grouped = await evaluate(`!!document.querySelector('.editor-canvas section.scene.is-active [data-group]')`);
    check(grouped && await steps() === b2 + 1, 'r292bw1 P1: Ctrl+G on parts in the layout did not group them in one undo step ' + JSON.stringify({ grouped, steps: await steps(), b2 }));
    await key('z', 'KeyZ', 90, 2); await sleep(600);
    check(await evaluate(`!document.querySelector('.editor-canvas section.scene.is-active [data-group]')`), 'r292bw1 P1: Undo did not undo the group');
  }

  // ---- P3: Layout Height of an auto-height element ----
  await key('Escape', 'Escape', 27); await sleep(200);
  await cornerClick(`document.querySelector('.editor-canvas section.scene.is-active .cards > .card')`);
  await evaluate(`(c => { if (c && !c.checked) c.click(); })(document.querySelector('[data-element-field="free"]'))`); await sleep(800);   // (a card placed freely has no height of its own)
  const heightField = await evaluate(`(i => i && { value: i.value, placeholder: i.placeholder, title: i.title })(document.querySelector('[data-element-field="--h"]'))`);
  check(heightField && heightField.value === '' && heightField.placeholder === 'auto' && /px/.test(heightField.title), 'r292bw1 P3: the Height field of an auto-height element is not empty with "auto" ' + JSON.stringify(heightField));
  const autoBtn = await evaluate(`(b => b && { off: b.disabled })(document.querySelector('[data-action="auto-height"]'))`);
  check(autoBtn && autoBtn.off === true, 'r292bw1 P3: Auto height is not offered (greyed) for an auto-height text ' + JSON.stringify(autoBtn));

  // ---- P5: the Highlight colour label with a swatch ----
  const hi = await evaluate(`(b => b && { text: b.textContent.trim(), dot: getComputedStyle(b, '::before').backgroundColor, accent: (d => { d.style.backgroundColor = 'var(--color-accent)'; document.body.appendChild(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; })(document.createElement('i')) })(document.querySelector('.editor-panel [data-action="accent"]'))`);
  check(hi && hi.text === 'Highlight colour' && hi.dot === hi.accent, 'r292bw1 P5: Highlight colour has no amber-free label and an accent swatch ' + JSON.stringify(hi));

  // ---- P8: a plain message sits low, over the status bar, not over the slide ----
  await evaluate(`document.querySelector('.editor-menubar [data-menu-id="edit"]') ? 1 : 1`);
  await key('Escape', 'Escape', 27); await sleep(200); await key('a', 'KeyA', 65, 2); await sleep(500);
  const toast = await evaluate(`(t => t && (r => ({ bottom: Math.round(innerHeight - r.bottom), stage: Math.round(document.querySelector('.editor-canvas section.scene').getBoundingClientRect().bottom), top: Math.round(r.top) }))(t.getBoundingClientRect()))([...document.querySelectorAll('.toast')].find(t => t.getClientRects().length))`);
  if (toast) check(toast.bottom <= 12, 'r292bw1 P8: a toast sits high ' + JSON.stringify(toast));

  // ---- P7: the notes pane handle ----
  await evaluate(`try { localStorage.setItem('presentation-editor.notes-pane', JSON.stringify({ open: true, height: 120, v: 2 })); } catch (e) {} 1`);
  if (!await startEditor(1366, 768, false, undefined, '', '', true)) { problems.push('r292bw1 P7: the editor did not reopen'); return; }
  await sleep(500);
  const handle = await evaluate(`(h => h && Math.round(h.getBoundingClientRect().height))(document.querySelector('.notes-pane-resize'))`);
  if (handle === null) problems.push('r292bw1 P7: no notes pane handle (the test proves nothing)'); else check(handle >= 24, 'r292bw1 P7: the notes pane handle is ' + handle + ' px high');

  // ---- P6: the notes field of the Slide tab carries the language the slides are shown in ----
  if (!await startEditor(1366, 768, false, undefined, '', '?lang=nl')) { problems.push('r292bw1 P6: the editor did not open with ?lang=nl'); return; }
  await evaluate(`(b => b && b.click())([...document.querySelectorAll('.editor-tabs button, [role="tab"]')].find(t => /^Slide$/i.test(t.textContent.trim())))`); await sleep(500);
  const lang = await evaluate(`(t => t && t.getAttribute('lang'))(document.querySelector('[data-slide-field="notes"]'))`);
  check(lang === 'nl', 'r292bw1 P6: the notes field has lang ' + JSON.stringify(lang));
}

// ==== group w2 ====
// ui_flows part r292bw2 (round 292 B, worker 2): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r292bw2 node tests/ui_flows.mjs).
//   S1 speed: a duplicate renumbers the slide-list lines after it in place (the same line elements, their pictures stay); one undo step takes it back;
//      the + New slide grid is emptied once the window is shut; a theme pick on a deck of more than 20 slides changes at once and Ctrl+Z gives the theme back;
//      --editor-status-height follows the status bar without a layout read.
//   C1 the Slide tab's Chapter field shows the stored chapter name, never the slide's heading; a chapter still named after a layout or the new talk is a greyed hint.
//   P1 the Slide and All slides tabs: every field in a card; the Theme card's About this on its heading line; Theme and colours… its one main button.
//   T1 the status bar's time chip past the limit names its next step (Fit…) and its tooltip says what Fit my talk offers; a press opens Fit my talk.

/** The part, with the helpers of ui_flows.mjs. */
async function r292bw2({ evaluate, waitFor, sleep, check, problems, startEditor }) {
  const act = name => evaluate(`(() => { const b = document.createElement('button'); b.dataset.action = ${JSON.stringify(name)}; b.hidden = true; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); return true; })()`);
  const tab = async name => { await evaluate(`document.querySelector('.editor-tabs button[data-tab="${name}"]').click(); 1`); await sleep(500); };

  if (!await startEditor(1600, 900, false, undefined, 'numbers')) { problems.push('r292bw2: the editor did not open at 1600 x 900'); return; }

  // ---- S1: a duplicate keeps the lines after it (renumbered where they are), one undo step ----
  const before = await evaluate(`(() => { const list = document.querySelector('.editor-slide-list'), open = list.querySelector('li.is-selected'), at = Array.from(list.children).indexOf(open), next = list.children[at + 1];
    window.__r292Next = next; window.__r292Copy = next && next.querySelector('.editor-thumb-stage > *'); return { count: list.children.length, at }; })()`);
  await act('duplicate-slide'); await sleep(900);
  const after = await evaluate(`(() => { const list = document.querySelector('.editor-slide-list'), next = window.__r292Next; return { count: list.children.length, connected: !!next && next.isConnected, index: next && next.dataset.index, number: next && next.querySelector('.editor-slide-number').textContent,
    samePicture: !!window.__r292Copy && next.querySelector('.editor-thumb-stage > *') === window.__r292Copy, label: next && next.getAttribute('aria-label') }; })()`);
  check(after.count === before.count + 1 && after.connected && after.index === String(before.at + 2) && after.number === String(before.at + 3) && after.samePicture && /^\D*\d/.test(after.label || '') && (after.label || '').includes(String(before.at + 3)),
    'r292bw2 S1: a duplicate did not renumber the next slide-list line in place with its picture ' + JSON.stringify({ before, after }));
  await act('undo'); await sleep(900);
  const undone = await evaluate(`(() => { const list = document.querySelector('.editor-slide-list'), next = window.__r292Next; return { count: list.children.length, index: next && next.isConnected ? next.dataset.index : null, number: next && next.isConnected ? next.querySelector('.editor-slide-number').textContent : null }; })()`);
  check(undone.count === before.count && undone.number === String(before.at + 2), 'r292bw2 S1: one Undo did not take the duplicate back, numbers in order ' + JSON.stringify(undone));
  // the status bar's height reaches the CSS without a layout read in docksChanged
  const status = await evaluate(`(e => ({ css: parseFloat(e.style.getPropertyValue('--editor-status-height')), bar: e.querySelector('.editor-statusbar').offsetHeight }))(document.querySelector('.editor'))`);
  check(status.bar > 0 && Math.abs(status.css - status.bar) <= 1, 'r292bw2 S1: --editor-status-height does not follow the status bar ' + JSON.stringify(status));
  // the + New slide grid goes once the window is shut
  await act('add-slide'); await waitFor(`document.querySelectorAll('.editor-dialog:not([hidden]) .editor-template-grid .layout-tile').length > 10`, 5000);
  await act('close-dialog'); await sleep(2600, true);
  const grid = await evaluate(`document.querySelector('.editor-template-grid').childElementCount`);
  check(grid === 0, 'r292bw2 S1: the + New slide grid stays in the page after the window closed (' + grid + ' children)');
  // a theme pick on this 27-slide deck: at once, and Ctrl+Z gives the theme back
  const themeBefore = await evaluate(`document.documentElement.dataset.theme || ''`);
  const other = themeBefore === 'Light' ? 'Dark' : 'Light';
  await evaluate(`(() => { const b = document.createElement('button'); b.dataset.action = 'pick-theme'; b.dataset.name = ${JSON.stringify(other)}; b.hidden = true; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); })(); 1`);
  const atOnce = await evaluate(`document.documentElement.dataset.theme`);
  check(atOnce === other, 'r292bw2 S1: the theme pick on a deck of more than 20 slides did not change at once ' + JSON.stringify({ themeBefore, atOnce }));
  await sleep(800); await act('undo'); await sleep(900);
  check(await evaluate(`document.documentElement.dataset.theme || ''`) === themeBefore, 'r292bw2 S1: Undo did not give the theme back');

  // ---- C1: the Chapter field ----
  await tab('slide');
  const chapter = await evaluate(`(f => f && { value: f.value, hint: f.placeholder })(document.querySelector('.editor-panel-body [data-slide-field="title"]'))`);
  check(chapter && chapter.value === 'See it', 'r292bw2 C1: the Chapter field does not show the stored chapter name "See it" ' + JSON.stringify(chapter));
  await evaluate(`(() => { const scope = document.querySelector('.editor-panel-body [data-title-scope]'); if (scope) { scope.value = 'slide'; scope.dispatchEvent(new Event('change', { bubbles: true })); }
    const f = document.querySelector('.editor-panel-body [data-slide-field="title"]'); f.focus(); f.value = 'New presentation'; f.dispatchEvent(new Event('change', { bubbles: true })); f.blur(); })(); 1`);
  await sleep(900);
  const hinted = await evaluate(`(f => f && { value: f.value, hint: f.placeholder })(document.querySelector('.editor-panel-body [data-slide-field="title"]'))`);
  check(hinted && hinted.value === '' && hinted.hint === 'New presentation', 'r292bw2 C1: a chapter still named after the new talk is not a greyed hint (it showed the heading?) ' + JSON.stringify(hinted));
  await act('undo'); await sleep(700);

  // ---- P1: cards on the Slide and All slides tabs ----
  const loose = async () => evaluate(`document.querySelectorAll('.editor-panel-body > .editor-field, .editor-panel-body > .gallery-group').length`);
  check(await loose() === 0, 'r292bw2 P1: the Slide tab has fields outside a card');
  await tab('deck');
  check(await loose() === 0, 'r292bw2 P1: the All slides tab has fields outside a card');
  const theme = await evaluate(`(() => { const head = document.querySelector('.editor-panel-body [data-section="editor.sectionTheme"]'), card = head && head.closest('.editor-card'); if (!card) return null;
    const about = card.querySelector(':scope > .help-about.is-in-head'), h = head.getBoundingClientRect(), a = about && about.getBoundingClientRect();
    return { about: !!about, inHead: !!a && a.top >= h.top - 1 && a.bottom <= h.bottom + 1, aboutInBody: !!card.querySelector('.editor-section > .help-about'), primary: (card.querySelector('[data-action="theme-settings"]') || {}).className || '', brand: (card.querySelector('[data-action="brand-kit"]') || {}).className || '' }; })()`);
  check(theme && theme.about && theme.inHead && !theme.aboutInBody && /\bis-primary\b/.test(theme.primary) && !/\bis-primary\b/.test(theme.brand),
    'r292bw2 P1: the Theme card has no About this on its heading line, or not one main button ' + JSON.stringify(theme));

  // ---- T1: the time chip past the limit ----
  await evaluate(`(i => { i.value = '1'; i.dispatchEvent(new Event('change', { bubbles: true })); })(document.getElementById('talkMinutes')); 1`); await sleep(900);
  const chip = await evaluate(`(c => c && !c.hidden && { over: c.classList.contains('is-over'), fix: (c.querySelector('.status-time-fix') || {}).textContent || '', title: c.title })(document.querySelector('.editor-statusbar .status-time'))`);
  check(chip && chip.over && chip.fix === 'Fit…' && /Fit my talk/.test(chip.title) && /spread/i.test(chip.title), 'r292bw2 T1: the red time chip names no next step ' + JSON.stringify(chip));
  await evaluate(`document.querySelector('.editor-statusbar .status-time').click(); 1`); await sleep(700);
  check(await evaluate(`!!document.querySelector('.fit-talk[role="dialog"]')`), 'r292bw2 T1: a press on the time chip does not open Fit my talk');
  await evaluate(`(b => b && b.click())(document.querySelector('.fit-talk [data-fit-close]')); 1`); await sleep(500);
}

// ==== group w3 ====
// ui_flows part r292bw3 (round 293 fixes, worker 3): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r292bw3 node tests/ui_flows.mjs Presentation.html).
//   M1 Simple menus end with a More… row that shows every menu; Help keeps Use with an AI assistant and Slide keeps Design ideas.
//   S1 Share and export: one close control (the x, no Done); only the first card's button is primary; the badge never covers the title (also at 2560 x 1440);
//      the open fold says to hide the other formats; Esc gives the keyboard to a visible control, never the page body; cancelling Save as pictures leaves no request behind.
//   F1 Make this file smaller offers to remove the fonts of themes not in use, with sizes, as one undo step.
//   D1 the unsaved-work question is a named modal (labelled, the page behind inert, Esc answers, focus back).   W1 the Welcome screen closes an open menu and shows "Make it mine" with the tiles.

/** The part, with the helpers of ui_flows.mjs. */
async function r292bw3({ call, evaluate, waitFor, sleep, check, problems, startEditor, click }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); };
  const openMenu = async menuId => { await evaluate(`document.querySelector('.editor-menubar [data-menu-id="${menuId}"]').click(); 1`); await sleep(400); };
  const rows = () => evaluate(`[...document.querySelectorAll('.editor-menubar-menu [data-command]')].map(b => b.dataset.command)`);

  // ---- M1: Simple menus ----
  if (!await startEditor(1366, 768, false, undefined, '', '', false, 'simple')) { problems.push('r292bw3: the editor did not open in Simple menus'); return; }
  await openMenu('slide');
  const slideRows = await rows();
  check(slideRows.includes('design-ideas'), 'r292bw3 M2: Simple Slide menu lacks Design ideas ' + JSON.stringify(slideRows));
  check(slideRows.includes('menu-mode') && await evaluate(`!!document.querySelector('.editor-menubar-menu [data-more]')`), 'r292bw3 M2: Simple Slide menu has no More… row at its foot ' + JSON.stringify(slideRows));
  await key('Escape', 'Escape', 27); await sleep(300);
  await openMenu('help');
  const helpBefore = await rows();
  check(helpBefore.includes('ai-skill'), 'r292bw3 M2: Simple Help menu lacks Use with an AI assistant ' + JSON.stringify(helpBefore));
  const moreText = await evaluate(`(b => b && b.textContent.trim())(document.querySelector('.editor-menubar-menu [data-more]'))`);
  check(/^More/.test(moreText || ''), 'r292bw3 M2: the More… row of Help reads ' + JSON.stringify(moreText));
  await evaluate(`document.querySelector('.editor-menubar-menu [data-more]')?.click(); 1`); await sleep(700);
  const helpAfter = await rows();
  const mode = await evaluate(`localStorage.getItem('presentation-editor.mode')`);
  check(mode === 'simple' && helpAfter.length > helpBefore.length && !await evaluate(`!!document.querySelector('.editor-menubar-menu [data-more]')`), 'r292bw3 M2: More… did not show every row of the same menu, or it saved the choice (the kept mode must stay simple) ' + JSON.stringify({ mode, before: helpBefore.length, after: helpAfter.length }));
  await key('Escape', 'Escape', 27); await sleep(300);

  // ---- S1: Share and export ----
  const shareBox = () => evaluate(`(d => d && { closers: [...d.querySelectorAll('.editor-dialog-head [data-action="close-dialog"]')].filter(b => b.getClientRects().length).map(b => ({ text: b.textContent.trim(), primary: b.classList.contains('is-primary') })),
    go: [...d.querySelectorAll('.share-cards [data-go]')].filter(b => b.getClientRects().length).map(b => b.classList.contains('is-primary')),
    top: (t => t && t.getBoundingClientRect().bottom)(d.querySelector('.share-top')), title: (h => h && h.getBoundingClientRect().top)(d.querySelector('.share-card h3')),
    topSide: (t => t && t.getBoundingClientRect().top)(d.querySelector('.share-top')), head: (h => h && h.getBoundingClientRect().top)(d.querySelector('.share-card .share-head')) })(document.querySelector('.editor-dialog:not([hidden])'))`);
  for (const [w, h] of [[1366, 768], [2560, 1440]]) {
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(700);
    await openMenu('file'); await evaluate(`document.querySelector('[data-command="share-export"]').click(); 1`); await sleep(1100);
    const share = await shareBox();
    check(share && share.closers.length === 1 && share.closers[0].text === '' && !share.closers[0].primary, 'r292bw3 S1: Share and export at ' + w + ' does not show the x alone, plain ' + JSON.stringify(share));
    check(share && share.go.length >= 3 && share.go[0] && share.go.slice(1).every(b => !b), 'r292bw3 S1: at ' + w + ' not only the first card has a primary button ' + JSON.stringify(share && share.go));
    check(share && share.top !== null && share.top <= share.title, 'r292bw3 S1: at ' + w + ' the "Most people want this" badge lies over the first title ' + JSON.stringify(share));
    if (w === 1366) {
      await evaluate(`document.querySelector('.share-more-toggle').click(); 1`); await sleep(300);
      const open = await evaluate(`document.querySelector('.share-more-toggle span').textContent.trim()`);
      await evaluate(`document.querySelector('.share-more-toggle').click(); 1`); await sleep(300);
      const shut = await evaluate(`document.querySelector('.share-more-toggle span').textContent.trim()`);
      check(/^Hide/i.test(open) && /^More formats/.test(shut), 'r292bw3 S1: the fold reads ' + JSON.stringify({ open, shut }));
    }
    await key('Escape', 'Escape', 27); await sleep(500);
  }
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false }); await sleep(500);

  // S1: Esc after opening from the command palette (no menu button to go back to): the keyboard is on a control, not the page
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: 'share and export' }); await sleep(500); await key('Enter', 'Enter', 13); await sleep(1100);
  await key('Escape', 'Escape', 27); await sleep(1000);
  const focused = await evaluate(`(a => ({ body: !a || a === document.body, tag: a && a.tagName, shown: !!a && a.getClientRects().length > 0 }))(document.activeElement)`);
  check(!focused.body && focused.shown, 'r292bw3 S1: Esc in Share and export left the keyboard on the page body ' + JSON.stringify(focused));

  // S1: cancelling Save as pictures leaves no request: a file made later is not called Pictures
  await openMenu('file'); await evaluate(`document.querySelector('[data-command="share-export"]').click(); 1`); await sleep(1000);
  await evaluate(`document.querySelector('.share-more-toggle').click(); 1`); await sleep(300);
  await evaluate(`(c => { c.querySelector('[data-choice="pictures"]').click(); c.querySelector('[data-go]').click(); })(document.querySelector('.share-card[data-card="images"]')); 1`); await sleep(900);
  await key('Escape', 'Escape', 27); await sleep(600);
  await evaluate(`document.dispatchEvent(new CustomEvent('deck-file-made', { detail: { size: 1234, download: true } })); 1`);
  await openMenu('file'); await evaluate(`document.querySelector('[data-command="share-export"]').click(); 1`); await sleep(1000);
  const last = await evaluate(`(c => !!c && !!c.querySelector('.share-last'))(document.querySelector('.share-card[data-card="images"]'))`);
  check(last === false, 'r292bw3 S1: a cancelled Save as pictures still counts as made when a later file is written');
  await key('Escape', 'Escape', 27); await sleep(500);

  // ---- D1 + W1: the unsaved-work question, and the Welcome screen over an open menu ----
  await openMenu('slide'); await evaluate(`document.querySelector('[data-command="duplicate-slide"]').click(); 1`); await sleep(900);
  await evaluate(`document.querySelector('.editor-bar [data-action="close"]').click(); 1`); await sleep(900);
  const ask = await evaluate(`(b => b && { label: (l => l && l.textContent.trim())(document.getElementById(b.getAttribute('aria-labelledby'))), modal: b.getAttribute('aria-modal'), inertBehind: !!(e => e && e.inert)(document.querySelector('.editor')), inside: b.contains(document.activeElement) })(document.querySelector('.draft-ask'))`);
  check(ask && ask.label && ask.modal === 'true' && ask.inertBehind && ask.inside, 'r292bw3 D1: the unsaved-work question is not a named modal with the keyboard in it ' + JSON.stringify(ask));
  await evaluate(`document.activeElement.blur(); document.body.focus(); 1`); await key('Escape', 'Escape', 27); await sleep(500);
  const gone = await evaluate(`({ ask: !!document.querySelector('.draft-ask'), inert: !!(e => e && e.inert)(document.querySelector('.editor')) })`);
  check(!gone.ask && !gone.inert, 'r292bw3 D1: Esc did not answer the question and free the page ' + JSON.stringify(gone));
  await openMenu('help'); await evaluate(`document.querySelector('[data-command="welcome"]').click(); 1`); await sleep(800);
  const delay = await evaluate(`(b => b && parseFloat(getComputedStyle(b).animationDelay))(document.querySelector('.welcome-mine'))`);
  check(delay !== null && delay <= 0.25, 'r292bw3 W1: "Make it mine" waits ' + delay + ' s after the tiles');
  await evaluate(`document.querySelector('.editor-welcome [data-welcome-close]')?.click(); 1`); await sleep(500);

  // ---- F1: Make this file smaller offers the fonts of themes not in use ----
  const shrink = async () => { await openMenu('file'); await evaluate(`document.querySelector('[data-command="shrink-file"]')?.click(); 1`); await sleep(1500); return evaluate(`(b => b && { text: b.textContent.trim() })(document.querySelector('.shrink-fonts-drop'))`); };
  const offer = await shrink();
  check(offer && /Remove the fonts of themes I do not use/.test(offer.text) && /\d.*\u2192.*\d/.test(offer.text), 'r292bw3 F1: no offer to remove the fonts of unused themes with sizes ' + JSON.stringify(offer));
  if (offer) {
    await evaluate(`document.querySelector('.shrink-fonts-drop').click(); 1`); await sleep(1500);
    check(await evaluate(`!document.querySelector('.shrink-fonts-drop')`), 'r292bw3 F1: the fonts offer is still there after removing the fonts');
    await key('Escape', 'Escape', 27); await sleep(500);
    await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await sleep(900);
    const back = await shrink();
    check(back && /Remove the fonts/.test(back.text), 'r292bw3 F1: one undo did not bring the fonts back ' + JSON.stringify(back));
    await key('Escape', 'Escape', 27); await sleep(500);
  }
}

// ==== group w4 ====
// ui_flows part r292bw4 (round 292 B, fixer 4): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r292bw4 node tests/ui_flows.mjs).
//   1 Find bar: "This slide" label, Replace buttons named, the count says the slides.   2 Zoom detail: the last callout stays off the summary line.
//   3 Code layout: no example underline, tab width 4, long lines wrap, dimmed lines keep 4.5:1.

/** The part, with the helpers of ui_flows.mjs. */
async function r292bw4({ call, evaluate, waitFor, sleep, check, problems, startEditor, click }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); };
  if (!await startEditor(1366, 768, false)) { problems.push('r292bw4: the editor did not open at 1366 x 768'); return; }

  // ---- 1: the Find bar ----
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await key('h', 'KeyH', 72, 2); await sleep(500);
  await call('Input.insertText', { text: 'a' }); await sleep(600);
  const find = await evaluate(`(() => { const bar = document.querySelector('.editor-find'); const q = s => bar.querySelector(s);
    return { slide: q('[data-find="slide"]').textContent.trim(), replace: [q('[data-find="replace"]'), q('[data-find="replace-all"]')].map(b => (b.getAttribute('aria-label') || '') + '|' + (b.getAttribute('title') || '')), count: q('.editor-find-count').textContent }; })()`);
  check(/^This slide$/.test(find.slide), 'r292bw4 1: the This slide only toggle is not labelled in words: ' + find.slide);
  check(find.replace.every(text => !/^\|/.test(text) && !/\|$/.test(text)), 'r292bw4 1: a Replace button has no aria-label or title ' + JSON.stringify(find.replace));
  check(/ of \d+ in \d+ slides$/.test(find.count), 'r292bw4 1: the count does not say how many slides hold the matches: ' + find.count);
  await evaluate(`document.querySelector('[data-find="close"]').click(); 1`); await sleep(300);

  // ---- 3: a Code slide ----
  const addLayout = async word => {
    await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('m', 'KeyM', 77, 2);
    if (!await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')`, 5000)) return false;
    await evaluate(`(i => { i.focus(); i.value = ${JSON.stringify(word)}; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')); 1`); await sleep(700);
    await key('Enter', 'Enter', 13); await sleep(1500); return true;
  };
  if (!await addLayout('code')) { problems.push('r292bw4: Ctrl+M did not open + New slide'); return; }
  const code = await evaluate(`(() => { const w = document.querySelector('.editor-canvas .fx-code'); if (!w) return null; const line = w.querySelector('.code-line:nth-child(3)'), cs = getComputedStyle(line);
    const rgb = text => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.fillStyle = '#000'; c.fillStyle = text; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = ([r, g, b]) => [r, g, b].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    w.classList.add('fx-code-focusing'); w.querySelector('.code-line:nth-child(2)').classList.add('is-focus');
    const dim = w.querySelector('.code-line:nth-child(4)'), dcs = getComputedStyle(dim), token = dim.querySelector('[class^="tok-"]');
    const result = { samples: [...w.querySelectorAll('.fx-code-body .is-sample-text, .fx-code-body.is-sample-text')].map(e => e.className + ':' + e.textContent.slice(0, 20)).join('|'), tab: cs.tabSize, wrap: cs.whiteSpace, dimOpacity: dcs.opacity, ratio: ratio(rgb(dcs.color), rgb(getComputedStyle(w).backgroundColor)), tokenSame: !token || getComputedStyle(token).color === dcs.color };
    w.classList.remove('fx-code-focusing'); w.querySelector('.code-line:nth-child(2)').classList.remove('is-focus'); return result; })()`);
  if (!code) { problems.push('r292bw4: the Code layout was not added'); return; }
  check(code.samples === '', 'r292bw4 3d: a new Code slide shows example underlines under its code lines: ' + code.samples);
  check(code.tab === '4', 'r292bw4 3b: a tab in code is not 4 wide: ' + code.tab);
  check(/wrap/.test(code.wrap), 'r292bw4 3c: long code lines are cut off, not wrapped: ' + code.wrap);
  check(code.dimOpacity === '1' && code.ratio >= 4.5 && code.tokenSame, 'r292bw4 3a: a dimmed code line is below 4.5:1 ' + JSON.stringify(code));

  // ---- 2: Zoom detail: the last callout does not cover the summary line ----
  if (!await addLayout('zoom detail')) { problems.push('r292bw4 2: + New slide did not open'); return; }
  const zoom = await evaluate(`(() => { const z = document.querySelector('.editor-canvas .fx-zoom-detail'); if (!z) return null;
    z.classList.add('fx-live', 'fx-zd-all'); z.querySelectorAll('.zd-spot').forEach(s => s.classList.add('is-revealed'));
    const caption = z.querySelector('.zd-spot[data-reveal-step="2"] .zd-caption').getBoundingClientRect(), summary = z.querySelector('.zd-summary').getBoundingClientRect();
    return { caption: caption.bottom, summary: summary.top }; })()`);
  check(zoom && zoom.caption <= zoom.summary + 1, 'r292bw4 2: the last Zoom detail callout covers the summary line ' + JSON.stringify(zoom));
}

/** The part, with the helpers of ui_flows.mjs: the four groups in turn. */
export async function r292b(helpers) {
  for (const group of [r292bw1, r292bw2, r292bw3, r292bw4]) await group(helpers);
}
