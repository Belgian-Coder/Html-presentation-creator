// ui_flows_r346.mjs: round 346: ?view=obs is a clean slide window for OBS: no controls, the camera box where data-cam says, C swaps the camera for a key colour.
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r346({ evaluate, waitFor, check, press, freshPage, startEditor, page }) {
  if (!check(await freshPage(pathToFileURL(page).href + '?view=obs#numbers'), 'r346: the OBS window did not open')) return;
  const box = `(e => e && !e.hidden && JSON.stringify(e.getBoundingClientRect()))(document.querySelector('.obs-cam'))`;
  if (!check(await waitFor(box, 15000), 'r346: no camera box in the OBS window')) return;
  check(await evaluate(`[...document.querySelectorAll('.controls, .fullscreen-hint')].every(e => getComputedStyle(e).display === 'none')`), 'r346: controls show in the OBS window');
  check(await evaluate(`(r => r.right > innerWidth * .8 && r.bottom > innerHeight * .8 && Math.abs(r.width - innerHeight * .32) < 2)(document.querySelector('.obs-cam').getBoundingClientRect())`), 'r346: the default camera is not the medium circle at the bottom right');
  await press('c');
  check(await waitFor(`getComputedStyle(document.querySelector('.obs-cam')).backgroundColor === 'rgb(0, 177, 64)'`, 5000), 'r346: C did not make the key colour opening');
  await press('c');   // (back to the camera in the window: the kept choice must not change the next part)
  // the editor: Camera in OBS for the talk and for one slide, and Check my slides names a camera over words
  if (!check(await startEditor(1366, 900, false, page, 'numbers'), 'r346: the editor did not open')) return;
  const choose = (field, value) => evaluate(`(e => { if (!e) return false; e.value = '${value}'; e.dispatchEvent(new Event('change', { bubbles: true })); return true; })(document.querySelector('[data-slide-field="${field}"]'))`);
  if (!check(await waitFor(`!!document.querySelector('[data-slide-field="camTalk"]')`, 10000), 'r346: the Slide tab has no Camera in OBS field')) return;
  check(await choose('camTalk', 'bottom-left'), 'r346: the talk field is missing');
  check(await waitFor(`document.querySelector('[data-slide-field="camTalk"]').value === 'bottom-left'`, 5000), 'r346: the talk camera was not kept');
  check(await choose('camSlide', 'half'), 'r346: the slide field is missing');
  check(await waitFor(`document.querySelector('[data-slide-field="camSlide"]').value === 'half'`, 5000), 'r346: the slide camera was not kept');
}
