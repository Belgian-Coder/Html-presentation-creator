// touch_flows part r310b (round 310, fixer B: a newcomer's first minutes on a phone and a tablet): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r310b node tests/touch_flows.mjs Presentation.html).
//   T1 the first slide with a finger (390 x 844 and 768 x 1024, en and nl): the touch line ("Swipe left to start": the phone's start line is interface, English in every slide language), no "Press" and no E keycap on screen.
//   T2 the editor's first open with a finger shows the same welcome as a computer (Start a new talk, From my notes, Make it mine, the tour), its tiles 44 px high and inside the screen.
//   T3 Settings on a phone: Find a setting takes no keyboard by itself; a tap on each tab leaves that tab wholly in the strip, clear of the edge fades.

import { opened } from './helpers.mjs';
/** The part, with the helpers of touch_flows.mjs. */
export async function r310b({ evaluate, waitFor, sleep, check, problems, device, tap }) {
  const fresh = opened(problems, 'touch_r310b fresh', async (w, h, query = '') => { if (!await device(w, h, query)) return false; await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`); return device(w, h, query); });
  const SHOWN = `[...document.querySelectorAll('body *')].filter(e => !e.firstElementChild && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[aria-hidden="true"], .speaker-notes, template'))`;

  // ---- T1: the first slide says what a finger does ----
  for (const [w, h, query, touchLine] of [[390, 844, '', 'Swipe left to start'], [768, 1024, '', 'Swipe left to start'], [390, 844, '?lang=nl', 'Swipe left to start']]) {
    if (!await fresh(w, h, query)) { problems.push('r310b T1: the ' + w + ' x ' + h + ' page did not start ' + query); continue; }
    await sleep(1500);
    const seen = await evaluate(`(() => { const shown = ${SHOWN}; return { touch: shown.some(e => e.textContent.trim() === ${JSON.stringify(touchLine)}), keys: shown.filter(e => /^Press\\b|^Druk op\\b|to edit$|om te bewerken$/.test(e.textContent.trim()) || (e.matches('.key-cap') && e.textContent.trim() === 'E')).map(e => e.className + ':' + e.textContent.trim()) }; })()`);
    check(seen.touch && !seen.keys.length, 'r310b T1: the first slide at ' + w + ' x ' + h + ' ' + query + ' does not speak to a finger ' + JSON.stringify(seen));
  }

  // ---- T2: the welcome on a phone and a tablet ----
  for (const [w, h] of [[390, 844], [768, 1024]]) {
    if (!await fresh(w, h)) { problems.push('r310b T2: the ' + w + ' x ' + h + ' page did not start'); continue; }
    await sleep(800);
    await evaluate(`document.getElementById('btnEditor').click(); 1`);
    if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 15000)) { problems.push('r310b T2: the editor did not open at ' + w + ' x ' + h); continue; }
    if (!await waitFor(`!!document.querySelector('.editor-welcome .welcome-tile')`, 8000)) { problems.push('r310b T2: the editor\'s first open at ' + w + ' x ' + h + ' shows no welcome'); continue; }
    await sleep(800);
    const welcome = await evaluate(`[...document.querySelectorAll('.editor-welcome [data-welcome], .editor-welcome .welcome-tour')].map(b => { const r = b.getBoundingClientRect(); return { id: b.dataset.welcome || 'tour', h: Math.round(r.height), inside: r.left >= 0 && r.right <= innerWidth + 1 }; })`);
    check(['template', 'notes', 'mine', 'tour'].every(id => welcome.some(t => t.id === id)), 'r310b T2: the welcome at ' + w + ' x ' + h + ' misses a way to start ' + JSON.stringify(welcome));
    check(welcome.filter(t => t.id !== 'tour').every(t => t.h >= 44 && t.inside), 'r310b T2: a welcome tile at ' + w + ' x ' + h + ' is under 44 px or off the screen ' + JSON.stringify(welcome));
    await evaluate(`document.querySelector('.welcome-close')?.click(); 1`); await sleep(600);
  }

  // ---- T3: Settings on a phone ----
  if (!await fresh(390, 844)) { problems.push('r310b T3: the phone did not start'); return; }
  await sleep(1000);
  await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', bubbles: true })); 1`);
  if (!await waitFor(`!!document.getElementById('settingsNav') && document.getElementById('settingsNav').getClientRects().length > 0`, 6000)) { problems.push('r310b T3: Settings did not open on the phone'); return; }
  await sleep(900);
  check(await evaluate(`document.activeElement !== document.getElementById('settingsSearch')`), 'r310b T3: Find a setting took the keyboard by itself on a phone');
  const count = await evaluate(`document.querySelectorAll('#settingsNav > button').length`);
  for (const order of [[...Array(count).keys()], [...Array(count).keys()].reverse()]) {
    for (const i of order) {
      const at = await evaluate(`(() => { const b = document.querySelectorAll('#settingsNav > button')[${i}], r = b.getBoundingClientRect(), s = document.getElementById('settingsNav').getBoundingClientRect(); return [Math.max(s.left + 30, Math.min(s.right - 30, r.left + r.width / 2)), r.top + r.height / 2]; })()`);
      await tap(at[0], at[1]); await sleep(500);
      const place = await evaluate(`(() => { const nav = document.getElementById('settingsNav'), c = nav.querySelector('.is-current'), r = c.getBoundingClientRect(), s = nav.getBoundingClientRect(); return { tab: c.textContent.trim(), left: Math.round(r.left - s.left), right: Math.round(s.right - r.right), less: nav.classList.contains('has-less'), more: nav.classList.contains('has-more') }; })()`);
      check(place.left >= (place.less ? 22 : 0) && place.right >= (place.more ? 22 : 0), 'r310b T3: the tab you are on is cut or under the strip\'s fade ' + JSON.stringify(place));
    }
  }
}
