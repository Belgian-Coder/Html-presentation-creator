// ui_flows part r282b (round 282, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r282b node tests/ui_flows.mjs).
//   E1 a long stepper name is on one line at 1440.   E3 a focused textarea has a 2 px outline.   E4 checkboxes use the accent colour.
//   E6 the Save buttons of Share and export are level in a row.   E12 the time chip reads 4.5:1 in the Light theme.

/** The part, with the helpers of ui_flows.mjs. */
export async function r282b({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  if (!await startEditor(1440, 900, false, undefined, 'next')) { problems.push('r282b: the editor did not open'); return; }
  const press = async selector => { await evaluate(`document.querySelector(${JSON.stringify(selector)})?.click(); 1`); await sleep(500); };

  // ---- E1: the Deck tab's long name takes one line ----
  await press('.editor [data-tab="deck"]');
  const label = await evaluate(`(s => { if (!s) return null; const r = document.createRange(); r.selectNodeContents(s); return r.getClientRects().length && [...r.getClientRects()].filter(q => q.width > 1).map(q => Math.round(q.top)).filter((v, i, a) => a.indexOf(v) === i).length; })([...document.querySelectorAll('.editor-field.has-stepper > span')].find(s => /Time between items/.test(s.textContent)))`);
  check(label === 1, 'r282b E1: "Time between items appearing" is not on one line at 1440: ' + label);

  // ---- E3: a focused textarea has a 2 px outline; E4: a checkbox is the accent colour ----
  const focus = await evaluate(`(() => { const t = document.createElement('textarea'); t.style.cssText = 'position:fixed;left:0;top:0;z-index:999'; document.querySelector('.editor').appendChild(t); t.focus(); const c = getComputedStyle(t); const r = [c.outlineWidth, c.outlineStyle, c.boxShadow]; t.remove(); return r; })()`);
  check(focus && focus[0] === '2px' && focus[1] === 'solid' && focus[2] === 'none', 'r282b E3: a focused textarea has no 2 px outline alone: ' + JSON.stringify(focus));
  const accent = await evaluate(`(() => { const i = document.createElement('input'); i.type = 'checkbox'; document.querySelector('.editor').appendChild(i); const a = getComputedStyle(i).accentColor, want = (d => { d.style.color = getComputedStyle(document.querySelector('.editor')).getPropertyValue('--color-accent'); document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; })(document.createElement('div')); i.remove(); return [a, want]; })()`);
  check(accent && accent[0] !== 'auto' && accent[0] === accent[1], 'r282b E4: a checkbox is not the accent colour: ' + JSON.stringify(accent));

  // ---- E6: Share and export, the Save buttons of one row are level ----
  await evaluate(`document.querySelector('[data-menu-id="file"]').click(); 1`); await sleep(400);
  await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent))?.click(); 1`); await sleep(1000);
  await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); 1`); await sleep(300);   // (round 287: More formats… opens first, so all nine rows' buttons are measured)
  const rows = await evaluate(`(() => { const by = {}; document.querySelectorAll('.share-cards > .share-card [data-go]').forEach(b => { const r = b.getBoundingClientRect(); (by[Math.round(b.closest('.share-card').getBoundingClientRect().top)] ||= []).push(Math.round(r.top)); }); return Object.values(by); })()`);
  check(rows && rows.length && rows.every(r => r.every(v => Math.abs(v - r[0]) <= 1)), 'r282b E6: the Save buttons of a Share row are not level: ' + JSON.stringify(rows));
  await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(400);

  // ---- G2: a data-grid cell's focus ring is inside the cell; G4: the chosen Share pill has an accent border ----
  const grid = await evaluate(`(() => { const w = document.createElement('div'); w.className = 'data-grid-wrap'; w.innerHTML = '<table class="data-grid"><tr><td><input></td></tr></table>'; document.querySelector('.editor').appendChild(w); const i = w.querySelector('input'); i.focus(); const o = parseFloat(getComputedStyle(i).outlineOffset); w.remove(); return o; })()`);
  check(typeof grid === 'number' && grid < 0, 'r282b G2: a data-grid cell focus outline is not inset: ' + grid);
  const pill = await evaluate(`(() => { const g = document.createElement('div'); g.className = 'editor-template-grid'; g.innerHTML = '<div class="share-box"><div class="share-choices"><button aria-pressed="true">A</button><button aria-pressed="false">B</button></div></div>'; document.querySelector('.editor').appendChild(g); const [a, b] = [...g.querySelectorAll('button')].map(x => getComputedStyle(x).borderTopColor); const w = getComputedStyle(g.querySelector('button')).borderTopWidth; g.remove(); return [a, b, w]; })()`);
  check(pill && pill[0] !== pill[1] && parseFloat(pill[2]) >= 1, 'r282b G4: the chosen pill has no accent border: ' + JSON.stringify(pill));

  // ---- E12: the time chip is at least 4.5:1 in the Light theme ----
  await evaluate(`localStorage.setItem('presentation-deck.theme', JSON.stringify('Light')); 1`);
  await evaluate(`location.reload(); 1`); await sleep(1500);
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 60000); await sleep(1500);
  await evaluate(`document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'e', code: 'KeyE', windowsVirtualKeyCode: 69 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'e', code: 'KeyE', windowsVirtualKeyCode: 69 });
  await waitFor(`!!document.querySelector('.editor-statusbar .status-time')`, 30000); await sleep(1500);
  const ratio = await evaluate(`(() => {
    const chip = document.querySelector('.editor-statusbar .status-time'); if (!chip) return null;
    const parse = s => { const m = (s.match(/[\\d.]+/g) || []).map(Number); return /^color\\(/.test(s) ? [m[0] * 255, m[1] * 255, m[2] * 255, m[3]] : m; }, lin = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
    const lum = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
    const fg = parse(getComputedStyle(chip).color), bar = parse(getComputedStyle(document.querySelector('.editor-statusbar')).backgroundColor);
    const base = [255, 255, 255], bgc = parse(getComputedStyle(chip).backgroundColor), a = bgc[3] ?? 1;
    const under = bar.length >= 3 && (bar[3] ?? 1) > 0 ? bar : parse(getComputedStyle(document.body).backgroundColor).length >= 3 && (parse(getComputedStyle(document.body).backgroundColor)[3] ?? 1) > 0 ? parse(getComputedStyle(document.body).backgroundColor) : base, bg = [0, 1, 2].map(i => bgc[i] * a + under[i] * (1 - a));
    const l1 = lum(fg), l2 = lum(bg); return [(Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05), fg, bg, bar, bgc, document.documentElement.dataset.theme];
  })()`);
  check(ratio === null || ratio[0] >= 4.5, 'r282b E12: the time chip reads ' + JSON.stringify(ratio) + ':1 in the Light theme (4.5 wanted)');
  await evaluate(`localStorage.removeItem('presentation-deck.theme'); 1`);
}
