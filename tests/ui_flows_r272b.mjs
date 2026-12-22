// ui_flows part r272b (round 272, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r272b node tests/ui_flows.mjs).
//   E1 arrows and Alt+arrows move and turn a clicked picture, E2 Ctrl+D copies its frame, E3 Delete removes its frame,
//   E4 Align with nothing to change adds no undo step, E5 Ctrl+Up/Down reorders a free element, E6 a 1 px picture is not a sliver, E7 one alt rule (round 306: never the file name, a message asks for a description).

/** The part, with the helpers of ui_flows.mjs. */
export async function r272b({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0, text) => { await call('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk, ...(text ? { text } : {}) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(200); };
  const mouse = (kind, x, y) => call('Input.dispatchMouseEvent', { type: kind, x, y, button: 'left', clickCount: 1 });
  const click = async sel => { const at = await evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${sel})`); if (!at) return false; await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at[0], y: at[1], button: 'none' }); await mouse('mousePressed', at[0], at[1]); await mouse('mouseReleased', at[0], at[1]); await sleep(400); return true; };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps)`);
  if (!await startEditor(1366, 768, false)) { problems.push('r272b: the editor did not open'); return; }
  await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
  await click(`[...document.querySelectorAll('.editor-template-grid span')].find(t => t.textContent.trim() === 'Title and bullet points')`); await sleep(1200);
  // a picture through Insert > Picture, the file picker stubbed
  await evaluate(`(() => { window.__pickers = []; const c = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.type === 'file') { window.__pickers.push(this); return; } return c.call(this); }; return 1; })()`);
  const insert = async (w, h, name) => {
    await click(`document.querySelector('[data-menu-id="insert"]')`); await sleep(400);   // (real clicks: the file chooser opens only during one, round 306)
    await click(`document.querySelector('[data-command="insert-image"]')`); await sleep(300);
    await evaluate(`(async () => { const cv = document.createElement('canvas'); cv.width = ${w}; cv.height = ${h}; const x = cv.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, ${w}, ${h}); const blob = await new Promise(r => cv.toBlob(r, 'image/png')); const p = window.__pickers.pop(); const dt = new DataTransfer(); dt.items.add(new File([blob], ${JSON.stringify(name)}, { type: 'image/png' })); Object.defineProperty(p, 'files', { value: dt.files }); p.dispatchEvent(new Event('change')); return 1; })()`);
    await sleep(2500, true);
  };
  const img = `document.querySelector('.editor-canvas .image-frame img[data-asset]:not([data-asset$="placeholder.svg"])')`;
  const frameStyle = () => evaluate(`document.querySelector('.editor-canvas .image-frame').getAttribute('style') || ''`);
  await insert(1200, 800, 'IMG_4021.png');
  check(await evaluate(`${img}.getAttribute('alt') === ''`), 'r272b E7: Insert gave a camera-style file name as alt text');
  // E1: a real click on the picture, then keys
  await click(`document.querySelector('.editor-canvas .image-frame.is-editor-selected img')`); await sleep(300);   // (the picture just inserted is selected: a second press takes the img inside it)
  check(await evaluate(`document.querySelector('.editor-canvas .is-editor-selected').tagName === 'IMG'`), 'r272b: the press did not select the img inside the frame (the test would prove nothing)');
  const before = await frameStyle();
  await key('ArrowRight', 'ArrowRight', 39); await sleep(300);
  const moved = await frameStyle();
  check(moved !== before, 'r272b E1: an arrow key did not move the clicked picture (' + before + ' | ' + moved + ')');
  await key('ArrowRight', 'ArrowRight', 39, 1);
  check(/rotate/.test(await frameStyle()), 'r272b E1: Alt+Right did not turn the clicked picture');
  check(await evaluate(`!${img}.hasAttribute('style') || !/rotate|--x/.test(${img}.getAttribute('style'))`), 'r272b E1: the key wrote on the img inside the frame');
  // E2: Ctrl+D copies the frame, one undo step
  const frames = () => evaluate(`document.querySelectorAll('.editor-canvas .image-frame').length`);
  const n0 = await frames(), t0 = await steps();
  await key('d', 'KeyD', 68, 2); await sleep(500);
  check(await frames() === n0 + 1 && await evaluate(`[...document.querySelectorAll('.editor-canvas .image-frame')].every(f => f.querySelectorAll('img').length === 1)`), 'r272b E2: Ctrl+D on a clicked picture did not copy its frame');
  check(await steps() === t0 + 1, 'r272b E2: Ctrl+D was not one undo step');
  await click(`document.querySelector('.editor-canvas .image-frame.is-editor-selected img')`); await sleep(300);
  // E5 (the copy is selected by a press on its picture): Ctrl+Up / Ctrl+Down on a free picture changes its order among the slide's blocks
  const order = () => evaluate(`[...document.querySelectorAll('.editor-canvas .image-frame')].map(f => f.querySelector('img').getAttribute('alt') + ':' + [...f.parentElement.children].indexOf(f)).join(',')`);
  const o1 = await order(); const s1 = await steps();
  await key('ArrowDown', 'ArrowDown', 40, 2); await sleep(300);
  const o2 = await order(), s2 = await steps();
  await key('ArrowUp', 'ArrowUp', 38, 2); await sleep(300);
  const o3 = await order();
  check(o1 !== o2 || s2 > s1 || await evaluate(`!!document.querySelector('.toast')`), 'r272b E5: Ctrl+Down on a free picture did nothing, silently (' + o1 + ' | ' + o2 + ')');
  check(o3 !== o2 || o1 === o2, 'r272b E5: Ctrl+Up on a free picture did nothing (' + o2 + ' | ' + o3 + ')');
  await click(`document.querySelector('.editor-canvas .image-frame.is-editor-selected img')`); await sleep(300);
  // E3: Delete removes the frame, leaves none empty
  await key('Delete', 'Delete', 46); await sleep(500);
  check(await frames() === n0 && await evaluate(`![...document.querySelectorAll('.editor-canvas .image-frame')].some(f => !f.querySelector('img'))`), 'r272b E3: Delete on a clicked picture left an empty frame');
  await insert(600, 400, 'team-photo.png');
  check(await evaluate(`[...document.querySelectorAll('.editor-canvas .image-frame img[data-asset]:not([data-asset$="placeholder.svg"])')].every(i => i.getAttribute('alt') === '') && /Describe it/.test([...document.querySelectorAll('.toast')].map(t => t.textContent).join('|'))`), 'r272b E7 (round 306 rule): Insert took a file name as alt text, or did not ask for a description');
  // E4: Align with nothing to change adds no undo step
  await key('a', 'KeyA', 65, 2); await sleep(400);
  const align = () => evaluate(`(b => b ? (b.click(), 1) : 0)(document.querySelector('[data-action="align-top"]'))`);
  if (await align()) { await sleep(500); const a0 = await steps(); await align(); await sleep(500); check(await steps() === a0, 'r272b E4: Align with nothing to change added an undo step'); }
  // E8: Replace keeps the zoom for a picture of about the same shape, and says so when it resets it
  await key('Escape', 'Escape', 27); await sleep(200);
  await click(`document.querySelector('.editor-canvas .image-frame')`); await sleep(400);
  await evaluate(`(s => { if (s) { s.value = [...s.options].find(o => /200%/.test(o.textContent)).value; s.dispatchEvent(new Event('change', { bubbles: true })); } })([...document.querySelectorAll('.editor-panel select')].find(s => [...s.options].some(o => /200%/.test(o.textContent))))`);
  await sleep(500);
  const zoomed = () => evaluate(`!!document.querySelector('.editor-canvas .image-frame img').style.getPropertyValue('--view-box')`);
  const replaceWith = async (w, h, name) => {
    await evaluate(`(b => b && b.click())([...document.querySelectorAll('.editor-panel button')].find(b => /Replace the image/.test(b.textContent)))`); await sleep(400);
    await evaluate(`(async () => { const cv = document.createElement('canvas'); cv.width = ${w}; cv.height = ${h}; const x = cv.getContext('2d'); x.fillStyle = '#36c'; x.fillRect(0, 0, ${w}, ${h}); const blob = await new Promise(r => cv.toBlob(r, 'image/png')); const p = window.__pickers.pop(); const dt = new DataTransfer(); dt.items.add(new File([blob], ${JSON.stringify(name)}, { type: 'image/png' })); Object.defineProperty(p, 'files', { value: dt.files }); p.dispatchEvent(new Event('change')); return 1; })()`);
    await sleep(2500, true);
  };
  if (await zoomed()) {
    await replaceWith(600, 400, 'same-shape.png');
    check(await zoomed(), 'r272b E8: Replace with a picture of the same shape dropped the zoom');
    await replaceWith(1200, 300, 'wide-one.png');
    check(!await zoomed(), 'r272b E8: Replace with a picture of another shape kept the zoom');
    check(await evaluate(`[...document.querySelectorAll('.toast')].some(t => /Zoom reset/.test(t.textContent))`), 'r272b E8: no toast said the zoom was reset (' + await evaluate(`[...document.querySelectorAll('.toast')].map(t => t.textContent).join('/')`) + ')');
  } else problems.push('r272b E8: the zoom could not be set (the test proves nothing)');
  // E6: a 1 px picture is no sliver
  await key('Escape', 'Escape', 27); await insert(1, 1, 'dot.png');
  const small = await evaluate(`(i => { const r = i.closest('.image-frame').getBoundingClientRect(); return Math.min(r.width, r.height) / (document.querySelector('.editor-canvas .scene').getBoundingClientRect().width / 1920); })([...document.querySelectorAll('.editor-canvas .image-frame img')].find(i => i.naturalWidth === 1))`);
  check(small >= 40, 'r272b E6: a 1 px picture was inserted as a sliver (' + Math.round(small) + ' px)');
  // G4: Shift+click two free pictures, the arrow moves both frames, one undo step
  await key('Escape', 'Escape', 27); await sleep(200);
  const pics = (await evaluate(`[...document.querySelectorAll('.editor-canvas .image-frame.is-free img')].length`)) || 0;
  if (pics < 2) { problems.push('r272b G4: fewer than two free pictures (the test proves nothing)'); return; }
  const shiftClick = async index => {
    const at = await evaluate(`(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })([...document.querySelectorAll('.editor-canvas .image-frame.is-free img')][${index}])`);
    for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1, modifiers: 8 });
    await sleep(250);
  };
  const xs = () => evaluate(`[...document.querySelectorAll('.editor-canvas .image-frame.is-free')].slice(0, 2).map(f => f.style.getPropertyValue('--x')).join('|')`);
  await click(`document.querySelectorAll('.editor-canvas .image-frame.is-free img')[0]`); await sleep(300);
  await shiftClick(1);
  const g0 = await xs(), gs = await steps();
  await key('ArrowRight', 'ArrowRight', 39); await sleep(400);
  const [a0, b0] = g0.split('|').map(parseFloat), [a1, b1] = (await xs()).split('|').map(parseFloat);
  check(a1 > a0 && b1 > b0, 'r272b G4: the arrow did not move both clicked pictures (' + g0 + ' -> ' + await xs() + ')');
  check(await steps() === gs + 1, 'r272b G4: the group nudge was not one undo step');
}
