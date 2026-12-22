// ui_flows part r320 (round 320): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r320 node tests/ui_flows.mjs).
//   T1 The pointer on a theme tile shows that theme and writes nothing in this browser (the audience window and a reload keep the real one); a click keeps it.
//   V1 Talk versions opens with the keyboard on the version that is open, and the arrows of a slide stand in the middle of their buttons.
//   S1 A Share card that a command points at does not play its entrance again when the mark goes.

/** The part, with the helpers of ui_flows.mjs. */
export async function r320({ call, evaluate, waitFor, check, freshPage, startEditor, page }) {
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });

  // ---- T1 ----
  await freshPage();
  await waitFor(`!!document.querySelector('#stage > .scene.is-active')`, 8000);
  await evaluate(`document.getElementById('btnSettings').click(); 1`);
  await waitFor(`!!document.querySelector('#settingsNav button[data-page=look]')`, 5000);
  await evaluate(`document.querySelector('#settingsNav button[data-page=look]').click(); 1`);
  const other = `document.querySelector('#themePane .gallery-tile:not(.is-current)')`, colour = `getComputedStyle(document.documentElement).getPropertyValue('--color-background').trim()`;
  if (!await waitFor(`!!${other}`, 5000)) { check(false, 'r320 T1: no theme tiles'); return; }
  const kept = `JSON.stringify(Object.keys(localStorage).filter(key => /theme|colors|backdrop/i.test(key)).sort().map(key => [key, localStorage.getItem(key)]))`;
  const before = await evaluate(kept), look = await evaluate(colour);
  const move = (x, y) => call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
  await evaluate(`${other}.scrollIntoView({ block: 'center' }); 1`);
  const at = await evaluate(`(r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 }))(${other}.getBoundingClientRect())`);
  await move(at.x - 12, at.y); await move(at.x, at.y);
  check(await waitFor(`${colour} !== ${JSON.stringify(look)}`, 4000), 'r320 T1: the pointer on a theme does not show it');
  check(await evaluate(kept) === before, 'r320 T1: a theme that is only tried out is written in this browser: ' + await evaluate(kept));
  await move(2, 2);
  check(await waitFor(`${colour} === ${JSON.stringify(look)}`, 4000), 'r320 T1: the real theme does not come back');
  await evaluate(`${other}.click(); 1`);
  check(await waitFor(`${kept} !== ${JSON.stringify(before)}`, 5000), 'r320 T1: a theme that is chosen is not kept');

  // ---- V1 ----
  if (!await startEditor(1366, 768, false, page, 'title')) { check(false, 'r320: the editor did not open'); return; }
  const menu = async (id, command) => {
    await evaluate(`document.getElementById('editorMenu-${id}').click(); 1`);
    const row = `document.querySelector('.editor-menubar-menu [data-command="${command}"]')`;
    if (!await waitFor(`!!${row}`, 4000)) return false;
    await evaluate(`${row}.click(); 1`);
    return true;
  };
  if (await menu('slide', 'talk-versions') && await waitFor(`!!document.querySelector('.editor-routes [data-route-move]')`, 5000)) {
    check(await waitFor(`document.activeElement?.matches('.editor-route-tabs [aria-selected="true"]')`, 3000), 'r320 V1: the keyboard is not on the open version: ' + await evaluate(`document.activeElement?.outerHTML.slice(0, 160)`));
    const off = await evaluate(`(button => { const range = document.createRange(); range.selectNodeContents(button); const a = range.getBoundingClientRect(), b = button.getBoundingClientRect(); return [a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2].map(Math.round); })(document.querySelector('.editor-routes [data-route-move]:not(:disabled)'))`);
    check(off.every(px => Math.abs(px) <= 2), 'r320 V1: the arrow stands beside the middle of its button by ' + off + ' px');
    await evaluate(`document.querySelector('.editor-dialog:not([hidden]) [data-action="dialog-close"], .editor-dialog:not([hidden]) .editor-dialog-close')?.click(); 1`);
  } else check(false, 'r320 V1: Talk versions did not open');

  // ---- S1 ----
  if (await menu('file', 'share-export') && await waitFor(`!!document.querySelector('.share-card')`, 8000)) {
    const names = await evaluate(`(card => { const plain = getComputedStyle(card).animationName; card.classList.add('is-shown-me'); const marked = getComputedStyle(card).animationName; card.classList.remove('is-shown-me'); return { plain, marked }; })(document.querySelector('.share-card'))`);
    check(names.plain === 'none' || names.marked.split(', ').includes(names.plain), 'r320 S1: the entrance of a card would play again ' + JSON.stringify(names));
  } else check(false, 'r320 S1: Share and export did not open');
}
