// ui_flows part r298a (round 298, fixer A: the accessibility review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r298a node tests/ui_flows.mjs).
//   A1 the presenter's drawer tabs are disclosure buttons (aria-expanded and aria-controls follow a click); A2 the slide's own controls in the presenter's small copy are 24 screen px or more.
//   A3 Label in Name: an up-next tile and an editor slide-list line read "7 Title" with a real space, and the name holds the visible words.
//   A4 a click on the what-if slide says a short line (preset, input, the chart's number), never the whole group; A5 the click dots: unlit dots 3:1, no stale words after a jump.
//   A6 the editor's slide area shows its focus frame after the Welcome screen closes by key; A7 the stage is no main landmark inside the presenter region (and is again after);
//   A8 Settings at 320 px: the arrow keys on the tab strip keep the focused tab inside the strip.
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r298a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page, startEditor }) {
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const open = opened(problems, 'ui_r298a open', async (w, h, hash = '') => {
    await touchScreen(false);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await leavePage(url + hash);
    if (!await waitFor(started, 60000)) { problems.push('r298a: the page did not start at ' + w + 'x' + h + ' ' + hash); return false; }
    return true;
  });
  const presenter = async hash => {
    if (!await open(1366, 768, hash)) return false;
    await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('p'); await presenterReady(evaluate);
    return !!await evaluate(`!!document.querySelector('.presenter-view')`);
  };

  // ---- A1, A7 the presenter's drawer tabs and the landmarks ----
  if (await presenter('#process')) {
    const tabs = await evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-drawer-tab')].filter(b => b.getClientRects().length).map(b => [b.getAttribute('aria-expanded'), !!document.getElementById(b.getAttribute('aria-controls'))]))`);
    check(tabs === '[["false",true],["false",true]]', 'r298a A1: the presenter drawer tabs say no state or no panel ' + tabs);
    await evaluate(`document.querySelector('.presenter-drawer-tab').click(); 1`); await sleep(500);
    check(await evaluate(`document.querySelector('.presenter-drawer-tab').getAttribute('aria-expanded')`) === 'true', 'r298a A1: a click on the Chapters tab leaves aria-expanded false');
    await press('Escape'); await sleep(400);
    const roles = await evaluate(`JSON.stringify({ stage: document.getElementById('stage').getAttribute('role'), mains: document.querySelectorAll('.presenter-view [role="main"], .presenter-view main').length, view: document.querySelector('.presenter-view').getAttribute('role') })`);
    check(roles === '{"stage":"group","mains":0,"view":"region"}', 'r298a A7: the stage is a landmark inside the presenter view ' + roles);
    await press('Escape'); await sleep(900);
    if (await evaluate(`!document.querySelector('.presenter-view')`)) check(await evaluate(`document.getElementById('stage').getAttribute('role')`) === 'main', 'r298a A7: the stage is not the main landmark again after the presenter view closed');
  }

  // ---- A2 the slide's own controls in the presenter's copy, A3 the up-next tiles ----
  for (const hash of ['#poll', '#what-if']) if (await presenter(hash)) {
    const small = JSON.parse(await evaluate(`(() => { const scale = Number(document.getElementById('stage').style.getPropertyValue('--stage-scale')) || 1;
      return JSON.stringify([...document.querySelectorAll('.presenter-main .scene.is-active :is(button, input, select, a, textarea)')].filter(e => e.getClientRects().length && !e.closest('[inert]')).map(e => { const r = e.getBoundingClientRect(), pad = getComputedStyle(e, '::after'), padded = pad.content !== 'none' && pad.position === 'absolute';
        return { name: e.className || e.tagName, w: Math.round(Math.max(r.width, padded ? parseFloat(pad.width) * scale : 0)), h: Math.round(Math.max(r.height, padded ? parseFloat(pad.height) * scale : 0)) }; }).filter(e => e.w < 24 || e.h < 24)); })()`));
    check(small.length === 0, 'r298a A2: ' + hash + ' in the presenter view: ' + small.length + ' controls under 24 screen px ' + JSON.stringify(small.slice(0, 4)));
    const tiles = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-upnext-tile')].map(t => ({ text: [...t.childNodes].filter(n => !(n.nodeType === 1 && n.matches('.presenter-upnext-picture'))).map(n => n.textContent).join(' ').replace(/\\s+/g, ' ').trim(),   /* (round 303: the still picture is aria-hidden and inert; a tile shows it at 1366 x 768 too now) */ name: (t.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim(), raw: t.querySelector('.presenter-upnext-caption').textContent })))`));
    check(tiles.length > 0 && tiles.every(t => t.name.toLowerCase().includes(t.text.toLowerCase()) && /^\d+\s/.test(t.raw) ), 'r298a A3: ' + hash + ': an up-next tile\'s name does not hold its visible words with a space after the number ' + JSON.stringify(tiles.slice(0, 2)));
  }
  if (await startEditor(1920, 1080, false)) {
    const lines = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.editor-slide-list > li')].slice(0, 6).map(l => { const n = l.querySelector('.editor-slide-number'), t = l.querySelector('.editor-slide-title'); return { n: n.textContent, gap: !!n.nextSibling && n.nextSibling.nodeType === 3 && /\\s/.test(n.nextSibling.textContent), before: !!t.previousSibling && t.previousSibling.nodeType === 3 && /\\s/.test(t.previousSibling.textContent), name: l.getAttribute('aria-label'), title: t.title }; }))`));
    check(lines.length > 0 && lines.every(l => l.gap && l.before && l.name.includes(l.n + ' ' + l.title)), 'r298a A3: a slide-list line has no space between its number and its title, or its name differs ' + JSON.stringify(lines.slice(0, 2)));
  }

  // ---- A4 short click announcements on the what-if slide ----
  if (await open(1366, 768, '#what-if')) {
    await sleep(1500); await evaluate(`document.body.focus(); 1`);
    const said = [];
    for (let i = 0; i < 4; i++) { await press('ArrowRight'); await sleep(700); said.push(await evaluate(`document.getElementById('srAnnouncer').textContent`)); }
    check(said.every(text => text && text.length <= 120) && said.every(text => !/Questions|Words at a calm/.test(text)), 'r298a A4: a click on the what-if slide says too much ' + JSON.stringify(said));
    check(said.every(text => /min/.test(text)), 'r298a A4: a click on the what-if slide does not say the number the chart follows ' + JSON.stringify(said));
  }

  // ---- A5 the click dots ----
  if (await presenter('#process')) {
    const dot = await evaluate(`(() => { const i = document.querySelector('.presenter-steps > i:not(.is-done)'), b = document.querySelector('.presenter-view'); if (!i) return null;
      const parse = c => (c.match(/[\\d.]+/g) || []).map(Number), lum = c => { const [r, g, bl] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * bl; };
      const fgRaw = getComputedStyle(i).backgroundColor, fg = parse(fgRaw).map((v, at) => fgRaw.startsWith('color(') && at < 3 ? v * 255 : v), alpha = fg.length > 3 ? fg[3] : 1;
      let back = null; for (let n = i.parentElement; n && !back; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c.length < 4 || c[3] > .95) back = c.slice(0, 3); }
      back = back || [255, 255, 255];
      const mix = [0, 1, 2].map(k => fg[k] * alpha + back[k] * (1 - alpha)), a = lum(mix) + .05, c = lum(back) + .05;
      return { ratio: Math.max(a, c) / Math.min(a, c), fg: fg.join(','), back: back.join(',') }; })()`);
    check(dot && dot.ratio >= 3, 'r298a A5: the unlit click dot is ' + (dot && dot.ratio.toFixed(2)) + ':1 against its background (3:1 expected) ' + JSON.stringify(dot));
    await press('ArrowRight'); await sleep(700);
    await evaluate(`location.hash = '#what-if'; 1`); await sleep(1500);
    let label = await evaluate(`JSON.stringify((b => [b.hidden, b.getAttribute('aria-label'), b.querySelectorAll('i').length])(document.querySelector('.presenter-steps')))`);
    check(label === '[false,"Click 0 of 4",4]', 'r298a A5: after a jump to the what-if slide the click dots say ' + label);
    await evaluate(`location.hash = '#agenda'; 1`); await sleep(1500);
    label = await evaluate(`JSON.stringify((b => [b.hidden, b.getAttribute('aria-label'), b.title])(document.querySelector('.presenter-steps')))`);
    check(label === '[true,null,""]', 'r298a A5: on a slide without clicks the click dots keep words from before ' + label);
  }

  // ---- A6 the focus frame after the Welcome screen ----
  if (await startEditor(1366, 768, false, page, '', '', true)) {
    const ring = await evaluate(`JSON.stringify((e => { const s = getComputedStyle(e); return [e.className, s.outlineStyle, parseFloat(s.outlineWidth) > 0 || s.boxShadow !== 'none']; })(document.activeElement))`);
    check(/editor-canvas/.test(ring) && /"(solid|auto|double)",true/.test(ring), 'r298a A6: the slide area has the keyboard after the Welcome screen but no frame ' + ring);
  }

  // ---- A8 Settings at 320 px, by keyboard ----
  if (await open(320, 568)) {
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(1000);
    await evaluate(`(b => b && b.focus())(document.querySelector('#settingsNav button[tabindex="0"]')); 1`);
    let worst = 0, steps = 0;
    for (let i = 0; i < 9; i++) {
      await press('ArrowDown'); await sleep(250); steps++;
      const out = await evaluate(`(() => { const a = document.activeElement, nav = document.getElementById('settingsNav'); if (!a || !nav.contains(a)) return 999; const r = a.getBoundingClientRect(), n = nav.getBoundingClientRect(); return Math.round(Math.max(n.left - r.left, r.right - n.right, 0)); })()`);
      worst = Math.max(worst, out);
    }
    check(worst <= 1, 'r298a A8: at 320 px a tab of the Settings strip went ' + worst + ' px outside the strip by keyboard (' + steps + ' arrows)');
  }
}
