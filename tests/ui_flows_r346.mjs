// ui_flows_r346.mjs: round 346: ?view=obs is a clean slide window for OBS: no controls, the camera box where data-cam says, C swaps the camera for a key colour.
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r346({ evaluate, waitFor, check, press, freshPage, page }) {
  if (!check(await freshPage(pathToFileURL(page).href + '?view=obs#numbers'), 'r346: the OBS window did not open')) return;
  const box = `(e => e && !e.hidden && JSON.stringify(e.getBoundingClientRect()))(document.querySelector('.obs-cam'))`;
  if (!check(await waitFor(box, 15000), 'r346: no camera box in the OBS window')) return;
  check(await evaluate(`[...document.querySelectorAll('.controls, .fullscreen-hint')].every(e => getComputedStyle(e).display === 'none')`), 'r346: controls show in the OBS window');
  check(await evaluate(`(r => r.right > innerWidth * .8 && r.bottom > innerHeight * .8 && Math.abs(r.width - innerHeight * .32) < 2)(document.querySelector('.obs-cam').getBoundingClientRect())`), 'r346: the default camera is not the medium circle at the bottom right');
  await press('c');
  check(await waitFor(`getComputedStyle(document.querySelector('.obs-cam')).backgroundColor === 'rgb(0, 177, 64)'`, 5000), 'r346: C did not make the key colour opening');
  await press('c');   // (back to the camera in the window: the kept choice must not change the next part)
}
