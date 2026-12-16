// ui_flows part r271b (round 271, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r271b node tests/ui_flows.mjs).
//   A1 Enter on a translated point makes a new point without the old point's data-tr-* and data-trans-state. Real key events.

/** The part, with the helpers of ui_flows.mjs. */
export async function r271b({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0, text) => { await call('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk, ...(text ? { text } : {}) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(150); };
  const mouse = (kind, x, y) => call('Input.dispatchMouseEvent', { type: kind, x, y, button: 'left', clickCount: 1 });
  const click = async sel => { const at = await evaluate(`(e => { if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${sel})`); if (!at) return false; await mouse('mouseMoved', at[0], at[1]); await mouse('mousePressed', at[0], at[1]); await mouse('mouseReleased', at[0], at[1]); await sleep(400); return true; };
  if (!await startEditor(1366, 768, false)) { problems.push('r271b: the editor did not open'); return; }
  await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
  await click(`[...document.querySelectorAll('.editor-template-grid span')].find(t => t.textContent.trim() === 'Bullet points, one per click')`); await sleep(1200);
  const spans = `document.querySelectorAll('.editor-canvas .big-list li > span')[0]`;
  const enter = () => key('Enter', 'Enter', 13, 0, '\r');
  await click(spans); await key('a', 'KeyA', 65, 2); await call('Input.insertText', { text: 'alpha beta' }); await sleep(300); await enter(); await call('Input.insertText', { text: 'second' }); await sleep(300); await enter(); await call('Input.insertText', { text: 'third' }); await sleep(1200);
  // give the first point a translation, as the model has it, then press Enter in the middle of it
  await evaluate(`(() => { const li = document.querySelector('.editor-canvas .big-list li'); li.setAttribute('data-tr-nl', 'alfa'); li.setAttribute('data-trans-state', 'nl:abc:mt'); li.firstElementChild.setAttribute('data-tr-nl', 'alfa'); return 1; })()`);
  await click(spans); await key('Home', 'Home', 36); for (let i = 0; i < 5; i++) await key('ArrowRight', 'ArrowRight', 39);
  await enter(); await sleep(700);
  const marks = await evaluate(`[...document.querySelectorAll('.editor-canvas .big-list li')].slice(0, 2).map(li => [li, ...li.querySelectorAll('*')].some(n => [...n.attributes].some(at => /^data-tr-|^data-trans-state$/.test(at.name))))`);
  check(marks.length === 2 && marks[0] === true && marks[1] === false, 'r271b A1: Enter on a translated point copied its translations to the new point ' + JSON.stringify(marks));
}
