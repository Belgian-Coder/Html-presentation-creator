// ui_flows part r276a (round 276, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r276a node tests/ui_flows.mjs).
//   S1 a reload mid-rehearsal goes on rehearsing (chip on, the run continues); S2 Esc during a rehearsal says it was kept and Undo takes it up again;
//   S3 stopping the first rehearsal moves no box; S4 the planned total keeps its place between On schedule, ahead and behind; S5 a one-slide deck says "first click";
//   S7 Tab goes from the top bar to the timer, Next, the notes and then the tools. Feature: the recovery suggestion says when the talk lands.
import { presenterReady } from './quiet.mjs';
import { pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const BOXES = `JSON.stringify(['.presenter-main', '.presenter-room', '.presenter-head', '.presenter-next-row', '.presenter-preview-box', '.presenter-top', '.presenter-time-main', '.presenter-time-sub', '.presenter-pace', '.presenter-setup-slot', '.presenter-speaker', '.presenter-upnext', '.presenter-controls', '.presenter-nav', '.presenter-nav-next', '.presenter-tools', '.presenter-notes-pane', '.presenter-time-bar']
  .map(s => [s, document.querySelector(s)]).filter(([s, e]) => e && e.getClientRects().length).map(([s, e]) => { const r = e.getBoundingClientRect(); return s + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','); }))`;
const changes = (a, b) => a.filter(line => !b.includes(line)).map(line => 'GONE ' + line).concat(b.filter(line => !a.includes(line)).map(line => 'NEW ' + line));

/** The part, with the helpers of ui_flows.mjs. */
export async function r276a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }) {
  const url = pathToFileURL(page).href;
  const tab = async shift => { for (const type of ['rawKeyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: shift ? 8 : 0 }); await sleep(60); };
  const open = async hash => {
    await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
    await touchScreen(false);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] });
    await leavePage(url + hash);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    await press('p'); await presenterReady(evaluate);
    return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
  };
  if (!await open('#title')) { problems.push('r276a: the presenter view did not open'); return; }
  await evaluate(`localStorage.removeItem(Object.keys(localStorage).find(k => /rehears/i.test(k) && !/Always|voice/i.test(k)) || 'x'); 1`);
  // S4: the planned total keeps its x between On schedule and a verdict (the page's clock moved on)
  await evaluate(`(() => { const real = Date.now.bind(Date); window.__late = 0; Date.now = () => real() + window.__late; })(); 1`);
  await evaluate(`document.body.focus(); 1`); await press('ArrowRight'); await sleep(500);
  const totalX = () => evaluate(`(e => e ? Math.round(e.getBoundingClientRect().right) + '|' + e.textContent : 'none')(document.querySelector('.presenter-pace .pace-total:last-child'))`);
  const calm = await totalX();
  await evaluate(`window.__late = 70000; 1`); await sleep(900);
  const behind = await totalX();
  check(calm !== 'none' && calm.split('|')[0] === behind.split('|')[0], 'r276a S4: the planned total moved between on schedule and behind ' + calm + ' / ' + behind);
  await evaluate(`window.__late = 0; 1`);
  // S7: Tab order
  await evaluate(`document.activeElement && document.activeElement.blur(); getSelection().removeAllRanges(); document.body.focus(); 1`);
  const seen = [];
  for (let i = 0; i < 45; i++) { await tab(false); seen.push(await evaluate(`(e => e ? (e.className || e.tagName).toString().split(' ')[0] : '')(document.activeElement)`)); }
  const from = seen.indexOf('BODY'), at = name => seen.indexOf(name, from);
  const order = ['presenter-open-drawer', 'presenter-pause', 'presenter-nav-next', 'presenter-notes'].map(at);
  check(order.every(i => i >= 0) && order.every((i, k) => k === 0 || i > order[k - 1]), 'r276a S7: the Tab order is not top bar, timer, Next, notes: ' + seen.join(' > '));
  check(await evaluate(`![...document.querySelectorAll('.presenter-view [tabindex]')].some(e => Number(e.getAttribute('tabindex')) > 0)`), 'r276a S7: a positive tabindex in the presenter view');
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  // S3 and S1: rehearse, three Nexts, reload
  await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(400);
  await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(700);
  await evaluate(`document.querySelector('.presenter-more-panel') && !document.querySelector('.presenter-more-panel').hidden && document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(300);
  const rehearsing = () => evaluate(`document.querySelector('.presenter-rehearse').getAttribute('aria-pressed')`);
  check(await rehearsing() === 'true', 'r276a S1: Rehearse did not start');
  await evaluate(`document.body.focus(); 1`);
  for (let i = 0; i < 3; i++) { await press('ArrowRight'); await sleep(900); }
  await sleep(6000, true);
  const slideBefore = await evaluate(`document.querySelector('.scene.is-active').dataset.name`);
  await call('Page.reload', {});
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('.presenter-tools')`, 30000); await sleep(3500, true);
  check(await rehearsing() === 'true', 'r276a S1: after a reload the Rehearse chip is off');
  check(await evaluate(`document.querySelector('.scene.is-active').dataset.name`) === slideBefore, 'r276a S1: the reload lost the slide');
  await evaluate(`document.body.focus(); 1`); await press('ArrowRight'); await sleep(2500, true);
  // S2: Esc twice closes the view during the rehearsal
  await evaluate(`document.body.focus(); 1`); await press('Escape'); await sleep(300); await press('Escape'); await sleep(1500);
  const toast = await evaluate(`[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ')`);
  check(/Rehearsal kept \(\d+ slides?\)/.test(toast), 'r276a S2: closing the presenter view during a rehearsal said: ' + toast);
  await evaluate(`[...document.querySelectorAll('.toast button')].find(b => /Undo/.test(b.textContent))?.click(); 1`); await sleep(1500);
  check(await evaluate(`!!document.querySelector('.presenter-tools')`) && await rehearsing() === 'true', 'r276a S2: Undo did not bring back the view with its rehearsal');
  // S3: stop the first rehearsal: no box moves
  await evaluate(`document.body.focus(); 1`);
  const midRun = JSON.parse(await evaluate(BOXES));
  await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(400);
  await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(1200);
  await evaluate(`document.querySelector('.rehearsal-sheet-actions button:last-child')?.click(); document.querySelector('.presenter-more-panel') && !document.querySelector('.presenter-more-panel').hidden && document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]').click(); 1`); await sleep(900);
  const after = JSON.parse(await evaluate(BOXES));
  const moved = changes(midRun, after).filter(line => !/presenter-(pace|time-sub)|presenter-time-bar/.test(line));
  check(!moved.length, 'r276a S3: stopping the first rehearsal moved ' + moved.slice(0, 4).join('; '));
  // S5: a one-slide deck says the timer starts at the first click
  await evaluate(`localStorage.clear(); 1`);
  const html = readFileSync(page, 'utf8'), end = html.indexOf('<!-- ==================== END OF THE SLIDES'), starts = [...html.slice(0, end).matchAll(/<section class="scene[ "]/g)].map(m => m.index);
  const one = join(tmpdir(), 'r276a-one-slide.html');
  writeFileSync(one, html.slice(0, starts[2]) + html.slice(end));
  await leavePage(pathToFileURL(one).href + '#' + (await evaluate(`1`) ? '' : ''));
  if (await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) {
    await sleep(1200); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
    const words = await evaluate(`(e => e ? e.textContent : 'none')(document.querySelector('.presenter-pace'))`);
    check(/first click/.test(words) && !/slide 2/.test(words), 'r276a S5: a one-slide deck says: ' + words + ' ' + await evaluate(`document.querySelectorAll('#stage > section.scene').length + ' ' + location.href`));
  } else problems.push('r276a S5: the one-slide deck did not open');
  try { unlinkSync(one); } catch (e) { /* gone */ }
}
