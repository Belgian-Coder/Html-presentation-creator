// ui_flows part b134: Find with a translation shown marks the word of a point just added with Enter, the one Replace changes (B134).

/** The part, with the helpers of ui_flows.mjs. */
export async function b134({ call, evaluate, waitFor, check, press, startEditor, page }) {
  if (!check(await startEditor(1366, 768, false, page, 'compare'), 'b134: the editor did not open')) return;
  await evaluate(`(b => b && b.click())(document.querySelector('[data-action="language-menu"]')); 1`);
  await waitFor(`!!document.querySelector('[data-action="pick-language"][data-value="nl"]')`, 3000);
  await evaluate(`document.querySelector('[data-action="pick-language"][data-value="nl"]').click(); 1`);
  const FIRST = `document.querySelector('.editor-canvas .compare-column.before li')`;
  if (!check(await waitFor(`!!${FIRST} && /mails/.test(${FIRST}.textContent)`, 3000), 'b134: the slide did not show Dutch')) return;
  const at = await evaluate(`(r => ({ x: r.left + 12, y: r.top + r.height / 2 }))(${FIRST}.getBoundingClientRect())`);
  for (const clickCount of [1, 2]) for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount });
  if (!check(await waitFor(`!!document.activeElement?.closest('.compare-column.before li')`, 3000), 'b134: the point is not being typed in')) return;
  await evaluate(`(e => { getSelection().selectAllChildren(e); getSelection().collapseToEnd(); })(document.activeElement); 1`);
  await press('Enter');
  if (!check(await waitFor(`document.querySelectorAll('.editor-canvas .compare-column.before li').length === 3`, 3000), 'b134: Enter made no new point')) return;
  await call('Input.insertText', { text: 'kopie vooraf' });
  await waitFor(`/kopie vooraf/.test(document.querySelector('.editor-canvas .compare-column.before').textContent)`, 3000);
  await evaluate(`document.querySelector('.editor-menubar [data-menu-id="edit"]').click(); 1`);
  await waitFor(`!!document.querySelector('[data-command="find-replace"]')`, 3000);
  await evaluate(`document.querySelector('[data-command="find-replace"]').click(); 1`);
  await waitFor(`!!document.querySelector('[data-find-field="find"]')?.getClientRects().length`, 4000);
  await evaluate(`(f => { f.value = 'kopie'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('[data-find-field="find"]')); 1`);
  const lit = await evaluate(`({ count: (CSS.highlights.get('editor-find') || { size: 0 }).size, current: [...(CSS.highlights.get('editor-find-current') || [])].map(r => r.startContainer.textContent).join(' | ') })`);
  check(lit.count === 2 && /kopie vooraf/.test(lit.current), 'b134: Find did not light the new point as the first match ' + JSON.stringify(lit));
  await evaluate(`(f => { f.value = 'proef'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('[data-find-field="replace"]')); 1`);
  await evaluate(`document.querySelector('[data-find="replace"]').click(); 1`);
  check(await waitFor(`/proef vooraf/.test(document.querySelector('.editor-canvas .compare-column.before').textContent) && /Eén kopie/.test(document.querySelector('.editor-canvas .compare-column.after').textContent)`, 3000), 'b134: Replace did not change the lit word');
}
