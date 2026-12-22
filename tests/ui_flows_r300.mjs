// ui_flows part r300 (round 300): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r300 node tests/ui_flows.mjs).
//   A font that never loads (its request stays open on a local test server) holds the first slide unseen at most CONFIG.fontWaitMs (1.5 s),
//   then the slide shows with the fallback font and Next works at once; a font that comes late (3 s, while another never comes) fits the cover title again,
//   to the size a page whose font came at once has; a copy opened for printing (#print-pdf) still prints, CONFIG.printFontWaitMs (5 s) at most after it started.
import { opened } from './helpers.mjs';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CAP_MS = 1500, SLACK_MS = 500, LATE_MS = 3000, PRINT_MS = 5000 + 600 + 2000;   // (CAP_MS: CONFIG.fontWaitMs; SLACK_MS: the timer, a layout and a paint; PRINT_MS: CONFIG.printFontWaitMs, CONFIG.printWaitMs and the print pages)
const LONG_TITLE = 'Wonderful wide words make measured headlines';

/** The part, with the helpers of ui_flows.mjs. */
export async function r300({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page, folder }) {
  const html = readFileSync(page, 'utf8');
  const face = /@font-face \{ font-family: 'Big Shoulders Display';[^}]*?url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)/.exec(html);
  if (!face) { problems.push('r300: no Big Shoulders Display face in the page to serve'); return; }
  const bytes = Buffer.from(face[1], 'base64'), held = [];
  const server = createServer((request, response) => {   // (/never: the request stays open; /late: the font after LATE_MS; /now: at once)
    if (request.url.startsWith('/never')) { held.push(response); return; }
    const send = () => { response.writeHead(200, { 'Content-Type': 'font/woff2', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }); response.end(bytes); };
    if (request.url.startsWith('/late')) setTimeout(send, LATE_MS); else send();
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const base = 'http://127.0.0.1:' + server.address().port;
  /** A copy of the deck whose display font is "TestFont" from the server's `path` and whose body font never loads (so fonts.ready never answers), both font-display: block as the deck's own, with a long cover title. */
  const deckWith = (path, printCopy) => {
    const stamp = Date.now();
    const css = `@font-face { font-family: "TestFont"; src: url(${base}/${path}.woff2?${stamp}) format("woff2"); font-display: block; }
@font-face { font-family: "NeverFont"; src: url(${base}/never-body.woff2?${stamp}) format("woff2"); font-display: block; }
:root, html[data-theme] { --font-display: "TestFont", "Segoe UI", sans-serif !important; --font-body: "NeverFont", "Segoe UI", sans-serif !important; }`;
    let text = html.replace('<style id="deckCustomCss">', '<style id="deckCustomCss">' + css).replace('>Your whole talk in one file</h1>', '>' + LONG_TITLE + '</h1>');
    if (printCopy) text = text.replace('<div class="deck" id="deck"', '<div class="deck" id="deck" data-preview-copy="r300"');
    const file = join(folder, 'r300-' + path + '.html');
    writeFileSync(file, text);
    return pathToFileURL(file).href;
  };
  const WATCH = `window.__r300 = { set: 0, gone: 0 };
    new MutationObserver(() => { const on = !!document.documentElement && document.documentElement.getAttribute('data-fonts') === 'loading', w = window.__r300;
      if (on && !w.set) w.set = performance.now(); if (!on && w.set && !w.gone) w.gone = performance.now(); }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-fonts'] });`;
  const TITLE = `(t => t ? { size: parseFloat(getComputedStyle(t).fontSize), fits: t.scrollWidth <= t.clientWidth + 1, font: getComputedStyle(t).fontFamily } : null)(document.querySelector('#stage > section.scene.is-active .hero h1'))`;
  const FACE = `[...document.fonts].filter(f => f.family.replace(/["']/g, '') === 'TestFont').map(f => f.status).join()`;
  const open = opened(problems, 'r300 open', async (path, hash = '#title') => {
    await leavePage('about:blank'); await sleep(200);
    const added = await call('Page.addScriptToEvaluateOnNewDocument', { source: WATCH + (hash === '#print-pdf' ? ` window.print = () => { window.__r300.printed = performance.now(); };` : '') });
    await call('Page.navigate', { url: deckWith(path, hash === '#print-pdf') + hash });
    const started = await waitFor(`document.readyState !== 'loading' && !!document.querySelector('#stage > section.scene.is-active') && !!window.__r300 && !!window.__r300.gone`, 20000);
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added.result.identifier });
    return started;
  });
  try {
    await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });

    // ---- A font that never loads: shown within the cap, Next at once, the title fitted with the fallback ----
    if (!await open('never')) problems.push('r300 never: the first slide was still held unseen after 20 s (' + JSON.stringify(await evaluate(`[window.__r300, document.documentElement.getAttribute('data-fonts'), document.fonts.status]`).catch(() => null)) + ')');
    else {
      const watch = await evaluate(`window.__r300`);
      check(watch.gone - watch.set <= CAP_MS + SLACK_MS, 'r300 never: the first slide waited ' + Math.round(watch.gone - watch.set) + ' ms for a font that never loads (cap ' + CAP_MS + ' ms)');
      check(await evaluate(`getComputedStyle(document.querySelector('#stage > section.scene.is-active')).visibility === 'visible' && getComputedStyle(document.querySelector('.controls')).visibility === 'visible'`), 'r300 never: the slide or the controls bar is not visible after the cap');
      check(await evaluate(FACE) === 'loading', 'r300 never: the test font is not left loading (' + await evaluate(FACE) + ')');
      const title = await evaluate(TITLE);
      check(title && title.fits, 'r300 never: the cover title does not fit with the fallback font ' + JSON.stringify(title));
      await evaluate(`document.body.focus(); 1`);
      await press('ArrowRight');
      check(await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name !== 'title'`, 1000), 'r300 never: Next did not go on within 1 s');
      await press('ArrowLeft');
      check(await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === 'title'`, 1000), 'r300 never: Back did not come back within 1 s');
    }

    // ---- The size a page whose font came at once gives the cover title ----
    let wanted = null;
    if (await open('now')) {
      await sleep(600);
      wanted = await evaluate(TITLE);
      check(await evaluate(FACE) === 'loaded', 'r300 now: the test font did not load (' + await evaluate(FACE) + ')');
    } else problems.push('r300 now: the page did not start');

    // ---- A font that comes after 3 s: shown within the cap with the fallback, then fitted again to the font ----
    if (!await open('late')) problems.push('r300 late: the first slide was still held unseen after 20 s');
    else {
      const watch = await evaluate(`window.__r300`);
      check(watch.gone - watch.set <= CAP_MS + SLACK_MS, 'r300 late: the first slide waited ' + Math.round(watch.gone - watch.set) + ' ms for a late font (cap ' + CAP_MS + ' ms)');
      const before = await evaluate(TITLE);
      const came = await waitFor(`${FACE} === 'loaded'`, LATE_MS + 5000);
      check(came, 'r300 late: the late font never loaded');
      await sleep(600);
      const after = await evaluate(TITLE);
      check(wanted && before && wanted.size !== before.size, 'r300 late: the fallback and the test font give the long title the same size: the test proves nothing ' + JSON.stringify({ before, wanted }));
      check(wanted && after && Math.abs(after.size - wanted.size) <= 1 && after.fits, 'r300 late: the cover title was not fitted again when the late font came ' + JSON.stringify({ before, after, wanted }));
    }

    // ---- A copy opened for printing with a font that never loads: it prints with the fallback font ----
    if (!await open('never', '#print-pdf')) problems.push('r300 print: the print copy was still held unseen after 20 s ' + JSON.stringify(await evaluate(`[window.__r300, document.readyState, !!document.querySelector('#stage > section.scene.is-active'), document.documentElement.getAttribute('data-fonts'), location.hash]`).catch(error => String(error))));
    else {
      const printed = await waitFor(`!!window.__r300.printed`, PRINT_MS);
      check(printed, 'r300 print: the copy opened for printing never printed while a font never loads (waited ' + PRINT_MS + ' ms)');
      if (printed) await evaluate(`dispatchEvent(new Event('afterprint')); 1`);
    }
  } finally {
    held.forEach(response => response.destroy());
    const closed = new Promise(done => server.close(done));
    server.closeAllConnections();
    await closed;
    await leavePage('about:blank');
  }
}
