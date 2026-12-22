// ui_flows part r289a (round 289, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r289a node tests/ui_flows.mjs).
//   N1 a count-up is not forced to the right of its reserved width (it follows the text alignment around it).
//   N2 the first Tab only rings the chapter bar (its card stays hidden); an arrow key brings the card of the focused segment.
//   N3 Settings > Quick at 1366x768: the tiles fill more of the card (taller tiles, the grid is not under a third of the card).
//   G4 a copy without the presenter view starts without "Interface text missing" warnings, and opens Settings and its search the same way.
//   N4 Share and export: the x alone beside the title (round 293: no Done), the card keeps its scrollbar room, the Print card names what stays private.
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** The part, with the helpers of ui_flows.mjs. */
export async function r289a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page, startEditor }) {
  await g4({ call, evaluate, waitFor, sleep, check, problems, leavePage, page });
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const open = opened(problems, 'ui_r289a open', async (w, h, hash) => {
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await leavePage(url + hash);
    if (!await waitFor(started, 60000)) { problems.push('r289a: the page did not start at ' + w + 'x' + h); return false; }
    await sleep(1500); await evaluate(`document.body.focus(); 1`);
    return true;
  });
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); };

  // ---- N1 + N2 + N3 on the ordinary page ----
  if (await open(1366, 768, '#numbers')) {
    const aligns = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.count-up')].map(e => [getComputedStyle(e).textAlign, getComputedStyle(e.parentElement).textAlign]))`));
    check(aligns.length > 0 && aligns.every(([own, around]) => own === around), 'r289a N1: a count-up has its own text alignment instead of the one around it: ' + JSON.stringify(aligns.slice(0, 4)));
  }
  if (await open(1366, 768, '')) {
    await press('Tab'); await sleep(500);
    const first = JSON.parse(await evaluate(`JSON.stringify((() => { const a = document.activeElement, tip = a && a.querySelector('.chapter-tip'); return { inBar: !!(a && a.closest('.chapter-bar')), opacity: tip ? +getComputedStyle(tip).opacity : null }; })())`));
    check(first.inBar && first.opacity === 0, 'r289a N2: the first Tab does not stop on the chapter bar with its card hidden: ' + JSON.stringify(first));
    await press('ArrowRight'); await sleep(500);
    const after = JSON.parse(await evaluate(`JSON.stringify((() => { const a = document.activeElement, tip = a && a.querySelector('.chapter-tip'); return { inBar: !!(a && a.closest('.chapter-bar')), opacity: tip ? +getComputedStyle(tip).opacity : null }; })())`));
    check(after.inBar && after.opacity === 1, 'r289a N2: an arrow key on the chapter bar does not show the card of the segment: ' + JSON.stringify(after));
    await evaluate(`document.activeElement.blur(); 1`); await sleep(200);
    check(await evaluate(`!document.querySelector('.chapter-bar').classList.contains('is-arrowed')`), 'r289a N2: the card mode of the chapter bar stays on after the focus left it');
  }
  if (await open(1366, 768, '')) {
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    const wide = JSON.parse(await evaluate(`JSON.stringify((() => { const card = document.querySelector('.settings-card').getBoundingClientRect(), box = document.getElementById('quickTiles').getBoundingClientRect(); return { share: Math.round(100 * box.height / card.height), tile: Math.round(document.querySelector('.quick-tile').getBoundingClientRect().height) }; })())`));
    check(wide.tile >= 100 && wide.share >= 40, 'r289a N3: the Quick tiles are small in a roomy window: ' + JSON.stringify(wide));
  }

  // ---- N4 Share and export ----
  if (!await startEditor(1366, 768, false)) { problems.push('r289a: the editor did not open'); return; }
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await key('k', 'KeyK', 75, 2); await sleep(300);
  await call('Input.insertText', { text: 'share and export' }); await sleep(500); await key('Enter', 'Enter', 13); await sleep(1200);
  const share = JSON.parse(await evaluate(`JSON.stringify((() => { const card = document.querySelector('.editor-dialog-card'), print = document.querySelector('.share-card[data-card="print"]');
    const closers = [...document.querySelectorAll('.editor-dialog-head [data-action="close-dialog"]')].filter(b => b.getClientRects().length).map(b => b.textContent.trim() || b.getAttribute('aria-label'));
    return { closers, primary: !!document.querySelector('.editor-dialog-head [data-action="close-dialog"].is-primary:not(.editor-dialog-x)'), gutter: card ? getComputedStyle(card).scrollbarGutter : null, privateLine: print ? (print.querySelector('.share-facts .is-out') || { textContent: '' }).textContent.trim() : null }; })())`));
  check(share.closers.length === 1 && /close/i.test(share.closers[0]) && !share.primary, 'r289a N4 (round 293: one close control): Share and export does not show the x alone in its header: ' + JSON.stringify(share));
  check(/stable/.test(share.gutter || ''), 'r289a N4: the Share and export window does not keep room for its scrollbar: ' + JSON.stringify(share.gutter));
  check(share.privateLine === null || /^Stays private/.test(share.privateLine) || share.privateLine === '', 'r289a N4: the Print card private line reads ' + JSON.stringify(share.privateLine));
  check(/^Stays private/.test(share.privateLine || ''), 'r289a N4: the Print card does not say what stays private: ' + JSON.stringify(share.privateLine));
  await key('Escape', 'Escape', 27); await sleep(300);
}

/** G4: the audience copy (no editor, no presenter view, no notes) logs no missing interface text at start, in Settings or in its search. */
async function g4({ call, evaluate, waitFor, sleep, check, problems, leavePage, page }) {
  const folder = mkdtempSync(join(tmpdir(), 'r289-copy-')), copy = join(folder, 'audience.html');
  try { execFileSync('python', ['-I', resolve('.claude/skills/animated-presentation/scripts/deck.py'), 'export', resolve(page), '--kind', 'audience', '--out', copy], { stdio: 'pipe' }); } catch (error) { problems.push('r289a G4: the audience copy was not made: ' + String(error.stderr || error).slice(0, 200)); return; }
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  const hook = await call('Page.addScriptToEvaluateOnNewDocument', { source: `window.__warns = []; const w = console.warn; console.warn = function () { window.__warns.push([].join.call(arguments, ' ')); return w.apply(console, arguments); };` });
  try {
    await leavePage(pathToFileURL(copy).href);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 60000)) { problems.push('r289a G4: the audience copy did not start'); return; }
    await sleep(1500);
    await evaluate(`document.getElementById('btnSettings') && document.getElementById('btnSettings').click(); 1`); await sleep(900);
    await evaluate(`(f => { if (!f) return; f.value = 'time'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(500);
    const warns = JSON.parse(await evaluate(`JSON.stringify((window.__warns || []).filter(text => /Interface text missing/.test(text)))`));
    check(!warns.length, 'r289a G4: the audience copy logs ' + warns.length + ' missing interface texts: ' + warns.slice(0, 3).join(' | '));
  } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: hook.result.identifier }); }
}
