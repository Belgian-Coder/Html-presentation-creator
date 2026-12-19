// ui_flows part r308b (round 308, fixer B: the layouts' balance review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r308b node tests/ui_flows.mjs).
//   L1 the bullet layouts (template-bullets, template-title-bullets) carry .list-count: a large faint count of their points in the right half, behind the words, no pointer.
//   L2 the question layout carries .ask-mark: a large faint question mark right of the question, inside the slide.
//   L3 the benchmark: the series that step back at the focus click stay apart from the dark background (2.5:1 or more; the old 45 % mix gave 2.0), and the takeaway's leader and pill stay clear of the 95% under them.
//   L4 morph b: the grown main card has the accent's tint, the context card does not.
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r308b({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, page }) {
  await call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await leavePage(pathToFileURL(page).href + '?templates=1');
  if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) { problems.push('r308b: the layouts did not open'); return; }
  await sleep(1200); await evaluate(`document.body.focus(); 1`);
  const goTo = async name => { await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === ${JSON.stringify(name)}`, 8000); await sleep(2000); };
  const mark = selector => evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'), host = s && s.querySelector(${JSON.stringify(selector)}); if (!host) return null;
    const a = getComputedStyle(host, '::after'), alpha = (/rgba?\\(([^)]+)\\)|color\\(srgb ([^)]+)\\)/.exec(a.color) || [])[0] || '', parts = alpha.replace(/^[^(]+\\(|\\)$/g, '').split(/[\\s,/]+/).filter(t => /^[\\d.]+$/.test(t)).map(Number);
    const box = host.getBoundingClientRect(), stage = s.getBoundingClientRect(), size = parseFloat(a.fontSize), scale = stage.width / 1600;
    return { content: a.content, position: a.position, zIndex: a.zIndex, pointer: a.pointerEvents, size, alpha: parts.length > 3 ? parts[3] : 1, hostRight: Math.round(box.right), stageRight: Math.round(stage.right), right: parseFloat(a.right), scale }; })()`);

  // ---- L1: the bullet layouts ----
  for (const name of ['template-bullets', 'template-title-bullets']) {
    await goTo(name);
    const count = await mark('.big-list.list-count');
    check(count && /counter\(list-count\)/.test(count.content) && count.position === 'absolute' && count.zIndex === '-1' && count.pointer === 'none', 'r308b L1: ' + name + ' has no count beside its points ' + JSON.stringify(count));
    check(count && count.size >= 300 && count.alpha > .04 && count.alpha < .2, 'r308b L1: the count of ' + name + ' is not large and faint ' + JSON.stringify(count));
    check(count && count.hostRight <= count.stageRight - 150, 'r308b L1: the list of ' + name + ' runs to the slide edge (the count would sit outside its margin) ' + JSON.stringify(count));
  }

  // ---- L2: the question layout ----
  await goTo('template-question');
  const ask = await mark('.content.statement.ask-mark');
  check(ask && /"\?"/.test(ask.content) && ask.position === 'absolute' && ask.zIndex === '-1' && ask.pointer === 'none' && ask.size >= 300 && ask.alpha > .04 && ask.alpha < .2, 'r308b L2: the question layout has no faint question mark ' + JSON.stringify(ask));
  check(ask && ask.right >= 0 && ask.hostRight <= ask.stageRight - 150, 'r308b L2: the question mark leaves the slide\'s margin ' + JSON.stringify(ask));

  // ---- L3: the benchmark after its focus click ----
  await goTo('template-benchmark'); await press('ArrowRight'); await sleep(2500);
  const bench = await evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active');
    const rgb = text => { const m = /color\\(srgb ([\\d.]+) ([\\d.]+) ([\\d.]+)/.exec(text); if (m) return [m[1], m[2], m[3]].map(v => v * 255); return (/rgba?\\(([^)]+)\\)/.exec(text) || [, '0,0,0'])[1].split(/[\\s,]+/).slice(0, 3).map(Number); };
    const lum = c => { const f = v => (v /= 255) <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const bg = rgb(getComputedStyle(document.body).backgroundColor);
    const back = [...s.querySelectorAll('.chart-series:not(.is-focus) .chart-hbar')].map(bar => Math.round(ratio(rgb(getComputedStyle(bar).fill), bg) * 100) / 100);
    const g = s.querySelector('.chart-note.is-takeaway'); if (!g) return { back };
    const n = (sel, a) => parseFloat(g.querySelector(sel).getAttribute(a)), line = ['x1', 'y1', 'x2', 'y2'].map(a => n('.chart-note-line', a));
    const value = [...s.querySelectorAll('.chart-value')].find(t => t.textContent.trim() === '95%'), v = value && value.getBBox();
    const yAt = x => line[1] + (line[3] - line[1]) * (x - line[0]) / ((line[2] - line[0]) || 1e-6);
    return { back, focusing: !!s.querySelector('.chart-drawing.is-focusing'), pillBottom: n('.chart-note-pill', 'y') + n('.chart-note-pill', 'height'), value: v && [v.x, v.y, v.width, v.height], lineAtValue: v && (line[2] > v.x ? yAt(v.x) : null) }; })()`);
  check(bench && bench.focusing && bench.back.length >= 8 && bench.back.every(r => r >= 2.5), 'r308b L3: a benchmark series that steps back is too faint on the dark background (2.5:1 or more; 2.0 at the old 45 %) ' + JSON.stringify(bench));
  check(bench && bench.value && bench.value[1] - bench.pillBottom >= 12, 'r308b L3: the takeaway pill sits on the 95% under it ' + JSON.stringify(bench));
  check(bench && bench.value && (bench.lineAtValue === null || bench.lineAtValue <= bench.value[1]), 'r308b L3: the takeaway\'s leader crosses the 95% ' + JSON.stringify(bench));

  // ---- L4: morph b ----
  await goTo('template-morph-b');
  const tint = await evaluate(`(() => { const cards = [...document.querySelectorAll('#stage > section.scene.is-active .morph-demo.is-after > .card')]; return cards.map(c => getComputedStyle(c).backgroundColor + '|' + getComputedStyle(c).borderTopColor); })()`);
  check(tint && tint.length === 2 && tint[0] !== tint[1], 'r308b L4: the grown main card of morph b looks like the context card ' + JSON.stringify(tint));
  await call('Emulation.clearDeviceMetricsOverride', {});
}
