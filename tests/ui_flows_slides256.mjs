// ui_flows part slides256 (round 256, slide composition): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=slides256 node tests/ui_flows.mjs).
//   C1 a short list stands lower under its heading (more than 56 px, at most 160 px from it) and ends lower than before; a table keeps 56 px; a column
//   with holds-free keeps 56 px; C2 kinetic words stand in the middle; C3 the French process slide ends clear of the controls bar; C4 Check my slides
//   finds a top-heavy slide, Centre in the free room moves its block down in one undo step, Ctrl+Z takes it back; C5 a file from before round 256 (a free part
//   in the column, no holds-free class) keeps its list close under the heading, presenting and on the editor canvas.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function slides256({ call, evaluate, waitFor, sleep, check, problems, leavePage, touchScreen, startEditor, folder, page }) {
  const url = pathToFileURL(page).href;
  const openAt = async address => {
    await call('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
    await touchScreen(false);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await leavePage(address);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200);
    return true;
  };
  // where the slide's heading ends, where the block after it starts and where the column's content ends, in stage pixels (900 high)
  const measure = async name => {
    await evaluate(`location.hash = ${JSON.stringify(name)}; 1`);
    await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === ${JSON.stringify(name)}`, 8000); await sleep(600);
    return evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'), r = s.getBoundingClientRect(), k = 900 / r.height, c = s.querySelector(':scope > .content');
      const kids = [...c.children].filter(e => !e.matches('.speaker-notes, style, script') && e.getClientRects().length && getComputedStyle(e).position !== 'absolute');
      const head = kids.find(e => e.matches('h2')), next = kids[kids.indexOf(head) + 1], y = v => Math.round((v - r.top) * k);
      return { gap: y(next.getBoundingClientRect().top) - y(head.getBoundingClientRect().bottom), bottom: y(Math.max(...kids.map(e => e.getBoundingClientRect().bottom))) }; })()`);
  };
  try {
    // C1, C2: the layouts
    if (!await openAt(url + '?templates=1')) { problems.push('slides256: the layouts did not start'); return; }
    const bullets = await measure('template-bullets'), table = await measure('template-table'), kinetic = await measure('template-kinetic');
    check(bullets.gap > 100 && bullets.gap <= 162 && bullets.bottom >= 612 && bullets.bottom <= 840, 'slides256 C1: the short list does not stand at the optical centre under its heading ' + JSON.stringify(bullets));
    check(table.gap <= 58, 'slides256 C1: a table moved away from its heading ' + JSON.stringify(table));
    check(kinetic.gap > 80 && kinetic.bottom >= 700, 'slides256 C2: the kinetic words still sit high ' + JSON.stringify(kinetic));
    await evaluate(`document.querySelector('section.scene[data-name="template-bullets"] > .content').classList.add('holds-free'); 1`); await sleep(300);
    const held = await measure('template-bullets');
    check(held.gap <= 58, 'slides256 C1: a column that holds a free part still moves its list down ' + JSON.stringify(held));
    // C3: the French process slide, every step shown
    if (!await openAt(url + '?lang=fr')) { problems.push('slides256: the French deck did not start'); return; }
    const process = await measure('process');
    check(process.bottom <= 840, 'slides256 C3: the French process slide runs under the controls bar ' + JSON.stringify(process));
    // C4: Check my slides finds a top-heavy slide; Centre in the free room, one undo step
    const deckFile = join(folder, 'slides256.html');
    const slide = '<section class="scene" data-name="s256-heavy" data-title="Heavy"><div class="content"><h2>A short table</h2><table class="data-table" data-table-header><tr><th>Year</th><th>Sales</th></tr><tr><td>2025</td><td>12</td></tr></table></div></section>';
    const oldSlide = '<section class="scene" data-name="s256-old" data-title="Old"><div class="content"><h2>Saved before round 256</h2><ul class="big-list"><li>First point</li><li>Second point</li></ul><p class="text-box is-free" style="--x: 900px; --y: 120px; --w: 300px">Placed by hand</p></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slide + oldSlide + '<!-- ==================== END OF THE SLIDES'));
    // C5: a file from before round 256 (a free part in the column, no holds-free class): its list stays close under the heading, also on the editor canvas
    if (!await openAt(pathToFileURL(deckFile).href + '#s256-old')) { problems.push('slides256 C5: the old-format deck did not start'); return; }
    const old = await measure('s256-old');
    check(old.gap <= 58, 'slides256 C5: a column with a free part but no holds-free class (an older file) moves its list down ' + JSON.stringify(old));
    if (!await startEditor(1600, 900, false, deckFile, 's256-heavy')) { problems.push('slides256 C4: the editor did not open'); return; }
    await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'deck')?.click(); 1`); await sleep(500);
    await evaluate(`document.querySelector('[data-action="check-deck"]')?.click(); 1`);
    if (!await waitFor(`!!document.querySelector('.editor-check-summary')`, 60000)) { problems.push('slides256 C4: Check my slides gave no result'); return; }
    const row = await evaluate(`(r => r && { text: r.textContent, fix: !!r.querySelector('[data-fix="centre"]'), summary: document.querySelector('.editor-check-summary').textContent })([...document.querySelectorAll('.editor-check-item.is-heavy')].find(r => /A short table/.test(r.textContent)))`);
    check(row && row.fix && /content sits high/.test(row.text) && /slides? with empty space below/.test(row.summary), 'slides256 C4: Check my slides does not find the top-heavy slide or offers no Centre in the free room ' + JSON.stringify(row));
    if (!row) return;
    const gapOnCanvas = `(s => { const h = s.querySelector('.content > h2').getBoundingClientRect(), t = s.querySelector('.content > table').getBoundingClientRect(); return Math.round((t.top - h.bottom) * 900 / s.getBoundingClientRect().height); })(document.querySelector('.editor-canvas section.scene'))`;
    await evaluate(`[...document.querySelectorAll('.editor-check-item.is-heavy')].find(r => /A short table/.test(r.textContent)).querySelector('[data-fix="centre"]').click(); 1`); await sleep(1200);
    const centred = await evaluate(`({ gap: ${gapOnCanvas}, saved: document.querySelector('.editor-canvas section.scene > .content').classList.contains('centre-room'), toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | '),
      still: [...document.querySelectorAll('.editor-check-item.is-heavy')].some(r => /A short table/.test(r.textContent)) })`);
    check(centred.saved && centred.gap > 100 && centred.gap <= 162 && !centred.still, 'slides256 C4: Centre in the free room did not move the table down (or the row stays) ' + JSON.stringify(centred));
    await evaluate(`document.body.focus(); 1`);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(900);
    const undone = await evaluate(`({ gap: ${gapOnCanvas}, saved: document.querySelector('.editor-canvas section.scene > .content').classList.contains('centre-room') })`);
    check(!undone.saved && undone.gap <= 58, 'slides256 C4: one Ctrl+Z does not take Centre in the free room back ' + JSON.stringify(undone));
    if (!await startEditor(1600, 900, false, deckFile, 's256-old')) { problems.push('slides256 C5: the editor did not open on the old-format slide'); return; }
    const oldOnCanvas = await evaluate(`(s => { const h = s.querySelector('.content > h2').getBoundingClientRect(), l = s.querySelector('.content > .big-list').getBoundingClientRect(); return { gap: Math.round((l.top - h.bottom) * 900 / s.getBoundingClientRect().height), held: s.querySelector(':scope > .content').classList.contains('holds-free') }; })(document.querySelector('.editor-canvas section.scene'))`);
    check(oldOnCanvas.held && oldOnCanvas.gap <= 58, 'slides256 C5: the editor canvas moves the list of an older file with a free part down ' + JSON.stringify(oldOnCanvas));
  } finally {
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  }
}
