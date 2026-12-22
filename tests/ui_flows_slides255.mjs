// ui_flows part slides255 (round 255, slides, presenting, settings): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=slides255 node tests/ui_flows.mjs).
//   S1 Glide shared parts off: Next between two slides that share eyebrow and chapter glides nothing (on: the header glides); S2 the before/after divider at 0 %
//   goes to 5 % with →, not 55 %; S3 a 1920 and a 2560 screen at 200 % zoom get the words beside the slide; S4 the presenter view's Keys list warns about no
//   missing key; S5 Go to…: the page behind is inert, the slides come first while presenting, a result shows its matched word, Esc frees the page; S6 Settings ›
//   Quick: no chips over the tiles (Look has them), Easy reading a switch on and off, the switch's track in forced colours; S7 the progress line's target is
//   24 px or more high while the line stays thin; S8 the presenter view quotes the next speaker's opening line once.
import { opened } from './helpers.mjs';
import { quiet } from './quiet.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function slides255({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }) {
  const url = pathToFileURL(page).href;
  const openAt = opened(problems, 'ui_slides255 openAt', async (address, width = 1366, height = 768) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await touchScreen(false);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await leavePage(address);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    return true;
  });
  const active = () => evaluate(`document.querySelector('#stage > section.scene.is-active')?.dataset.name`);
  const goTo = async name => { await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === ${JSON.stringify(name)}`, 8000); await sleep(1800); };
  const key = async (name, code, keyCode, modifiers = 0, text) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: name, code, windowsVirtualKeyCode: keyCode, modifiers }); if (text) await call('Input.dispatchKeyEvent', { type: 'char', key: name, text }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: keyCode, modifiers }); await sleep(120); };
  if (!await openAt(url)) { problems.push('slides255: the deck did not start'); return; }

  // S1: two slides in a row with the same eyebrow and chapter: the header glides with the switch on, nothing glides with it off
  const pair = await evaluate(`(() => { const s = [...document.querySelectorAll('#stage > section.scene')], eb = x => (x.querySelector(':scope > .content > .eyebrow:first-child') || {}).textContent || '';
    for (let i = 0; i + 1 < s.length; i++) if (eb(s[i]) && eb(s[i]).trim() === eb(s[i + 1]).trim() && s[i].dataset.title === s[i + 1].dataset.title && !s[i + 1].dataset.transition) return [s[i].dataset.name, s[i + 1].dataset.name]; return null; })()`);
  if (!pair) problems.push('slides255 S1: the sample deck has no two slides that share their header');
  else {
    const glided = async () => { await goTo(pair[0]); await key('ArrowRight', 'ArrowRight', 39); let seen = false; for (let i = 0; i < 12; i++) { seen = seen || await evaluate(`document.getElementById('stage').dataset.transition === 'morph' || !!document.querySelector('#stage .is-morph-target')`); await sleep(40); } return seen && await active() === pair[1]; };
    const on = await glided();
    await evaluate(`(b => { if (b.checked) b.click(); })(document.getElementById('glideParts')); 1`); await sleep(300);
    const off = await glided();
    check(on && !off, 'slides255 S1: Glide shared parts off still glides the header (or nothing glided with it on) ' + JSON.stringify({ pair, on, off }));
    await evaluate(`(b => { if (!b.checked) b.click(); })(document.getElementById('glideParts')); 1`);
  }

  // S2: the before/after divider at 0 % goes to 5 % with the right arrow
  if (!await openAt(url + '?templates=1')) { problems.push('slides255 S2: the layouts did not start'); return; }
  const ba = await evaluate(`(s => s && s.dataset.name)(document.querySelector('#stage .fx-before-after')?.closest('section.scene'))`);
  if (!ba) problems.push('slides255 S2: no before/after layout');
  else {
    await goTo(ba);
    for (let i = 0; i < 4 && !await evaluate(`!!document.querySelector('#stage > .scene.is-active .fx-before-after .ba-divider[role="slider"]')`); i++) { await key('ArrowRight', 'ArrowRight', 39); await sleep(900); }
    await evaluate(`document.querySelector('#stage > .scene.is-active .ba-divider').focus(); 1`);
    for (let i = 0; i < 24; i++) await key('ArrowLeft', 'ArrowLeft', 37);
    const zero = await evaluate(`document.querySelector('#stage > .scene.is-active .ba-divider').getAttribute('aria-valuenow')`);
    await key('ArrowRight', 'ArrowRight', 39);
    const five = await evaluate(`document.querySelector('#stage > .scene.is-active .ba-divider').getAttribute('aria-valuenow')`);
    check(zero === '0' && five === '5', 'slides255 S2: the divider at 0 % does not go to 5 % with → ' + JSON.stringify({ zero, five }));
  }

  // S3: 200 % zoom on a 1920 and a 2560 screen: the words beside the slide
  for (const [width, height] of [[960, 540], [1280, 720]]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false }); await sleep(300);
    await evaluate(`Object.defineProperty(window, 'outerWidth', { configurable: true, get: () => innerWidth * 2 }); Object.defineProperty(window, 'outerHeight', { configurable: true, get: () => innerHeight * 2 }); dispatchEvent(new Event('resize')); 1`); check(await waitFor(`document.getElementById('deck').classList.contains('is-zoom-reading')`, Math.max(3 * 700, 2000)),  `slides255 S3: ${width * 2} px at 200 % gets no words beside the slide`); await quiet(evaluate, 700);
  }
  if (!await openAt(url)) { problems.push('slides255: the deck did not start again'); return; }

  // S5: Go to…, while presenting (past the first slide)
  await goTo(await evaluate(`[...document.querySelectorAll('#stage > section.scene')][2].dataset.name`));
  await key('k', 'KeyK', 75, 2); await sleep(400);
  const box = await evaluate(`({ open: !!document.querySelector('.goto-box:not([hidden])'), inert: document.getElementById('stage').inert })`);
  await evaluate(`(i => { i.value = 'capt'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.goto-input')); 1`); await sleep(300);
  const found = await evaluate(`({ first: (document.querySelector('.goto-group-title') || {}).textContent, why: [...document.querySelectorAll('.goto-why mark')].map(m => m.textContent) })`);
  await key('Escape', 'Escape', 27); await sleep(300);
  check(box.open && box.inert && !await evaluate(`document.getElementById('stage').inert`), 'slides255 S5: Go to… leaves the page behind reachable, or keeps it inert after Esc ' + JSON.stringify(box));
  check(/slides/i.test(found.first || '') && found.why.some(word => /^capt/i.test(word)), 'slides255 S5: Go to… while presenting does not put the slides first or show the matched word ' + JSON.stringify(found));

  // S7: the progress line: a 24 px target, the line thin. Round 292: the line lies under the pill, at the window's bottom edge: its target box (the bar with its ::after) is 24 px tall,
  //     and every point of it inside the window takes the pointer (the part past the edge cannot be pointed at, nor missed: the pointer stops there)
  await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 683, y: 740 }); await sleep(500);
  const bar = await evaluate(`(b => { if (!b) return null; const r = b.getBoundingClientRect(), x = r.left + r.width / 2, after = getComputedStyle(b, '::after'), top = r.top + parseFloat(after.top), bottom = r.bottom - parseFloat(after.bottom);
    const hits = [-6, -3, 0, 3, 5].map(dy => (dy < 0 ? r.top : dy > 0 ? r.bottom : r.top + r.height / 2) + dy).filter(y => y < innerHeight).concat([Math.min(bottom, innerHeight - 1)]).map(y => { const e = document.elementFromPoint(x, y); return !!e && !!e.closest('.chapter-bar'); });
    return { h: Math.round(r.height), target: Math.round(bottom - top), hits }; })(document.querySelector('.controls .chapter-bar'))`);
  check(!bar || (bar.h <= 16 && bar.target >= 24 && bar.hits.length >= 4 && bar.hits.every(Boolean)), 'slides255 S7: the progress line is not thin with a 24 px target ' + JSON.stringify(bar));

  // S6: Settings › Quick and Look
  await press('s'); await sleep(900);
  const quick = await evaluate(`({ chips: (n => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden' && !n.inert ? 1 : 0)(document.getElementById('settingsNow')), easy: (t => t && [t.getAttribute('role'), t.getAttribute('aria-checked')])(document.querySelector('#quickTiles [data-quick="easy"]')),
    language: [...document.querySelectorAll('#quickTiles .quick-name')].map(n => n.textContent).filter(t => /^Language/.test(t)) })`);
  await evaluate(`document.querySelector('#quickTiles [data-quick="easy"]').click(); 1`); await sleep(500);
  const easyOn = await evaluate(`document.querySelector('#quickTiles [data-quick="easy"]').getAttribute('aria-checked')`);
  await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); document.querySelector('#quickTiles [data-quick="easy"]').click(); 1`); await sleep(500);
  const easyOff = await evaluate(`({ checked: document.querySelector('#quickTiles [data-quick="easy"]').getAttribute('aria-checked'), contrast: /High contrast/.test(document.querySelector('#quickTiles [data-state="theme"]').textContent) })`);
  check(!quick.chips && quick.easy && quick.easy[0] === 'switch' && quick.easy[1] === 'false' && easyOn === 'true' && easyOff.checked === 'false' && !easyOff.contrast, 'slides255 S6: Quick shows chips, or Easy reading is no switch that turns on and off ' + JSON.stringify({ quick, easyOn, easyOff }));
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] }); await sleep(300);
  const forced = await evaluate(`(t => t && getComputedStyle(t, '::after').backgroundImage)(document.querySelector('#quickTiles .quick-tile[role="switch"]'))`);
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  check(!!forced && forced !== 'none', 'slides255 S6: a Quick switch has no knob in forced colours ' + forced);
  const navAt = () => evaluate(`Math.round(document.getElementById('settingsNav').getBoundingClientRect().top)`), navQuick = await navAt();
  await evaluate(`document.querySelector('#settingsNav button[data-page=look]').click(); 1`); await sleep(400);
  check(await evaluate(`(n => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden' && !n.inert)(document.getElementById('settingsNow'))`), 'slides255 S6: the chips are gone on the Look page too');
  const navLook = await navAt();
  check(navQuick === navLook, `slides255 S6: the page list moves when you leave Quick (${navQuick} -> ${navLook} px)`);
  await key('Escape', 'Escape', 27); await sleep(400);

  // S4 and S8: the presenter view, at the slide before chapter 2 (Sam's): its Keys list warns of nothing, the next speaker's line is quoted once
  const before = await evaluate(`(s => s[s.findIndex(x => x.dataset.name === 'chapter-2') - 1]?.dataset.name)([...document.querySelectorAll('#stage > section.scene')])`);
  if (!before || !await openAt(url + '#' + before)) { problems.push('slides255 S4: the deck did not start before chapter 2'); return; }
  await evaluate(`window.__warns = []; const warn = console.warn; console.warn = (...a) => { window.__warns.push(a.join(' ')); warn.apply(console, a); }; 1`);
  await press('p'); await sleep(2000, true);
  const view = await evaluate(`({ panel: !!document.querySelector('.presenter-view'), warns: window.__warns.filter(w => /KEY_HELP/.test(w)), open: (document.querySelector('.presenter-speaker-open') || {}).textContent || '',
    quote: (document.querySelector('.presenter-next-words q') || {}).textContent || '' })`);
  check(view.panel && !view.warns.length, 'slides255 S4: the Keys list warns about keys the presenter view leaves out ' + JSON.stringify(view.warns));
  check(view.panel && /\S/.test(view.open) && !view.quote, 'slides255 S8: the next speaker\'s opening line is quoted twice, or not in the speaker box ' + JSON.stringify(view));
}
