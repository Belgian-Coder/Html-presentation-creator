// ui_flows part r274b (round 274, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r274b node tests/ui_flows.mjs).
//   E2 Hide slide acts on every picked slide in one undo step, the menu says how many.   E3 Find has Whole word (letters of any language).
//   E4 Replace all says that translations may be out of date.   E6 inserting a reusable block says where.   E7 Move up/down show Alt+Up/Down, Ctrl+D in the slide list copies the slide.
import { quiet } from './quiet.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolve } from 'node:path';

/** The part, with the helpers of ui_flows.mjs. */
export async function r274b({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps)`);
  const toast = () => evaluate(`(document.querySelector('.toast') || {}).textContent || ''`);
  const press = async (selector, modifiers = 0) => {
    const at = await evaluate(`(e => { if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(document.querySelector(${JSON.stringify(selector)}))`);
    if (!at) return false;
    await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at[0], y: at[1], button: 'none' });
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: at[0], y: at[1], button: 'left', clickCount: 1, modifiers });
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at[0], y: at[1], button: 'left', clickCount: 1, modifiers });
    await sleep(350); return true;
  };
  const menuRow = async (menu, command) => { await evaluate(`document.querySelector('[data-menu-id="${menu}"]').click(); 1`); await sleep(300); return evaluate(`(b => b ? { text: b.textContent.trim(), keys: (b.querySelector('.menu-keys, kbd, .palette-keys') || {}).textContent || '', off: b.getAttribute('aria-disabled') === 'true' } : null)(document.querySelector('[data-command="${command}"]'))`); };
  const slideCount = () => evaluate(`document.querySelectorAll('.editor-slide-list li[data-index]').length`);
  const hiddenCount = () => evaluate(`document.querySelectorAll('.editor-slide-list li[data-index] section.scene[data-skip]').length`);

  // a copy of the page with a Dutch translation on its first heading (E4)
  const copy = join(tmpdir(), 'deck-r274b.html');
  let html = readFileSync(resolve('Presentation.html'), 'utf8');
  html = html.replace(/(<div[^>]*id="deck")/, `$1 data-languages='[{"code":"nl","name":"Nederlands"}]'`).replace(/<h1(?=[\s>])/, '<h1 data-tr-nl="Vertaalde kop"');
  writeFileSync(copy, html);
  if (!await startEditor(1366, 900, false, copy)) { problems.push('r274b: the editor did not open'); return; }

  // ---- E2: two picked slides, Hide slide takes both, one undo step ----
  await press('.editor-slide-list li[data-index="0"]'); await press('.editor-slide-list li[data-index="1"]', 2);
  const row = await menuRow('slide', 'slide-skip');
  check(row && /Hide 2 slides/.test(row.text), 'r274b E2: the Slide menu does not say how many slides it hides: ' + JSON.stringify(row));
  const s0 = await steps(), h0 = await hiddenCount();
  await evaluate(`document.querySelector('[data-command="slide-skip"]').click(); 1`); await sleep(600);
  const h1 = await hiddenCount();
  check(h1 === h0 + 2 && await steps() === s0 + 1, 'r274b E2: Hide slide did not hide both picked slides in one undo step: ' + [h0, h1, s0, await steps()]);
  await key('z', 'KeyZ', 90, 2); await sleep(400);
  check(await hiddenCount() === h0, 'r274b E2: one undo did not bring both slides back');
  await key('Escape', 'Escape', 27);

  // ---- G1: the open slide is hidden and three are picked: the row says Show 3 slides, and one press shows all three ----
  await press('.editor-slide-list li[data-index="0"]'); await press('.editor-slide-list li[data-index="1"]', 2); await press('.editor-slide-list li[data-index="2"]', 2);
  const gs0 = await steps(), gh0 = await hiddenCount();
  await menuRow('slide', 'slide-skip'); await evaluate(`document.querySelector('[data-command="slide-skip"]').click(); 1`); await sleep(600);
  check(await hiddenCount() === gh0 + 3, 'r274b G1: the setup did not hide three slides');
  const showRow = await menuRow('slide', 'slide-skip');
  check(showRow && /Show 3 slides/.test(showRow.text), 'r274b G1: the row does not say Show 3 slides while the open slide is hidden: ' + JSON.stringify(showRow));
  await evaluate(`document.querySelector('[data-command="slide-skip"]').click(); 1`); await sleep(600);
  check(await hiddenCount() === gh0 && await steps() === gs0 + 2, 'r274b G1: the press did not show all three in one undo step: ' + [gh0, await hiddenCount(), gs0, await steps()]);
  await key('Escape', 'Escape', 27);

  // ---- E7: the keys show; Ctrl+D with the slide list focused copies the slide ----
  const up = await menuRow('slide', 'slide-up');
  check(up && /Alt/.test(up.keys + up.text), 'r274b E7: Move up shows no Alt+Up key: ' + JSON.stringify(up));
  await key('Escape', 'Escape', 27);
  await press('.editor-slide-list li[data-index="2"]');
  await evaluate(`document.querySelector('.editor-slide-list li[tabindex="0"]').focus(); 1`);
  const n0 = await slideCount(); await key('d', 'KeyD', 68, 2); await sleep(700);
  check(await slideCount() === n0 + 1, 'r274b E7: Ctrl+D in the slide list did not copy the slide: ' + n0 + ' -> ' + await slideCount());
  await key('z', 'KeyZ', 90, 2); await sleep(400);

  // ---- E3: Whole word, with letters of other languages ----
  await press('.editor-slide-list li[data-index="0"]'); await sleep(500);
  await press('.editor-canvas h1'); await key('Enter', 'Enter', 13); if (!(await waitFor(`!!document.activeElement && document.activeElement.isContentEditable`, Math.max(3 * 300, 2000)) && (await quiet(evaluate, 300), true))) { const at = await evaluate(`(r => [r.x + 20, r.y + r.height / 2])(document.querySelector('.editor-canvas h1').getBoundingClientRect())`); for (const n of [1, 2]) { await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: at[0], y: at[1], button: 'left', clickCount: n }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at[0], y: at[1], button: 'left', clickCount: n }); } await sleep(400); }
  await key('a', 'KeyA', 65, 2);
  await call('Input.insertText', { text: 'café cafés café' }); await sleep(500);
  await evaluate(`document.activeElement.blur(); document.body.focus(); 1`);
  await key('h', 'KeyH', 72, 2); await sleep(400);
  await call('Input.insertText', { text: 'café' }); await sleep(500);
  const count = () => evaluate(`document.querySelector('.editor-find-count').textContent`);
  const all = await count();
  await press('[data-find="word"]'); await sleep(400);
  const whole = await count();
  check(/of 3$/.test(all) && /of 2$/.test(whole), 'r274b E3: Whole word counts are wrong (café in "café cafés café": 3, then 2): ' + all + ' | ' + whole);

  // ---- E4: Replace all on an original that has a translation says so ----
  await evaluate(`(i => { i.focus(); i.select(); })(document.querySelector('[data-find-field="find"]')); 1`);
  await call('Input.insertText', { text: 'cafés' }); await sleep(300);
  await press('[data-find="word"]');   // (off again)
  await evaluate(`(i => { i.focus(); i.select(); })(document.querySelector('[data-find-field="replace"]')); 1`);
  await call('Input.insertText', { text: 'tea' }); await sleep(300);
  await press('[data-find="replace-all"]'); await sleep(600);
  const said = await toast();
  check(/out of date/.test(said), 'r274b E4: Replace all does not say that translations may be out of date: ' + said);
  await evaluate(`document.querySelector('[data-find="close"]').click(); 1`);

  // ---- E5, E6: a reusable block names the real menu row, and inserting it says where ----
  await press('.editor-canvas h1');
  await menuRow('arrange', 'make-reusable'); await evaluate(`document.querySelector('[data-command="make-reusable"]').click(); 1`); await sleep(800);
  const made = await toast();
  check(/Insert › Blocks › Reusable block…/.test(made), 'r274b E5: the made-reusable toast names a menu row that is not there: ' + made);
  await evaluate(`(b => b && b.click())(document.querySelector('[data-menu-id="insert"]')); 1`); await sleep(300);
  await evaluate(`(b => b && b.click())(document.querySelector('[data-command="insert-reusable"]')); 1`); await sleep(700);
  if (await waitFor(`!!document.querySelector('[data-bl-act="insert"]')`, 4000)) {
    await evaluate(`document.querySelector('[data-bl-act="insert"]').click(); 1`); await sleep(700);
    check(/Inserted/.test(await toast()), 'r274b E6: inserting a reusable block says nothing: ' + await toast());
  } else problems.push('r274b: the Reusable blocks window did not open (E6 not checked)');
}
