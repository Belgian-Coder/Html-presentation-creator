// ui_flows part r316 (round 316: words and buttons that were cut off or covered): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r316 node tests/ui_flows.mjs).
//   P1 A phone's presenter view: the time bar stays clear of the stopwatch line, the g of Spotlight is whole, Pause stands in the middle of its button.
//   P2 The presenter view in a tall window (1080 x 1920): where the next click goes, the first warning with its button and every row of More are whole.
//   E1 A phone's slide list: the + after the open slide lies at the gap once the list is open, and leaves the next slide's title in view.
//   S1 Share and export: the words stand in the middle of the buttons.
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r316({ call, evaluate, waitFor, press, check, freshPage, touchScreen, startEditor, page }) {
  const url = pathToFileURL(page).href;
  const box = selector => evaluate(`(e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, wide: e.scrollWidth - e.clientWidth, high: e.scrollHeight - e.clientHeight }; })(document.querySelector('${selector}'))`);
  /** How far the words of the button stand from its middle, in px [x, y]. */
  const offMiddle = expression => evaluate(`(e => { if (!e) return null; const range = document.createRange(); range.selectNodeContents(e); const w = range.getBoundingClientRect(), r = e.getBoundingClientRect(); return [Math.abs((w.left + w.right - r.left - r.right) / 2), Math.abs((w.top + w.bottom - r.top - r.bottom) / 2)]; })(${expression})`);
  const inMiddle = off => !!off && off[0] <= 2 && off[1] <= 2;
  try {
    // ---- P1: a phone ----
    await call('Emulation.setDeviceMetricsOverride', { width: 440, height: 956, deviceScaleFactor: 1, mobile: true });
    await touchScreen(true);
    await freshPage(url + '#numbers');
    await press('p');
    check(await waitFor(`!!document.querySelector('.presenter-time-bar') && document.querySelector('.presenter-time-bar').getClientRects().length > 0`, 8000), 'r316 P1: no presenter view on a phone');
    const line = await box('.presenter-time-sub'), bar = await box('.presenter-time-bar');
    check(line && bar && bar.bottom - 17 >= line.bottom, 'r316 P1: the time bar and its tick touch the stopwatch line ' + JSON.stringify({ line, bar }));   // (the tick: 6 px from the bottom, 11 px high)
    const spot = await box('.presenter-spotlight .presenter-tool-label');
    check(spot && spot.high <= 0 && spot.wide <= 0, 'r316 P1: the word Spotlight is cut off ' + JSON.stringify(spot));
    const pause = await offMiddle(`document.querySelector('.presenter-pause')`);
    check(inMiddle(pause), 'r316 P1: Pause stands beside the middle of its button ' + JSON.stringify(pause));
    await call('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });   // (held sideways)
    const sideways = `(() => { const line = document.querySelector('.presenter-time-sub'), bar = document.querySelector('.presenter-time-bar'); return bar.getClientRects().length ? Math.round(line.getBoundingClientRect().bottom - bar.getBoundingClientRect().bottom + 17) : 0; })()`;
    check(await waitFor(`innerWidth === 844 && ${sideways} <= 0`, 2000), 'r316 P1: sideways the time bar touches the stopwatch line by ' + await evaluate(sideways) + ' px');

    // ---- E1: a phone's slide list ----
    if (await startEditor(440, 956, true)) {
      await evaluate(`document.querySelector('[data-action="touch-slides"]').click(); 1`);
      const gap = `(b => { const open = document.querySelector('.editor-slide-list > li.is-selected'), next = open && open.nextElementSibling; if (!b || b.hidden || !next) return null; const r = b.getBoundingClientRect(), o = open.getBoundingClientRect(), n = next.getBoundingClientRect(); return { left: o.left, top: r.top, bottom: r.bottom, open: o.bottom, next: n.top }; })(document.querySelector('.editor-slides > .slide-gap-add'))`;
      check(await waitFor(`(g => !!g && g.left >= 0 && g.top < g.open && g.bottom > g.open && g.bottom <= g.next + 14)(${gap})`, 4000), 'r316 E1: the + after the open slide is not at the gap, or lies over the next title ' + JSON.stringify(await evaluate(gap)));
    } else check(false, 'r316 E1: the editor did not open on a phone');
  } finally {
    await touchScreen(false);
  }

  // ---- P2: a tall window ----
  await call('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
  await freshPage(url + '#numbers');
  await press('p');
  check(await waitFor(`!!document.querySelector('.presenter-cue b')`, 8000), 'r316 P2: no presenter view in a tall window');
  const cue = await box('.presenter-cue');
  check(cue && cue.high <= 1, 'r316 P2: where the next click goes is cut off ' + JSON.stringify(cue));
  for (const [width, height] of [[700, 1920], [768, 1400], [900, 1920], [1080, 1920]]) {   // (the words, the picture and the notes under it, also in a narrow tall window)
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    const over = `(() => { const row = document.querySelector('.presenter-next-row'), notes = document.querySelector('.presenter-notes-pane').getBoundingClientRect(); return Math.round(Math.max(...[...row.querySelectorAll('.presenter-next-head, .presenter-preview-box, .presenter-preview-stage')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect().bottom)) - notes.top); })()`;
    check(await waitFor(`innerWidth === ${width} && ${over} <= 0`, 2000), 'r316 P2: the next slide lies over the notes at ' + width + 'x' + height + ' by ' + await evaluate(over) + ' px');
  }
  // two warnings in the row (drawn as presenterChecks.render does): the words get shorter, both buttons stay whole and inside the row
  for (const [width, height] of [[1080, 1920], [1024, 768]]) {
  await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await waitFor(`innerWidth === ${width}`, 2000);
  const warnings = await evaluate(`(() => { const row = document.querySelector('.presenter-setup-slot > .presenter-checks'), one = (text, button) => '<span class="check is-warn"><i></i><span class="check-text">' + text + '</span> <button>' + button + '</button></span>';
    const before = row.innerHTML, drawn = !before || /class="check-text"/.test(before); row.innerHTML = one('Only one screen, connect the projector', 'I use one screen') + one('The audience window is closed, open it again', 'Open');
    const edge = row.getBoundingClientRect().right + 1, buttons = [...row.querySelectorAll('button')].map(b => [Math.round(b.getBoundingClientRect().right - edge), b.scrollWidth - b.clientWidth, b.getBoundingClientRect().width > 20, b.getBoundingClientRect().right <= b.parentElement.getBoundingClientRect().right + 1]);
    row.innerHTML = before; return { drawn, buttons }; })()`);
  check(warnings && warnings.drawn && warnings.buttons.every(([past, cut, wide, inside]) => past <= 0 && cut <= 0 && wide && inside), 'r316 P2: a warning or its button is cut off at ' + width + 'x' + height + ' ' + JSON.stringify(warnings));
  }
  await evaluate(`document.querySelector('.presenter-more').click(); 1`);
  check(await waitFor(`!!document.querySelector('.presenter-more-panel:not([hidden])')`, 3000), 'r316 P2: More does not open');
  for (const [width, height] of [[1080, 1920], [1200, 1920]]) {
  await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await waitFor(`innerWidth === ${width}`, 2000);
  const cut = await evaluate(`(panel => [...panel.querySelectorAll('button > span, .presenter-more-heading')].filter(e => e.getClientRects().length && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > panel.getBoundingClientRect().right)).map(e => e.textContent))(document.querySelector('.presenter-more-panel'))`);
  check(!cut.length, 'r316 P2: rows of More are cut off at the side at ' + width + 'x' + height + ' ' + JSON.stringify(cut));
  }

  // ---- S1: Share and export ----
  const saved = join(tmpdir(), 'r316-saved-before.html');   // (a file saved before: it carries the time of that save)
  writeFileSync(saved, readFileSync(page, 'utf8').replace(/(<div class="deck" id="deck")/, '$1 data-saved-at="2026-01-01T00:00:00.000Z"'));
  if (await startEditor(1080, 1920, false, saved)) {
    // (round 317) New presentation › Save as a new file: the end mark of the slides stays, the old file's save stamp and title translations do not
    check(await evaluate(`document.getElementById('deck').hasAttribute('data-saved-at')`), 'r316 S1: the test file carries no time of a save');
    await evaluate(`window.showSaveFilePicker = undefined; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
      const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__file = window.__blobs[this.href]; else ac.call(this); };
      document.querySelector('.editor-menubar [data-menu-id="file"]').click(); 1`);
    await waitFor(`!!document.querySelector('.editor-menubar-menu [data-command="new"]')`, 3000);
    await evaluate(`document.querySelector('.editor-menubar-menu [data-command="new"]').click(); 1`);
    await waitFor(`!!document.querySelector('.editor-template-grid .starter-tile')`, 5000);
    await evaluate(`document.querySelector('.editor-template-grid .starter-tile').click(); 1`);
    await waitFor(`!!document.querySelector('.new-how-card.new-file')`, 5000);
    await evaluate(`document.querySelector('.new-how-card.new-file').click(); 1`);
    check(await waitFor(`!!window.__file`, 15000), 'r316 S1: Save as a new file made no file');
    const made = await evaluate(`(async () => { const text = window.__file ? await window.__file.text() : ''; return { end: text.includes('END OF THE SLIDES'), stamp: /<[^>]*id="deck"[^>]*data-saved-at/.test(text), title: (/<title[^>]*>/.exec(text) || [''])[0] }; })()`);
    check(made && made.end && !made.stamp && made.title === '<title>', 'r316 S1: the new file misses the end mark or keeps marks of the old one ' + JSON.stringify(made));
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="file"]').click(); 1`);
    await waitFor(`!!document.querySelector('.editor-menubar-menu [data-command="share-export"]')`, 3000);
    await evaluate(`document.querySelector('.editor-menubar-menu [data-command="share-export"]').click(); 1`);
    check(await waitFor(`!!document.querySelector('.share-card[data-card="audience"] .share-actions button')`, 8000), 'r316 S1: Share and export did not open');
    for (const selector of ['[data-card="audience"] .share-choices button', '[data-card="audience"] .share-choose', '[data-card="feedback"] .share-choose', '[data-card="print"] .share-choices button', '[data-card="audience"] [data-go]']) {
      const off = await offMiddle(`document.querySelector('.share-card${selector}')`);
      check(inMiddle(off), 'r316 S1: the words are not in the middle of ' + selector + ' ' + JSON.stringify(off));
    }
  } else check(false, 'r316 S1: the editor did not open');
  unlinkSync(saved);
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
}
