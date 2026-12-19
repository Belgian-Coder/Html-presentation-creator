// touch_flows part r306b (round 306, fixer B: the audience review of the copies for viewing, narrated and review copies): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r306b node tests/touch_flows.mjs Presentation.html).
//   R1 a review copy on a phone lying down (844 x 390): the comment window is a side sheet (the slide wholly left of it), its Add row never over the field, the hint and Add your name in view; R2 its fields are 16 px or more.
//   R13 the review tip goes by itself on a low screen.  N3 a narrated quiz's wrong answer says "Yours" at 360 px (not cut); N4 Continue is 44 px high; N8 the swipe pill never lies on the bar.
//   P5 the phone's progress bar shows the bubble as the finger lands; P6 the ⋯ menu at 360 x 640 shows every row; P7 Welcome back sits at the top of a phone lying down;
//   P9 one bookmark per slide: the menu says Remove bookmark on a bookmarked slide at another click, and a second press takes the bookmark away.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The part, with the helpers of touch_flows.mjs. */
export async function r306b({ call, evaluate, waitFor, sleep, check, problems, device, tap, pageOf, usePage }) {
  const before = pageOf(), folder = mkdtempSync(join(tmpdir(), 'deck-r306b-')), html = readFileSync(before, 'utf8');
  const copy = (name, text) => { const file = join(folder, name); writeFileSync(file, text); return file; };
  let viewerHtml = html;
  for (const kind of ['EDITOR', 'PRESENTER']) viewerHtml = viewerHtml.replace(new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g'), '');
  const review = copy('Review306.html', viewerHtml.replace(/<div class="deck" id="deck"/, '<div class="deck" id="deck" data-review data-review-of="r306b"'));
  const narrated = copy('Narrated306.html', viewerHtml.replace(/<div class="deck" id="deck"/, '<div class="deck" id="deck" data-narrated="" data-narrated-id="r306b"').replace(/(<section class="scene[^"]*" data-name="[a-z0-9-]+")/g, '$1 data-narration-tts="Words for this slide."'));
  const viewer = copy('Viewer306.html', viewerHtml);
  const box = css => evaluate(`(e => e && e.getClientRects().length ? (r => ({ top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width) }))(e.getBoundingClientRect()) : null)(document.querySelector(${JSON.stringify(css)}))`);
  try {
    // ---- R1, R2, R13: the review copy on a phone lying down ----
    usePage(review);
    if (!await device(844, 390)) problems.push('r306b R1: the review copy did not start at 844 x 390');
    else {
      await waitFor(`!!document.querySelector('.review-open')`, 10000);
      check(!!await box('.review-tip'), 'r306b R13: the review tip does not show at first');
      await sleep(6800);
      check(!await box('.review-tip'), 'r306b R13: the review tip stays over the slide of a phone lying down after 6 s');
      await evaluate(`document.querySelector('.review-open').click(); 1`);
      await waitFor(`!!document.querySelector('.review-panel:not([hidden]) textarea')`, 8000); await sleep(700);
      const panel = await box('.review-panel'), field = await box('.review-panel textarea'), add = await box('.review-panel .review-add'), hint = await box('.review-panel .review-hint'), name = await box('.review-panel .review-name-change'), bar = await box('.review-bar');
      check(panel && field && add && field.bottom <= add.top, 'r306b R1: the Add comment row lies over the comment field ' + JSON.stringify({ field, add }));
      check(panel && hint && name && hint.bottom <= panel.bottom && name.bottom <= panel.bottom && panel.bottom <= 390, 'r306b R1: the hint or Add your name is out of view ' + JSON.stringify({ panel, hint, name }));
      check(panel && bar && panel.top >= bar.bottom && panel.w <= 400, 'r306b R1: the comment window is no side sheet under the bar ' + JSON.stringify({ panel, bar }));
      const slide = await box('#stage');
      check(panel && slide && slide.left >= 0 && panel.left >= slide.right, 'r306b R1: the slide runs under the side sheet (its right edge past the sheet\'s left edge) ' + JSON.stringify({ slide, panel }));
      const sizes = await evaluate(`[...document.querySelectorAll('.review-panel textarea, .review-panel input')].map(e => parseFloat(getComputedStyle(e).fontSize))`);
      check(sizes.length && sizes.every(size => size >= 16), 'r306b R2: a review field is under 16 px on a phone ' + JSON.stringify(sizes));
    }

    // ---- N3, N4, N8: the narrated copy on a small phone ----
    usePage(narrated);
    await evaluate(`localStorage.clear(); 1`).catch(() => {});   // (the swipe pill shows once per browser: an earlier part may have shown it)
    if (!await device(360, 640)) problems.push('r306b N3: the narrated copy did not start at 360 x 640');
    else {
      await waitFor(`!!document.querySelector('.narrated-start button')`, 8000);
      await evaluate(`document.querySelector('.narrated-start button')?.click(); 1`);
      let seen = 0;
      for (let i = 0; i < 12; i++) {   // (the pill waits for the "Playing with narration" message to go, then shows above the bar)
        await sleep(500);
        const pill = await box('.fullscreen-hint.is-keys'), controls = await box('.controls'), toast = await evaluate(`!!document.querySelector('#deck > .toast:not(.is-waiting)')`);
        if (!pill) continue;
        seen++;
        check(!controls || pill.bottom <= controls.top, 'r306b N8: the swipe pill lies on the controls bar ' + JSON.stringify({ pill, controls }));
        check(!toast, 'r306b N8: the swipe pill shows together with a message');
      }
      if (!seen) problems.push('r306b N8: the narrated copy showed no swipe pill after Start');
      await evaluate(`location.hash = 'quiz'; 1`); await sleep(1500);
      const right = await evaluate(`(q => q ? [...q.children].findIndex(c => c.matches('[data-correct], .is-correct, [data-answer="correct"]')) : -2)(document.querySelector('#stage .scene.is-active .quiz-answers'))`);
      const wrong = right === 0 ? 1 : 0;
      await evaluate(`document.querySelector('#stage .scene.is-active .quiz-answers').children[${wrong}].click(); 1`); await sleep(1200);
      const badge = await evaluate(`(c => c ? getComputedStyle(c, '::after').content : '')(document.querySelector('#stage .scene.is-active .quiz-answers > [data-lesson-yours]'))`);
      check(/Yours/.test(badge), 'r306b N3: a wrong answer on a 360 px phone is not marked with the short "Yours" ' + JSON.stringify(badge));
      const go = await box('.lesson-continue');
      check(go && go.h >= 44, 'r306b N4: Continue is under 44 px high ' + JSON.stringify(go));
    }

    // ---- P5, P6, P9: a copy for viewing on phones ----
    usePage(viewer);
    if (!await device(360, 640, '#compare')) problems.push('r306b P6: the viewer copy did not start at 360 x 640');
    else {
      await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(600);
      const ROWS = `(m => { const r = m.getBoundingClientRect(); return [...m.querySelectorAll('button')].filter(b => b.getClientRects().length).map(b => { const x = b.getBoundingClientRect(); return { h: Math.round(x.height), seen: x.top >= r.top - 1 && x.bottom <= r.bottom + 1 }; }); })(document.querySelector('.phone-menu'))`;
      const rows = await evaluate(ROWS), placeRow = await evaluate(`!!document.querySelector('.phone-menu [data-do="forgetPlace"]')`), top = await box('.phone-menu');
      check(rows.length >= 8 && rows.every(row => row.h >= 44) && (placeRow || rows.every(row => row.seen)), 'r306b P6: the ⋯ menu at 360 x 640 hides rows or has rows under 44 px ' + JSON.stringify(rows));
      check(top && top.top >= 112, 'r306b P6: the ⋯ menu covers the middle of the slide (a tap there must only close it) ' + JSON.stringify(top));
      await evaluate(`(m => { m.scrollTop = m.scrollHeight; })(document.querySelector('.phone-menu')); 1`); await sleep(200);
      const last = (await evaluate(ROWS)).pop();
      check(last && last.seen, 'r306b P6: the last row of the ⋯ menu cannot be scrolled into view');
      await evaluate(`document.querySelector('.phone-menu [data-do="bookmark"]').click(); 1`); await sleep(600);
      await evaluate(`document.getElementById('btnNext').click(); 1`); await sleep(900);
      const sameSlide = await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name === 'compare'`);
      await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(600);
      const label = await evaluate(`document.querySelector('.phone-menu [data-do="bookmark"]').textContent.trim()`);
      if (!sameSlide) problems.push('r306b P9: Next left the compare slide: no click to test at');
      check(!sameSlide || label === 'Remove bookmark', 'r306b P9: a bookmarked slide at its next click does not offer Remove bookmark (' + label + ')');
      await evaluate(`document.querySelector('.phone-menu [data-do="bookmark"]').click(); 1`); await sleep(600);
      const kept = await evaluate(`(k => k ? (JSON.parse(localStorage.getItem(k)) || { items: [] }).items.filter(i => i.marked).length : 0)(Object.keys(localStorage).find(x => /notebook/.test(x)))`);
      check(!sameSlide || kept === 0, 'r306b P9: Remove bookmark at another click left a bookmark on the slide (' + kept + ')');
    }
    if (!await device(390, 844)) problems.push('r306b P5: the viewer copy did not start at 390 x 844');
    else {
      const bar = await box('.controls .chapter-bar');
      if (bar) {
        await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bar.left + bar.w * 0.6, y: bar.top + bar.h / 2, id: 0 }] }); await sleep(250);
        const bubble = await evaluate(`(document.querySelector('.chapter-scrub') || {}).textContent || ''`);
        await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(700);
        check(/^\d+/.test(bubble), 'r306b P5: the progress bar shows no bubble while the finger rests on it ' + JSON.stringify(bubble));
        check(await evaluate(`!document.querySelector('.chapter-scrub')`), 'r306b P5: the bubble stays after the finger lifted');
      } else problems.push('r306b P5: the phone has no progress bar');
    }
    // ---- P7: Welcome back at the top of a phone lying down ----
    if (await device(844, 390, '#compare')) {
      await sleep(400);
      if (!await device(844, 390)) problems.push('r306b P7: the viewer copy did not open again');
      else {
        await waitFor(`!!document.querySelector('.toast.has-action')`, 4000);
        const toast = await box('.toast.has-action');
        check(toast && toast.top <= 12, 'r306b P7: Welcome back is not at the top of a phone lying down ' + JSON.stringify(toast));
      }
    }
  } finally {
    usePage(before);
    await evaluate(`localStorage.clear(); 1`).catch(() => {});
    try { rmSync(folder, { recursive: true, force: true }); } catch (error) { /* a locked temp folder is left to the system */ }
  }
}
