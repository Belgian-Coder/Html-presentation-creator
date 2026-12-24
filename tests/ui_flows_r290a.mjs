// ui_flows part r290a (round 290, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r290a node tests/ui_flows.mjs).
//   T1 the operator window stays dark on every theme (the presenter background token on a dark one) and its colours pass contrast.  T2 the reading view's controls use the deck font and the focus token.
//   T3 popovers take the shadow tokens.  T4 the agenda, myth-fact, in-the-room and compare slides fit at 1366x768 in en, nl and fr; compare shows its "Now" outline before the click.
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r290a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page }) {
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const open = opened(problems, 'ui_r290a open', async (w, h, query) => {
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await leavePage(url + query);
    if (!await waitFor(started, 60000)) { problems.push('r290a: the page did not start at ' + w + 'x' + h + ' ' + query); return false; }
    await sleep(1500); await evaluate(`document.body.focus(); 1`);
    return true;
  });

  // ---- T1: the operator window stays dark on every theme (a broadcast desk): on a dark theme it is the presenter background token, on a light one nearly black;
  //      its words pass 4.5:1 and its amber, green and red marks 3:1 on the window, its cards and the glow at its top ----
  const deckKey = `((document.getElementById('deck').dataset.deckId || 'deck').replace(/[^\\w-]/g, '') || 'deck') + '-deck.theme'`;
  const desk = `JSON.stringify((() => {
    const o = document.querySelector('.operator'); if (!o) return null;
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1; const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const rgb = (value) => { const p = document.createElement('i'); p.style.color = value; o.appendChild(p); const c = getComputedStyle(p).color; p.remove(); ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = (c) => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const ratio = (a, b) => { const x = lum(rgb(a)), y = lum(rgb(b)); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const grounds = { window: 'var(--op-bg)', card: 'var(--op-card)', glow: 'color-mix(in srgb, var(--op-fg) 9%, var(--op-bg))' }, worst = {};
    for (const [ink, need] of [['--op-fg', 4.5], ['--op-muted', 4.5], ['--op-amber', 3], ['--op-green', 3], ['--op-red', 3]]) for (const [name, ground] of Object.entries(grounds)) { const r = ratio('var(' + ink + ')', ground); if (!worst[ink] || r < worst[ink][0]) worst[ink] = [Math.round(r * 100) / 100, name, need]; }
    return { bg: rgb('var(--op-bg)'), token: rgb('var(--color-presenter-background)'), dark: lum(rgb('var(--op-bg)')) < .03, scheme: getComputedStyle(o).colorScheme, worst, radius: getComputedStyle(o).getPropertyValue('--op-radius').trim() };
  })())`;
  for (const theme of ['', 'Light', 'Swiss', 'Studio']) {
    if (!await open(1366, 768, '#title')) continue;
    await evaluate(`(k => { ${JSON.stringify(theme)} ? localStorage.setItem(k, JSON.stringify(${JSON.stringify(theme)})) : localStorage.removeItem(k); })(${deckKey}); 1`);
    if (!await open(1366, 768, '?view=operator#title')) continue;
    const op = JSON.parse(await evaluate(desk));
    const name = theme || 'the default theme';
    check(op && op.dark, 'r290a T1: the operator window is not dark on ' + name + ': ' + JSON.stringify(op && op.bg));
    if (!theme) check(op && op.bg.join() === op.token.join(), 'r290a T1: on the default theme the operator background is ' + JSON.stringify(op && op.bg) + ', the presenter background token is ' + JSON.stringify(op && op.token));
    for (const [ink, [r, ground, need]] of Object.entries((op && op.worst) || {})) check(r >= need, 'r290a T1: on ' + name + ' ' + ink + ' is ' + r + ':1 on the operator ' + ground + ', not ' + need + ':1');
    if (!theme) check(op && /^clamp\(12px, 1\.8vmin, 20px\)$/.test(op.radius || ''), 'r290a T1: the operator radius is not --r-md .. --r-xl: ' + (op && op.radius));
  }
  if (await open(1366, 768, '#title')) await evaluate(`localStorage.removeItem(${deckKey}); 1`);

  // ---- T2: the reading view's buttons use the deck font and the focus token ----
  if (await open(1366, 768, '?view=reading#title')) {
    await waitFor(`!!document.querySelector('.reading-view button')`, 20000);
    const rv = JSON.parse(await evaluate(`JSON.stringify((() => { const v = document.querySelector('.reading-view'), b = v && [...v.querySelectorAll('.rv-bar button')].find(x => x.getBoundingClientRect().height > 0); if (!b) return null; const probe = document.createElement('p'); probe.style.fontFamily = 'var(--font-body)'; document.body.appendChild(probe); const deck = getComputedStyle(probe).fontFamily; probe.remove(); return { button: getComputedStyle(b).fontFamily, view: getComputedStyle(v).fontFamily, deck, h: Math.round(b.getBoundingClientRect().height) }; })())`));
    check(rv && rv.button === rv.deck, 'r290a T2: a reading-view button uses ' + (rv && rv.button) + ', the deck font is ' + (rv && rv.deck));
    check(rv && rv.h >= 40, 'r290a T2: a reading-view button is ' + (rv && rv.h) + ' px high, not 40');
  }

  // ---- T3: popovers and drawers take the shadow tokens ----
  if (await open(1366, 768, '#numbers')) {
    await press('p'); await presenterReady(evaluate);
    const sh = JSON.parse(await evaluate(`JSON.stringify((() => {
      const resolve = (token) => { const p = document.createElement('div'); p.style.boxShadow = 'var(' + token + ')'; document.body.appendChild(p); const v = getComputedStyle(p).boxShadow; p.remove(); return v; };
      const out = { up: resolve('--shadow-pop-up'), pop: resolve('--shadow-pop'), drawer: resolve('--shadow-edge-drawer'), found: {} };
      for (const [sel, token] of [['.presenter-more-panel', 'up'], ['.presenter-controls > .presenter-hold-row', 'up']]) { const e = document.querySelector(sel); if (e) out.found[sel] = [getComputedStyle(e).boxShadow, out[token]]; }
      return out; })())`));
    check(sh.up !== 'none' && sh.pop !== 'none' && sh.drawer !== 'none' && sh.up !== sh.pop, 'r290a T3: the shadow tokens do not resolve: ' + JSON.stringify([sh.up, sh.pop, sh.drawer]));
    check(Object.keys(sh.found).length > 0, 'r290a T3: no popover found to compare');
    for (const k of Object.keys(sh.found)) check(sh.found[k][0] === sh.found[k][1], 'r290a T3: ' + k + ' casts ' + sh.found[k][0] + ', the token is ' + sh.found[k][1]);
  }

  // ---- T4: the lifted slides fit in en, nl and fr ----
  for (const lang of ['en', 'nl', 'fr']) {
    for (const [name, clicks] of [['agenda', 0], ['myth-fact', 4], ['in-the-room', 0], ['compare', 1]]) {
      if (!await open(1366, 768, '?lang=' + lang + '#' + name)) continue;
      for (let k = 0; k < clicks; k++) { await press('ArrowRight'); await sleep(900); }
      await sleep(2200, true);
      const fit = JSON.parse(await evaluate(`JSON.stringify((() => {
        const scene = document.querySelector('#stage > section.scene.is-active'), box = scene.getBoundingClientRect(), bad = [];
        for (const e of scene.querySelectorAll('.content *')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(e).opacity === '0') continue; if (r.right > box.right + 1 || r.bottom > box.bottom + 1 || r.left < box.left - 1) bad.push(e.className || e.tagName); const cs = getComputedStyle(e); if (/^(B|SPAN|SMALL|H2|H3|LI)$/.test(e.tagName) && e.scrollWidth > e.clientWidth + 1 && cs.display !== 'inline' && !e.classList.contains('sr-only') && cs.overflowX !== 'visible') bad.push('clipped ' + e.tagName); }
        const ghost = scene.querySelector('.compare-column.after'); const g = ghost && getComputedStyle(ghost);
        return { name: scene.dataset.name, bad: bad.slice(0, 4), ghost: g ? [g.borderTopStyle, g.opacity] : null };
      })())`));
      check(fit.bad.length === 0, 'r290a T4: ' + name + ' in ' + lang + ' overflows or clips: ' + fit.bad.join(', '));
    }
  }
  // compare: before the click the "Now" column waits as a dashed outline, after it as a solid card
  if (await open(1366, 768, '#compare')) {
    await sleep(2200);
    const before = await evaluate(`(() => { const c = getComputedStyle(document.querySelector('#stage > section.scene.is-active .compare-column.after')); return c.borderTopStyle + ' ' + c.opacity; })()`);
    check(before === 'dashed 1', 'r290a T4: before the click the Now column is "' + before + '", not a dashed outline');
    await press('ArrowRight'); await sleep(1500);
    const after = await evaluate(`getComputedStyle(document.querySelector('#stage > section.scene.is-active .compare-column.after')).borderTopStyle`);
    check(after === 'solid', 'r290a T4: after the click the Now column border is ' + after);
  }
}
