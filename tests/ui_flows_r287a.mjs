// ui_flows part r287a (round 287, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r287a node tests/ui_flows.mjs).
//   S1 Share and export opens with three cards that fit without scrolling at 1366x768 and 1920x1080, and a More formats... button (closed).
//   S2 More formats... opens with Enter, shows the other six cards, and closes again; its state is aria-expanded.
//   S3 Ctrl+K: "carousel", "narrated" and "show pack" find Share and export, and no row of their own for those copies.
//   (A card inside More formats that Show me asks for opens it and holds the keyboard: tests/ui_flows_ai251.mjs L1.)

/** The part, with the helpers of ui_flows.mjs. */
export async function r287a({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const enter = async () => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(300); };   // (a key press that makes a button click)
  const palette = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(700); };
  const labels = () => evaluate(`[...document.querySelectorAll('.editor-palette .palette-label')].map(e => e.textContent.trim())`);

  for (const [width, height] of [[1366, 768], [1920, 1080]]) {
    const where = `r287a ${width}x${height}`;
    if (!await startEditor(width, height, false)) { problems.push(where + ': the editor did not open'); continue; }
    await palette('share and export'); await key('Enter', 'Enter', 13); await sleep(1200);
    const first = await evaluate(`(() => { const win = document.querySelector('.editor-dialog-card'), toggle = document.querySelector('.share-more-toggle'); if (!win || !toggle) return null;
      const shown = [...document.querySelectorAll('.share-card')].filter(e => e.getClientRects().length), box = win.getBoundingClientRect();
      return { names: shown.map(e => e.querySelector('h3').textContent.trim()), expanded: toggle.getAttribute('aria-expanded'), hidden: document.querySelector('#shareMore').hidden, controls: toggle.getAttribute('aria-controls'), tall: win.scrollHeight - win.clientHeight,
        below: Math.round(Math.max(...shown.map(e => e.getBoundingClientRect().bottom), toggle.getBoundingClientRect().bottom) - Math.min(box.bottom, innerHeight)), label: toggle.textContent.trim() }; })()`);
    check(first && first.names.join('|') === 'Send to the audience|Print or PDF|Get feedback', where + ': the first screen of Share and export does not show exactly the three cards: ' + JSON.stringify(first));
    if (!first) { await key('Escape', 'Escape', 27); continue; }
    check(first.tall <= 1 && first.below <= 0, where + ': the three cards and More formats... do not fit without scrolling: ' + JSON.stringify(first));
    check(first.expanded === 'false' && first.hidden && first.controls === 'shareMore' && /^More formats/.test(first.label), where + ': More formats... is not a closed disclosure: ' + JSON.stringify(first));
    // the keyboard: Enter on the button opens it, Enter again closes it (round 298: the Narrated lesson is a full card there too, with no narration yet)
    await evaluate(`document.querySelector('.share-more-toggle').focus(); 1`); await enter(); await sleep(100);
    const open = await evaluate(`({ expanded: document.querySelector('.share-more-toggle').getAttribute('aria-expanded'), cards: [...document.querySelectorAll('.share-card:not(.is-off)')].filter(e => e.getClientRects().length).map(e => e.dataset.card), focus: document.activeElement.classList.contains('share-more-toggle') })`);
    check(open.expanded === 'true' && open.cards.length === 10 && ['selfrunning', 'colleague', 'elsewhere', 'images', 'video', 'reading', 'language'].every(id => open.cards.includes(id)) && open.focus, where + ': Enter on More formats... does not show the other cards and keep the keyboard on it: ' + JSON.stringify(open));
    await enter();
    check(await evaluate(`document.querySelector('.share-more-toggle').getAttribute('aria-expanded') === 'false' && document.querySelector('#shareMore').hidden`), where + ': a second Enter does not close More formats...');
    await key('Escape', 'Escape', 27); await sleep(400);
  }

  // ---- S3: Ctrl+K finds Share and export for the copies it offers as choices ----
  if (!await startEditor(1366, 768, false)) { problems.push('r287a: the editor did not open for the palette'); return; }
  for (const [words, hidden] of [['carousel', /^Carousel/i], ['narrated', /save a narrated/i], ['show pack', /show pack/i], ['handout', /print a handout/i]]) {
    await palette(words);
    const rows = await labels();
    check(rows.some(label => /^Share and export/.test(label)) && !rows.some(label => hidden.test(label)), `r287a S3: Ctrl+K "${words}" should list Share and export and no row of its own: ` + JSON.stringify(rows));
    await key('Escape', 'Escape', 27);
  }
  await palette('pdf'); const pdf = await labels(); check(pdf.some(label => /PDF/.test(label)), 'r287a S3: Ctrl+K "pdf" lost its PDF row: ' + JSON.stringify(pdf)); await key('Escape', 'Escape', 27);
  await palette('powerpoint'); const ppt = await labels(); check(ppt.some(label => /PowerPoint/i.test(label)), 'r287a S3: Ctrl+K "powerpoint" lost its row: ' + JSON.stringify(ppt)); await key('Escape', 'Escape', 27);
}
