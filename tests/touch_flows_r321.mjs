// touch_flows_r321.mjs: round 321: the editor on a tablet follows one finger: a second finger beside the slide neither moves nor ends a resize; two fingers on the slide end it (a pinch).

/** Runs the part: `evaluate`, `waitFor`, `check`, `device`, `touch`, `tap`, `middle` are the runner's own. */
export async function r321({ evaluate, waitFor, check, problems, device, touch, tap, middle }) {
  if (!await device(1024, 768, '#numbers')) { problems.push('r321: the page did not start on a tablet'); return; }
  await evaluate(`document.getElementById('btnEditor').click(); 1`);
  if (!check(await waitFor(`!!document.querySelector('.editor-canvas section.scene h2, .editor-canvas section.scene h1')`, 10000), 'r321: the editor did not open')) return;
  await waitFor(`(() => { const b = [...document.querySelectorAll('button')].find(b => /Look around|See the example/.test(b.textContent)) || document.querySelector('.coach-hide'); if (b && b.getClientRects().length) b.click(); return !b || !b.getClientRects().length; })()`, 4000);
  const title = await middle(`document.querySelector('.editor-canvas section.scene :is(h1, h2)')`);
  await tap(title[0], title[1]); await waitFor(`!!document.querySelector('.editor-selection:not([hidden])')`, 3000);
  await evaluate(`document.querySelector('#editorMenu-arrange').click(); 1`); await waitFor(`!!document.querySelector('[data-command="group"]')`, 2000);
  await evaluate(`(more => !document.querySelector('[data-command="free"]') && more && more.click())(document.querySelector('[data-command="menu-mode"]')); 1`); await waitFor(`!!document.querySelector('[data-command="free"]')`, 2000);
  await evaluate(`document.querySelector('[data-command="free"]').click(); 1`);
  await waitFor(`!!document.querySelector('.editor-canvas section.scene :is(h1, h2).is-free')`, 3000);   // (on a touch screen only what is placed freely has handles, at its corners)
  const again = await middle(`document.querySelector('.editor-canvas section.scene :is(h1, h2)')`);
  if (!await evaluate(`!!document.querySelector('.editor-selection.is-free:not([hidden])')`)) await tap(again[0], again[1]);
  const HANDLE = `document.querySelector('.editor-selection:not([hidden]) .editor-handle[data-dir="se"]')`, WIDTH = `document.querySelector('.editor-canvas section.scene :is(h1, h2)').getBoundingClientRect().width`;
  if (!check(await waitFor(`!!${HANDLE} && ${HANDLE}.getClientRects().length > 0`, 3000), 'r321: the title placed freely has no handle at its corner')) return;
  const [x, y] = await evaluate(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${HANDLE}.getBoundingClientRect())`), before = await evaluate(WIDTH);
  // one finger on the handle, then a palm on the bar at the bottom that moves and lifts
  const palm = [120, 755];
  await touch('touchStart', [[x, y]]);
  await touch('touchMove', [[x - 40, y]]);
  await touch('touchMove', [[x - 80, y]]);
  check(await waitFor(`${WIDTH} < ${before} - 50`, 2000), 'r321: the title does not get narrower while its handle is dragged');
  const one = await evaluate(WIDTH);
  await touch('touchStart', [[x - 80, y], palm]);
  await touch('touchMove', [[x - 80, y], [palm[0] + 60, palm[1]]]);
  await touch('touchEnd', [[palm[0] + 60, palm[1], 1]]);   // (touchEnd names the finger that lifts)
  check(Math.abs(await evaluate(WIDTH) - one) < 6, 'r321: a second finger moved what the first one drags');
  await touch('touchMove', [[x - 120, y]]);
  check(await waitFor(`${WIDTH} < ${one} - 20`, 2000), 'r321: the lift of a second finger ended the drag of the first one');
  await touch('touchEnd', []);
  // a pinch ends the drag and takes it back: the width is what it was before this drag
  const NOW = `getComputedStyle(document.querySelector('.editor-canvas section.scene :is(h1, h2)')).width`, start = await evaluate(NOW);
  const [x2, y2] = await evaluate(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${HANDLE}.getBoundingClientRect())`);
  await touch('touchStart', [[x2, y2]]);
  await touch('touchMove', [[x2 + 40, y2]]);
  check(await waitFor(`${NOW} !== '${start}'`, 2000), 'r321: the second drag did not start');
  await touch('touchStart', [[x2 + 40, y2], [x2 + 40, y2 + 200]]);
  await touch('touchMove', [[x2 + 90, y2 - 20], [x2 + 90, y2 + 220]]);
  await touch('touchMove', [[x2 + 120, y2 - 20], [x2 + 120, y2 + 220]]);
  await touch('touchEnd', []);
  check(await waitFor(`${NOW} === '${start}'`, 2000), 'r321: a pinch did not take back the drag of the first finger: ' + start + ' ' + await evaluate(NOW));
}
