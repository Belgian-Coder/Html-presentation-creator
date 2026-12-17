// ui_flows part r290b (round 290, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r290b node tests/ui_flows.mjs).
//   B1 the Code layout: the first click takes the window, the next a line; Ctrl+A in a line and a paste keep the lines and indents, clear the lit lines and pick the language; one undo step;
//      the Effect panel's Replace code does the same; the Language label is one word.
//   B2 one title scale: Settings and the editor's windows, the icon tile on the Colours and fonts sheet.   B3 the one close rule: Share and export has the x and a primary Done.
//   B4 a toast in the editor on the editor's type scale.   B5 the Animate menu says why Quick animations waits; the floating bar's sparkle says Animate.
//   B7 the Colours and fonts sheet: the same width at 1366 and 1920, its top at the bar's bottom.   B8 Share and export at most 1400 px wide at 1920.

/** The part, with the helpers of ui_flows.mjs. */
export async function r290b({ call, evaluate, waitFor, sleep, check, problems, startEditor, click }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); };
  const menu = async (menuId, command) => { await evaluate(`document.querySelector('.editor-menubar [data-menu-id="${menuId}"]').click(); 1`); await sleep(350); const found = await evaluate(`(b => { if (!b) return false; b.click(); return true; })(document.querySelector('[data-command="${command}"]'))`); await sleep(900); return found; };
  const codeState = () => evaluate(`(w => w && { rows: [...w.querySelectorAll('.code-line')].map(r => r.textContent), lit: w.querySelectorAll('[data-reveal-step]').length, lang: w.getAttribute('data-lang') || '', tag: (t => t && t.textContent)(w.querySelector('.fx-code-head small')),
    selected: w.classList.contains('is-editor-selected'), lineSelected: !!w.querySelector('.code-line.is-editor-selected') })(document.querySelector('.editor-canvas .fx-code'))`);
  const python = 'def area(r):\n    """Circle."""\n    if r < 0:\n        return 0\n    return 3.14 * r ** 2';

  if (!await startEditor(1366, 768, false)) { problems.push('r290b: the editor did not open at 1366 x 768'); return; }

  // ---- B5: the Animate menu with nothing selected says why Quick animations waits ----
  await evaluate(`document.querySelector('.editor-menubar [data-menu-id="animate"]').click(); 1`); await sleep(400);
  const quick = await evaluate(`(b => b && { off: b.getAttribute('aria-disabled'), line: (h => h && h.getClientRects().length ? h.textContent.trim() : '')(b.querySelector('.menu-hint')) })(document.querySelector('.editor-menubar-menu [data-command="animate-quick"]'))`);
  check(quick && quick.off === 'true' && /first/i.test(quick.line), 'r290b B5: a greyed Quick animations row does not say why on a line of its own ' + JSON.stringify(quick));
  await key('Escape', 'Escape', 27); await sleep(300);

  // ---- B1: a Code slide ----
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('m', 'KeyM', 77, 2);
  if (!await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')`, 5000)) { problems.push('r290b B1: Ctrl+M did not open + New slide'); return; }
  await evaluate(`(i => { i.focus(); i.value = 'code'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')); 1`); await sleep(500);
  await key('Enter', 'Enter', 13); await sleep(1500);
  let now = await codeState();
  if (!now) { problems.push('r290b B1: "code" + Enter did not add the Code layout'); return; }

  await click(`document.querySelector('.editor-canvas .fx-code .code-line:nth-child(3)')`); await sleep(600);
  now = await codeState();
  const crumb = await evaluate(`(b => b ? b.textContent.trim() : '')(document.querySelector('.editor-breadcrumb, .editor-crumbs, [class*="crumb"]'))`);
  check(now.selected && !now.lineSelected, 'r290b B6: the first click on a code line does not take the code window ' + JSON.stringify({ now, crumb }));
  const bar = await evaluate(`(() => { const b = document.querySelector('.editor-quickbar:not([hidden])'), w = document.querySelector('.editor-canvas .fx-code'); if (!b || !w) return null; const r = b.getBoundingClientRect(), h = w.querySelector('.fx-code-head').getBoundingClientRect();
    const a = b.querySelector('[data-action="bar-animate"]'); return { over: r.bottom > h.top + 1 && r.top < h.bottom - 1 && r.right > h.left && r.left < h.right, word: a ? a.textContent.trim() : '' }; })()`);
  check(bar && !bar.over, 'r290b B6: the floating bar covers the code window\'s head ' + JSON.stringify(bar));
  check(bar && bar.word === 'Animate', 'r290b B5: the floating bar\'s sparkle has no Animate label ' + JSON.stringify(bar));
  const label = await evaluate(`(s => s && (f => ({ text: f.firstElementChild.textContent.trim(), lines: Math.round(f.firstElementChild.getBoundingClientRect().height / parseFloat(getComputedStyle(f.firstElementChild).lineHeight || '18')) }))(s.closest('.editor-field')))(document.querySelector('.editor-panel-body select[data-fx-setting="language"]'))`);
  check(label && label.text.startsWith('Language') && label.text.length < 12, 'r290b B6: the code Language label is not one short word ' + JSON.stringify(label));

  await click(`document.querySelector('.editor-canvas .fx-code .code-line:nth-child(3)')`); await sleep(600);
  now = await codeState();
  check(now.lineSelected, 'r290b B6: the second click does not take the line ' + JSON.stringify(now));
  // the line has the keyboard: Ctrl+A, then a paste of Python with indents
  await evaluate(`(r => { r.focus(); const s = getSelection(); s.collapse(r.firstChild || r, 0); })(document.querySelector('.editor-canvas .fx-code .code-line:nth-child(3)')); 1`); await sleep(200);
  await key('a', 'KeyA', 65, 2); await sleep(200);
  const all = await evaluate(`(b => { const s = getSelection(); return s.rangeCount > 0 && s.getRangeAt(0).toString().replace(/\\s+/g, '').length >= b.textContent.replace(/\\s+/g, '').length - 1; })(document.querySelector('.editor-canvas .fx-code-body'))`);
  check(all, 'r290b B1: Ctrl+A in a code line does not select the whole code');
  await evaluate(`(() => { const d = new DataTransfer(); d.setData('text/plain', ${JSON.stringify(python)}); (document.activeElement || document.body).dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })(); 1`); await sleep(1200);
  now = await codeState();
  check(now && now.rows.length === 5 && now.rows[1] === '    """Circle."""' && now.rows[3] === '        return 0' && now.lit === 0 && now.lang === 'python' && now.tag === 'Python',
    'r290b B1: a paste over the whole code does not keep its lines and indents, clear the lit lines and pick Python ' + JSON.stringify(now));
  const coloured = await evaluate(`!!document.querySelector('.editor-canvas .fx-code .code-line .tok-k')`);
  check(coloured, 'r290b B1: the pasted code is not coloured');
  const undoLabel = await evaluate(`(b => b && (b.title || b.getAttribute('aria-label') || ''))(document.querySelector('.editor-bar [data-action="undo"]'))`);
  await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await sleep(900);
  now = await codeState();
  check(now && now.rows.length === 6 && now.lit > 0 && now.lang === 'js', 'r290b B1: one Undo does not bring the example code back ' + JSON.stringify({ now, undoLabel }));

  // ---- B1: Replace code in the Effect panel ----
  await click(`document.querySelector('.editor-canvas .fx-code .fx-code-head')`); await sleep(700);
  const box = await evaluate(`(t => t && { rows: t.closest('.editor-field').querySelectorAll('[data-fx-row]').length, shown: t.getClientRects().length > 0, label: t.closest('.editor-field').firstElementChild.textContent.trim() })(document.querySelector('.editor-panel-body textarea[data-fx-setting="replace"]'))`);
  check(box && box.shown && box.rows === 0 && /Replace code/.test(box.label), 'r290b B1: the Effect panel has no Replace code box ' + JSON.stringify(box));
  if (box) {
    await evaluate(`(t => { t.focus(); t.value = ${JSON.stringify('{\n  "name": "deck",\n  "slides": [1, 2]\n}')}; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.editor-panel-body textarea[data-fx-setting="replace"]')); 1`); await sleep(1200);
    now = await codeState();
    check(now && now.rows.length === 4 && now.rows[1] === '  "name": "deck",' && now.lit === 0 && now.lang === 'json', 'r290b B1: Replace code does not write the lines with their indents, clear the lit lines and pick JSON ' + JSON.stringify(now));
  }

  // ---- B4: a toast in the editor ----
  await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await sleep(500);
  const toast = await evaluate(`(t => t && { size: getComputedStyle(t).fontSize, button: (b => b && { size: getComputedStyle(b).fontSize, radius: getComputedStyle(b).borderTopLeftRadius, height: Math.round(b.getBoundingClientRect().height) })(t.querySelector('button')) })([...document.querySelectorAll('.toast')].find(t => t.getClientRects().length && !t.hidden))`);
  check(toast && toast.size === '14px' && (!toast.button || (toast.button.size === '14px' && toast.button.height <= 34)), 'r290b B4: a toast in the editor is not on the editor\'s type scale ' + JSON.stringify(toast));

  // ---- B2 and B7: the Colours and fonts sheet ----
  const sheet = async () => evaluate(`(() => { const c = document.querySelector('.settings-panel.is-side-sheet:not([hidden]) .settings-card'), bar = document.querySelector('.editor-bar'); if (!c) return null; const r = c.getBoundingClientRect(), h = c.querySelector('.settings-header > h2');
    return { width: Math.round(r.width), top: Math.round(r.top), bar: Math.round(bar.getBoundingClientRect().bottom), tile: getComputedStyle(h, '::before').width, size: getComputedStyle(h).fontSize, weight: getComputedStyle(h).fontWeight }; })()`);
  await key('Escape', 'Escape', 27); await sleep(300);
  if (!await menu('format', 'theme-colours')) problems.push('r290b B7: Format has no Colours and fonts');
  await sleep(600);
  const small = await sheet();
  await key('Escape', 'Escape', 27); await sleep(700);
  const dialogTitle = async () => { if (!await menu('file', 'share-export')) return null; await sleep(400); const out = await evaluate(`(h => h && { size: getComputedStyle(h).fontSize, weight: getComputedStyle(h).fontWeight })(document.querySelector('.editor-dialog:not([hidden]) .editor-dialog-head h2'))`); return out; };
  const title = await dialogTitle();
  check(small && title && small.size === title.size && small.weight === title.weight && small.tile === '34px', 'r290b B2: the Colours and fonts title is not on the windows\' title scale with its icon tile ' + JSON.stringify({ small, title }));
  const close = await evaluate(`(h => h && { done: (b => b && b.getClientRects().length > 0 && b.classList.contains('is-primary'))(h.querySelector('[data-action="close-dialog"]:not(.editor-dialog-x)')), x: (b => !!b && b.getClientRects().length > 0 && Math.round(b.getBoundingClientRect().width))(h.querySelector('.editor-dialog-x')) })(document.querySelector('.editor-dialog:not([hidden]) .editor-dialog-head'))`);
  check(close && close.done && close.x === 34, 'r290b B3: Share and export does not show the 34 px x and a primary Done ' + JSON.stringify(close));
  await key('Escape', 'Escape', 27); await sleep(500);

  await call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false }); await sleep(900);
  if (!await menu('format', 'theme-colours')) problems.push('r290b B7: Format has no Colours and fonts at 1920');
  await sleep(600);
  const big = await sheet();
  check(small && big && small.width <= 560 && big.width <= 560 && Math.abs(big.width - small.width) <= 20 && small.top === small.bar && big.top === big.bar, 'r290b B7: the Colours and fonts sheet is not the same width at 1366 and 1920, or leaves a seam under the bar ' + JSON.stringify({ small, big }));
  await key('Escape', 'Escape', 27); await sleep(700);

  // ---- B8: Share and export at 1920 ----
  if (!await menu('file', 'share-export')) problems.push('r290b B8: File has no Share and export');
  await sleep(500);
  const share = await evaluate(`(c => c && { width: Math.round(c.getBoundingClientRect().width), text: (t => t && parseFloat(getComputedStyle(t).fontSize))(c.querySelector('.share-text')) })(document.querySelector('.editor-dialog:not([hidden]) .editor-dialog-card'))`);
  check(share && share.width <= 1400 && share.width >= 1000 && (!share.text || share.text >= 15), 'r290b B8: Share and export at 1920 is wider than 1400 px or its words are small ' + JSON.stringify(share));
  await key('Escape', 'Escape', 27); await sleep(500);
}
