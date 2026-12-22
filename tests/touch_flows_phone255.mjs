// touch_flows part phone255 (round 255, phone and a copy for viewing): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=phone255 node tests/touch_flows.mjs).
//   P1 the full-screen slide's Close, Turn and chevrons take Enter and Space themselves (Turn toggles and the talk stays, a chevron moves the talk once and the
//   view stays open, Close closes and the talk stays); P2 "In this talk" stays smaller than its rows on a tablet (768x1024); P3 in a copy for viewing with a kept
//   place, Go on is the filled main action, "Swipe left to start" is quiet, and a chapter seen shows its tick as a picture; P4 Settings › Reset everything kept
//   in this browser names the place and forgets it.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The part, with the helpers of touch_flows.mjs (`pageOf` / `usePage`: the file the flows open). */
export async function phone255({ call, evaluate, sleep, check, problems, device, swipe, index, pageOf, usePage }) {
  const press = async (selector, name, code, keyCode, text) => {
    await evaluate(`document.querySelector(${JSON.stringify(selector)})?.focus(); 1`);
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code, windowsVirtualKeyCode: keyCode, text });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: keyCode });
    await sleep(500);
  };
  const VIEW = `!!document.querySelector('.phone-slide-view')`;
  // P1: Enter and Space on the full-screen slide's buttons
  if (!await device(390, 844)) { problems.push('phone 255: the page did not start'); return; }
  await evaluate(`localStorage.clear(); 1`);
  await press('.phone-open-slide', 'Enter', 'Enter', 13, '\r');
  check(await evaluate(VIEW), 'phone 255 P1: Enter on the slide\'s picture did not open it full screen');
  const turned = await evaluate(`document.querySelector('.psv-turn')?.getAttribute('aria-pressed')`);
  await press('.psv-turn', ' ', 'Space', 32, ' ');
  check(await evaluate(`document.querySelector('.psv-turn')?.getAttribute('aria-pressed')`) !== turned && await index() === 0 && await evaluate(VIEW), 'phone 255 P1: Space on Turn did not turn the slide, or moved the talk');
  await press('.psv-chevron.is-on', 'Enter', 'Enter', 13, '\r');
  check(await index() === 1 && await evaluate(VIEW), 'phone 255 P1: Enter on the next chevron did not move the talk once with the view open ' + await index());
  await press('.psv-close', 'Enter', 'Enter', 13, '\r');
  check(!await evaluate(VIEW) && await index() === 1, 'phone 255 P1: Enter on Close did not close the view, or moved the talk ' + await index());
  // P2: a tablet's "In this talk" heading is smaller than its chapter rows
  if (await device(768, 1024)) {
    const sizes = await evaluate(`(t => t && [parseFloat(getComputedStyle(t).fontSize), parseFloat(getComputedStyle(document.querySelector('.phone-chapter > span')).fontSize)])(document.querySelector('.phone-chapters-title'))`);
    check(sizes && sizes[0] < sizes[1], 'phone 255 P2: "In this talk" is bigger than its rows on a tablet ' + JSON.stringify(sizes));
  } else problems.push('phone 255 P2: the tablet page did not start');
  // P3 and P4: a copy for viewing with a kept place
  const before = pageOf(), folder = mkdtempSync(join(tmpdir(), 'deck-phone255-')), viewer = join(folder, 'Viewer.html');
  let html = readFileSync(before, 'utf8');
  for (const kind of ['EDITOR', 'PRESENTER']) html = html.replace(new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g'), '');
  writeFileSync(viewer, html);
  const KEPT = `Object.keys(localStorage).filter(k => /viewerPlace$/.test(k)).length`;
  try {
    usePage(viewer);
    if (!await device(390, 844)) { problems.push('phone 255 P3: the copy for viewing did not start'); return; }
    await evaluate(`localStorage.clear(); 1`);
    if (!await device(390, 844)) { problems.push('phone 255 P3: the copy did not start again'); return; }
    for (let i = 0; i < 30 && await index() < 6; i++) await swipe(330, 200, 60, 200);
    if (!await device(390, 844)) { problems.push('phone 255 P3: the copy did not open again'); return; }
    await sleep(500);
    const first = await evaluate(`(() => { const r = document.querySelector('.phone-text .phone-resume'), s = document.querySelector('.phone-text .phone-start'); if (!r) return null;
      const cr = getComputedStyle(r), probe = document.createElement('i'); probe.style.color = 'var(--color-accent)'; document.body.appendChild(probe); const accent = getComputedStyle(probe).color; probe.remove();
      return { filled: cr.backgroundColor === accent, quiet: !!s && s.hasAttribute('data-quiet') && parseFloat(getComputedStyle(s).fontSize) <= parseFloat(cr.fontSize) * 1.25, h: Math.round(r.getBoundingClientRect().height),
        tick: [...document.querySelectorAll('.phone-chapter-tick')].map(t => !!t.querySelector('svg') && !/\\u2713/.test(t.textContent)) }; })()`);
    check(first && first.filled && first.quiet && first.h >= 56, 'phone 255 P3: Go on is not the filled main action over a quiet start line ' + JSON.stringify(first));
    check(first && first.tick.length > 0 && first.tick.every(Boolean), 'phone 255 P3: a chapter seen has no picture tick ' + JSON.stringify(first && first.tick));
    // P4: Settings › Reset everything kept in this browser names the place and forgets it
    check(await evaluate(KEPT) === 1, 'phone 255 P4: no place kept before the reset');
    await evaluate(`window.confirm = () => true; 1`);
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    const note = await evaluate(`document.getElementById('settingsSource').textContent`);
    check(/place in the talk/.test(note) && !await evaluate(`document.getElementById('btnResetBrowser').disabled`), 'phone 255 P4: Settings does not name the kept place, or Reset is off: ' + note);
    await evaluate(`document.getElementById('btnResetBrowser').click(); 1`); await sleep(600);
    check(await evaluate(KEPT) === 0 && !await evaluate(`!!document.querySelector('.phone-text .phone-resume')`), 'phone 255 P4: Reset everything kept in this browser kept the viewer\'s place');
  } finally {
    usePage(before);
    await evaluate(`localStorage.clear(); 1`).catch(() => {});
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
