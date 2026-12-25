// Demo mode (F15 part 1a) in a file opened from disk: a fake shared picture, the presenter view, the audience and OBS windows; the same slide after; Hold; a reload; the end of the sharing.
import { pathToFileURL } from 'node:url';
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** A canvas picture in the place of the window the browser would ask for. */
const FAKE_SHARE = `(() => { const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const g = c.getContext('2d'); let n = 0;
  setInterval(() => { g.fillStyle = 'rgb(0, 128, ' + (n++ % 255) + ')'; g.fillRect(0, 0, 1920, 1080); }, 33);
  navigator.mediaDevices.getDisplayMedia = async () => (window.__demoShare = c.captureStream(30)); })()`;
const LAYER = `(() => { const l = document.querySelector('.demo-layer'); if (!l) return null; const v = l.querySelector('video'); return { shown: !l.hidden, width: v.videoWidth, slide: document.querySelector('#stage > section.scene.is-active').dataset.name }; })()`;

export async function demo15(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, send, touchScreen, viewport, press, check, leavePage } = ctx;
  await viewport(1366, 768);
  await touchScreen(false);
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, screenWidth: 1920, screenHeight: 1080, deviceScaleFactor: 1, mobile: false });   // (a computer's screen: the presenter view opens the audience window)
  await leavePage(pathToFileURL(page).href);
  if (!check(await waitFor(PAGE_STARTED, 60000), 'demo: the presentation did not start')) return;
  await evaluate(FAKE_SHARE);
  const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
  const sessions = new Map();
  /** Runs `expression` in the window whose address matches `address` (a window the presenter opened). */
  const there = async (address, expression) => {
    const target = (await send('Target.getTargets')).result.targetInfos.find(t => t.type === 'page' && !known.has(t.targetId) && address.test(t.url));
    if (!target) return null;
    if (!sessions.has(target.targetId)) sessions.set(target.targetId, (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).result.sessionId);
    return (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessions.get(target.targetId))).result?.result?.value;
  };
  const until = async (read, fits, ms = 15000) => { const end = Date.now() + ms; let value; do { value = await read(); if (fits(value)) return value; await sleep(200, true); } while (Date.now() < end); return value; };   // (fixed: a poll of another window)
  const audience = () => there(/\?audience/, LAYER);
  const slide = () => evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name + ' ' + document.querySelectorAll('#stage .is-active .is-revealed').length`);
  try {
    await press('o');
    check(await waitFor(`!document.querySelector('.demo-layer') && /Demo/.test(document.querySelector('.toast')?.textContent || '')`, 5000), 'demo: O with nothing chosen says nothing');
    await press('p');
    if (!check(await until(audience, v => v === null || !!v, 1) === null && await waitFor(`!!document.querySelector('.presenter-demo-choose')`, 15000), 'demo: the presenter view has no Demo: choose screen')) return;
    await until(() => there(/\?audience/, PAGE_STARTED), Boolean);
    await press('ArrowRight');
    await evaluate(`document.querySelector('.presenter-demo-choose').click()`);
    check(await waitFor(`!!document.querySelector('.presenter-demo-row:not([hidden]) video')`, 5000), 'demo: no Demo row after a window was chosen');
    const at = await slide();
    for (let round = 1; round <= 3; round++) {
      await press('o');
      const on = await until(audience, v => v && v.shown && v.width === 1920);
      check(on && on.shown && on.width === 1920, 'demo ' + round + ': the audience window does not show the shared picture at 1920 wide ' + JSON.stringify(on));
      await press('ArrowRight'); await press('PageDown');
      check(await slide() === at, 'demo ' + round + ': Next moved the slide behind the demo');
      await press('o');
      const off = await until(audience, v => v && !v.shown);
      check(off && !off.shown && await slide() === at, 'demo ' + round + ': the slide did not come back ' + JSON.stringify(off));
    }
    await press('o');
    await until(audience, v => v && v.shown);
    await press('b'); await press('b');
    await press('h'); await press('h');
    const held = await until(audience, v => v && v.shown && v.width === 1920);
    check(held && held.shown && held.width === 1920, 'demo: the picture did not come back after Black and Hold ' + JSON.stringify(held));
    await there(/\?audience/, 'location.reload()');
    const again = await until(audience, v => v && v.shown && v.width === 1920, 30000);
    check(again && again.shown && again.width === 1920, 'demo: a reloaded audience window did not get the picture again ' + JSON.stringify(again));
    // the look of the demo: a title typed without running a key, a still picture that stays after a reload, a zoom
    const LOOK = `(() => { const l = document.querySelector('.demo-layer'); if (!l || l.hidden) return null; const v = l.querySelector('video'), c = l.querySelector('canvas');
      return { stopped: v.paused, paused: l.classList.contains('is-paused'), still: c.width ? c.getContext('2d').getImageData(10, 10, 1, 1).data[2] : -1, video: getComputedStyle(v).display, title: l.querySelector('.demo-title').textContent, width: (l.classList.contains('is-paused') ? c : v).style.width }; })()`;
    const look = fits => until(() => there(/\?audience/, LOOK), v => v && fits(v), 30000);
    await evaluate(`(f => f.focus())(document.querySelector('.presenter-demo-title'))`);
    for (const key of ['b', 'o', 'k', 'z']) await press(key);
    await evaluate(`(f => { f.value = 'bock'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.presenter-demo-title'))`);
    const titled = await look(v => v.title === 'bock' && !v.paused && !v.width);
    check(titled && titled.title === 'bock' && !titled.paused && !titled.width, 'demo: typing in the title field ran a key or showed no title ' + JSON.stringify(titled));
    await evaluate(`document.activeElement.blur()`);
    await press('k');
    const paused = await look(v => v.paused);
    check(paused && paused.paused && paused.video === 'none' && paused.still >= 0, 'demo: K did not freeze the picture ' + JSON.stringify(paused));
    await there(/\?audience/, 'location.reload()');
    const kept = await look(v => v.paused);
    check(kept && paused && kept.paused && kept.still === paused.still, 'demo: a window that reloaded during a pause does not show the same still picture ' + JSON.stringify([paused, kept]));
    await press('z');
    const zoomed = await look(v => v.width === '200%');
    check(zoomed && zoomed.width === '200%', 'demo: Z did not zoom the picture ' + JSON.stringify(zoomed));
    await press('z'); await press('k');
    const resumed = await look(v => !v.paused && !v.width);
    check(resumed && !resumed.paused && !resumed.width, 'demo: the live picture did not come back ' + JSON.stringify(resumed));
    // a pause during a Hold: the still picture does not reach a held window, so its video holds its frame and the live app does not show when the Hold ends
    await press('h'); await press('k');
    await look(v => v.stopped);
    await press('h');
    const frozen = await look(v => v.paused);
    check(frozen && frozen.stopped && frozen.paused && frozen.video === 'none', 'demo: a pause during a Hold left the live picture running ' + JSON.stringify(frozen));
    await press('k');
    check(await look(v => !v.paused && !v.stopped), 'demo: the live picture did not come back after that pause');
    await evaluate(`(t => { t.stop(); t.dispatchEvent(new Event('ended')); })(window.__demoShare.getVideoTracks()[0])`);
    const ended = await until(audience, v => v && !v.shown);
    check(ended && !ended.shown && await evaluate(`document.querySelector('.presenter-demo-row').hidden`), 'demo: the end of the sharing left the demo up ' + JSON.stringify(ended));
    await press('ArrowRight');
    check(await waitFor(`(document.querySelector('#stage > section.scene.is-active').dataset.name + ' ' + document.querySelectorAll('#stage .is-active .is-revealed').length) !== ${JSON.stringify(at)}`, 5000), 'demo: Next did not work again after the demo');
    // a "Demo:" cue starts it, also from a clicker on the audience window; O ends it for good on that click
    await evaluate(`document.querySelector('.presenter-demo-choose').click()`);
    await waitFor(`!!document.querySelector('.presenter-demo-row:not([hidden]) video')`, 5000);
    const next = await evaluate(`(s => { const n = s.nextElementSibling; n.setAttribute('data-cues', 'Demo: the terminal'); return n.dataset.name; })(document.querySelector('#stage > section.scene.is-active'))`);
    let cued = null;
    for (let presses = 0; presses < 12 && !(cued && cued.shown); presses++) {
      await there(/\?audience/, `document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))`);
      cued = await until(audience, v => v && v.shown, 1500);
    }
    check(cued && cued.shown && cued.slide === next, 'demo: the Demo cue did not start the demo from the audience window ' + JSON.stringify([next, cued]));
    await press('o');
    await until(audience, v => v && !v.shown);
    await sleep(1000, true);   // (fixed: nothing may start it again)
    const stayed = await audience();
    check(stayed && !stayed.shown, 'demo: the demo of a cue came back on the same click ' + JSON.stringify(stayed));
    // the Live screen of a slide takes the same way: the whole picture in the audience window of a file from disk
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    await leavePage(pathToFileURL(page).href + '?templates=1');
    await waitFor(PAGE_STARTED, 60000);
    const name = await evaluate(`document.querySelector('.fx-livescreen').closest('section.scene').dataset.name`);
    await leavePage(pathToFileURL(page).href + '?templates=1&live=1#' + name);
    await waitFor(PAGE_STARTED, 60000);
    await evaluate(FAKE_SHARE);
    await press('p');
    await until(() => there(/\?.*audience/, PAGE_STARTED), Boolean);
    await waitFor(`!!document.querySelector('.presenter-live-row:not([hidden]) .presenter-live-share')`, 15000);
    await evaluate(`document.querySelector('.presenter-live-share').click()`);
    const live = await until(() => there(/\?.*audience/, `(v => v ? v.videoWidth : null)(document.querySelector('.scene.is-active .fx-ls-video'))`), v => v === 1920);
    check(live === 1920, 'demo: the Live screen of a slide is not at full size in the audience window ' + JSON.stringify(live));
    // part 1b: a camera placed on a slide stays on top of the demo, and the side-by-side window shows one demo over both panes
    const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
    await closeOthers();
    await leavePage(pathToFileURL(page).href + '?templates=1');
    await waitFor(PAGE_STARTED, 60000);
    const camera = await evaluate(`document.querySelector('.fx-webcam').closest('section.scene').dataset.name`);
    await leavePage(pathToFileURL(page).href + '?templates=1&cam=1#' + camera);
    await waitFor(PAGE_STARTED, 60000);
    await evaluate(FAKE_SHARE);
    await press('p');
    await until(() => there(/\?.*audience/, PAGE_STARTED), Boolean);
    const CAMERA_ON = `(() => { const el = document.querySelector('.scene.is-active .fx-webcam'); if (el.classList.contains('is-on')) return Date.now() - (window.__onSince ||= Date.now()) > 2000;   // (a window that still settles loses the camera again: on for 2 s counts)
      window.__onSince = 0;
      if (!window.__cam) { const c = document.createElement('canvas'); c.width = c.height = 480; const g = c.getContext('2d'); setInterval(() => g.fillRect(0, 0, 480, 480), 100); window.__cam = c; }
      navigator.mediaDevices.getUserMedia = async () => window.__cam.captureStream(10); el.querySelector('.fx-webcam-ask').click(); return false; })()`;
    check(await until(() => there(/\?.*audience/, CAMERA_ON), v => v === true), 'demo: the camera on the slide did not turn on');   // (pressed again until the window has settled on its slide)
    await waitFor(`!!document.querySelector('.presenter-demo-choose')`, 15000);
    await evaluate(`document.querySelector('.presenter-demo-choose').click()`);
    await waitFor(`!!document.querySelector('.presenter-demo-row:not([hidden]) video')`, 5000);
    await press('o');
    const CAM = `(() => { const copy = document.querySelector('.demo-layer:not([hidden]) .demo-cam'); if (!copy) return null; const a = copy.getBoundingClientRect(), b = document.querySelector('.scene.is-active .fx-webcam').getBoundingClientRect();
      return { off: Math.round(Math.abs(a.left - b.left) + Math.abs(a.top - b.top) + Math.abs(a.width - b.width)), video: copy.querySelector('video').videoWidth }; })()`;
    const cam = await until(() => there(/\?.*audience/, CAM), v => v && v.video > 0 && v.off <= 3);
    check(cam && cam.video > 0 && cam.off <= 3, 'demo: the camera placed on the slide is not at its place over the demo ' + JSON.stringify(cam));
    await closeOthers();
    await leavePage(pathToFileURL(page).href);   // (the example talk has other languages)
    await waitFor(PAGE_STARTED, 60000);
    await evaluate(FAKE_SHARE);
    await press('p');
    await waitFor(`!!document.querySelector('.presenter-connect')`, 15000);
    await evaluate(`document.querySelector('.presenter-connect').click()`);
    await evaluate(`document.querySelector('[data-connect="second"] button').click()`);
    await call('Runtime.evaluate', { userGesture: true, expression: `(d => { d.querySelector('input[name="secondLayout"][value="split"]').click(); d.querySelector('.second-open').click(); })(document.querySelector('.second-window:not(.connect-hub)'))` });   // (a window opens only from a person's click)
    await until(() => there(/view=split/, PAGE_STARTED), Boolean);
    await evaluate(`document.querySelector('.presenter-demo-choose').click()`);
    await waitFor(`!!document.querySelector('.presenter-demo-row:not([hidden]) video')`, 5000);
    await evaluate(`document.querySelector('.presenter-demo-toggle').click()`);
    const SPLIT = `(() => { const l = document.querySelector('.deck > .demo-layer'); if (!l || l.hidden) return null; const panes = document.querySelector('.split-panes').getBoundingClientRect(), box = l.getBoundingClientRect();
      return { width: l.querySelector(':scope > video').videoWidth, covers: box.width >= panes.width && box.height >= panes.height }; })()`;
    const both = await until(() => there(/view=split/, SPLIT), v => v && v.width === 1920, 30000);   // (a connection that fails is asked again: seen over 15 s on a Mac; frames show meanwhile)
    check(both && both.width === 1920 && both.covers, 'demo: the side-by-side window does not show one demo over both panes ' + JSON.stringify(both));
  } finally {
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    await call('Emulation.clearDeviceMetricsOverride');
    await viewport(1366, 768);
  }
}
