// ui_flows part r261b (round 261, fixer B, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r261b node tests/ui_flows.mjs).
//   Ready to present lists an unfinished slide (all example words) with Go to and one Delete unfinished slides, never empties it, and is a narrow card when short;
//   the + Slide search finds Empty slide by "blank", "leeg", "vide"; Ctrl+K lists what can run before what is greyed, and "help" does not start with the AI assistant.

/** The part, with the helpers of ui_flows.mjs. */
export async function r261b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const command = async (words, enter = true) => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); if (enter) { await key('Enter', 'Enter', 13); await sleep(800); } };
  const undoSteps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
  const slides = () => evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].length`);
  const paletteRows = () => evaluate(`[...document.querySelectorAll('.editor-palette .palette-row')].map(row => row.textContent.trim().replace(/\\s+/g, ' ').slice(0, 60) + (row.classList.contains('is-disabled') || row.getAttribute('aria-disabled') === 'true' ? ' [off]' : ''))`);

  if (!await startEditor(1366, 900, false)) { problems.push('r261b: the editor did not open'); return; }

  // ---- E6, E7: the palette ----
  for (const words of ['help', 'size', 'slide']) {
    await command(words, false);
    const rows = await paletteRows();
    if (words === 'help') check(!/AI assistant/.test(rows[0] || ''), 'r261b: E7 Ctrl+K "help" starts with the AI assistant: ' + rows[0]);
    const firstOff = rows.findIndex(text => /\[off\]$/.test(text)), lastOn = rows.map(text => !/\[off\]$/.test(text)).lastIndexOf(true);
    check(firstOff < 0 || firstOff > lastOn, 'r261b: E6 Ctrl+K "' + words + '" lists a greyed command before one that can run: ' + JSON.stringify(rows.slice(0, 8)));
    await key('Escape', 'Escape', 27); await sleep(300);
  }

  // ---- E5: + Slide search ----
  for (const [word, wanted] of [['blank', /Empty slide/], ['leeg', /Empty slide/], ['vide', /Empty slide/], ['kernpunten', /bullet/i]]) {
    await evaluate(`(() => { const b = document.querySelector('.editor [data-action="add-slide"]'); if (b) b.click(); return !!b; })()`);
    await waitFor(`!!document.querySelector('.editor-template-grid .layout-tile')`, 8000);
    await evaluate(`(() => { const i = document.querySelector('.editor-dialog:not([hidden]) input[type="search"], .editor-dialog:not([hidden]) .layout-search input'); i.focus(); return !!i; })()`);
    await call('Input.insertText', { text: word }); await sleep(700);
    const names = await evaluate(`[...document.querySelectorAll('.editor-template-grid .layout-tile')].filter(t => !t.hidden && getComputedStyle(t).display !== 'none').slice(0, 4).map(t => t.textContent.trim().replace(/\\s+/g, ' '))`);
    check(names.some(text => wanted.test(text)), 'r261b: E5 + Slide search "' + word + '" does not find ' + wanted + ': ' + JSON.stringify(names));
    await key('Escape', 'Escape', 27); await sleep(300);
    if (await evaluate(`!!document.querySelector('.editor-dialog:not([hidden])')`)) { await key('Escape', 'Escape', 27); await sleep(300); }
  }

  // ---- E4, E10: an example slide is listed, never emptied, and one button deletes it ----
  await command('New slide'); await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .layout-tile')`, 8000);
  await evaluate(`document.querySelector('.editor-template-grid button[data-template="template-title-bullets"]').click(); 1`); await sleep(1200);
  const count0 = await slides();
  await command('Ready to present');
  await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .editor-ready')`, 8000);
  const info = await evaluate(`(w => ({ text: w.textContent, rows: w.querySelectorAll('.editor-ready-list li').length, del: !!w.querySelector('[data-ready="delete-unfinished"]'), card: document.querySelector('.editor-dialog:not([hidden]) .editor-dialog-card').getBoundingClientRect().width }))(document.querySelector('.editor-dialog:not([hidden]) .editor-ready'))`);
  check(info.del && /unfinished slide/.test(info.text), 'r261b: E4 Ready to present does not list the unfinished slide: ' + info.text.slice(0, 300));
  check(!/Removed \d+ example/.test(info.text), 'r261b: E4 Ready to present emptied the example slide: ' + info.text.slice(0, 200));
  check(info.card < 700, 'r261b: E10 the Ready dialog is ' + info.card + ' px wide for a short list');
  const before = await undoSteps();
  await evaluate(`document.querySelector('[data-ready="delete-unfinished"]').click(); 1`); await sleep(900);
  check(await slides() === count0 - 1, 'r261b: E4 Delete unfinished slides did not remove the slide: ' + count0 + ' -> ' + await slides());
  check(await undoSteps() === before + 1, 'r261b: E4 Delete unfinished slides is not one undo step');
  await key('Escape', 'Escape', 27); await sleep(300);

  // ---- G1: an unfinished slide with the author's own picture is kept ----
  await command('New slide'); await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .layout-tile')`, 8000);
  await evaluate(`document.querySelector('.editor-template-grid button[data-template="template-title-bullets"]').click(); 1`); await sleep(1200);
  await evaluate(`(() => { const s = document.querySelector('.editor-canvas .scene.is-active, .editor-canvas .scene'); const i = document.createElement('img'); i.setAttribute('data-asset', 'img/mine.png'); i.setAttribute('alt', 'mine'); i.style.width = '40px'; (s.querySelector('.slide-body, .content') || s).appendChild(i); const t = s.querySelector('[contenteditable="true"]'); if (t) t.focus(); return !!t; })()`);
  await call('Input.insertText', { text: ' x' }); await sleep(500);
  await evaluate(`document.activeElement && document.activeElement.blur(); 1`); await sleep(500);
  await command('Ready to present');
  await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .editor-ready')`, 8000);
  const own = await evaluate(`!!document.querySelector('[data-ready="delete-unfinished"]')`);
  check(!own, 'r261b: G1 Ready to present offers to delete a slide that holds the author\'s own picture');
  await key('Escape', 'Escape', 27); await sleep(300);

  // ---- G4: greyed groups have their own heading ----
  await command('slide', false);
  const heads = await evaluate(`[...document.querySelectorAll('.editor-palette .palette-heading')].map(h => h.textContent.trim())`);
  check(new Set(heads).size === heads.length, 'r261b: G4 Ctrl+K repeats a group heading: ' + JSON.stringify(heads));
  await key('Escape', 'Escape', 27); await sleep(300);

  // ---- E9: Edit as a grid has no blank column left of the preview ----
  await command('Insert chart'); await sleep(1200);
  const opened = await evaluate(`(b => { if (!b) return false; b.click(); return true; })(document.querySelector('.editor .editor-grid-open'))`);
  if (opened) {
    await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .is-grid-window .data-grid')`, 8000); await sleep(600);
    const gap = await evaluate(`(() => { const box = document.querySelector('.editor-dialog:not([hidden]) .is-grid-window'), card = box.closest('.editor-dialog-card'), kids = [...box.querySelectorAll('.data-grid, .grid-preview, .data-tools')].map(e => { const r = e.getBoundingClientRect(); return [e.className.slice(0, 20), Math.round(r.left), Math.round(r.width)]; }); const c = card.getBoundingClientRect(); return { card: [Math.round(c.left), Math.round(c.width)], kids, boxLeft: Math.round(box.getBoundingClientRect().left), cols: getComputedStyle(box).gridTemplateColumns, last: Math.round(Math.max(...[...box.querySelectorAll('.data-tools > *')].map(e => e.getBoundingClientRect().right))), rows: [...new Set([...box.querySelectorAll('.data-tools > *')].map(e => Math.round(e.getBoundingClientRect().top)))].length }; })()`);
    check(gap.rows > 1 || gap.kids.find(k => k[0] === 'grid-preview')[1] - gap.last < 40, 'r261b: E9 Edit as a grid leaves a blank stretch left of the preview: ' + JSON.stringify(gap));
  } else problems.push('r261b: no Edit as a grid button after Insert chart');
}
