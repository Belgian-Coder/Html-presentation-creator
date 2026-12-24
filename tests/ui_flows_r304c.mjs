// ui_flows part r304c (round 304, fixer C: talk versions while presenting): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r304c node tests/ui_flows.mjs).
//   The shipped example has one version, "5 min" (v-5min); the slide "race" is left out of it.
//   V1 "#race?route=v-5min" (a blob: preview tab's address) plays the version and starts on its first slide; "#cockpit?route=v-5min" stays on cockpit.
//   V2 the presenter view's top bar has a version button (All slides or the version's name) that opens a menu: arrows, Esc, Enter; the audience window follows.
//   V3 Next, Black and Hold move or resize nothing in the top bar.
//   V4 switching mid-talk on a slide the version leaves out stays and shows "Go to slide 1".
//   V5 Settings › Quick has a Talk version tile; Sharing and print has a Version select (This version / All slides).
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

const box = selector => `(e => e && e.getClientRects().length ? (r => [r.left, r.top, r.width, r.height].map(Math.round).join(','))(e.getBoundingClientRect()) : null)(document.querySelector(${JSON.stringify(selector)}))`;

/** The part, with the helpers of ui_flows.mjs. */
export async function r304c({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, send, page }) {
  const url = pathToFileURL(page).href;
  const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
  const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
  const open = opened(problems, 'ui_r304c open', async (hash, presenter) => {
    await closeOthers();
    await call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }, { name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }] });
    await leavePage(url + hash);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1000); await evaluate(`document.body.focus(); 1`);
    if (!presenter) return true;
    await press('p'); await presenterReady(evaluate);
    return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
  });
  const slide = () => evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
  const leftOut = () => evaluate(`document.querySelectorAll('.chapter-bar .is-off-route').length`);
  try {
    // ---- V1 the version in the hash ----
    if (!await open('#race?route=v-5min', false)) { problems.push('r304c: the page did not open'); return; }
    check(await leftOut() > 0 && await slide() === 'title', 'r304c V1: "#race?route=v-5min" does not play the version from its first slide, on ' + await slide() + ' with ' + await leftOut() + ' slides left out');
    if (await open('#cockpit?route=v-5min', false)) check(await leftOut() > 0 && await slide() === 'cockpit', 'r304c V1: a hash slide that the version has is not kept, on ' + await slide());
    if (await open('?route=v-5min#race', false)) check(await leftOut() > 0 && await slide() === 'race', 'r304c V1: ?route= in the search must keep the slide the address names, on ' + await slide());

    // ---- V2 the button and its menu ----
    if (!await open('#title', true)) { problems.push('r304c: the presenter view did not open'); return; }
    const button = `document.querySelector('.presenter-head .presenter-route-button')`;
    const shown = await evaluate(`(b => ({ there: !!b && !b.hidden && b.getClientRects().length > 0, text: b && b.textContent.trim(), haspopup: b && b.getAttribute('aria-haspopup'), expanded: b && b.getAttribute('aria-expanded'), inHead: !!b && b.getBoundingClientRect().right <= document.querySelector('.presenter-head').getBoundingClientRect().right + 1 }))(${button})`);
    check(shown.there && shown.text === 'All slides' && shown.haspopup === 'menu' && shown.expanded === 'false' && shown.inHead, 'r304c V2: the version button is missing or wrong with All slides playing ' + JSON.stringify(shown));
    const before = await evaluate(box('.presenter-head .presenter-route-button'));
    await evaluate(`${button}.click(); 1`); await sleep(300);
    const menu = await evaluate(`(p => ({ open: !!p && !p.hidden && p.getClientRects().length > 0, rows: p ? p.querySelectorAll('[role=menuitemradio]').length : 0, checked: p ? p.querySelector('[aria-checked=true]').dataset.route : null, focus: document.activeElement.dataset.route, active: document.activeElement.tagName + '.' + document.activeElement.className, expanded: ${button}.getAttribute('aria-expanded') }))(document.querySelector('.presenter-route-pop'))`);
    check(menu.open && menu.rows === 2 && menu.checked === '' && menu.focus === '' && menu.expanded === 'true', 'r304c V2: the menu does not list All slides and the version, with the keyboard on the one that plays ' + JSON.stringify(menu));
    await press('ArrowDown'); await sleep(150);
    check(await evaluate(`document.activeElement.dataset.route`) === 'v-5min', 'r304c V2: ArrowDown does not move to the version');
    await press('Escape'); await sleep(250);
    const closed = await evaluate(`({ gone: !!document.querySelector('.presenter-route-pop') && document.querySelector('.presenter-route-pop').hidden, focus: document.activeElement === ${button}, still: !!document.querySelector('.presenter-tools') })`);
    check(closed.gone && closed.focus && closed.still, 'r304c V2: Esc did not close the menu alone and give the keyboard back to the button ' + JSON.stringify(closed));

    // ---- V4 the talk is under way: Next twice, then the version on a slide it has, and on one it leaves out ----
    await evaluate(`document.body.focus(); 1`);
    await press('ArrowRight'); await sleep(700); await press('ArrowRight'); await sleep(700);
    await evaluate(`${button}.click(); 1`); await sleep(250);
    await press('ArrowDown'); await press('Enter'); await sleep(700);
    const picked = await evaluate(`({ text: ${button}.textContent.trim(), off: document.querySelectorAll('.chapter-bar .is-off-route').length, closed: document.querySelector('.presenter-route-pop').hidden, address: location.search })`);
    check(picked.text === '5 min' && picked.off > 0 && picked.closed, 'r304c V2: Enter did not play the version ' + JSON.stringify(picked));
    // V3: nothing in the top bar moves or resizes on Next, Black or Hold
    const head = await evaluate(box('.presenter-head'));
    const place = await evaluate(box('.presenter-head .presenter-route-button'));
    await press('ArrowRight'); await sleep(500); await press('b'); await sleep(500); await press('b'); await sleep(300);
    const after = [await evaluate(box('.presenter-head')), await evaluate(box('.presenter-head .presenter-route-button'))];
    check(after[0] === head && after[1] === place && before !== null, 'r304c V3: the top bar moved or resized on Next and Black ' + JSON.stringify({ head, place, after }));
    // back to All slides, onto a slide the version leaves out, then the version again
    await evaluate(`${button}.click(); 1`); await sleep(250); await press('Home'); await press('Enter'); await sleep(600);
    await evaluate(`document.body.focus(); 1`);
    await evaluate(`location.hash = '#race'; 1`); await sleep(900);
    check(await slide() === 'race', 'r304c V4: could not go to the slide that the version leaves out');
    await evaluate(`${button}.click(); 1`); await sleep(250); await press('ArrowDown'); await press('Enter'); await sleep(800);
    const stay = await evaluate(`({ slide: document.querySelector('#stage > section.scene.is-active').dataset.name, toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|') })`);
    check(stay.slide === 'race' && /not in "5 min"/.test(stay.toast) && /Go to slide 1/.test(stay.toast), 'r304c V4: switching mid-talk on a left-out slide does not stay and offer Go to slide 1 ' + JSON.stringify(stay));
    await evaluate(`[...document.querySelectorAll('.toast button')].find(b => /Go to slide 1/.test(b.textContent))?.click(); 1`); await sleep(800);
    check(await slide() === 'title', 'r304c V4: Go to slide 1 did not go to the first slide of the version, on ' + await slide());

    // ---- V5 Settings ----
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    check(await evaluate(`!document.querySelector('#quickTiles [data-quick="version"]')`), 'r304c V5: the presenter view shows a Talk version tile in Settings › Quick (it has the version button, and the page must fit a phone)');
    await evaluate(`document.querySelector('#settingsNav [data-page="files"]')?.click(); 1`); await sleep(500);
    const print = await evaluate(`(s => ({ there: !!s && s.getClientRects().length > 0, values: s ? [...s.options].map(o => o.value + ':' + o.textContent) : [] }))(document.getElementById('printVersion'))`);
    check(print.there && print.values.join() === 'this:This version,all:All slides', 'r304c V5: Settings › Sharing and print has no Version select ' + JSON.stringify(print));
  } finally { await closeOthers(); }
}
