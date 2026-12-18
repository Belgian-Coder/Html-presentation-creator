// ui_flows part r266b (round 266, fixer B, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r266b node tests/ui_flows.mjs).
//   E1 Layers rows keep their room for the name (the buttons come out on hover), E2 Translations rows have three columns, E5 Share and export is no wider than 1200 px and has one way out (round 293: its × Close, no Done),
//   E6 Esc from Check my slides (opened from the Edit menu) goes back to the Edit menu button, E7 Ready to present has one main button, E10 the Comments tab has an Add button that adds,
//   E11 the slide area shows a ring when Tab or F6 brings the keyboard there.

/** The part, with the helpers of ui_flows.mjs. */
export async function r266b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(300); };
  const command = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(900); };
  const menu = (id, row) => evaluate(`(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); document.querySelector('.editor-menubar [data-menu-id="${id}"]').click(); await wait(350); const b = document.querySelector('.editor-menubar-menu [data-command="${row}"]'); if (!b) return null; b.click(); return 1; })()`);
  const mouse = (kind, x, y) => call('Input.dispatchMouseEvent', { type: kind, x, y, button: 'left', clickCount: 1 });
  if (!await startEditor(1366, 768, false)) { problems.push('r266b: the editor did not open'); return; }

  // ---- E1: the Layers tab ----
  await evaluate(`document.querySelector('.editor-tabs [data-tab="layers"]').click(); 1`); await sleep(700);
  const layers = await evaluate(`(() => { const rows = [...document.querySelectorAll('.layer-row')].filter(r => r.getClientRects().length && !r.classList.contains('is-selected')); const row = rows[0]; if (!row) return null; const label = row.querySelector('.layer-label').getBoundingClientRect(), box = row.getBoundingClientRect(); const hidden = [...row.querySelectorAll('.layer-toggle:not(.is-on), .layer-act')].every(b => getComputedStyle(b).position === 'absolute' && getComputedStyle(b).opacity === '0'); return { gap: Math.round(box.right - label.right), hidden }; })()`);
  check(layers && layers.hidden && layers.gap < 14, 'r266b E1: an idle Layers row still holds room for its buttons ' + JSON.stringify(layers));
  const layersHover = await evaluate(`(() => { const row = [...document.querySelectorAll('.layer-row')].find(r => r.getClientRects().length && !r.classList.contains('is-selected')); row.querySelector('.layer-label').focus(); const b = row.querySelector('.layer-toggle, .layer-act'); return getComputedStyle(b).position; })()`);
  check(layersHover.startsWith('static'), 'r266b E1: a focused Layers row hides its buttons');

  // ---- E2: Translations ----
  await command('Translations');
  if (await evaluate(`!!document.querySelector('.trans')`)) {
    await evaluate(`document.querySelector('[data-trans="io-menu"]').click(); 1`); await sleep(200);
    await evaluate(`document.querySelector('[data-trans="add"]').click(); 1`); await sleep(300);
    await evaluate(`(c => { const s = document.querySelector('.trans-choice'); s.value = [...s.options].map(o => o.value).includes(c) ? c : '__other'; s.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('.trans-code').value = c; })('de')`); await sleep(200);
    await evaluate(`document.querySelector('[data-trans="add-ok"]').click(); 1`); await sleep(1500);
    const rows = await evaluate(`(() => { const row = document.querySelector('.trans-row:not([hidden])'); if (!row) return null; const o = row.querySelector('.trans-original').getBoundingClientRect(), a = row.querySelector('.trans-actions').getBoundingClientRect(), t = row.querySelector('textarea, .trans-field').getBoundingClientRect(); return { columns: getComputedStyle(row).gridTemplateColumns.split(' ').length, under: a.top >= o.bottom - 2 && Math.abs(a.left - o.left) < 3, right: Math.round(row.getBoundingClientRect().right - t.right), border: getComputedStyle(row.querySelector('textarea')).borderTopWidth }; })()`);
    check(rows && rows.columns === 3 && rows.under && rows.right < 24, 'r266b E2: a translation row is not three columns with its buttons under the original ' + JSON.stringify(rows));
    check(rows && rows.border === '1px', 'r266b E12: a translation field has no 1 px edge ' + JSON.stringify(rows));
    await evaluate(`document.querySelector('[data-action="close-dialog"]').click(); 1`); await sleep(500);
  } else problems.push('r266b: the Translations window did not open');

  // ---- E5: Share and export ----
  await command('Share and export');
  const share = await evaluate(`(() => { const c = document.querySelector('.editor-dialog-card'); const shown = [...document.querySelectorAll('.editor-dialog-head button')].filter(b => b.getClientRects().length), done = shown.filter(b => /^Done$/.test(b.textContent.trim())).length, close = shown.filter(b => b.getAttribute('aria-label') === 'Close' && b.getBoundingClientRect().width >= 24 && b.getBoundingClientRect().height >= 24).length; return { width: Math.round(c.getBoundingClientRect().width), done, close }; })()`);
  check(share.width <= 1200 && share.done === 0 && share.close === 1, 'r266b E5: Share and export is too wide or has not one way out, its \u00d7 Close (round 293: no Done beside it) ' + JSON.stringify(share));
  await key('Escape', 'Escape', 27); await sleep(500);

  // ---- E7: Ready to present has one main button ----
  await command('Ready to present');
  const ready = await evaluate(`(() => { const d = document.querySelector('.editor-dialog'); const done = d.querySelector('[data-action="close-dialog"]'), play = d.querySelector('[data-ready="preview"]'); return { done: done.classList.contains('is-primary'), play: play.classList.contains('is-primary') }; })()`);
  check(ready.done !== ready.play, 'r266b E7: Ready to present has two main buttons or none ' + JSON.stringify(ready));
  await key('Escape', 'Escape', 27); await sleep(500);

  // ---- E6: Esc from Check my slides goes back to the Edit menu ----
  await menu('edit', 'check-deck'); await sleep(1200);
  await evaluate(`(b => b && b.focus())(document.querySelector('.editor-panel-body button')); 1`);
  await key('Escape', 'Escape', 27);
  const back = await evaluate(`document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.menuId : null`);
  check(back === 'edit', 'r266b E6: Esc from Check my slides did not go back to the Edit menu button (' + back + ')');

  // ---- E10: the Comments tab ----
  await evaluate(`document.querySelector('.editor-tabs [data-tab="comments"]').click(); 1`); await sleep(600);
  const empty = await evaluate(`(() => { const add = document.querySelector('[data-action="comment-add"]'); const list = document.querySelector('.comment-list'), form = document.querySelector('.comment-new'); return add ? { disabled: add.disabled, emptyFirst: !list.querySelector('.comment-card') ? list.compareDocumentPosition(form) === 4 : true } : null; })()`);
  check(empty && empty.emptyFirst, 'r266b E10: the Comments tab has no Add button, or the empty state is below the form ' + JSON.stringify(empty));
  const at = await evaluate(`(e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })(document.querySelector('.editor-canvas .scene.is-active :is(h1, h2)'))`);
  await mouse('mousePressed', at.x, at.y); await mouse('mouseReleased', at.x, at.y); await sleep(600);
  await evaluate(`document.querySelector('.editor-tabs [data-tab="comments"]').click(); 1`); await sleep(500);
  await evaluate(`(f => { f.value = 'Check this title'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.comment-new')); document.querySelector('[data-action="comment-add"]').click(); 1`); await sleep(800);
  const added = await evaluate(`document.querySelectorAll('.comment-card').length`);
  check(added >= 1, 'r266b E10: Add did not add the comment ' + added);

  // ---- E11: the slide area shows a ring when the keyboard arrives ----
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  let ring = null;
  for (let i = 0; i < 8 && !ring; i++) { await key('F6', 'F6', 117); ring = await evaluate(`(c => c && c === document.activeElement ? getComputedStyle(c).outlineStyle : null)(document.querySelector('.editor-canvas'))`); }
  check(ring && ring !== 'none', 'r266b E11: no ring on the slide area when F6 brings the keyboard there ' + JSON.stringify(ring));
}
