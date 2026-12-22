// ui_flows part r295a (round 295, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r295a node tests/ui_flows.mjs).
//   T1 the Quick page in a phone lying down: no switch lands on its tile's words.  T2 Settings opens with the keyboard on the dialog for a finger and on Find for a mouse;
//   T3 every Quick tile is a Tab stop in the order the eye meets them, the same on every lap.  T4 the Quick grid has no lone half tile and no empty place in its last row at 390, 683 and 844 px.
//   T5 the phone deck: "Swipe left to start" for a finger, "Up next" at 14 px, a message never covers it.  T6 the phone's tab strip shows an arrow while more pages wait.
//   T7 Close is 40 px for a mouse; the search field's ring is a real outline.  T8 the chapter strip keeps clear of a low window's edge.  T9 less motion: Settings and the Quick tiles run no animation.
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r295a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }) {
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const open = opened(problems, 'ui_r295a open', async (w, h, { touch = false, query = '', motion = 'no-preference' } = {}) => {
    await touchScreen(touch);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: touch ? 'coarse' : 'fine' }, { name: 'hover', value: touch ? 'none' : 'hover' }, { name: 'prefers-reduced-motion', value: motion }] });
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: touch });
    await leavePage(url + query);
    if (!await waitFor(started, 60000)) { problems.push('r295a: the page did not start at ' + w + 'x' + h); return false; }
    await sleep(1800); await evaluate(`document.body.focus(); 1`);
    return true;
  });
  const openSettings = async () => { await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900); };
  const tab = async shift => { for (const type of ['rawKeyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: shift ? 8 : 0 }); await sleep(60); };
  const focusName = () => evaluate(`(e => e ? (e.dataset.quick || e.id || e.textContent.trim().slice(0, 20)) : '')(document.activeElement)`);
  const GRID = `(() => { const box = document.getElementById('quickTiles'), b = box.getBoundingClientRect(), pad = parseFloat(getComputedStyle(box).paddingRight) || 0;
    const items = [...box.children].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.quick || e.className.split(' ').slice(0, 2).join('.'), l: r.left, r: r.right, t: r.top, b: r.bottom }; });
    const lastTop = Math.max(...items.map(i => i.t)), lastRow = items.filter(i => i.t > lastTop - 4).sort((a, c) => a.l - c.l);
    return { right: b.right - pad, left: b.left, lastRow, items, count: items.length }; })()`;

  // ---- T1: a phone lying down: the switch stands clear of the tile's name and state ----
  if (await open(844, 390, { touch: true })) {
    await openSettings();
    const rows = await evaluate(`[...document.querySelectorAll('#quickTiles .quick-tile[role="switch"]')].filter(t => t.getClientRects().length).map(t => { const tr = t.getBoundingClientRect(), sw = getComputedStyle(t, '::after');
      const switchLeft = tr.right - parseFloat(sw.right) - parseFloat(sw.width), range = document.createRange(), words = [...t.querySelectorAll('.quick-name, .quick-state')].map(e => { range.selectNodeContents(e); return Math.max(0, ...[...range.getClientRects()].map(r => r.right)); });
      const top = tr.top + parseFloat(sw.top) + parseFloat(sw.marginTop), name = t.querySelector('.quick-name'); range.selectNodeContents(name);
      return { id: t.dataset.quick, gap: switchLeft - Math.max(...words), mid: top + parseFloat(sw.height) / 2 - (tr.top + tr.height / 2), lines: Math.round(name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight)) }; })`);
    check(rows.length >= 2 && rows.every(r => r.gap >= 2 && Math.abs(r.mid) <= 3 && r.lines <= 2), 'r295a T1: a switch lands on its tile words, or is not mid-height, in landscape ' + JSON.stringify(rows));
  }

  // ---- T2 and T3: the opening focus and the Tab order of Settings ----
  if (await open(390, 844, { touch: true })) {
    await openSettings();
    const active = await evaluate(`document.activeElement.className.toString().split(' ')[0] + '|' + document.activeElement.id`);
    check(/^settings-card\|/.test(active), 'r295a T2: on a finger screen Settings opens with the keyboard on ' + active + ' (the dialog expected: no keyboard raised)');
  }
  if (await open(1366, 768)) {
    await openSettings();
    check(await focusName() === 'settingsSearch', 'r295a T2: a mouse window opens Settings with the keyboard on Find a setting, not on ' + await focusName());
    const ids = await evaluate(`[...document.querySelectorAll('#quickTiles button[data-quick], #quickTiles .quick-all')].map(b => b.dataset.quick || 'all')`);
    const lap = async () => { const seen = []; for (let i = 0; i < 40; i++) { await tab(); const name = await focusName(); seen.push(name); if (name === 'settingsSearch') break; } return seen; };
    await lap();   // (the first lap: Find a setting, once visited, shows its "Before a talk" places, which stay for the laps after)
    const first = await lap(), second = await lap();
    const tiles = first.filter(name => ids.includes(name) || name === 'btnQuickAll'), want = ids.map(id => id === 'all' ? 'btnQuickAll' : id);
    check(want.every(id => tiles.includes(id)) && tiles.join() === want.join(), 'r295a T3: Tab does not reach every Quick tile in the order on screen ' + JSON.stringify({ want, first }));
    check(first.join() === second.join() && first.indexOf('btnCloseSettings') < first.indexOf('settingsTab-quick') && first.indexOf('settingsTab-quick') < first.indexOf('language'), 'r295a T3: the Tab cycle differs between laps, or Close, the tabs and the tiles are out of order ' + JSON.stringify({ first, second }));
    // T7: Close is 40 px for a mouse; the search field's ring is an outline once a key was pressed
    const close = await evaluate(`(r => [Math.round(r.width), Math.round(r.height)])(document.getElementById('btnCloseSettings').getBoundingClientRect())`);
    check(close[0] === 40 && close[1] === 40, 'r295a T7: Close is ' + close.join('x') + ' px (40 expected for a mouse)');
    const ring = await evaluate(`(() => { const s = document.getElementById('settingsSearch'); s.classList.remove('is-fresh'); s.focus(); const c = getComputedStyle(s); return [c.outlineStyle, c.outlineWidth, c.outlineColor]; })()`);
    check(ring[0] === 'solid' && ring[1] === '2px' && !/rgba\(0, 0, 0, 0\)|transparent/.test(ring[2]), 'r295a T7: the search ring is ' + JSON.stringify(ring) + ' (a real 2 px outline expected)');
  }

  // ---- T4: no lone half tile and no empty place in the last row of the Quick grid ----
  for (const [w, h, touch, name] of [[390, 844, true, '390'], [683, 384, false, '683'], [844, 390, true, '844']]) {
    if (!await open(w, h, { touch })) continue;
    await openSettings();
    const grid = await evaluate(GRID);
    const last = grid.lastRow[grid.lastRow.length - 1];
    check(grid.lastRow.length >= 1 && Math.abs(last.r - grid.right) <= 3 && grid.lastRow.every((tile, at) => at === 0 || Math.abs(tile.l - grid.lastRow[at - 1].r) <= 16), 'r295a T4: at ' + name + ' px the last row of the Quick grid leaves an empty place ' + JSON.stringify({ right: grid.right, lastRow: grid.lastRow }));
    if (name === '390') check(grid.lastRow.length === 1 && grid.lastRow[0].id.startsWith('quick-all') && grid.lastRow[0].r - grid.lastRow[0].l > 300, 'r295a T4: at 390 px All settings is not a whole row ' + JSON.stringify(grid.lastRow));
  }

  // T4b: a deck without languages (its Language tile left out): All settings is the last item, so the tile before it fills the row above
  const noLanguages = (await call('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('DOMContentLoaded', () => { const d = document.getElementById('deck'); if (d) d.removeAttribute('data-languages'); document.querySelectorAll('[data-tr-nl],[data-tr-fr]').forEach(e => [...e.attributes].filter(x => /^data-tr-/.test(x.name)).forEach(x => e.removeAttribute(x.name))); }, true);` })).result.identifier;
  for (const [w, h, touch, name] of [[390, 844, true, '390'], [1366, 768, false, '1366'], [683, 384, false, '683']]) {
    if (!await open(w, h, { touch })) continue;
    await openSettings();
    const grid = await evaluate(GRID), spans = await evaluate(`[...document.getElementById('quickTiles').children].map(e => (e.dataset.quick || e.className.split(' ')[0]) + ':' + e.style.gridColumn + ':' + getComputedStyle(e).display).join(' ') + ' | ' + getComputedStyle(document.getElementById('quickTiles')).gridTemplateColumns`), noLanguage = await evaluate(`!document.querySelector('#quickTiles [data-quick="language"]')`);
    const rows = {}; grid.items.forEach(i => { (rows[Math.round(i.t)] = rows[Math.round(i.t)] || []).push(i); });
    const full = Object.values(rows).filter(row => row.length && row.some(i => !i.id.startsWith('quick-all'))).every(row => Math.abs(Math.max(...row.map(i => i.r)) - grid.right) <= 3);
    check(noLanguage && full, 'r295a T4b: at ' + name + ' px, without languages, a row of the Quick grid stops short of the right edge (a half tile beside an empty place) ' + JSON.stringify({ spans, noLanguage, right: grid.right, rows: Object.values(rows).map(row => row.map(i => i.id + ':' + Math.round(i.l) + '-' + Math.round(i.r))) }));
  }
  await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: noLanguages });

  // ---- T5: the phone deck: a finger swipes, nothing says Press; Up next is 14 px; a message stays off it ----
  if (await open(390, 844, { touch: true })) {
    const deck = await evaluate(`(() => { const start = document.querySelector('.phone-text .phone-start'), next = document.querySelector('.phone-text .phone-next'); const shown = [...document.querySelectorAll('.on-keys')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length;
      return { start: start ? start.textContent.trim() : '', next: next ? parseFloat(getComputedStyle(next).fontSize) : 0, keysShown: shown, bodyHasPress: /Press \\u2192 to start/.test(document.querySelector('.phone-text').textContent) }; })()`);
    check(/^(Swipe|Tap)/.test(deck.start) && !deck.bodyHasPress && deck.keysShown === 0 && deck.next >= 14, 'r295a T5: the phone deck for a finger ' + JSON.stringify(deck));
  }
  if (await open(390, 844)) {
    await sleep(1500);
    const over = await evaluate(`(() => { const t = document.querySelector('.toast'), n = document.querySelector('.phone-text .phone-next'); if (!t || !n) return { toast: !!t, next: !!n }; const a = t.getBoundingClientRect(), p = parseFloat(getComputedStyle(n).paddingTop) || 0, b = n.getBoundingClientRect(); const x = b.top + p;
      return { toast: true, overlap: a.bottom > x && a.top < b.bottom && a.right > b.left && a.left < b.right, toastBottom: Math.round(a.bottom), nextText: Math.round(x) }; })()`);
    check(over.toast && over.overlap === false, 'r295a T5: the zoom-reading tip covers "Up next" ' + JSON.stringify(over));
  }

  // ---- T6: the phone's tab strip has an arrow while more pages wait; the side list has none ----
  if (await open(390, 844, { touch: true })) {
    await openSettings();
    const cue = await evaluate(`(s => ({ cls: s.className, content: getComputedStyle(s, '::after').content, events: getComputedStyle(s, '::after').pointerEvents }))(document.querySelector('.settings-side'))`);
    check(/has-more-tabs/.test(cue.cls) && /›/.test(cue.content) && cue.events === 'none', 'r295a T6: the tab strip shows no arrow for the pages out of sight ' + JSON.stringify(cue));
  }
  if (await open(1366, 768)) {
    await openSettings();
    const none = await evaluate(`getComputedStyle(document.querySelector('.settings-side'), '::after').content`);
    check(none === 'none' || none === 'normal', 'r295a T6: the wide Settings shows a tab-strip arrow ' + none);
  }

  // ---- T8: a low window: the chapter strip under the pill keeps 6 px from the window's edge ----
  if (await open(844, 390, { query: '#numbers' })) {
    await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 420, y: 330 }); await sleep(900);
    const strip = await evaluate(`(b => b ? { bottom: Math.round(b.getBoundingClientRect().bottom), height: innerHeight } : null)(document.querySelector('.controls .chapter-bar'))`);
    check(strip && strip.height - strip.bottom >= 6, 'r295a T8: the chapter strip sits ' + (strip ? strip.height - strip.bottom : '?') + ' px from the bottom edge of a low window (6 expected)');
  }

  // ---- T9: less motion: opening Settings and pressing a tile start no animation, and the tiles' switch does not glide ----
  for (const [w, h, touch] of [[390, 844, true], [1366, 768, false]]) {
    if (!await open(w, h, { touch, motion: 'reduce' })) continue;
    await openSettings();
    const motion = await evaluate(`(async () => { const live = () => document.getAnimations().filter(a => { const t = a.effect && a.effect.target; return t && t.closest && t.closest('#settingsPanel') && a.effect.getComputedTiming().duration > 1; }).map(a => a.animationName || a.transitionProperty);
      const tile = document.querySelector('#quickTiles [data-quick="calm"]'), before = live(); if (tile) tile.click(); document.querySelector('#settingsNav button:nth-child(5)')?.click(); await new Promise(r => setTimeout(r, 30));
      return { before, after: live(), tileTransition: tile ? getComputedStyle(tile, '::after').transitionDuration : '', matches: matchMedia('(prefers-reduced-motion: reduce)').matches }; })()`);
    check(motion.matches && !motion.before.length && !motion.after.length, 'r295a T9: with less motion Settings still animates at ' + w + 'x' + h + ' ' + JSON.stringify(motion));
  }

  // ---- T10: the state line is 14 px where there is room ----
  if (await open(390, 844, { touch: true })) {
    await openSettings();
    const size = await evaluate(`parseFloat(getComputedStyle(document.querySelector('#quickTiles .quick-state')).fontSize)`);
    check(size >= 14, 'r295a T10: the Quick state line is ' + size + ' px (14 expected on a tall phone)');
  }
  await touchScreen(false);
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
}
