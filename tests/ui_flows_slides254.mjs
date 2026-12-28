// ui_flows part slides254 (round 254, slides, morph, presenter view): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=slides254 node tests/ui_flows.mjs).
//   Magic Move by matching words, frame by frame: S1 a card with other words keeps its full opacity as it glides (its frame never blinks; only the changed
//   words cross-fade), a reordered row glides each card to its new place, S2 new numbers count up during the glide, S3 Back during the glide leaves no
//   half-faded card and no morph marks, S4 the card icons are not drawn a second time; S5 the sample deck's cockpit → cockpit-timer glides and grows the
//   timer card; S6 the Run of show's band time stands beside the band, never inside it; S7 at 1366x768 the Next picture is larger and the clock large, and
//   Black, White, Hold, Start and Pause move nothing.
import { presenterReady } from './quiet.mjs';
import { opened } from './helpers.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** A copy of the sample deck with a second slide after `name` (the same chapter, eyebrow and heading), changed by `change`; null when `name` is not there. */
function fixtureOf(page, folder, file, name, change) {
  const html = readFileSync(page, 'utf8'), start = html.indexOf('<section class="scene" data-name="' + name + '"');
  if (start < 0) return null;
  const end = html.indexOf('</section>', start) + '</section>'.length;
  const copy = change(html.slice(start, end).replace('data-name="' + name + '"', 'data-name="' + name + '-two"'));
  const path = join(folder, file);
  writeFileSync(path, html.slice(0, end) + '\n' + copy + html.slice(end));
  return pathToFileURL(path).href;
}

/** In the page: the opacity an element is seen with (its own times its slide's and every parent's; 0 when hidden), and a sampler of one value a frame. */
const SAMPLER = `window.__seen = el => { let o = 1; for (let e = el; e && e.id !== 'stage'; e = e.parentElement) { const c = getComputedStyle(e); if (c.visibility === 'hidden' || c.display === 'none') return 0; o *= parseFloat(c.opacity); } return o; };
window.__sample = (ms, fn) => new Promise(done => { const out = [], t0 = performance.now(); const tick = () => { const t = performance.now() - t0; try { out.push(fn(t)); } catch (e) { out.push({ error: String(e) }); } if (t < ms) requestAnimationFrame(tick); else done(out); }; requestAnimationFrame(tick); }); 1`;

