// B62: on a phone, Create my talk at the bottom of the Start a new talk sheet makes the talk with a finger tap (scroll anchoring moved the sheet under the finger).
import { pathToFileURL } from 'node:url';
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

export async function b62(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, press, check, leavePage, touchScreen, viewport } = ctx;
  await viewport(440, 956);
  await touchScreen(true);
  await call('Emulation.setDeviceMetricsOverride', { width: 440, height: 956, deviceScaleFactor: 2, mobile: true });
  try {
    await leavePage(pathToFileURL(page).href);
    await waitFor(PAGE_STARTED, 60000);
    await press('e');
    const tile = `[...document.querySelectorAll('.welcome-tile')].find(e => e.textContent.includes('Start a new talk'))`;
    if (!check(await waitFor(`!!${tile}`, 30000), 'b62: no Start a new talk tile')) return;
    await evaluate(`${tile}.click()`);
    if (!check(await waitFor(`!!document.querySelector('.new-how-card.is-main')`, 15000), 'b62: no Create my talk')) return;
    await sleep(1500, true);   // (fixed: the sheet finishes drawing its starters)
    await evaluate(`document.querySelector('.editor-dialog-card').scrollTop = 9999`);
    await sleep(500, true);   // (fixed: the scroll settles before the finger comes)
    const at = await evaluate(`(r => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector('.new-how-card.is-main').getBoundingClientRect())`);
    await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] });
    await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check(await waitFor(`!document.querySelector('.new-how-card')`, 10000), 'b62: the tap on Create my talk did not make the talk');
  } finally {
    await call('Emulation.clearDeviceMetricsOverride');
    await touchScreen(false);
    await viewport(1366, 768);
  }
}
