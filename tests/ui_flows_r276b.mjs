// ui_flows part r276b (round 276, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r276b node tests/ui_flows.mjs).
//   E1 Smart transitions is one undo step that Ctrl+Z takes back.   E2 Check my slides is not green when a top-heavy slide is listed.
//   E3 arrow keys on a slider are one undo step while they follow each other, a drag is one step.   E4 Enter in Text size clamps at once.
//   E8 Theme from a brand and Make it mine have no scroll bar at 1280 x 720.
import { quiet } from './quiet.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** The part, with the helpers of ui_flows.mjs. */
export async function r276b({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps)`);
  const palette = async text => {
    await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
    await key('k', 'KeyK', 75, 2); await sleep(300);
    await call('Input.insertText', { text }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(900);
  };
  const mouse = (type, x, y) => call('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });

  const copy = join(tmpdir(), 'deck-r276b.html');
  let html = readFileSync(resolve('Presentation.html'), 'utf8');
  const end = html.lastIndexOf('<!--', html.indexOf('END OF THE SLIDES: paste'));
  const extra = '<section class="scene" data-name="r276-heavy" data-title="Heavy"><div class="content"><h2>A short table</h2><table class="data-table" data-table-header><tr><th>Year</th><th>Sales</th></tr><tr><td>2025</td><td>12</td></tr></table></div></section>\n<section class="scene" data-name="r276-text" data-title="Text"><div class="content"><h2>Plain words</h2><p class="text-box">Some words to size</p></div></section>\n';
  html = html.slice(0, end) + extra + html.slice(end);
  writeFileSync(copy, html);
  if (!await startEditor(1280, 720, false, copy, 'r276-text')) { problems.push('r276b: the editor did not open'); return; }

  // ---- E1: Smart transitions, one undo step, Ctrl+Z takes it back ----
  await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'slide')?.click(); 1`); await sleep(500);
  const smart = () => evaluate(`!!document.querySelector('[data-deck-field="smartTransitions"]')?.checked`);
  const was = await smart(), s0 = await steps();
  await evaluate(`(box => { box.closest('details').open = true; box.click(); })(document.querySelector('[data-deck-field="smartTransitions"]')); 1`); await sleep(600);
  check(await smart() !== was && await steps() === s0 + 1, 'r276b E1: Smart transitions is not one undo step: ' + s0 + ' -> ' + await steps());
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await key('z', 'KeyZ', 90, 2); await sleep(900);
  await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'slide')?.click(); 1`); await sleep(500);
  check(await smart() === was, 'r276b E1: Ctrl+Z did not take Smart transitions back');

  // ---- E3, E4: select the words, the Opacity slider and the Text size field ----
  const spot = await evaluate(`(r => ({ x: r.x + 20, y: r.y + r.height / 2 }))(document.querySelector('.editor-canvas section.scene .text-box').getBoundingClientRect())`);
  await mouse('mousePressed', spot.x, spot.y); await mouse('mouseReleased', spot.x, spot.y); await sleep(700);
  await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'style' || b.dataset.tab === 'element')?.click(); 1`); if (!(await waitFor(`!!document.querySelector('.ctl-slider[data-slider-for="opacity"]')`, Math.max(3 * 500, 2000)) && (await quiet(evaluate, 500), true))) await evaluate(`[...document.querySelectorAll('.editor-tabs button')].map(b => b.dataset.tab).forEach(() => 0); 1`);
  const hasSlider = await waitFor(`!!document.querySelector('.ctl-slider[data-slider-for="opacity"]')`, 5000);
  check(hasSlider, 'r276b E3: no Opacity slider for the selected words');
  if (hasSlider) {
    await evaluate(`document.querySelector('.ctl-slider[data-slider-for="opacity"]').focus(); 1`);
    const a = await steps();
    for (let n = 0; n < 3; n++) { await key('ArrowLeft', 'ArrowLeft', 37); await sleep(120); }
    await sleep(300);
    check(await steps() === a + 1, 'r276b E3: three arrow presses on a slider are not one undo step: ' + a + ' -> ' + await steps());
    await evaluate(`document.querySelector('.ctl-slider[data-slider-for="opacity"]').focus(); 1`);
    await sleep(900); await key('ArrowLeft', 'ArrowLeft', 37); await sleep(400);
    check(await steps() === a + 2, 'r276b E3: a press after a pause is not a step of its own: ' + a + ' -> ' + await steps());
    const box = await evaluate(`(r => ({ x: r.x, y: r.y + r.height / 2, w: r.width }))(document.querySelector('.ctl-slider[data-slider-for="opacity"]').getBoundingClientRect())`);
    const b = await steps();
    await mouse('mousePressed', box.x + box.w * 0.9, box.y);
    for (let n = 0; n < 5; n++) { await mouse('mouseMoved', box.x + box.w * (0.8 - n * 0.1), box.y); await sleep(60); }
    await mouse('mouseReleased', box.x + box.w * 0.4, box.y); await sleep(500);
    check(await steps() === b + 1, 'r276b E3: a slider drag is not one undo step: ' + b + ' -> ' + await steps());
  }
  const size = await waitFor(`!!document.querySelector('input[data-tool-field="fontSize"]')`, 5000);
  check(size, 'r276b E4: no Text size field');
  if (size) {
    await evaluate(`(i => { i.focus(); i.select(); })(document.querySelector('input[data-tool-field="fontSize"]')); 1`);
    await call('Input.insertText', { text: '20' }); await key('Enter', 'Enter', 13); await sleep(700);
    const shown = await evaluate(`document.querySelector('input[data-tool-field="fontSize"]').value`);
    check(shown === '25', 'r276b E4: Enter in Text size left ' + shown + ' instead of the lowest value 25');
  }

  // ---- G5: arrow keys on Text size for one element, then another element within 600 ms: two undo steps ----
  const second = await evaluate(`(r => r ? ({ x: r.x + 20, y: r.y + r.height / 2 }) : null)(document.querySelector('.editor-canvas section.scene h2')?.getBoundingClientRect())`);
  check(!!(second && size), 'r276b G5: no second text or Text size field to test the merge across elements');
  if (second && size) {
    const sizeKey = async () => { await evaluate(`document.querySelector('input[data-tool-field="fontSize"]')?.focus(); 1`); await key('ArrowUp', 'ArrowUp', 38); };
    const g = await steps();
    await sizeKey(); await sleep(100);
    await mouse('mousePressed', second.x, second.y); await mouse('mouseReleased', second.x, second.y); await sleep(150);
    const field = await evaluate(`!!document.querySelector('input[data-tool-field="fontSize"]')`);
    check(field, 'r276b G5: the Text size field is gone after selecting the second element, so the merge across elements was not checked');
    if (field) { await sizeKey(); await sleep(500); check(await steps() === g + 2, 'r276b G5: arrows on two elements within 600 ms are not two undo steps: ' + g + ' -> ' + await steps()); }
  }

  // ---- E2: Check my slides is not green with a top-heavy slide in the list ----
  await palette('Check my slides');
  if (await waitFor(`!!document.querySelector('.editor-check-summary')`, 60000)) {
    const sum = await evaluate(`(s => ({ text: s.textContent, good: s.classList.contains('is-good'), heavy: !!document.querySelector('.editor-check-item.is-heavy') }))(document.querySelector('.editor-check-summary'))`);
    check(sum.heavy && !sum.good, 'r276b E2: Check my slides is green although a top-heavy slide is listed ' + JSON.stringify(sum));
  } else problems.push('r276b E2: Check my slides gave no result');
  await key('Escape', 'Escape', 27); await sleep(500);

  // ---- E8: no scroll bar in the two brand windows at 1280 x 720 ----
  for (const [command, title] of [['brand-kit', 'brand'], ['make-it-mine', 'mine']]) {
    await evaluate(`(c => { const menu = [...document.querySelectorAll('[data-menu-id]')].find(m => (m.click(), document.querySelector('[data-command="' + c + '"]'))); const item = document.querySelector('[data-command="' + c + '"]'); if (item) item.click(); })('${command}'); 1`); await sleep(900);
    const fit = await evaluate(`(c => c ? c.scrollHeight - c.clientHeight : 'none')([...document.querySelectorAll('.editor-dialog-card')].filter(c => c.getBoundingClientRect().width > 0).pop())`);
    check(fit !== 'none' && fit <= 0, 'r276b E8: the ' + title + ' window scrolls at 1280 x 720: ' + fit);
    await key('Escape', 'Escape', 27); await sleep(500);
  }
}
