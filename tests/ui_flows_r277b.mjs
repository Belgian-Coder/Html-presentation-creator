// ui_flows part r277b (round 277, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r277b node tests/ui_flows.mjs).
//   A1 the print pages fit their box headings like the screen (en, nl, fr: no word runs out of its box); A2 the print copy of the slider slide has the knob at its value (the markup says so too);
//   A3 French text uses no U+2011 (it falls back to another font in a PDF); A4 a link stays a link in a print copy.
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r277b({ call, evaluate, waitFor, sleep, check, problems, leavePage, page }) {
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  for (const lang of ['en', 'nl', 'fr']) {
    await leavePage(pathToFileURL(page).href + '?lang=' + lang);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 60000)) { problems.push('r277b: the page did not load'); return; }
    await sleep(1200);
    await evaluate(`window.print = () => { window.__printed = 1; }; 1`);
    await evaluate(`(() => { document.getElementById('btnPrint').click(); return 1; })()`);
    await waitFor(`document.querySelectorAll('.print-page').length > 3`, 15000);
    await sleep(500);
    // the box headings and texts of the print pages, shown as in print: none may be wider than its box once the words may not break
    const bad = await evaluate(`(() => {
      const pages = document.querySelector('.print-pages'), old = pages.style.cssText;
      pages.style.cssText = 'display:block;position:fixed;left:-99999px;top:0;visibility:hidden';
      const heads = [...pages.querySelectorAll(':is(.card, .agenda-item, .process-steps > li, .roadmap > li, .fx-cube-face) > b, .card > span, .agenda-item > small')];
      const out = [];
      heads.forEach(head => { head.classList.add('is-word-measure'); if (head.clientWidth && head.scrollWidth > head.clientWidth + 1 && !head.style.getPropertyValue('--word-fit')) out.push(head.textContent.trim().slice(0, 30)); head.classList.remove('is-word-measure'); });
      const slider = pages.querySelector('.fx-what-if input[type=range]'), knob = slider ? [slider.getAttribute('value'), slider.max, slider.value] : null;
      const links = pages.querySelectorAll('a[href]').length, mainLinks = document.querySelectorAll('#stage a[href]').length;
      pages.style.cssText = old;
      return { n: heads.length, out, knob, links, mainLinks, shown: getComputedStyle(pages).display };
    })()`);
    check(bad.n > 5, 'r277b: ' + lang + ': the print pages have box headings to measure (' + bad.n + ')');
    check(!bad.out.length, 'r277b: A1 ' + lang + ': a print page heading runs out of its box without a fit: ' + JSON.stringify(bad.out));
    check(bad.knob && bad.knob[0] === bad.knob[1] && bad.knob[2] === bad.knob[1], 'r277b: A2 ' + lang + ': the slider knob in the print copy is not at its end: ' + JSON.stringify(bad.knob));
    check(bad.links === bad.mainLinks, 'r277b: A4 ' + lang + ': print copies hold ' + bad.links + ' links, the slides ' + bad.mainLinks);
    await evaluate(`document.querySelectorAll('.print-pages, .print-page-size').forEach(e => e.remove()); document.documentElement.classList.remove('is-printing'); 1`);
  }
  const fr = await evaluate(`[...document.querySelectorAll('#stage [data-tr-fr]')].filter(e => e.getAttribute('data-tr-fr').includes('\\u2011')).length`);
  check(fr === 0, 'r277b: A3 ' + fr + ' French texts use U+2011');
}
