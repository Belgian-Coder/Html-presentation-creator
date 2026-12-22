// ui_flows part r306a (round 306, fixer A: the editor daily-use review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r306a node tests/ui_flows.mjs).
//   A1 a new slide's title waits selected to be typed over, with no text bar over the eyebrow above it; the typed title selected again shows the bar.
//   A2 a selected list: Text size says the size its points are shown at (not the list's own 16 px); the List card starts with Points appear: All at once / One per click.
//   A3 Rotation sits under Layout (never under Reusable block).
//   A4 Insert › Picture opens the file chooser first: nothing is added until a file is chosen; the picture has no file-name alt, does not open full screen, and a message asks for a description.
//      Cancelled: the place for a picture, and a message that says where to choose one later.
//   A5 Esc with only a message on screen takes the message away, never "Press Esc again"; a message never covers "Not saved yet" or the file name;
//      "Press Esc again" goes when its 3 s do, and an Esc after them says it again.
//   A7 the file chooser is asked for during the click or key (Insert menu, Ctrl+K, a fast gallery drop); a slow drop puts the place for a picture at once.
//   A6 Save's tooltip: "Save into this HTML file" for the example, "Save as a file of its own" for a fresh talk; the suggested name stays when slide 1 moves down.
import { quiet } from './quiet.mjs';

const rect = selector => `(e => e && e.getClientRects().length ? (r => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom }))(e.getBoundingClientRect()) : null)(${selector})`;
const meets = (a, b) => !!a && !!b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;

