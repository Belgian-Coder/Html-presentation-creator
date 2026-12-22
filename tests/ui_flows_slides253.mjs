// ui_flows part slides253 (round 253, slides, effects, motion): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=slides253 node tests/ui_flows.mjs).
//   The chapter morph on a copy of the sample deck with a second "share" slide (the same chapter, eyebrow and heading, other card words): Next glides the eyebrow,
//   the heading and the five cards (no rise-in), the slide settles sooner and its heading lands where it does without the glide (1 px); off in Settings, with
//   data-morph="off", with Back, with reduced motion; agenda → chapter-1 keeps its card opening and what-if → race (another chapter) gets no glide.
//   S5 the entrance of a slide is about 1.2 s (the highlight's shine), the cockpit's frame by 1.9 s; S2 the Studio title tagline on one line (en, fr);
//   S4 the quiz badge 1.5rem; S7 the odometer's "+" at the digits' cap height; S6 the zoom spot "Growth" frames all eight bars, its caption below;
//   S8 the benchmark takeaway just above the end of its bar; S1 the phone words of a Dutch slide carry no English device line, chart table header or story line.
import { opened } from './helpers.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The sample deck with "share-two" after "share": the same chapter, eyebrow and heading, other words in its cards. Null when "share" is not there. */
function fixtureOf(page, folder) {
  const html = readFileSync(page, 'utf8'), start = html.indexOf('<section class="scene" data-name="share"');
  if (start < 0) return null;
  const end = html.indexOf('</section>', start) + '</section>'.length;
  const copy = html.slice(start, end).replace('data-name="share"', 'data-name="share-two"').replace(/<b([^>]*)>([^<]*)<\/b>/g, (whole, attrs, text) => '<b' + attrs + '>' + text + ' (2)</b>');
  const file = join(folder, 'chapter253.html');
  writeFileSync(file, html.slice(0, end) + '\n' + copy + html.slice(end));
  return file;
}

