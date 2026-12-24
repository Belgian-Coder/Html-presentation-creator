// ui_flows part r297 (round 297, more wow): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r297 node tests/ui_flows.mjs).
//   T1 the cover: its title words come in one by one (60 to 90 ms apart), every word and line stands sharp within 1.2 s, nothing moves the layout; less motion: no animation.
//   T2 the thank-you slide: the fireworks light the title in the theme's colours, stop by themselves and leave an empty canvas; less motion: no canvas.
//   T3 the presenter's click dots: "Click N of M" centred just under the slide, lit up to the click on show; none on a slide without clicks (nothing moves), none on the audience's slide.
//   T4 a title or chapter slide's art comes in as a layer of its own (depth), done with the words.  T5 the pill (22 px from the bottom) covers no slide words at 1366 x 768 (en, fr).
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';
import { quiet, presenterReady } from './quiet.mjs';

/** The part, with the helpers of ui_flows.mjs. */
export async function r297({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }) {
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const open = opened(problems, 'ui_r297 open', async (w, h, hash = '', { query = '', motion = 'no-preference' } = {}) => {
    await touchScreen(false);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'fine' }, { name: 'hover', value: 'hover' }, { name: 'prefers-reduced-motion', value: motion }] });
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await leavePage(url + query + hash);
    if (!await waitFor(started, 60000)) { problems.push('r297: the page did not start at ' + w + 'x' + h + ' ' + query + hash); return false; }
    return true;
  });
  /** The animations on the slide on show, as [name, class, pseudo, delay, end] (endless ones and scripts left out). */
  const ANIMS = `(() => { const sc = document.querySelector('#stage > section.scene.is-active');
    return document.getAnimations().filter(a => a.effect && a.effect.target && sc.contains(a.effect.target) && a.effect.getComputedTiming().iterations !== Infinity)
      .map(a => [a.animationName || '', String(a.effect.target.className || ''), a.effect.pseudoElement || '', Math.round(a.effect.getComputedTiming().delay), Math.round(a.effect.getComputedTiming().endTime)]); })()`;

  // ---- T1 and T4: the cover's entrance (en, nl, fr at 1366 x 768; en at 1920 x 1080) ----
  for (const [w, h, lang] of [[1366, 768, 'en'], [1366, 768, 'nl'], [1366, 768, 'fr'], [1920, 1080, 'en']]) {
    if (!await open(w, h, '#title', { query: lang === 'en' ? '' : '?lang=' + lang })) continue;
    const anims = await evaluate(ANIMS);
    const words = anims.filter(a => a[0] === 'hero-word-in').sort((a, b) => a[3] - b[3]);
    const lines = anims.filter(a => a[0] === 'hero-line-in');
    const steps = words.slice(1).map((a, i) => a[3] - words[i][3]);
    check(words.length >= 5 && steps.every(s => s >= 60 && s <= 90), 'r297 T1: ' + lang + ' ' + w + ': the title words do not come in one by one 60 to 90 ms apart ' + JSON.stringify(steps) + ' (' + words.length + ' words)');
    const textEnd = Math.max(0, ...words.concat(lines).map(a => a[4]));
    check(lines.length >= 3 && textEnd > 0 && textEnd <= 1200, 'r297 T1: ' + lang + ' ' + w + ': the cover\'s words stand still only after ' + textEnd + ' ms (1200 or less expected; ' + lines.length + ' lines)');
    const art = anims.filter(a => a[0] === 'hero-art-in');
    check(art.length === 2 && art.every(a => a[4] <= 1200), 'r297 T4: ' + lang + ' ' + w + ': the cover\'s art does not come in as its own layer within 1.2 s ' + JSON.stringify(art));
    const at = () => evaluate(`JSON.stringify([...document.querySelectorAll('#stage > section.scene.is-active .template-title .split-part, #stage > section.scene.is-active .tagline')].map(e => [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]))`);
    const first = await at();
    await sleep(1600);
    check(await at() === first, 'r297 T1: ' + lang + ' ' + w + ': the cover\'s words moved the layout while they came in');
    const sharp = await waitFor(`[...document.querySelectorAll('#stage > section.scene.is-active .hero > *')].filter(e => e.getClientRects().length).concat([...document.querySelectorAll('#stage > section.scene.is-active .split-part')]).every(e => { const s = getComputedStyle(e); return s.filter === 'none' && s.transform === 'none' && +s.opacity === 1; })`, 10000);   // (B41: a loaded machine starts the entrance late; its 1.2 s length is checked from the animations' own times above)
    check(sharp, 'r297 T1: ' + lang + ' ' + w + ': a word of the cover never came sharp and in place');
  }
  if (await open(1366, 768, '#title', { motion: 'reduce' })) {
    await sleep(300);
    const moving = await evaluate(`document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('#stage > section.scene.is-active .hero') && a.playState === 'running' && a.effect.getComputedTiming().duration > 1).length`);
    check(moving === 0, 'r297 T1: with less motion ' + moving + ' animations still run on the cover\'s words');
  }
  // ---- T4: a chapter slide (Next from the agenda) brings its art in as a layer of its own ----
  if (await open(1366, 768, '#agenda')) {
    await sleep(1500); await evaluate(`document.body.focus(); 1`);
    for (let i = 0; i < 6 && await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name !== 'chapter-1'`); i++) { await press('ArrowRight'); await sleep(350); }
    const art = (await evaluate(ANIMS)).filter(a => a[0] === 'hero-art-in');
    check(art.length === 2, 'r297 T4: the chapter slide\'s art did not come in as its own layer ' + JSON.stringify(art));
  }

  // ---- T2: the thank-you slide's fireworks ----
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    if (!await open(w, h, '#next')) continue;
    await sleep(1500); await evaluate(`document.body.focus(); 1`);
    await evaluate(`window.__r297glow = 0; window.__r297poll = setInterval(() => { const h1 = document.querySelector('#stage > section.scene.is-active h1'); if (h1 && h1.getAnimations().some(a => !a.animationName && JSON.stringify(a.effect.getKeyframes()).includes('textShadow'))) window.__r297glow++; }, 50); 1`);
    await press('ArrowRight');
    let lit = false;
    for (let i = 0; i < 30 && !lit; i++) { await sleep(200); lit = await evaluate(`(c => { if (!c || !c.width) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let k = 3; k < d.length; k += 64) if (d[k]) return true; return false; })(document.querySelector('#stage > section.scene.is-active .fx-fireworks-canvas'))`); }
    check(lit, 'r297 T2: at ' + w + 'x' + h + ' no firework was drawn within 6 s of the thank-you slide');
    await sleep(2500);
    const glow = await evaluate(`clearInterval(window.__r297poll); window.__r297glow`);
    check(glow > 0, 'r297 T2: at ' + w + 'x' + h + ' the thank-you title did not glow with a burst');
    let empty = false;
    for (let i = 0; i < 40 && !empty; i++) { await sleep(250); empty = await evaluate(`(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let k = 3; k < d.length; k += 4) if (d[k]) return false; return true; })(document.querySelector('#stage > section.scene.is-active .fx-fireworks-canvas'))`); }
    check(empty, 'r297 T2: at ' + w + 'x' + h + ' the fireworks did not stop by themselves (the canvas still holds sparks 16 s after the slide came on)');
  }
  if (await open(1366, 768, '#thanks', { motion: 'reduce' })) {
    await sleep(1500);
    const shown = await evaluate(`(c => !!c && c.getClientRects().length > 0)(document.querySelector('#stage > section.scene.is-active .fx-fireworks-canvas'))`);
    check(!shown, 'r297 T2: with less motion the thank-you slide still shows the fireworks canvas');
  }

  // ---- T3: the presenter's click dots ----
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    if (!await open(w, h, '#process')) continue;
    await sleep(1500); await evaluate(`document.body.focus(); 1`);
    await press('p'); await presenterReady(evaluate);
    const dots = () => evaluate(`(b => b ? { hidden: b.hidden, label: b.getAttribute('aria-label') || '', done: b.querySelectorAll('i.is-done').length, all: b.querySelectorAll('i').length, now: b.querySelectorAll('i.is-now').length, inView: b.parentElement.classList.contains('presenter-view'), onSlide: !!b.closest('.scene') } : null)(document.querySelector('.presenter-view .presenter-steps'))`);
    const steps = await evaluate(`(() => { const sc = document.querySelector('#stage > section.scene.is-active'); return new Set([...sc.querySelectorAll('[data-reveal-step]')].map(e => e.getAttribute('data-reveal-step'))).size; })()`);
    let d = await dots();
    check(d && !d.hidden && d.inView && !d.onSlide && d.all === steps && d.done === 0 && d.label === 'Click 0 of ' + steps, 'r297 T3: at ' + w + ': the click dots before the first click are wrong ' + JSON.stringify(d) + ' (' + steps + ' steps)');
    await press('ArrowRight'); await sleep(700); await press('ArrowRight'); await sleep(900);
    d = await dots();
    check(d && d.done === 2 && d.now === 1 && d.label === 'Click 2 of ' + steps, 'r297 T3: at ' + w + ': after two clicks the dots say ' + JSON.stringify(d));
    const box = await evaluate(`(() => { const b = document.querySelector('.presenter-view .presenter-steps').getBoundingClientRect(), m = document.querySelector('.presenter-main').getBoundingClientRect(), n = document.querySelector('.presenter-notes-pane'), nb = n && n.getClientRects().length ? n.getBoundingClientRect() : null;
      return { below: Math.round(b.top - m.bottom), mid: Math.round((b.left + b.right) / 2 - (m.left + m.right) / 2), notes: nb ? Math.round(nb.top - b.bottom) : 99 }; })()`);
    check(box.below >= 1 && box.below <= 8 && Math.abs(box.mid) <= 2 && box.notes >= 0, 'r297 T3: at ' + w + ': the click dots are not centred just under the slide, clear of the notes ' + JSON.stringify(box));
    const still = await evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-room, .presenter-main, .presenter-notes-pane')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }))`);
    await evaluate(`location.hash = '#agenda'; 1`); await sleep(1500);
    check(await evaluate(`JSON.stringify([...document.querySelectorAll('.presenter-room, .presenter-main, .presenter-notes-pane')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }))`) === still, 'r297 T3: at ' + w + ': the strip, the slide or the notes moved when the click dots went away');
    check(await evaluate(`!document.querySelector('#stage .presenter-steps')`), 'r297 T3: the click dots are on the slide itself');
    d = await dots();
    check(d && d.hidden, 'r297 T3: at ' + w + ': the click dots show on a slide without clicks ' + JSON.stringify(d));
    await press('Escape'); await sleep(600);
  }

  // ---- T5: the pill at 22 px covers no slide words at 1366 x 768 (each slide at its last click; en, and fr, whose words are the longest) ----
  for (const lang of ['en', 'fr']) {
    if (!await open(1366, 768, '', { query: lang === 'en' ? '' : '?lang=' + lang, motion: 'reduce' })) continue;   // (I7: less motion shows the same end places without the entrances, so each slide is quiet at once)
    await sleep(1500); await evaluate(`document.body.focus(); 1`);
    const names = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].map(s => s.dataset.name)`);
    const covered = [];
    for (const name of names) {
      await evaluate(`location.hash = '#${name}'; 1`);
      await waitFor(`document.querySelector('#stage > section.scene.is-active').dataset.name === '${name}'`, 1100); await quiet(evaluate, 1500);
      for (let i = 0; i < 8 && await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name === '${name}' && !!document.querySelector('#stage > section.scene.is-active [data-reveal-step]:not(.is-revealed)')`); i++) { await press('ArrowRight'); await quiet(evaluate, 450, 1); }
      const ready = await quiet(evaluate, 2500) && await evaluate(`!document.querySelector('#stage > section.scene.is-active [data-reveal-step]:not(.is-revealed)')`);   // (every word on show and at its place: words not in yet are not looked at)
      if (!ready) await sleep(1200);
      const hit = await evaluate(`(() => { const p = document.querySelector('.controls').getBoundingClientRect(), sc = document.querySelector('#stage > section.scene.is-active'), out = [];
        const walk = document.createTreeWalker(sc, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (!n.textContent.trim() || n.parentElement.closest('.speaker-notes')) continue; const s = getComputedStyle(n.parentElement); if (s.visibility === 'hidden' || +s.opacity === 0) continue;
          const r = document.createRange(); r.selectNodeContents(n); for (const b of r.getClientRects()) if (Math.min(b.right, p.right) > Math.max(b.left, p.left) && Math.min(b.bottom, p.bottom) > Math.max(b.top, p.top)) out.push(n.textContent.trim().slice(0, 24)); }
        return out; })()`);
      if (hit.length) covered.push(name + ': ' + hit.join(' | '));
    }
    check(!covered.length, 'r297 T5: at 1366x768 (' + lang + ') the pill covers slide words: ' + covered.join('; '));
  }
}
