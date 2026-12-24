// ui_flows part r271a (round 271, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r271a node tests/ui_flows.mjs).
//   P2 Esc (or D again) that ends the pen is announced. P3 the presenter view has a role and name; Esc gives the keyboard back to the Presenter button.
//   P4 the Settings button says aria-haspopup and aria-expanded. Feature: Listen to this slide (Alt+L, More) says title, words, then notes in the slide language, stops on Esc, a second press and a slide change.
import { presenterReady } from './quiet.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r271a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }) {
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await touchScreen(false);
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] });
  await leavePage(pathToFileURL(page).href + '#title');
  if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) { problems.push('r271a: the page did not open'); return; }
  await sleep(1200);
  const altL = async () => { for (const type of ['rawKeyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'l', code: 'KeyL', windowsVirtualKeyCode: 76, modifiers: 1 }); await sleep(120); };
  const said = () => evaluate(`document.getElementById('srAnnouncer') ? document.getElementById('srAnnouncer').textContent : ''`);
  // P4
  await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
  const open = await evaluate(`[document.getElementById('btnSettings').getAttribute('aria-haspopup'), document.getElementById('btnSettings').getAttribute('aria-expanded')].join()`);
  check(open === 'dialog,true', 'r271a P4: the Settings button says ' + open + ' while Settings is open');
  await press('Escape'); await sleep(700);
  const shut = await evaluate(`document.getElementById('btnSettings').getAttribute('aria-expanded')`);
  check(shut === 'false', 'r271a P4: the Settings button says expanded=' + shut + ' after it closed');
  // the speech stub (before the presenter view builds its More list)
  await evaluate(`window.__said = []; const s = window.speechSynthesis; if (s) { s.speak = u => { window.__said.push({ text: u.text, lang: u.lang }); if (!window.__slow) setTimeout(() => u.onend && u.onend({}), 20); }; s.cancel = () => { window.__said.push({ cancel: true }); }; s.getVoices = () => []; } 1`);
  await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
  // P3
  const view = await evaluate(`(v => v ? v.getAttribute('role') + '|' + v.getAttribute('aria-label') : '')(document.querySelector('.presenter-view'))`);
  check(view === 'region|Presenter', 'r271a P3: the presenter view role and name are ' + view);
  // P2
  await evaluate(`document.body.focus(); 1`); await press('d'); await sleep(300);
  await evaluate(`(a => { window.__heard = []; if (a) new MutationObserver(() => window.__heard.push(a.textContent)).observe(a, { childList: true, characterData: true, subtree: true }); 1 })(document.getElementById('srAnnouncer'))`);   // (every announcement after Esc: a later one, such as a waiting editor draft, may follow it)
  await press('Escape'); await sleep(400);
  const inkOff = (await evaluate(`(window.__heard || []).join(' | ')`)) || await said();
  check(/Drawing off/i.test(inkOff), 'r271a P2: Esc after the pen was not announced: ' + inkOff);
  // Feature
  const hasNotes = await evaluate(`!!document.querySelector('.scene.is-active aside.speaker-notes')`);
  if (!hasNotes) problems.push('r271a: the first slide has no speaker notes to test Listen to this slide');
  const item = await evaluate(`(b => b ? b.hidden + '|' + (b.querySelector('kbd') || {}).textContent : 'none')(document.querySelector('.presenter-listen'))`);
  check(/^false\|Alt\+L$/.test(item), 'r271a: the More list item Listen to this slide is ' + item);
  await evaluate(`window.__said.length = 0; document.body.focus(); 1`);
  await altL(); await sleep(1500);   // Alt+L
  const spoken = await evaluate(`window.__said.filter(x => x.text)`);
  const notes = await evaluate(`[...document.querySelectorAll('.scene.is-active aside.speaker-notes p:not(.on-touch)')].map(p => p.textContent.replace(/\\s+/g, ' ').trim()).filter(Boolean)`);   // (the line for a finger, "Swipe left", is not read out)
  const title = await evaluate(`(document.querySelector('.scene.is-active h1, .scene.is-active h2') || {}).textContent`);
  check(spoken.length >= 2, 'r271a: Listen to this slide said ' + spoken.length + ' sentences');
  if (spoken.length) {
    check(spoken[0].text.trim() === String(title).replace(/\s+/g, ' ').trim(), 'r271a: it did not start with the title: ' + spoken[0].text + ' / ' + title);
    check(notes.length && spoken[spoken.length - 1].text.includes(notes[notes.length - 1].slice(-20)), 'r271a: it did not end with the notes: ' + spoken[spoken.length - 1].text);
    check(spoken.every(x => /^en/i.test(x.lang)), 'r271a: the language is not the slides: ' + spoken.map(x => x.lang));
  }
  // G1: the More list's Listen to this slide, by a real click
  await evaluate(`window.__said.length = 0; document.querySelector('.presenter-more').click(); 1`); await sleep(500);
  await evaluate(`document.querySelector('.presenter-listen').click(); 1`); await sleep(1500);
  const clicked = await evaluate(`window.__said.filter(x => x.text)`);
  check(clicked.length >= 2 && clicked[0].text.trim() === String(title).replace(/\s+/g, ' ').trim(), 'r271a G1: a click on Listen to this slide said ' + JSON.stringify(clicked.slice(0, 1)));
  await evaluate(`window.__said.length = 0; 1`); await sleep(300);   // (the stubbed voice has finished: the item is off again)
  await evaluate(`document.body.focus(); 1`);
  await evaluate(`window.__slow = true; 1`);
  await altL(); await sleep(400);
  check(await evaluate(`document.querySelector('.presenter-listen').getAttribute('aria-pressed')`) === 'true', 'r271a: the item is not pressed while listening');
  await evaluate(`window.__said.length = 0; 1`);
  await press('Escape'); await sleep(300);
  check(await evaluate(`window.__said.some(x => x.cancel) && !!document.querySelector('.presenter-view')`), 'r271a: Esc did not stop Listen (or closed the presenter view)');
  // a second press stops; a slide change stops
  await altL(); await sleep(300);
  await evaluate(`window.__said.length = 0; 1`);
  await altL(); await sleep(200);
  check(await evaluate(`window.__said.some(x => x.cancel)`), 'r271a: a second Alt+L did not stop it');
  await altL(); await sleep(200);
  await evaluate(`window.__said.length = 0; 1`);
  await press('ArrowRight'); await sleep(900);
  check(await evaluate(`window.__said.some(x => x.cancel) && document.querySelector('.presenter-listen').getAttribute('aria-pressed') === 'false'`), 'r271a: another slide did not stop Listen');
  // P3: Esc closes the view and the keyboard goes to the Presenter button
  const setUp = await evaluate(`(b => !!b && !b.hidden)(document.querySelector('.presenter-setup'))`);
  await evaluate(`document.body.focus(); 1`); await press('Escape'); await sleep(900);
  if (setUp) { await press('Escape'); await waitFor(`!document.querySelector('.presenter-view')`, 4000); }   // (the first Esc closes the open set-up box)
  const gone = await evaluate(`!document.querySelector('.presenter-view') ? document.activeElement.id : 'still open'`);
  check(gone === 'btnPresenter', 'r271a P3: after Esc the keyboard is on ' + gone);
  // G3: closing the presenter view (its Exit button; P only opens it, Esc is the same path) stops Listen
  await evaluate(`window.__slow = true; window.__said.length = 0; document.body.focus(); 1`); if (!await evaluate(`!!document.querySelector('.presenter-view')`)) { await press('p'); await presenterReady(evaluate); }
  await altL(); await sleep(400);
  await evaluate(`window.__said.length = 0; document.querySelector('.presenter-exit').click(); 1`); await sleep(900);
  const g3 = await evaluate(`JSON.stringify({ view: !!document.querySelector('.presenter-view'), said: window.__said })`);
  check(/"view":false/.test(g3) && /cancel/.test(g3), 'r271a G3: closing the presenter view did not stop Listen ' + g3);
}
