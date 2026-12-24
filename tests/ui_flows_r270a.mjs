// ui_flows part r270a (round 270, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r270a node tests/ui_flows.mjs).
//   S1 a mouse window much taller than wide (1080x1920): the slide fills the width, nothing is clipped, the deck has a backdrop; 1366x768 is unchanged.
//   S5 the small print of Share it is at least 12 px as shown. S6 at 1024x768 the presenter's tool buttons keep a tooltip. (S2, S3: tests/race-names.test.mjs.)
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r270a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page }) {
  const url = pathToFileURL(page).href;
  const open = opened(problems, 'ui_r270a open', async (width, height, hash) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await touchScreen(false);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] });
    await leavePage(url + hash);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); return true;
  });
  const rect = `(r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: innerWidth, height: innerHeight, tall: document.querySelector('.deck').classList.contains('is-tall-screen'), back: getComputedStyle(document.querySelector('.deck')).backgroundImage !== 'none' }))(document.getElementById('stage').getBoundingClientRect())`;
  if (await open(1080, 1920, '#title')) {
    const tall = await evaluate(rect);
    check(tall && tall.tall && tall.back, 'r270a S1: the upright screen has no backdrop ' + JSON.stringify(tall));
    check(tall && tall.left >= -1 && tall.right <= tall.width + 1 && tall.right - tall.left > tall.width - 4 && tall.top >= 0 && tall.bottom <= tall.height, 'r270a S1: the slide does not fill the width inside the window ' + JSON.stringify(tall));
    const before = await evaluate(rect);
    await evaluate(`document.body.focus(); 1`); await press('b'); await sleep(500); await press('b'); await sleep(500);
    const after = await evaluate(rect);
    check(JSON.stringify(before) === JSON.stringify(after), 'r270a S1: Black moved or resized the slide ' + JSON.stringify([before, after]));
  } else problems.push('r270a: the page did not open at 1080x1920');
  if (await open(1366, 768, '#title')) {
    const wide = await evaluate(rect);
    check(wide && !wide.tall && !wide.back, 'r270a S1: a landscape window got the upright backdrop ' + JSON.stringify(wide));
  } else problems.push('r270a: the page did not open at 1366x768');
  if (await open(1280, 720, '#myth-fact')) {
    for (let k = 0; k < 4; k++) { await press('ArrowRight'); await sleep(900); }
    const size = await evaluate(`Math.min(...[...document.querySelectorAll('.scene.is-active :is(small, .eyebrow, li, .strike-word)')].map(s => { const f = parseFloat(getComputedStyle(s).fontSize), r = s.getBoundingClientRect(), box = s.getClientRects()[0]; return f * (box.width ? r.width / s.offsetWidth : 1) || 0; }))`);
    check(size >= 12, 'r270a S5: the small print of Share it is ' + size + ' px as shown');
  } else problems.push('r270a: the page did not open at 1280x720 (myth-fact)');
  if (await open(1024, 768, '#title')) {
    await press('p'); await presenterReady(evaluate);
    const tips = await evaluate(`[...document.querySelectorAll('.presenter-tools > button')].filter(b => !b.title && !b.getAttribute('aria-label')).map(b => b.className)`);
    check(Array.isArray(tips) && tips.length === 0, 'r270a S6: tool buttons without a tooltip at 1024x768 ' + JSON.stringify(tips));
  } else problems.push('r270a: the page did not open at 1024x768');
  await leavePage('about:blank');
}
