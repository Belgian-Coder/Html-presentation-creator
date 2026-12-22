// touch_flows part r301a (round 301, fixer A: the size review on tablets): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r301a node tests/touch_flows.mjs Presentation.html).
//   D1 a tablet lying down (1024 x 768): the editor's Properties button says its name next to the menu bar; D2 upright (768 x 1024): the speaker notes fill the band under the slide,
//   the slide sits at the top, and the open properties sheet takes the band again (the slide in view above it); D3 the presenter's Set up row and the Welcome card's close are 44 px.

import { opened } from './helpers.mjs';
/** The part, with the helpers of touch_flows.mjs. */
export async function r301a({ evaluate, waitFor, sleep, check, problems, device }) {
  const openEditor = opened(problems, 'touch_r301a openEditor', async (w, h, notes) => {
    if (!await device(w, h)) { problems.push('r301a: the ' + w + ' x ' + h + ' tablet did not start'); return false; }
    await evaluate(`try { localStorage.removeItem('presentation-editor.strip'); ${notes ? `localStorage.removeItem('presentation-editor.notes-pane');` : ''} } catch (e) {} document.getElementById('btnEditor').click(); 1`);
    if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 10000)) { problems.push('r301a: the editor did not open at ' + w + ' x ' + h); return false; }
    await sleep(1500);
    return true;
  });
  // ---- D3 (Welcome) and D1 ----
  if (await openEditor(1024, 768, false)) {
    const close = await evaluate(`(b => b && b.getClientRects().length ? [Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height)] : null)(document.querySelector('.welcome-close'))`);
    if (close) check(close[0] >= 44 && close[1] >= 44, 'r301a D3: the Welcome card\'s close is under 44 px on a tablet ' + JSON.stringify(close));
    await evaluate(`document.querySelector('.welcome-close')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
    const label = await evaluate(`(l => { if (!l) return null; const r = l.getBoundingClientRect(), bar = document.querySelector('.editor-bar').getBoundingClientRect(); return { w: Math.round(r.width), text: l.textContent.trim(), inside: r.right <= bar.right + 1 && r.left >= bar.left }; })(document.querySelector('.editor-compact-panel .editor-compact-label'))`);
    check(label && label.w >= 40 && label.text === 'Properties' && label.inside, 'r301a D1: a tablet lying down shows no Properties name on the panel button ' + JSON.stringify(label));
  }
  // ---- D2 ----
  if (await openEditor(768, 1024, true)) {
    await evaluate(`document.querySelector('.welcome-close')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(1200);
    const ROOM = `(() => { const r = s => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; }, canvas = r('.editor-canvas'), stage = r('.editor-stage-box'), notes = r('.editor-notes-pane'), sheet = r('.editor-panel');
      return { notes: notes ? Math.round(notes.height) : 0, above: stage && canvas ? Math.round(stage.top - canvas.top) : -1, slideBottom: stage ? Math.round(stage.bottom) : 0, sheetTop: sheet ? Math.round(sheet.top) : 0 }; })()`;
    const room = await evaluate(ROOM);
    check(room.notes >= 120 && room.above >= 0 && room.above <= 40, 'r301a D2: an upright tablet leaves a black band above the slide instead of the notes under it ' + JSON.stringify(room));
    await evaluate(`document.querySelector('[data-action="touch-panel"]').click(); 1`); await sleep(1200);
    const open = await evaluate(ROOM);
    check(open.notes === 0 && open.slideBottom <= open.sheetTop + 2, 'r301a D2: with the properties sheet open the notes row stays or the slide lies under the sheet ' + JSON.stringify(open));
  }
  // ---- D3 the presenter's Set up row ----
  if (!await device(1024, 768)) problems.push('r301a D3: the presenter tablet did not start');
  else {
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', code: 'KeyP', bubbles: true })); 1`);
    if (!await waitFor(`!!document.querySelector('.presenter-view')`, 8000)) problems.push('r301a D3: the presenter view did not open');
    else {
      await sleep(1200);
      const setUp = await evaluate(`(b => b && b.getClientRects().length ? Math.round(b.getBoundingClientRect().height) : null)(document.querySelector('.presenter-setup .presenter-setup-open'))`);
      check(setUp === null || setUp >= 44, 'r301a D3: the presenter\'s Set up row is under 44 px on a tablet (' + setUp + ')');
      const label = await evaluate(`(l => l ? parseFloat(getComputedStyle(l).fontSize) : 0)(document.querySelector('.presenter-tools .presenter-tool-label'))`);
      check(label >= 14, 'r301a D3: the presenter\'s tool names are under 14 px on a tablet (' + label + ')');
    }
  }
}
