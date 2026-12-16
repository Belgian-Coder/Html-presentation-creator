// ui_flows part r272a (round 272, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r272a node tests/ui_flows.mjs).
//   S1 Listen to this slide in Dutch says no English interface words and no lone "…", and a chart table as one short line per row. S3 a click step on the same slide stops it.
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r272a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }) {
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await touchScreen(false);
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] });
  await leavePage(pathToFileURL(page).href + '?lang=nl#race');
  if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) { problems.push('r272a: the page did not open'); return; }
  const altL = async () => { for (const type of ['rawKeyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'l', code: 'KeyL', windowsVirtualKeyCode: 76, modifiers: 1 }); await sleep(120); };
  await evaluate(`window.__said = []; const s = window.speechSynthesis; if (s) { s.speak = u => { window.__said.push({ text: u.text, lang: u.lang }); if (!window.__slow) setTimeout(() => u.onend && u.onend({}), 20); }; s.cancel = () => { window.__said.push({ cancel: true }); }; s.getVoices = () => []; } 1`);
  await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(2200);
  await evaluate(`window.__said.length = 0; document.body.focus(); 1`);
  await altL(); await sleep(1500);
  const spoken = (await evaluate(`window.__said.filter(x => x.text).map(x => x.text.trim())`)) || [];
  check(spoken.length >= 3, 'r272a S1: Listen said ' + spoken.length + ' sentences');
  check(!spoken.some(text => /Horizontal bars|More on the next clicks/.test(text)), 'r272a S1: English interface words were said: ' + JSON.stringify(spoken));
  check(!spoken.some(text => /^[….\s]+$/.test(text)), 'r272a S1: a lone ellipsis was said: ' + JSON.stringify(spoken));
  check(spoken.some(text => /^Web: \d/.test(text)), 'r272a S1: the chart rows were not said as "Web: 200": ' + JSON.stringify(spoken));
  // S3: a click step stops it
  await evaluate(`window.__slow = true; window.__said.length = 0; document.body.focus(); 1`);
  await altL(); await sleep(500);
  const on = await evaluate(`document.querySelector('.presenter-listen').getAttribute('aria-pressed')`);
  await press('ArrowRight'); await sleep(500);
  const off = await evaluate(`document.querySelector('.presenter-listen').getAttribute('aria-pressed')`);
  check(on === 'true' && off === 'false', 'r272a S3: pressed before/after a click step: ' + on + '/' + off);
  // S2: the accent word of a split chapter title never turns transparent (the sweep left it unpainted) while the agenda glides into the chapter
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await leavePage(pathToFileURL(page).href + '#agenda');
  if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) { problems.push('r272a S2: the page did not open'); return; }
  await sleep(1500);
  await evaluate(`window.__fills = []; const t0 = performance.now(); (function f() { const w = document.querySelector('[data-name=chapter-1] h2 .highlight'); if (w) window.__fills.push(getComputedStyle(w).webkitTextFillColor); if (performance.now() - t0 < 1600) requestAnimationFrame(f); })(); 1`);
  await press('ArrowRight'); await sleep(2000);
  const fills = (await evaluate(`[...new Set(window.__fills)]`)) || [];
  check(fills.length > 0 && !fills.some(color => /rgba\(0, 0, 0, 0\)|transparent/.test(color)), 'r272a S2: the accent word was transparent during the glide: ' + JSON.stringify(fills));
}
