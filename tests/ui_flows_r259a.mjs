// ui_flows part r259a (round 259, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r259a node tests/ui_flows.mjs).
//   S1 the time-recovery card comes and goes without changing the size of the notes, the speaker box or the next cue at 1366x768, 1280x720 and 768x1024 (mouse and touch);
//   S2 the Chapters drawer opened with C gives the keyboard back to where it was on Esc; S3 the edge tabs name their drawer with aria-controls.
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

const BOXES = `JSON.stringify(['.presenter-main', '.presenter-room', '.presenter-head', '.presenter-next-row', '.presenter-preview-box', '.presenter-top', '.presenter-setup-slot', '.presenter-speaker', '.presenter-controls', '.presenter-nav', '.presenter-nav-next', '.presenter-tools', '.presenter-notes-pane', '.presenter-notes']
  .map(s => [s, document.querySelector(s)]).filter(([s, e]) => e && e.getClientRects().length).map(([s, e]) => { const r = e.getBoundingClientRect(); return s + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','); }))`;
const changes = (a, b) => a.filter(line => !b.includes(line)).map(line => 'GONE ' + line).concat(b.filter(line => !a.includes(line)).map(line => 'NEW ' + line));

/** The part, with the helpers of ui_flows.mjs. */
export async function r259a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page, startEditor }) {
  const url = pathToFileURL(page).href;
  const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
  const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
  const open = opened(problems, 'ui_r259a open', async (width, height, touch) => {
    await closeOthers();
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!touch });
    await touchScreen(!!touch);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }, { name: 'pointer', value: touch ? 'coarse' : 'fine' }, { name: 'hover', value: touch ? 'none' : 'hover' }] });
    await leavePage(url + '#title');
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    await press('p'); await presenterReady(evaluate);
    return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
  });
  for (const [width, height, touch] of [[1366, 768, false], [1280, 720, false], [768, 1024, false], [768, 1024, true], [375, 812, true]]) {
    const name = width + 'x' + height + (touch ? ' touch' : '');
    if (!await open(width, height, touch)) { problems.push('r259a: the presenter view did not open at ' + name); continue; }
    await evaluate(`(() => { const real = Date.now.bind(Date); window.__late = 0; Date.now = () => real() + window.__late; })(); location.hash = '#numbers'; 1`); await sleep(1800);
    const before = JSON.parse(await evaluate(BOXES));
    await evaluate(`window.__late = 6 * 60000; 1`);
    const shown = await waitFor(`(b => !!b && !b.hidden)(document.querySelector('.presenter-recover'))`, 5000); await sleep(800);
    if (process.env.R259_DEBUG) console.log(name, await evaluate(`[...document.querySelector('.presenter-side').children].map(e => e.className.split(' ')[0] + ' ' + [e.getBoundingClientRect().y, e.getBoundingClientRect().height].map(Math.round).join('+')+ (getComputedStyle(e).display==='none'?' none':'') + ' o' + getComputedStyle(e).order).join(' | ') + ' || notes ' + JSON.stringify(document.querySelector('.presenter-notes-pane').getBoundingClientRect().toJSON()) + ' parent ' + document.querySelector('.presenter-notes-pane').parentElement.className`));
    const after = JSON.parse(await evaluate(BOXES));
    const moved = changes(before, after).filter(line => !/presenter-upnext|presenter-recover/.test(line));
    check(shown && !moved.length, 'r259a S1: the recovery card moved or resized the reading area at ' + name + ' ' + JSON.stringify({ shown, moved: moved.slice(0, 6) }));
    if (shown) {
      const card = await evaluate(`(c => { const r = c.getBoundingClientRect(), u = document.querySelector('.presenter-upnext'), k = document.querySelector('.presenter-speaker'), n = document.querySelector('.presenter-notes-pane').getBoundingClientRect(); const sides = c.parentElement, over = sides.dataset.recoverOver, anchor = over === 'speaker' ? k : u, line = c.querySelector('[data-recover-speaker]'); return { h: Math.round(r.height), anchorH: anchor ? Math.round(anchor.getBoundingClientRect().height) : 0, over: over || '', named: over === 'speaker' ? !!line && line.getClientRects().length > 0 : true, w: Math.round(r.width), visible: r.width > 150 && r.height >= 28, inView: r.bottom <= innerHeight && r.top >= 0, whole: c.scrollHeight <= c.clientHeight + 1, clearOfNotes: r.top >= n.bottom - 1 || r.bottom <= n.top + 1 || r.left >= n.right - 1 || r.right <= n.left + 1 }; })(document.querySelector('.presenter-recover'))`);
      if (process.env.R259_DEBUG) console.log(name, JSON.stringify(card), await evaluate(`(c => c.scrollHeight + '/' + c.clientHeight + ' ' + [...c.querySelectorAll('*')].map(e => e.tagName + '.' + e.className.toString().slice(0,18) + ' ' + Math.round(e.getBoundingClientRect().height)).join(' | '))(document.querySelector('.presenter-recover'))`));
      check(card.anchorH > 0 ? card.h <= card.anchorH + 1 : true, 'r259a S1: the recovery card is taller than the row it lies over at ' + name + ' ' + JSON.stringify(card));
      check(card.named, 'r259a S1: the recovery card hides the speaker at ' + name + ' ' + JSON.stringify(card));
      check(card.visible && card.inView && card.whole && card.clearOfNotes, 'r259a S1: the recovery card is not readable at ' + name + ' ' + JSON.stringify(card));
    }
    await evaluate(`document.querySelector('[data-recover="later"]')?.click(); 1`); await sleep(500);
    const gone = JSON.parse(await evaluate(BOXES));
    check(!changes(before, gone).filter(line => !/presenter-upnext|presenter-recover/.test(line)).length, 'r259a S1: the reading area did not return to its size after the card closed at ' + name);
    if (width === 1366) {
      // S3: each edge tab names its drawer; S2: C opens the Chapters drawer, Esc gives the keyboard back to the button that had it
      const tabs = await evaluate(`[...document.querySelectorAll('.presenter-drawer-tab')].map(t => [t.getAttribute('aria-controls'), !!document.getElementById(t.getAttribute('aria-controls') || '_')])`);
      check(tabs.length >= 4 && tabs.every(t => t[0] && t[1]), 'r259a S3: an edge tab has no aria-controls naming its drawer ' + JSON.stringify(tabs));
      await evaluate(`(b => { b.focus(); })(document.querySelector('.presenter-nav-next')); 1`);
      await press('c'); await sleep(700);
      const inside = await evaluate(`!!document.activeElement && !!document.activeElement.closest('.chapters-drawer')`);
      await press('Escape'); await sleep(700);
      const back = await evaluate(`!!document.activeElement && document.activeElement.classList.contains('presenter-nav-next')`);
      check(inside && back, 'r259a S2: Esc on the Chapters drawer did not give the keyboard back to Next ' + JSON.stringify({ inside, back, active: await evaluate(`document.activeElement.tagName + '.' + document.activeElement.className`) }));
    }
  }

  // E6: the layout tip (Enter adds a point) never hides under the text bar that shows over the words
  if (await startEditor(1100, 540, false)) {
    await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
    await evaluate(`[...document.querySelectorAll('.editor-template-grid span')].find(t => t.textContent.trim() === 'Bullet points, one per click')?.click(); 1`); await sleep(1500);
    const tip = await evaluate(`!!document.querySelector('.editor-layout-chip')`);
    const at = await evaluate(`(r => ({ x: r.left + 12, y: r.top + r.height / 2 }))((document.querySelector('.editor-canvas .scene.is-active :is(h1, h2)') || document.querySelectorAll('.editor-canvas .big-list li > span')[0]).getBoundingClientRect())`);
    for (const clickCount of [1, 2]) { await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', clickCount }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', clickCount }); await sleep(300); }
    await sleep(800);
    const lay = await evaluate(`(() => { const c = document.querySelector('.editor-layout-chip'), b = document.querySelector('.editor-textbar:not([hidden])'); if (!c || !b) return { chip: !!c, bar: !!b }; const x = c.getBoundingClientRect(), y = b.getBoundingClientRect(); return { chip: true, bar: true, c: [x.left, x.top, x.right, x.bottom].map(Math.round), b: [y.left, y.top, y.right, y.bottom].map(Math.round), overlap: x.left < y.right && x.right > y.left && x.top < y.bottom && x.bottom > y.top }; })()`);
    if (process.env.R259_DEBUG) console.log('E6', JSON.stringify(lay));
    check(tip && lay.chip && lay.bar && !lay.overlap, 'r259a E6: the layout tip lies under the text bar ' + JSON.stringify({ tip, lay }));
  } else problems.push('r259a: the editor did not open');

  // E11: the text bar leaves when the keyboard goes to the notes
  if (await startEditor(1366, 900, false)) {
    await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
    await evaluate(`[...document.querySelectorAll('.editor-template-grid span')].find(t => t.textContent.trim() === 'Bullet points, one per click')?.click(); 1`); await sleep(1500);
    const at = await evaluate(`(r => ({ x: r.left + 12, y: r.top + r.height / 2 }))((document.querySelector('.editor-canvas .scene.is-active :is(h1, h2)') || document.querySelectorAll('.editor-canvas .big-list li > span')[0]).getBoundingClientRect())`);
    for (const clickCount of [1, 2]) { await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', clickCount }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', clickCount }); await sleep(300); }
    await sleep(500);
    const before = await evaluate(`(b => !!b && !b.hidden && b.getClientRects().length > 0)(document.querySelector('.editor-textbar'))`);
    await evaluate(`(() => { if (!document.querySelector('.editor.has-notes-pane')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', code: 'KeyN', ctrlKey: true, altKey: true, bubbles: true, cancelable: true })); return true; })()`); await sleep(900);
    const line = await evaluate(`(n => { if (!n || !n.getClientRects().length) return null; const r = n.getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2 }; })(document.querySelector('.editor-notes-pane .notes-text'))`);
    if (line) { await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: line.x, y: line.y, button: 'left', clickCount: 1 }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: line.x, y: line.y, button: 'left', clickCount: 1 }); }
    await sleep(800);
    const after = await evaluate(`({ bar: (b => !!b && !b.hidden && b.getClientRects().length > 0)(document.querySelector('.editor-textbar')), active: document.activeElement.className })`);
    if (process.env.R259_DEBUG) console.log('E11', JSON.stringify({ before, line, after }));
    check(before && line && !after.bar, 'r259a E11: the text bar stays over the slide while the keyboard is in the notes ' + JSON.stringify({ before, line, after }));
  } else problems.push('r259a: the editor did not open for E11');
}
