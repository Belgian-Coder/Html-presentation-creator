// ui_flows part r315 (round 315: three small faults while presenting): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r315 node tests/ui_flows.mjs).
//   L1 A click between the rows of the slide list (a chapter heading) keeps the list open; Esc closes it.
//   I1 A line still being drawn when the talk goes on stays on the slide it was drawn on; the next slide has none.
//   Q1 A private preview shown to the audience, back on the first slide by hand at another click: Back to where I was brings the click back.
// The unit tests are tests/r315.test.mjs.
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r315({ call, evaluate, waitFor, press, check, freshPage, page }) {
  const url = pathToFileURL(page).href;
  const onSlide = name => waitFor(`document.querySelector('#stage > .scene.is-active')?.dataset.name === '${name}'`, 5000);
  const mouse = (type, x, y) => call('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  const middle = selector => evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })([...document.querySelectorAll('${selector}')].find(e => { const r = e.getBoundingClientRect(); return r.height && r.top > 0 && r.bottom < innerHeight; }))`);
  const LIST = '.slide-jump:not(.viewer-keys)';

  // ---- L1: the slide list ----
  await freshPage(url + '#numbers');
  await onSlide('numbers');
  await evaluate(`document.getElementById('slideCounter').click(); 1`);
  check(await waitFor(`!!document.querySelector('${LIST}:not([hidden])')`, 3000), 'r315 L1: the slide counter does not open the list');
  await evaluate(`document.querySelector('.slide-jump-mode').click(); 1`);
  await waitFor(`!!document.querySelector('${LIST}.is-grid .slide-jump-chapter')`, 3000);
  const heading = await middle(LIST + ' .slide-jump-chapter');
  if (heading) { await mouse('mousePressed', ...heading); await mouse('mouseReleased', ...heading); }
  check(!!heading && await evaluate(`!document.querySelector('${LIST}').hidden && document.querySelector('${LIST}').contains(document.activeElement)`), 'r315 L1: a click on a chapter heading closes the slide list ' + JSON.stringify(heading));
  await press('Escape');
  check(await waitFor(`document.querySelector('${LIST}').hidden`, 3000), 'r315 L1: Esc does not close the list any more');

  // ---- I1: a line being drawn ----
  await freshPage(url + '#numbers');
  await onSlide('numbers');
  await press('d');
  await waitFor(`document.querySelector('.stage').dataset.ink === 'pen'`, 3000);
  await mouse('mousePressed', 400, 300);
  await mouse('mouseMoved', 500, 340);
  check(await waitFor(`document.querySelectorAll('.ink-layer path').length === 1`, 3000), 'r315 I1: the pen draws no line');
  const drawn = await evaluate(`document.querySelector('.ink-layer path').getAttribute('d')`);
  await evaluate(`location.hash = '#every-word'; 1`);
  await onSlide('every-word');
  await mouse('mouseMoved', 700, 420);
  await mouse('mouseReleased', 700, 420);
  check(await evaluate(`document.querySelectorAll('.ink-layer path').length === 0`), 'r315 I1: the next slide has a line nobody drew there');
  await evaluate(`location.hash = '#numbers'; 1`);
  await onSlide('numbers');
  check(await waitFor(`document.querySelectorAll('.ink-layer path').length === 1`, 3000), 'r315 I1: the line is gone from its slide');
  check(await evaluate(`document.querySelector('.ink-layer path').getAttribute('d')`) === drawn, 'r315 I1: the line went on after its slide was left');

  // ---- Q1: Back to where I was ----
  await freshPage(url + '#process');
  await onSlide('process');
  await press('ArrowRight');
  const shown = `document.querySelectorAll('#stage > .scene.is-active .is-revealed').length`;
  check(await waitFor(`${shown} > 0`, 3000), 'r315 Q1: the first click shows nothing');
  const wanted = await evaluate(shown);
  await press('p');
  await waitFor(`!!document.querySelector('.presenter-panel')`, 8000);
  await press('/');
  check(await waitFor(`!!document.querySelector('.qa-search:not([hidden]) .qa-input')`, 4000), 'r315 Q1: / does not open the private search');
  await evaluate(`(f => { f.focus(); f.value = 'captions'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.qa-input')); 1`);
  await waitFor(`!!document.querySelector('.qa-results [role="option"]')`, 3000);
  await evaluate(`document.querySelector('.qa-results [role="option"]').click(); 1`);
  await waitFor(`!!document.querySelector('.qa-preview:not([hidden]) .qa-show')`, 3000);
  await evaluate(`document.querySelector('.qa-show').click(); 1`);
  check(await waitFor(`!document.querySelector('.qa-return').hidden`, 4000), 'r315 Q1: there is no way back after Show to audience');
  await evaluate(`location.hash = '#process'; 1`);
  await onSlide('process');
  await waitFor(`${shown} === 0`, 3000);
  check(await evaluate(`!document.querySelector('.qa-return').hidden`), 'r315 Q1: the way back is gone although the click is another one');
  await evaluate(`document.querySelector('.qa-return-go').click(); 1`);
  check(await waitFor(`${shown} === ${wanted}`, 3000), 'r315 Q1: Back to where I was does not bring the click back');
}