/** The part (round 253, slides), with the helpers of ui_flows.mjs. */
export async function slides253({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, folder, page }) {
  const media = reduced => call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  const openAt = opened(problems, 'ui_slides253 openAt', async (url, width = 1600, height = 900, { reduced = false } = {}) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await touchScreen(false);
    await media(reduced);
    await leavePage(url);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    return true;
  });
  const goTo = async name => { await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === ${JSON.stringify(name)}`, 8000); await sleep(2200); };
  /** Next (or Back), then what came: the slide, the stage's transition, its glided parts, when its last entrance ends (ms after the key; the endless loops left out) and, after it settled, its heading's place. */
  const step = async (key = 'ArrowRight') => {
    const from = await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
    for (let press_ = 0; press_ < 12; press_++) {   // (a slide's click steps first: the key that changes the slide is the one measured)
      await evaluate(`window.__t253 = performance.now(); 1`);
      await press(key);
      if (await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`) !== from) break;
      await sleep(400);
    }
    const came = await evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'); let end = 0, rise = 0;
      s.getAnimations({ subtree: true }).forEach(a => { const t = a.effect.getComputedTiming(); if (t.endTime === Infinity || a.startTime === null) return; const e = a.startTime + t.endTime - window.__t253; end = Math.max(end, e); if (a.animationName === 'rise-in') rise = Math.max(rise, e); });
      return { name: s.dataset.name, transition: document.getElementById('stage').dataset.transition, morphed: s.querySelectorAll('.is-morphed').length, glided: s.classList.contains('is-glided'), end: Math.round(end), rise: Math.round(rise) }; })()`);
    await sleep(2200);
    const h2 = await evaluate(`(e => e ? [e.getBoundingClientRect().x, e.getBoundingClientRect().y] : null)(document.querySelector('#stage > section.scene.is-active h2'))`);
    return { ...came, h2 };
  };

  // 1. the chapter morph: share → share-two glides seven parts, settles sooner, its heading lands where it does without the glide
  const fixture = fixtureOf(page, folder);
  if (!fixture) { problems.push('slides253: the sample deck has no "share" slide to copy'); return; }
  const url = pathToFileURL(fixture).href;
  if (!await openAt(url)) { problems.push('slides253: the copy of the deck did not start'); return; }
  await goTo('share');
  const on = await step();
  check(on.name === 'share-two' && on.transition === 'morph' && on.glided && on.morphed >= 7, 'slides253: Next within the chapter does not glide the eyebrow, heading and cards ' + JSON.stringify(on));
  check(on.rise <= 1100, 'slides253: after the chapter glide the rest of the slide rises in later than 1.1 s ' + JSON.stringify(on));
  const back = await step('ArrowLeft');
  check(back.name === 'share' && !back.glided && back.morphed <= 2, 'slides253: Back glided the chapter\'s cards (only Next does) ' + JSON.stringify(back));
  await evaluate(`localStorage.setItem('presentation-deck.glideParts', 'false'); 1`);
  const off = await step();
  check(off.name === 'share-two' && !off.glided && off.morphed <= 2, 'slides253: with Glide shared parts off the cards still glide ' + JSON.stringify(off));
  check(on.h2 && off.h2 && Math.abs(on.h2[0] - off.h2[0]) <= 1 && Math.abs(on.h2[1] - off.h2[1]) <= 1, 'slides253: the glided heading does not land where it stands without the glide ' + JSON.stringify({ on: on.h2, off: off.h2 }));
  check(on.rise < off.rise, 'slides253: the chapter glide does not settle the slide sooner ' + JSON.stringify({ on: on.rise, off: off.rise }));
  await evaluate(`localStorage.removeItem('presentation-deck.glideParts'); document.querySelector('section.scene[data-name="share-two"]').setAttribute('data-morph', 'off'); 1`);
  await step('ArrowLeft');
  const optOut = await step();
  check(!optOut.glided, 'slides253: data-morph="off" on the slide does not stop the chapter glide ' + JSON.stringify(optOut));
  // the switch in Settings › Calm motion: on by default, its words
  const box = await evaluate(`(b => b && { checked: b.checked, disabled: b.disabled, label: b.closest('label').textContent.trim() })(document.getElementById('glideParts'))`);
  check(box && box.checked && !box.disabled && /^Glide shared parts between slides/.test(box.label), 'slides253: Settings has no Glide shared parts switch, on by default ' + JSON.stringify(box));

  // 2. agenda → chapter-1 keeps the card opening; what-if → race (another chapter) gets no chapter glide; S5 the entrance and the cockpit's frame
  if (await openAt(pathToFileURL(page).href + '#agenda')) {
    await goTo('agenda');
    const opening = await step();
    check(opening.name === 'chapter-1' && opening.transition === 'none' && !opening.glided, 'slides253: agenda → chapter-1 lost its card opening ' + JSON.stringify(opening));
    await goTo('what-if');
    const race = await step();
    check(race.name === 'race' && !race.glided, 'slides253: what-if → race glides across chapters ' + JSON.stringify(race));
    await goTo('every-screen');
    const process = await step();
    check(process.name === 'process' && process.end <= 1300, 'S5: the process slide still settles after 1.3 s ' + JSON.stringify(process));
    await goTo('chapter-2');
    await step();
    const frame = await evaluate(`(f => { const c = getComputedStyle(f); return parseFloat(c.animationDelay) + parseFloat(c.animationDuration); })(document.querySelector('#stage > section.scene.is-active .context-frame'))`);
    check(frame <= 1.9, 'S5: the cockpit\'s frame wipes in after 1.9 s: ' + frame);
  }
  // with reduced motion: no glide at all
  if (await openAt(url + '#share', 1600, 900, { reduced: true })) {
    await goTo('share');
    const calm = await step();
    check(calm.name === 'share-two' && !calm.glided && !calm.morphed, 'slides253: with reduced motion the chapter still glides ' + JSON.stringify(calm));
    const box2 = await evaluate(`(b => b && { checked: b.checked, disabled: b.disabled })(document.getElementById('glideParts'))`);
    check(box2 && !box2.checked && box2.disabled, 'slides253: with reduced motion the Glide switch does not show off and locked ' + JSON.stringify(box2));
  }
  await media(false);

  // 3. S2: the Studio theme's title tagline on one line at 1920x1080, in English and French
  for (const lang of ['', '?lang=fr']) {
    if (!await openAt(pathToFileURL(page).href + lang, 1920, 1080)) continue;
    await evaluate(`localStorage.setItem('presentation-deck.theme', '"Studio"'); 1`);
    await call('Page.reload', {}); await waitFor(`document.documentElement.dataset.theme === 'Studio' && !!document.querySelector('#stage > section.scene.is-active')`, 30000); await sleep(1500);
    const line = await evaluate(`(t => ({ high: t.offsetHeight, size: parseFloat(getComputedStyle(t).fontSize), lh: parseFloat(getComputedStyle(t).lineHeight), wide: t.scrollWidth <= t.clientWidth + 1 }))(document.querySelector('section.scene[data-name="title"] .tagline'))`);
    check(line.high < line.lh * 1.5 && line.wide, 'S2: the Studio title tagline breaks over two lines (' + (lang || 'en') + ') ' + JSON.stringify(line));
  }

  // 4. the layouts: S4 the quiz badge, S7 the odometer's sign, S6 the zoom spot, S8 the benchmark takeaway
  if (await openAt(pathToFileURL(page).href + '?templates=1', 1600, 900)) {
    await goTo('quiz');
    check(await evaluate(`getComputedStyle(document.querySelector('section.scene[data-name="quiz"] .quiz-correct')).fontSize`) === '24px', 'S4: the quiz badge is not 1.5rem (24 px)');
    await goTo('template-odometer'); await press('ArrowRight'); await sleep(3500, true);
    const sign = await evaluate(`(() => { const roll = document.querySelector('#stage > section.scene.is-active .fx-od-roll'), sign = roll && roll.querySelector('.fx-od-sign'), col = roll && roll.querySelector('.fx-od-col'); if (!sign || !col) return null;
      const c = document.createElement('canvas').getContext('2d'), metric = (e, ch) => { const s = getComputedStyle(e); c.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily; return c.measureText(ch); };
      const line = (e, lh) => { const m = metric(e, '0'), r = e.getBoundingClientRect(), top = r.top + parseFloat(getComputedStyle(e).paddingTop); return top + (lh - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent; };
      const base = line(col, parseFloat(getComputedStyle(col).lineHeight)), signBase = line(sign, parseFloat(getComputedStyle(sign).lineHeight));
      return { digitCapTop: Math.round(base - metric(col, '0').actualBoundingBoxAscent), signCapTop: Math.round(signBase - metric(sign, '0').actualBoundingBoxAscent), digitBase: Math.round(base), signBase: Math.round(signBase) }; })()`);
    check(sign && Math.abs(sign.digitCapTop - sign.signCapTop) <= 8 && sign.signBase < sign.digitBase - 40, 'S7: the odometer\'s "+" is not at the digits\' cap height ' + JSON.stringify(sign));
    await goTo('template-zoom-detail'); await press('ArrowRight'); await sleep(1500); await press('ArrowRight'); await sleep(2500);
    const zoom = await evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'), spot = s.querySelectorAll('.zd-spot')[1], r = spot.getBoundingClientRect(), bars = [...s.querySelectorAll('.zd-chart i')].map(b => b.getBoundingClientRect()), cap = spot.querySelector('.zd-caption').getBoundingClientRect();
      return { framed: bars.every(b => b.left >= r.left - 1 && b.right <= r.right + 1), below: cap.top >= r.bottom - 1, inStage: cap.bottom <= document.getElementById('stage').getBoundingClientRect().bottom + 1 }; })()`);
    check(zoom.framed && zoom.below && zoom.inStage, 'S6: the zoom spot "Growth over eight weeks" does not frame all bars with its caption below ' + JSON.stringify(zoom));
    await goTo('template-benchmark'); await press('ArrowRight'); await sleep(2500);
    const pin = await evaluate(`(() => { const g = document.querySelector('#stage > section.scene.is-active .chart-note.is-takeaway'); if (!g) return null; const n = (sel, a) => parseFloat(g.querySelector(sel).getAttribute(a));
      return { dotX: n('.chart-note-dot', 'cx'), dotY: n('.chart-note-dot', 'cy'), pillX: n('.chart-note-pill', 'x'), pillBottom: n('.chart-note-pill', 'y') + n('.chart-note-pill', 'height') }; })()`);
    check(pin && Math.abs(pin.dotY - pin.pillBottom - 30) <= 1 && pin.pillX >= pin.dotX, 'S8: the benchmark takeaway is not pinned just above the end of its bar ' + JSON.stringify(pin));
  }

  // 5. S1: the phone words of a Dutch slide: no English device line after the slide's own description, the chart's header in Dutch, no English story line
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844 });
  await touchScreen(true);
  await leavePage(pathToFileURL(page).href + '?lang=nl');
  if (await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 60000)) {
    await sleep(1200);
    const words = async name => { await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === ${JSON.stringify(name)}`, 8000); await sleep(1500); return evaluate(`(document.querySelector('.phone-text') || { innerText: '' }).innerText`); };
    const screen = await words('every-screen');
    check(screen && /Een laptop en een telefoon/.test(screen) && !/A phone and a laptop/.test(screen), 'S1: the Dutch phone words of every-screen add the English device line ' + JSON.stringify(screen.slice(0, 200)));
    const race = await words('race');
    check(race && !/\bItem\b/.test(race) && !/A story chart/.test(race), 'S1: the Dutch phone words of race have an English header or story line ' + JSON.stringify(race.slice(0, 300)));
  } else problems.push('slides253: the Dutch phone page did not start');
  await touchScreen(false);
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
}