/** The part, with the helpers of ui_flows.mjs. */
export async function r306a({ call, evaluate, waitFor, sleep, check, problems, startEditor, page }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const mouse = (type, x, y) => call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  const click = async sel => { const at = await evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${sel})`); if (!at) return false; await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at[0], y: at[1], button: 'none' }); await mouse('mousePressed', at[0], at[1]); await mouse('mouseReleased', at[0], at[1]); return true; };
  const toasts = () => evaluate(`[...document.querySelectorAll('#deck > .toast:not(.is-leaving)')].map(t => t.textContent).join(' | ')`);
  const clearToasts = () => evaluate(`document.querySelectorAll('#deck > .toast').forEach(t => { if (t.stopToast) t.stopToast(); t.remove(); }); 1`);
  const command = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(800); };

  if (!await startEditor(1366, 768, false)) { problems.push('r306a: the editor did not open at 1366x768'); return; }
  const saveTip = await evaluate(`document.querySelector('.editor-bar [data-action="save"]').title`);
  check(/^Save into this HTML file/.test(saveTip), 'r306a A6: the example\'s Save tooltip is not "Save into this HTML file" ' + JSON.stringify(saveTip));

  // ---- A1: a new slide ----
  await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
  await click(`[...document.querySelectorAll('.editor-template-grid span')].find(t => t.textContent.trim() === 'Title and bullet points')`); await sleep(1500);
  const fresh = await evaluate(`({ selected: String(getSelection()).trim(), editing: !!document.activeElement?.isContentEditable, bar: ${rect(`document.querySelector('.editor-textbar:not([hidden])')`)} })`);
  check(fresh.editing && fresh.selected && !fresh.bar, 'r306a A1: a new slide\'s title is not waiting selected, or the text bar shows over the slide\'s top ' + JSON.stringify(fresh));
  await call('Input.insertText', { text: 'Daily review' }); await sleep(400);
  await evaluate(`(t => { const r = document.createRange(); r.selectNodeContents(t); getSelection().removeAllRanges(); getSelection().addRange(r); })(document.activeElement); 1`); await sleep(500);
  const typedBar = await evaluate(`({ selected: String(getSelection()).trim(), bar: ${rect(`document.querySelector('.editor-textbar:not([hidden])')`)} })`);
  check(typedBar.selected === 'Daily review' && !!typedBar.bar, 'r306a A1: the typed title, selected again, shows no text bar ' + JSON.stringify(typedBar));
  await key('Escape', 'Escape', 27); await sleep(300);

  // ---- A2: the list ----
  const point = `document.querySelector('.editor-canvas section.scene .big-list > li')`;
  if (!await evaluate(`!!${point}`)) { problems.push('r306a A2: the new slide has no list'); return; }
  await click(point); await sleep(500);
  if (await evaluate(`!document.querySelector('.editor-canvas .is-editor-selected')?.matches('ul, ol')`)) { await evaluate(`document.querySelector('.editor-panel [data-action="parent"]')?.click(); 1`); await sleep(600); }
  const size = await evaluate(`(() => { const list = document.querySelector('.editor-canvas .is-editor-selected'); const field = document.querySelector('.editor-panel [data-tool-field="fontSize"]'); const li = list && list.querySelector('li');
    return { tag: list && list.tagName, unit: field && field.dataset.unit, point: li && Math.round(parseFloat(getComputedStyle(li).fontSize)), own: list && Math.round(parseFloat(getComputedStyle(list).fontSize)) }; })()`);
  check(size.tag === 'UL' && size.unit && size.unit.includes(size.point + ' px'), 'r306a A2: Text size of a selected list does not say the size of its points ' + JSON.stringify(size));
  const listCard = await evaluate(`(() => { const body = document.querySelector('.editor-panel-body'); const row = body.querySelector('.editor-list-reveals'); if (!row) return null;
    const heads = [...body.querySelectorAll('h4, h5, .editor-section-head, summary')].filter(h => h.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).map(h => h.textContent.trim());
    return { pills: [...row.querySelectorAll('button')].map(b => b.textContent.trim() + ':' + b.getAttribute('aria-pressed')), before: heads.slice(-1)[0], top: row.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop }; })()`);
  check(listCard && listCard.pills.join() === 'All at once:true,One per click:false' && /List/.test(listCard.before || '') && listCard.top < 1200, 'r306a A2: the List card does not start with Points appear: All at once / One per click ' + JSON.stringify(listCard));
  await evaluate(`document.querySelector('.editor-list-reveals [data-action="anim-list-clicks"]').click(); 1`); await sleep(700);
  const steps = await evaluate(`[...document.querySelectorAll('.editor-canvas section.scene .big-list > li')].map(li => li.getAttribute('data-reveal-step'))`);
  const pressed = await evaluate(`[...document.querySelectorAll('.editor-list-reveals button')].map(b => b.getAttribute('aria-pressed')).join()`);
  check(steps.length > 1 && steps.every(Boolean) && new Set(steps).size === steps.length && pressed === 'false,true', 'r306a A2: One per click did not give each point a click of its own ' + JSON.stringify({ steps, pressed }));
  await evaluate(`document.querySelector('.editor-list-reveals [data-action="list-all-at-once"]').click(); 1`); await sleep(700);
  check(await evaluate(`[...document.querySelectorAll('.editor-canvas section.scene .big-list > li')].every(li => !li.hasAttribute('data-reveal-step'))`), 'r306a A2: All at once did not take the points\' clicks away');

  // ---- A3: Rotation under Layout ----
  const rotation = await evaluate(`(() => { const body = document.querySelector('.editor-panel-body'), field = body.querySelector('[data-tool-field="rotate"]'); if (!field) return null;
    const heads = [...body.querySelectorAll('h4, .editor-section-head')].filter(h => h.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).map(h => h.textContent.trim());
    const block = body.querySelector('[data-ui="block.section"]'); return { under: heads.slice(-1)[0], blockAfter: !block || !!(field.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING) }; })()`);
  check(rotation && /^Layout/.test(rotation.under) && rotation.blockAfter, 'r306a A3: Rotation is not under Layout (or sits after Reusable block) ' + JSON.stringify(rotation));

  // ---- A4: Insert › Picture ----
  await key('Escape', 'Escape', 27); await key('Escape', 'Escape', 27);
  await evaluate(`(() => { window.__pickers = []; window.__active = []; const c = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.type === 'file') { window.__pickers.push(this); window.__active.push(!!navigator.userActivation?.isActive); return; } return c.call(this); }; return 1; })()`);
  const frames = () => evaluate(`document.querySelectorAll('.editor-canvas section.scene .image-frame').length`);
  const n0 = await frames();
  await click(`document.querySelector('[data-menu-id="insert"]')`); await sleep(400);
  await click(`document.querySelector('[data-command="insert-image"]')`); await sleep(500);
  const waiting = await evaluate(`window.__pickers.length`), before = await frames();
  check(waiting === 1 && before === n0, 'r306a A4: Insert › Picture did not open the file chooser first (or put a place for a picture on the slide before a file was chosen) ' + JSON.stringify({ waiting, before, n0 }));
  await clearToasts();
  await evaluate(`(async () => { const cv = document.createElement('canvas'); cv.width = 900; cv.height = 600; const x = cv.getContext('2d'); x.fillStyle = '#3a6'; x.fillRect(0, 0, 900, 600); const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const p = window.__pickers.pop(); const dt = new DataTransfer(); dt.items.add(new File([blob], 'editor-find.png', { type: 'image/png' })); p.files = dt.files; p.dispatchEvent(new Event('change')); return 1; })()`);
  await waitFor(`!!document.querySelector('.editor-canvas section.scene .image-frame img[data-asset]:not([data-asset$="placeholder.svg"])')`, 8000); await sleep(800);
  const picture = await evaluate(`(i => i && ({ alt: i.getAttribute('alt'), popout: i.getAttribute('data-popout') }))(document.querySelector('.editor-canvas section.scene .image-frame img[data-asset]:not([data-asset$="placeholder.svg"])'))`);
  const asked = await toasts();
  check(picture && picture.alt === '' && picture.popout === 'off' && /Describe it/.test(asked), 'r306a A4: a new picture took its file name as alt text, opens full screen, or no message asks for a description ' + JSON.stringify({ picture, asked, frames: await frames() }));
  const undoSteps = await evaluate(`Number(document.querySelector('.editor').dataset.undoSteps)`);
  check(await frames() === n0 + 1, 'r306a A4: the chosen picture did not land as one picture ' + JSON.stringify({ n0, now: await frames(), undoSteps }));
  await evaluate(`[...document.querySelectorAll('#deck > .toast button')].find(b => /Describe it/.test(b.textContent))?.click(); 1`); check(await waitFor(`document.activeElement?.matches('.editor-panel [data-element-field="alt"]')`, Math.max(3 * 700, 2000)),  'r306a A4: Describe it does not put the keyboard in the Alt text field'); await quiet(evaluate, 700);
  await key('Escape', 'Escape', 27); await key('Escape', 'Escape', 27); await key('Escape', 'Escape', 27);
  await click(`document.querySelector('[data-menu-id="insert"]')`); await sleep(400);
  await click(`document.querySelector('[data-command="insert-image"]')`); await sleep(400);
  await clearToasts();
  await evaluate(`window.__pickers.pop()?.dispatchEvent(new Event('cancel')); 1`); await sleep(800);
  const cancelled = { frames: await frames(), said: await toasts(), placeholder: await evaluate(`!!document.querySelector('.editor-canvas section.scene .image-frame img[data-asset$="placeholder.svg"]')`) };
  check(cancelled.frames === n0 + 2 && cancelled.placeholder && /No picture chosen/.test(cancelled.said), 'r306a A4: a cancelled chooser did not leave a place for a picture with a message ' + JSON.stringify(cancelled));

  // ---- A7: the file chooser is asked for while the click or key still counts (the browser blocks it silently otherwise): Insert menu, Ctrl+K, a fast gallery drop; a slow drop places at once ----
  const chooser = async (how, run) => {
    for (let tries = 0; tries < 4 && await evaluate(`!!document.querySelector('.editor-canvas .is-editor-selected')`); tries++) await key('Escape', 'Escape', 27);
    await clearToasts();
    const before = await evaluate(`window.__active.length`);
    await run();
    const got = await evaluate(`({ asked: window.__active.length - ${before}, active: window.__active.slice(${before}) })`);
    check(got.asked === 1 && got.active[0] === true, 'r306a A7: ' + how + ' did not open the file chooser during the click or key ' + JSON.stringify(got));
    await evaluate(`window.__pickers.pop()?.dispatchEvent(new Event('cancel')); 1`); await sleep(600);
  };
  await chooser('Insert › Picture', async () => { await click(`document.querySelector('[data-menu-id="insert"]')`); await sleep(400); await click(`document.querySelector('[data-command="insert-image"]')`); await sleep(500); });
  await chooser('Ctrl+K Insert a picture', () => command('Insert a picture'));
  const tile = `document.querySelector('.editor-insert-menu [data-action="insert-kind"][data-kind="image"]')`;
  const openGallery = async () => {
    await click(`document.querySelector('.editor-insert-button')`); await sleep(700);
    const pane = await evaluate(`(t => t && t.closest('.insert-pane')?.hidden ? t.closest('.insert-pane').dataset.insertPane : '')(${tile})`);
    if (pane) { await click(`document.querySelector('.editor-insert-menu [data-action="insert-tab"][data-tab="${pane}"]')`); await sleep(500); }
    return evaluate(`(e => { if (!e || !e.getClientRects().length) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${tile})`);
  };
  const dragTo = async (from, pause) => {
    const to = await evaluate(`(r => [r.x + r.width / 2, r.y + r.height * 0.7])(document.querySelector('.editor-canvas section.scene').getBoundingClientRect())`);
    await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from[0], y: from[1], button: 'none' }); await mouse('mousePressed', from[0], from[1]);
    for (let i = 1; i <= 8; i++) { await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from[0] + (to[0] - from[0]) * i / 8, y: from[1] + (to[1] - from[1]) * i / 8, button: 'left', buttons: 1 }); await sleep(40); }
    if (pause) await sleep(pause);
    await mouse('mouseReleased', to[0], to[1]); await sleep(700);
  };
  await chooser('a fast drop from the Insert gallery', async () => { const from = await openGallery(); if (from) await dragTo(from); else problems.push('r306a A7: the Insert gallery has no Picture tile'); });
  await clearToasts();
  const slowFrom = await openGallery();
  if (slowFrom) {
    const asked = await evaluate(`window.__active.length`), framesBefore = await frames();
    await dragTo(slowFrom, 5600);   // (no click or key for over 5 s: a chooser would be blocked)
    const slow = { asked: await evaluate(`window.__active.length`) - asked, frames: await frames() - framesBefore, said: await toasts() };
    check(slow.asked === 0 && slow.frames === 1 && /No picture chosen/.test(slow.said), 'r306a A7: a slow drop of Picture did not put the place for a picture at once ' + JSON.stringify(slow));
  }

  // ---- A5: Esc and a message ----
  for (let tries = 0; tries < 4 && await evaluate(`!!document.querySelector('.editor-canvas .is-editor-selected')`); tries++) await key('Escape', 'Escape', 27);
  await evaluate(`document.querySelector('.editor-canvas').focus(); 1`); await sleep(200);
  await key('Escape', 'Escape', 27); await sleep(400);   // (an Esc on the slide with changes: "Press Esc again")
  await clearToasts();
  await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await sleep(500);
  await evaluate(`document.querySelector('.editor-bar [data-action="redo"]').click(); 1`); await sleep(500);
  const shown = await toasts();
  const place = await evaluate(`({ toast: ${rect(`document.querySelector('#deck > .toast:not(.is-leaving)')`)}, status: ${rect(`document.querySelector('.editor-statusbar .editor-status')`)}, file: ${rect(`document.querySelector('.editor-statusbar .editor-file')`)} })`);
  check(!!shown && !meets(place.toast, place.status) && !meets(place.toast, place.file), 'r306a A5: a message covers "Not saved yet" or the file name ' + JSON.stringify({ shown, place }));
  await evaluate(`document.querySelector('.editor-canvas').focus(); 1`); await sleep(100);
  await key('Escape', 'Escape', 27); await sleep(500);
  const afterEsc = await toasts();
  check(!afterEsc && await evaluate(`!document.querySelector('.editor').hidden`), 'r306a A5: Esc with a message on screen did not take it away quietly ' + JSON.stringify({ shown, afterEsc }));
  // an Esc 3 to 7 s after "Press Esc again": the note went when its 3 s did, and this Esc says it again (never only takes the note away)
  let again = '';
  for (let tries = 0; tries < 3 && !/Press Esc again/.test(again); tries++) {
    await sleep(3200, true);
    await evaluate(`document.querySelector('.editor-canvas').focus(); 1`); await sleep(100);
    await key('Escape', 'Escape', 27); await sleep(300);
    again = await toasts();
  }
  await sleep(3400, true);
  const gone = await toasts();
  await evaluate(`document.querySelector('.editor-canvas').focus(); 1`); await sleep(100);
  await key('Escape', 'Escape', 27); await sleep(300);
  const late = await toasts();
  check(/Press Esc again/.test(again) && !gone && /Press Esc again/.test(late) && await evaluate(`!document.querySelector('.editor').hidden && !document.querySelector('.editor-dialog:not([hidden])')`), 'r306a A5: "Press Esc again" outlives its 3 s, or an Esc after them did not say it again ' + JSON.stringify({ again, gone, late }));
  await clearToasts(); await sleep(3200, true);

  // ---- A6: a fresh talk: Save's tooltip, and the name stays with its slide ----
  if (!await startEditor(1366, 800, false, page, 'title')) { problems.push('r306a A6: the editor did not open'); return; }
  await command('New presentation');
  if (!await waitFor(`!!document.querySelector('.starter-tile.is-notes')`, 6000)) { problems.push('r306a A6: no From my notes tile'); return; }
  await evaluate(`document.querySelector('.starter-tile.is-notes').click(); 1`);
  if (!await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text')`, 6000)) { problems.push('r306a A6: From my notes did not open'); return; }
  const notes = '# Quarterly review\n\n## Numbers\n- Up\n- Down\n\n## Thank you\n- Questions';
  await evaluate(`(t => { t.focus(); t.value = ${JSON.stringify(notes)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text')); 1`);
  await waitFor(`document.querySelectorAll('.outline-list > li').length > 1`, 10000);
  await evaluate(`document.querySelector('.outline-insert').click(); 1`);
  await waitFor(`/Quarterly review/.test(document.querySelector('.editor-canvas section.scene')?.textContent || '')`, 10000); await sleep(800);
  const freshTip = await evaluate(`({ save: document.querySelector('.editor-bar [data-action="save"]').title, chip: document.querySelector('.editor-file > span').textContent, title: document.querySelector('.editor-file').title })`);
  check(/^Save as a file of its own/.test(freshTip.save) && freshTip.chip === 'quarterly-review.html' && /heading of your title slide/.test(freshTip.title), 'r306a A6: a fresh talk\'s Save tooltip or file chip does not say what the first Save does ' + JSON.stringify(freshTip));
  await click(`document.querySelector('.editor-slide-list > li[data-index="0"]')`); await sleep(500);
  await key('ArrowDown', 'ArrowDown', 40, 1); await sleep(900);
  const moved = await evaluate(`({ first: document.querySelector('.editor-slide-list > li[data-index="0"] .editor-slide-title')?.textContent || '', chip: document.querySelector('.editor-file > span').textContent })`);
  check(!/Quarterly/.test(moved.first) && moved.chip === 'quarterly-review.html', 'r306a A6: the suggested file name changed when slide 1 moved down ' + JSON.stringify(moved));
}
