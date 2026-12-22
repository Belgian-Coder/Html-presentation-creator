// ui_flows part r277a (round 277, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r277a node tests/ui_flows.mjs).
//   P1 F10 on a compact editor opens the More menu.   P3 a slide move that cannot happen says so.   P4 a move says the slide and its place of the total.
//   P5 slide-list options have a place and a total.   P6 panel tabs name the panel they control.   P7 the colour picker is a modal dialog.
//   P8 high contrast: a disabled button is GrayText (the system's own colour: lime in the black theme).   P9 focus stays after Ctrl+S (download path).   P10 Ctrl+Z in the notes box.
import { quiet } from './quiet.mjs';

/** The part, with the helpers of ui_flows.mjs. */
export async function r277a({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const said = () => evaluate(`document.getElementById('srAnnouncer') ? document.getElementById('srAnnouncer').textContent : ''`);

  // ---- P1: a compact window hides the menu bar: F10 opens the More menu ----
  if (!await startEditor(640, 360, false)) { problems.push('r277a: the editor did not open at 640 x 360'); return; }
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  const hidden = await evaluate(`!(document.querySelector('.editor-menubar [data-menu-id]') || {getClientRects: () => []}).getClientRects().length`);
  await key('F10', 'F10', 121); await sleep(400);
  check(hidden && await evaluate(`!!document.querySelector('.editor-more-menu, .editor-layer-list, [data-action="touch-more"][aria-expanded="true"], .editor-history-list')`), 'r277a P1: F10 did not open the More menu (menu bar hidden: ' + hidden + ')');
  check(/Menu/.test(await said()), 'r277a P1: F10 did not say "Menu"');
  await key('Escape', 'Escape', 27);

  // ---- P3, P4, P5, P6, P8 at a normal size ----
  if (!await startEditor(1280, 720, false)) { problems.push('r277a: the editor did not open at 1280 x 720'); return; }
  const inList = () => evaluate(`!!document.activeElement.closest('.editor-slide-list')`);
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  for (let n = 0; n < 6 && !await inList(); n++) await key('F6', 'F6', 117);
  check(await inList(), 'r277a: F6 did not reach the slide list');
  await key('Home', 'Home', 36);
  await key('ArrowUp', 'ArrowUp', 38, 1); await sleep(300);
  check(/already comes in first/.test(await said()), 'r277a P3: Alt+Up on the first slide said "' + await said() + '"');
  await key('ArrowDown', 'ArrowDown', 40, 1); await sleep(300);
  check(/moved to position 2 of \d+/.test(await said()), 'r277a P4: a move said "' + await said() + '"');
  await key('ArrowUp', 'ArrowUp', 38, 1);
  const places = await evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].map(li => li.getAttribute('aria-posinset') + '/' + li.getAttribute('aria-setsize'))`);
  check(places.length > 3 && places.every((place, at) => place === (at + 1) + '/' + places.length), 'r277a P5: slide-list options have no place and total (' + places.slice(0, 3) + ')');
  check(await evaluate(`[...document.querySelectorAll('.editor-tabs [role=tab]')].every(tab => tab.id && document.getElementById(tab.getAttribute('aria-controls')) && document.getElementById(tab.getAttribute('aria-controls')).getAttribute('role') === 'tabpanel')`), 'r277a P6: a panel tab does not name its tab panel');

  // ---- P8: high contrast: a disabled button is GrayText ----
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
  await sleep(400);
  const gray = await evaluate(`(b => b ? getComputedStyle(b).color : 'none')(document.querySelector('.editor-bar [data-action="redo"][disabled], .editor-bar [data-action="undo"][disabled]'))`);
  const grayText = await evaluate(`(e => { e.style.color = 'GrayText'; document.body.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c; })(document.createElement('i'))`);
  check(gray !== 'none' && gray === grayText, 'r277a P8: a disabled button is not GrayText in high contrast (' + gray + ' against ' + grayText + ')');
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'none' }] });

  // ---- P7: the colour picker says it is modal ----
  check(await evaluate(`document.getElementById('colorPopover').getAttribute('aria-modal') === 'true'`), 'r277a P7: the colour picker is not aria-modal');

  // ---- P9: Ctrl+S through the download path keeps the keyboard where it was ----
  await evaluate(`window.showSaveFilePicker = undefined; document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await key('F6', 'F6', 117); const before = await evaluate(`document.activeElement.tagName + '.' + document.activeElement.className`);
  await key('s', 'KeyS', 83, 2); await sleep(1500);
  const after = await evaluate(`document.activeElement.tagName + '.' + document.activeElement.className`);
  check(!/^BODY/.test(before) && !/^BODY/.test(after), 'r277a P9: the keyboard was lost to the page after Ctrl+S (' + before + ' -> ' + after + ')');

  // ---- P10: Ctrl+Z in the Slide tab's notes box: typing is undone by the box; after Tab the change is an editor step that Ctrl+Z takes back and the box shows ----
  await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'slide').click(); 1`); await sleep(500);
  const notes = () => evaluate(`document.querySelector('textarea[data-slide-field="notes"]').value`);
  await evaluate(`document.querySelector('textarea[data-slide-field="notes"]').focus(); 1`);
  const start = await notes();
  await call('Input.insertText', { text: ' typed words' }); await sleep(300);
  await key('z', 'KeyZ', 90, 2); await sleep(500);
  check(await notes() === start, 'r277a P10: Ctrl+Z in the notes box did not take the typing back');
  await call('Input.insertText', { text: ' more' }); await sleep(300);
  await key('Tab', 'Tab', 9); await sleep(500);
  check((await notes()).includes('more'), 'r277a P10: the notes change did not go in');
  await key('z', 'KeyZ', 90, 2); await sleep(600);
  check(await notes() === start, 'r277a P10: Ctrl+Z after the notes change went in left "' + (await notes()).slice(0, 20) + '" in the box');

  // ---- P7b (gate): Tab wraps inside the colour picker in Settings, both ways, without skipping a control ----
  await call('Page.reload', {}); await sleep(2500);
  await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(800);
  await evaluate(`(b => { const tab = b && b.closest('[role=tabpanel]'); const t = tab && document.querySelector('[aria-controls="' + tab.id + '"]'); if (t) t.click(); })(document.getElementById('paletteAccent')); 1`); await sleep(400);
  await evaluate(`document.getElementById('paletteAccent').click(); 1`); await waitFor(`document.getElementById('colorPopover').matches(':popover-open')`, Math.max(3 * 500, 2000)); await quiet(evaluate, 500);
  const open = await evaluate(`document.getElementById('colorPopover').matches(':popover-open')`);
  check(open, 'r277a P7b: the colour picker did not open from Settings');
  if (open) {
    const order = `[...document.getElementById('colorPopover').querySelectorAll('button, input, [tabindex]:not([tabindex="-1"])')].filter(e => !e.disabled && e.getClientRects().length)`;
    await evaluate(`(l => l[l.length - 1].focus())(${order}); 1`);
    await key('Tab', 'Tab', 9); await waitFor(`document.activeElement === (${order})[0]`, Math.max(3 * 200, 2000)); await quiet(evaluate, 200);
    const first = await evaluate(`document.activeElement === (${order})[0]`);
    check(first, 'r277a P7b: Tab on the last control of the colour picker did not land on its first control: ' + await evaluate(`document.activeElement.id || document.activeElement.className`));
    await key('Tab', 'Tab', 9, 8); await waitFor(`(l => document.activeElement === l[l.length - 1])(${order})`, Math.max(3 * 200, 2000)); await quiet(evaluate, 200);
    const last = await evaluate(`(l => document.activeElement === l[l.length - 1])(${order})`);
    check(last, 'r277a P7b: Shift+Tab on the first control of the colour picker did not land on its last control: ' + await evaluate(`document.activeElement.id || document.activeElement.className`));
  }
}
