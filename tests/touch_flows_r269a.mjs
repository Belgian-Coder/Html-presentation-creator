// touch_flows part r269a (round 269): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r269a node tests/touch_flows.mjs Presentation.html).
//   With the safe-area insets of a notched phone (portrait 47/0/34, landscape 0/47/21): P1 Settings card, P2 reading text, P3 compact editor bars,
//   P4 presenter tabs and notes, P5 share-by-hand sheet stay inside the safe box; P7 theme-color follows Black and White.

const PORTRAIT = { top: 47, left: 0, right: 0, bottom: 34 }, LANDSCAPE = { top: 0, left: 47, right: 47, bottom: 21 };

import { presenterReady } from './quiet.mjs';
/** The names of the elements `selectors` finds (visible ones only) whose boxes reach into an inset; `edges` says which sides count (t, l, r, b). */
const outside = (selectors, ins, edges) => `(() => { const W = innerWidth, H = innerHeight, I = ${JSON.stringify(ins)}, E = ${JSON.stringify(edges)}, out = [];
  document.querySelectorAll(${JSON.stringify(selectors)}).forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden') return;
    const bad = (E.includes('l') && r.left < I.left - 1 ? 'L' : '') + (E.includes('r') && r.right > W - I.right + 1 ? 'R' : '') + (E.includes('b') && r.bottom > H - I.bottom + 1 ? 'B' : '') + (E.includes('t') && r.top < I.top - 1 ? 'T' : '');
    if (bad) out.push(bad + ' ' + String(e.className || e.id || e.tagName).slice(0, 40) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round)); });
  return out.join(' | '); })()`;

/** The part, with the helpers of touch_flows.mjs. */
export async function r269a({ call, evaluate, waitFor, sleep, check, problems, device }) {
  const open = async (w, h, ins, query = '') => {
    await call('Emulation.setSafeAreaInsetsOverride', { insets: ins });
    const ok = await device(w, h, query);
    if (!ok) problems.push('r269a: the phone did not start');
    await sleep(500);
    return ok;
  };
  try {
    for (const [name, w, h, ins, edges] of [['landscape', 844, 390, LANDSCAPE, 'lr'], ['portrait', 390, 844, PORTRAIT, 'tb']]) {
      if (!await open(w, h, ins)) return;
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      const card = await evaluate(outside('.settings-card', ins, 'lr'));
      check(!card, 'r269a P1: the Settings card reaches into a side inset in ' + name + ': ' + card);
      if (!await open(w, h, ins, '?view=reading')) return;
      await sleep(600);
      const read = await evaluate(outside('.rv-page > *, .rv-bar > *:not(.rv-progress)', ins, 'lr'));
      check(!read, 'r269a P2: the reading view reaches into a side inset in ' + name + ': ' + read);
      if (!await open(w, h, ins)) return;
      await evaluate(`document.getElementById('btnEditor').click(); 1`); await sleep(2500);
      check(await waitFor(`!!document.querySelector('.editor-bar')?.getClientRects().length`, 8000), 'r269a P3: the editor did not open in ' + name);
      const bars = '.editor-bar > *, .editor-statusbar > *';
      check(!await evaluate(outside(bars, ins, 'tb')), 'r269a P3: the editor bars reach into the ' + name + ' insets: ' + await evaluate(outside(bars, ins, 'tb')));
      if (!await open(w, h, ins)) return;
      await evaluate(`document.getElementById('btnPresenter').click(); 1`); await presenterReady(evaluate);
      check(await waitFor(`document.getElementById('deck').classList.contains('is-presenter') && !!document.querySelector('.presenter-notes')`, 8000), 'r269a P4: the presenter view did not open in ' + name);
      const pres = '.presenter-drawer-tab, .presenter-notes, .presenter-phone-nav, .presenter-controls';
      check(!await evaluate(outside(pres, ins, 'lrb')), 'r269a P4: the presenter view reaches into the ' + name + ' insets: ' + await evaluate(outside(pres, ins, 'lrb')));
      for (let i = 0; i < 3 && await evaluate(`document.getElementById('deck').classList.contains('is-presenter')`); i++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`); await sleep(500); }   // (leave the presenter view: the page keeps the place across a reload, so a later part would open in it)
    }
    if (!await open(390, 844, PORTRAIT)) return;
    await evaluate(`Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true }); document.querySelector('.phone-menu-open, [aria-haspopup=menu]')?.click(); 1`); await sleep(600);
    await evaluate(`document.querySelector('.phone-menu [data-do=share]')?.click(); 1`); await sleep(900);
    if (await evaluate(`!!document.querySelector('.phone-share-sheet:not([hidden])')`)) check(!await evaluate(outside('.phone-share-sheet', PORTRAIT, 'b')), 'r269a P5: the share-by-hand sheet reaches into the home-bar inset');
    else problems.push('r269a P5: the share-by-hand sheet did not open');
    if (!await open(844, 390, LANDSCAPE)) return;
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', bubbles: true })); 1`); await sleep(500);
    const black = await evaluate(`[document.querySelector('meta[name="theme-color"]').content, document.getElementById('deck').classList.contains('is-blank')].join()`);
    check(black === '#000000,true', 'r269a P7: theme-color is not black while the screen is black: ' + black);
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', bubbles: true })); 1`); await sleep(500);
    const white = await evaluate(`document.querySelector('meta[name="theme-color"]').content`);
    check(white === '#ffffff', 'r269a P7: theme-color is not white while the screen is white: ' + white);
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', bubbles: true })); 1`); await sleep(500);
    const back = await evaluate(`document.querySelector('meta[name="theme-color"]').content`);
    check(back !== '#ffffff' && back !== '#000000' || await evaluate(`getComputedStyle(document.documentElement).getPropertyValue('--color-background').trim()`) === back, 'r269a P7: theme-color did not go back with the slide: ' + back);
  } finally {
    await call('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: 0 } }).catch(() => {});
  }
}
