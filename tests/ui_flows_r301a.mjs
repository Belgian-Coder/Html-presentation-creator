// ui_flows part r301a (round 301, fixer A: the size review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r301a node tests/ui_flows.mjs).
//   B1 the editor's interface grows with --ui-size (1 at 1366, 1.25 at 2560 x 1440, 1.6 at 3840 x 2160): words, docks and the Welcome card; the slide keeps its own sizes.
//   B2 the presenter view at 3840 x 2160: the labelled amber Next, as large with a mouse as with a finger, a larger time and right column; a message sits off the live slide.
//   B3 Settings › Quick: every tile has a line under its name, All settings is a plain row; at 3840 x 2160 the card grows and leaves no empty third under the tiles.
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r301a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page, startEditor }) {
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const open = opened(problems, 'ui_r301a open', async (w, h, touch = false) => {
    await touchScreen(touch);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: touch ? 'coarse' : 'fine' }, { name: 'hover', value: touch ? 'none' : 'hover' }] });
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await leavePage(url);
    if (!await waitFor(started, 60000)) { problems.push('r301a: the page did not start at ' + w + 'x' + h); return false; }
    await sleep(1200);
    return true;
  });
  const presenter = opened(problems, 'ui_r301a presenter', async (w, h, touch) => {
    if (!await open(w, h, touch)) return false;
    await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
    return !!await evaluate(`!!document.querySelector('.presenter-view')`);
  });
  const EDITOR = `(() => { const e = document.querySelector('.editor'), box = s => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? Math.round(r.width) : 0; };
    const card = document.createElement('div'); card.className = 'editor-tour-card editor-welcome-card'; card.style.position = 'absolute'; e.appendChild(card); const welcome = Math.round(card.getBoundingClientRect().width); card.remove();
    const scene = document.querySelector('.editor-stage .scene');
    return { fs: parseFloat(getComputedStyle(e).fontSize), panel: box('.editor-panel'), list: box('.editor-slides'), welcome, slideFs: scene ? getComputedStyle(scene).getPropertyValue('--fs-base').trim() : '' }; })()`;
  try {
    // ---- B1 the editor's interface size ----
    const sizes = {};
    for (const [w, h] of [[1366, 768], [2560, 1440], [3840, 2160]]) {
      if (!await startEditor(w, h, false)) { problems.push('r301a B1: the editor did not open at ' + w + 'x' + h); continue; }
      sizes[w] = await evaluate(EDITOR);
    }
    if (sizes[1366] && sizes[2560] && sizes[3840]) {
      check(sizes[1366].fs === 16 && sizes[2560].fs === 20 && sizes[3840].fs >= 25, 'r301a B1: the editor words are not 16, 20 and 25 px or more at 1366, 2560 and 3840 ' + JSON.stringify(sizes));
      check(sizes[3840].panel >= 600 && sizes[3840].list >= 400 && sizes[3840].panel > sizes[2560].panel, 'r301a B1: the editor docks do not grow at 3840 x 2160 ' + JSON.stringify(sizes));
      check(sizes[3840].welcome >= 1.5 * sizes[1366].welcome && sizes[2560].welcome >= 1.2 * sizes[1366].welcome, 'r301a B1: the Welcome card does not grow with the editor at 2560 and 3840 ' + JSON.stringify(sizes));
      check([1366, 2560, 3840].every(w => sizes[w].slideFs === '1rem'), 'r301a B1: the slide in the editor takes the interface size ' + JSON.stringify(sizes));
    }

    // ---- B2 the presenter view at 4K: Next, the time, the right column, a message ----
    const NEXT = `(() => { const n = document.querySelector('.presenter-nav-next').getBoundingClientRect(), l = document.querySelector('.presenter-nav-next-label');
      return { w: Math.round(n.width), h: Math.round(n.height), label: !!l && l.getClientRects().length > 0 && getComputedStyle(l).display !== 'none', time: parseFloat(getComputedStyle(document.querySelector('.presenter-countdown')).fontSize),
        pill: parseFloat(getComputedStyle(document.querySelector('.presenter-clicks-count') || document.body).fontSize) }; })()`;
    let mouse = null;
    if (await presenter(3840, 2160, false)) {
      mouse = await evaluate(NEXT);
      check(mouse.label && mouse.h >= 64 && mouse.w >= 120, 'r301a B2: at 3840 x 2160 with a mouse Next is no labelled button of 64 px or more ' + JSON.stringify(mouse));
      check(mouse.time >= 90 && mouse.pill >= 22, 'r301a B2: at 3840 x 2160 the time or the right column\'s small words stay small ' + JSON.stringify(mouse));
      // (a message with a button, made and measured in one step: the app's own showToast drops every .toast of the deck, as in r268a)
      const toast = await evaluate(`(async () => { const t = document.createElement('div'); t.className = 'toast has-action'; t.innerHTML = '<span>The editor does not open while an audience window is open.</span><button type="button">Close it and edit</button>'; document.querySelector('.deck').appendChild(t);
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); const a = t.getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(), b = t.querySelector('button').getBoundingClientRect(); t.remove();
        return { over: a.left < s.right && a.right > s.left && a.top < s.bottom && a.bottom > s.top, button: Math.round(b.height), toast: [Math.round(a.left), Math.round(a.top)], stage: [Math.round(s.left), Math.round(s.top), Math.round(s.right), Math.round(s.bottom)] }; })()`);
      check(toast && !toast.over && toast.button >= 44, 'r301a B2: at 3840 x 2160 a message lies over the live slide or its button is under 44 px ' + JSON.stringify(toast));
    }
    if (await presenter(3840, 2160, true)) {
      const finger = await evaluate(NEXT);
      check(mouse && finger.label && Math.abs(finger.w - mouse.w) <= 2 && Math.abs(finger.h - mouse.h) <= 2, 'r301a B2: at 3840 x 2160 Next differs between a mouse and a finger ' + JSON.stringify({ mouse, finger }));
    }

    // ---- B3 Settings › Quick ----
    const QUICK = `(() => { const card = document.querySelector('.settings-card').getBoundingClientRect(), tiles = [...document.querySelectorAll('#quickTiles .quick-tile')].filter(t => t.getClientRects().length), all = document.querySelector('#quickTiles .quick-all');
      const last = Math.max(...[...document.querySelectorAll('#quickTiles > *')].filter(t => t.getClientRects().length).map(t => t.getBoundingClientRect().bottom));
      return { tiles: tiles.map(t => t.dataset.quick).join(), width: Math.round(card.width), card: Math.round(card.height), nav: Math.round(document.getElementById('settingsNav').getBoundingClientRect().top), empty: Math.round(card.bottom - last), hollow: tiles.filter(t => !t.querySelector('.quick-choices') && !(t.querySelector('.quick-state')?.textContent.trim())).map(t => t.dataset.quick), all: all ? Math.round(all.getBoundingClientRect().height) : 0 }; })()`;
    for (const [w, h] of [[1366, 768], [3840, 2160]]) {
      if (!await open(w, h)) continue;
      await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(1000);
      const quick = await evaluate(QUICK);
      check(quick.hollow.length === 0, 'r301a B3: at ' + w + 'x' + h + ' a Quick tile has nothing under its name ' + JSON.stringify(quick));
      check(quick.all > 0 && quick.all <= (w > 3000 ? 2 * 56 : 56), 'r301a B3: at ' + w + 'x' + h + ' All settings is a tall block, not a row ' + JSON.stringify(quick));
      if (w > 3000) {
        check(quick.width >= 1800 && quick.empty <= quick.card * 0.12, 'r301a B3: at 3840 x 2160 the Settings card is small or leaves an empty band under the tiles ' + JSON.stringify(quick));
        await evaluate(`document.querySelector('#settingsNav button[data-page="look"]').click(); 1`); await sleep(600);
        const look = await evaluate(`Math.round(document.getElementById('settingsNav').getBoundingClientRect().top)`);
        check(look === quick.nav, 'r301a B3: at 3840 x 2160 the Settings page list moves when you leave Quick ' + JSON.stringify({ quick: quick.nav, look }));
      }
    }
  } finally {
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });   // (back to the harness's start (browser.mjs launch): an empty list let this machine's own reduced motion leak into the parts after, round 310)
    await touchScreen(false);
  }
}