/** The part (round 254, slides), with the helpers of ui_flows.mjs. */
export async function slides254({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, folder, page }) {
  const openAt = opened(problems, 'ui_slides254 openAt', async (url, width = 1600, height = 900) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await touchScreen(false);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await leavePage(url);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    return true;
  });
  const goTo = async name => { await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === ${JSON.stringify(name)}`, 8000); await sleep(2600); await evaluate(SAMPLER); };
  /** Next from `from` to `to`, sampled each frame for 900 ms: card `k` of both slides (.card or .stat), seen opacity of the pair (as one: 1 - (1 - a)(1 - b)), the new card's own opacity, its number, its transform. */
  const glide = async (from, to, k) => {
    await goTo(from);
    if (!await evaluate(`!!document.querySelector('[data-name="${to}"]')`)) return { name: 'no slide ' + to, frames: 0, seen: 0, own: 0, numbers: 0, moved: 0, morphed: 0, drawing: 0 };
    await evaluate(`window.__run = __sample(900, t => { const a = document.querySelector('[data-name="${from}"]').querySelectorAll('.card, .stat')[${k}], b = document.querySelector('[data-name="${to}"]').querySelectorAll('.card, .stat')[${k}];
      const seen = 1 - (1 - __seen(a)) * (1 - __seen(b)), number = b.querySelector('.count-up');
      return { t, seen, own: +getComputedStyle(b).opacity, number: number ? number.textContent.trim() : '', moved: getComputedStyle(b).transform !== 'none' }; }); 1`);
    await press('ArrowRight');
    const frames = (await evaluate('window.__run')).filter(frame => frame.t > 20);
    const after = await evaluate(`({ name: document.querySelector('#stage > section.scene.is-active').dataset.name, morphed: document.querySelectorAll('#stage .is-morphed').length,
      drawing: [...document.querySelectorAll('[data-name="${to}"] .card-icon svg *')].flatMap(p => p.getAnimations()).filter(a => a.animationName === 'draw-stroke' && a.playState === 'running').length })`);
    return { ...after, frames: frames.length, seen: Math.min(...frames.map(f => f.seen)), own: Math.min(...frames.map(f => f.own)), numbers: new Set(frames.map(f => f.number)).size, moved: frames.filter(f => f.moved).length };
  };
  const short = result => JSON.stringify({ ...result, seen: Math.round(result.seen * 1000) / 1000 });

  // 1. S1: a row of cards with other words: each card glides whole (seen at 0.9 or more every frame, its own opacity 1), S4 no icon drawn again
  const other = fixtureOf(page, folder, 'slides254-words.html', 'share', html => html.replace(/<b([^>]*)>([^<]*)<\/b>/g, (whole, attrs, text) => '<b' + attrs + '>' + text + ' (2)</b>'));
  if (!other) { problems.push('slides254: the sample deck has no "share" slide to copy'); return; }
  if (await openAt(other)) {
    const words = await glide('share', 'share-two', 1);
    check(words.name === 'share-two' && words.morphed >= 7 && words.frames >= 10 && words.seen >= .9 && words.own === 1 && words.moved > 0, 'slides254 S1: a card with other words blinks or does not glide ' + short(words));
    check(words.drawing === 0, 'slides254 S4: the icons of the glided cards draw themselves again ' + short(words));
    // S3: Back 150 ms into the glide: afterwards no morph mark, no glide running, the old slide's cards whole, the new slide's gone
    await goTo('share');
    await evaluate(`window.__t0 = performance.now(); window.__backAt = null; addEventListener('keydown', e => { if (e.key === 'ArrowLeft' && window.__backAt === null) window.__backAt = performance.now() - window.__t0; }, true);
    window.__run = __sample(2800, t => ({ t, marks: document.querySelectorAll('#stage .is-morph-source, #stage .is-morph-target, #stage .is-morph-fade').length, morphing: document.getElementById('stage').classList.contains('is-morphing'),
      old: Math.min(...[...document.querySelectorAll('[data-name="share"] .card')].map(__seen)), gone: Math.max(...[...document.querySelectorAll('[data-name="share-two"] .card')].map(__seen)) })); 1`);
    await press('ArrowRight'); await sleep(150); await press('ArrowLeft');
    const backFrames = await evaluate('window.__run'), backAt = await evaluate('window.__backAt') ?? 150;   // (times are from the Back key itself: a slow machine delays the key, and the glide forward is then still fading the old cards out)
    let dims = 0;
    const later = backFrames.filter(frame => frame.t > backAt + 180);
    for (let at = 1; at < later.length; at++) if (later[at].old < later[at - 1].old - .02) dims++;
    const END = `({ marks: document.querySelectorAll('#stage .is-morph-source, #stage .is-morph-target, #stage .is-morph-fade').length, morphing: document.getElementById('stage').classList.contains('is-morphing'),
      old: Math.min(...[...document.querySelectorAll('[data-name="share"] .card')].map(__seen)), gone: Math.max(...[...document.querySelectorAll('[data-name="share-two"] .card')].map(__seen)) })`;
    await waitFor(`(e => !e.marks && !e.morphing && e.old === 1 && e.gone === 0)(${END})`, 30000);   // (B205: the settled state, not a moment after Back: a loaded machine fades later)
    const back = { name: await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`), ...await evaluate(END), dims };
    check(back.name === 'share' && back.marks === 0 && !back.morphing && back.old === 1 && back.gone === 0 && back.dims === 0, 'slides254 S3: Back during the glide leaves a half-faded card, a mark or a flicker ' + JSON.stringify(back));
  } else problems.push('slides254: the copy with other words did not start');

  // 2. the feature: a reordered row (the same words, other places) glides each card to its new place, whole
  const reordered = fixtureOf(page, folder, 'slides254-order.html', 'share', html => { const cards = html.match(/<div class="card reveal"[\s\S]*?<\/span><\/div>/g) || []; const turned = cards.slice().reverse(); let at = 0; return html.replace(/<div class="card reveal"[\s\S]*?<\/span><\/div>/g, () => turned[at++]); });
  if (await openAt(reordered)) {
    const order = await glide('share', 'share-two', 0);
    check(order.morphed >= 7 && order.seen >= .9 && order.own === 1 && order.moved > 0, 'slides254: a card of a reordered row does not glide to its new place whole ' + short(order));
  } else problems.push('slides254: the reordered copy did not start');

  // 3. S2: new numbers under the same labels count up during the glide
  const numbers = fixtureOf(page, folder, 'slides254-numbers.html', 'numbers', html => html.replace(/data-to="(\d+)">(\d+)</g, (whole, value) => 'data-to="' + (Number(value) + 40) + '">' + (Number(value) + 40) + '<'));
  if (numbers && await openAt(numbers)) {
    const counted = await glide('numbers', 'numbers-two', 0);
    check(counted.morphed >= 8 && counted.numbers >= 5 && counted.own === 1, 'slides254 S2: the new numbers do not count up as the cards glide ' + short(counted));
  } else problems.push('slides254: the numbers copy did not start');

  // 4. S5: the sample deck's own pair: cockpit → cockpit-timer glides the four cards, the timer card grows (scaled while it glides), nothing blinks
  if (await openAt(pathToFileURL(page).href + '#cockpit')) {
    const timer = await glide('cockpit', 'cockpit-timer', 1);
    check(timer.name === 'cockpit-timer' && timer.morphed >= 6 && timer.seen >= .9 && timer.own === 1 && timer.moved > 0 && timer.drawing === 0, 'slides254 S5: cockpit → cockpit-timer does not glide the timer card into its focus place ' + short(timer));
    const focus = await evaluate(`(c => !c ? null : ({ wide: Math.round(c.getBoundingClientRect().width), first: [...c.parentElement.querySelectorAll('.card')].every(o => o === c || o.getBoundingClientRect().left > c.getBoundingClientRect().right) }))(document.querySelector('[data-name="cockpit-timer"] .card.is-focus'))`);
    check(focus && focus.wide > 600 && focus.first, 'slides254 S5: the focus card does not fill the left of the slide ' + JSON.stringify(focus));
  } else problems.push('slides254: the deck did not start at cockpit');

  // 5. S7 and S6 in the presenter view at 1366x768
  if (await openAt(pathToFileURL(page).href + '#numbers', 1366, 768)) {
    await press('p'); await presenterReady(evaluate);
    const view = await evaluate(`(() => { const box = s => (e => e && e.getBoundingClientRect())(document.querySelector(s)); const preview = box('.presenter-preview'), up = document.querySelector('.presenter-upnext'), clock = document.querySelector('.presenter-clock-box'), main = document.querySelector('.presenter-time-main');
      const line = parseFloat(getComputedStyle(main.querySelector('.presenter-countdown')).lineHeight) || 40;
      return { preview: preview && Math.round(preview.height), compact: up.classList.contains('is-compact'), oneLine: up.classList.contains('is-one-line'), clock: parseFloat(getComputedStyle(main.querySelector('.presenter-countdown')).fontSize), timeOfDay: parseFloat(getComputedStyle(clock).fontSize), mainOneRow: main.getBoundingClientRect().height < line * 1.6 + 8,
        sub: Math.round(document.querySelector('.presenter-time-sub').getBoundingClientRect().height) }; })()`);
    check(view.preview >= 230 && view.clock >= 28 && view.timeOfDay < view.clock && view.mainOneRow && view.sub <= 30 && !(view.compact && view.oneLine), 'slides254 S7: at 1366x768 the Next picture did not grow, the clock is small, or the time card wraps ' + JSON.stringify(view));
    // Black, White, Hold, Start and Pause move or resize nothing in the view
    const rects = () => evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-view *')].filter(e => e.getClientRects().length && !(e.closest('.scene') && !e.matches('.scene')) && !(e.closest('.presenter-room') && !e.matches('.presenter-room')) && !(e.closest('.presenter-time-sub') && !e.matches('.presenter-time-sub')) && !e.closest('.presenter-solo-hint, .presenter-tool-chip, .toast, .presenter-countdown, .presenter-clock, .presenter-time-bar, .presenter-live-frame, .presenter-upnext-tile, .qa-layer, .ink-layer, .presenter-state-tip')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + e.className.toString().split(' ')[0], Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
    const changes = (a, b) => a.filter(line => !b.includes(line)).map(line => 'GONE ' + line).concat(b.filter(line => !a.includes(line)).map(line => 'NEW ' + line));
    const tool = name => evaluate(`(b => !!b && (b.click(), true))(document.querySelector('.presenter-${name}'))`);
    const HOLD = `(b => !!b && (b.click(), true))([...document.querySelectorAll('.presenter-phone-hold, .presenter-hold')].find(b => b.getClientRects().length))`;
    const pause = () => evaluate(`(b => !!b && (b.click(), true))(document.querySelector('.presenter-pause'))`);
    const rest = await rects();
    for (const [name, act] of [['Black', () => tool('black')], ['Black off', () => tool('black')], ['White', () => tool('white')], ['White off', () => tool('white')], ['Hold', () => evaluate(HOLD)], ['Release', () => evaluate(HOLD)], ['Start', pause], ['Pause', pause]]) {
      await act(); await sleep(900);
      const moved = changes(rest, await rects());
      check(!moved.length, 'slides254 S7: ' + name + ' moved or resized something in the presenter view at 1366x768 ' + moved.slice(0, 4).join(' | '));
    }
    // S6: the band's time stands beside the band (right of its right needle; near the end of the strip left of its left one), never inside it
    const band = await evaluate(`(() => { const strip = document.querySelector('.presenter-runshow'), track = strip && strip.querySelector('.runshow-track'); if (!track || !strip.getClientRects().length) return null;
      strip.classList.add('has-plan'); track.classList.add('is-behind'); track.setAttribute('data-gap', '−0:47'); strip.style.setProperty('--gap-from', '.40'); strip.style.setProperty('--gap-to', '.41');
      const width = track.getBoundingClientRect().width, read = () => { const c = getComputedStyle(track, '::before'); return { shown: c.display !== 'none', left: parseFloat(c.left), right: parseFloat(c.right), text: c.content }; };
      const mid = read(); track.classList.add('is-label-left'); strip.style.setProperty('--gap-from', '.93'); strip.style.setProperty('--gap-to', '.95'); const end = read();
      return { width, bandRight: width * .41, mid, endBandLeft: width * .93, end }; })()`);
    check(band && band.mid.shown && band.mid.left >= band.bandRight + 3 && band.end.shown && band.end.right >= band.width - band.endBandLeft + 3, 'slides254 S6: the Run of show\'s band time is not beside the band ' + JSON.stringify(band));
    await press('Escape'); await sleep(400);
  } else problems.push('slides254: the presenter view page did not start');
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
}
