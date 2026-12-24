// touch_flows parts layout233, phone234, phone237, phone241, whatif241, phone242, phone243 (rounds 233 to 243): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=NAME node tests/touch_flows.mjs runs one).
//   Moved out of touch_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of touch_flows.mjs.
import { quiet, presenterReady } from './quiet.mjs';
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part layout233. */
export async function layout233(ctx) {
  const { page, evaluate, waitFor, problems, check, device, tapOn } = ctx;
  // ---- Round 233: no sideways scroll at 320 and 390 px (WCAG 1.4.10): the editor's top bar, status bar and Properties sheet fit the screen; the presenter view at 320 px keeps a focused control clear of the sticky tools (2.4.11),
  //      the notes box is named by an English element (also in a Dutch deck), and the audience-window button is 24 px high (2.5.8)
  for (const [w, h] of [[390, 844], [320, 640]]) {
    if (!await device(w, h)) { problems.push(`layout 233 ${w}x${h}: the presentation did not start`); continue; }
    await evaluate(`try { localStorage.clear(); } catch (e) {} document.getElementById('btnEditor').click(); 1`);
    await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-canvas')`, 10000);
    await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(600);   // (a draft the part before left behind: discarded)
    if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 10000)) { problems.push(`layout 233 ${w}x${h}: the editor did not open: ` + await evaluate(`JSON.stringify({ url: location.href.slice(-60), btn: !!document.getElementById('btnEditor'), dialogs: [...document.querySelectorAll('dialog[open], [role=dialog]')].filter(d => d.getClientRects().length).map(d => d.className).slice(0, 3), presenter: !!document.querySelector('.presenter-view:not([hidden])'), body: document.body.className.slice(0, 120), deck: document.querySelector('#deck').className.slice(0, 160) })`)); continue; }
    await sleep(1500);
    await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
    const fit = () => evaluate(`(() => { const vw = innerWidth, out = [...document.querySelectorAll('.editor-bar *, .editor-statusbar *, .editor-panel.is-open *')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.gallery-demo, .editor-thumb')).filter(e => { const r = e.getBoundingClientRect(); return r.right > vw + 0.5 || r.left < -0.5; }).map(e => (e.className.baseVal === undefined ? e.className : e.tagName) + ' ' + Math.round(e.getBoundingClientRect().left) + '-' + Math.round(e.getBoundingClientRect().right)).slice(0, 5);
      const box = s => { const e = document.querySelector(s); return e && e.scrollWidth > e.clientWidth + 1 ? s + ' ' + e.scrollWidth + '>' + e.clientWidth : ''; };
      return { out, scrolls: [box('.editor-bar'), box('.editor-statusbar'), box('.editor-panel.is-open .editor-tabs')].filter(Boolean), page: document.documentElement.scrollWidth > vw }; })()`);
    let seen = await fit();
    check(!seen.out.length && !seen.scrolls.length && !seen.page, `layout 233 ${w}x${h}: the editor runs past the screen edge ` + JSON.stringify(seen));
    check(await evaluate(`![...document.querySelectorAll('.editor-statusbar .editor-zoom > .status-group')].some(g => g.getClientRects().length)`), `layout 233 ${w}x${h}: the zoom buttons still take room on a phone (it pinches)`);
    await tapOn('.editor-compact-panel'); await sleep(1000);
    seen = await fit();
    check(!seen.out.length && !seen.scrolls.length && !seen.page, `layout 233 ${w}x${h}: the Properties sheet runs past the screen edge ` + JSON.stringify(seen));
    await tapOn('.editor-compact-panel'); await sleep(500);
    await tapOn('.editor-form-switch'); await sleep(700);   // (the slide view too: the Pan button joins the status bar)
    seen = await fit();
    check(!seen.out.length && !seen.scrolls.length && !seen.page, `layout 233 ${w}x${h}: the editor's slide view runs past the screen edge ` + JSON.stringify(seen));
  }
  for (const lang of ['', '?lang=nl']) {
    if (!await device(320, 640, lang)) { problems.push(`layout 233 presenter ${lang}: the presentation did not start`); continue; }
    await evaluate(`try { localStorage.clear(); } catch (e) {} document.getElementById('btnPresenter')?.click(); 1`); await presenterReady(evaluate);
    if (!await evaluate(`!!document.querySelector('.presenter-tools') && document.querySelector('.presenter-tools').getClientRects().length > 0`)) { problems.push(`layout 233 presenter ${lang}: the presenter view did not open`); continue; }
    const notes = await evaluate(`(n => { const l = n && n.getAttribute('aria-labelledby'), t = l && document.getElementById(l); return { own: n && n.hasAttribute('aria-label'), name: t ? t.textContent : '', lang: t && t.closest('[lang]') ? t.closest('[lang]').getAttribute('lang') : '' }; })(document.querySelector('.presenter-notes'))`);
    check(notes.name === 'Notes text' && notes.lang === 'en', `layout 233 presenter ${lang}: the notes box is not named by an English element ` + JSON.stringify(notes));
    if (lang) continue;
    await evaluate(`(slot => { const line = document.createElement('div'); line.className = 'presenter-solo-hint'; line.innerHTML = '<span>x</span><button type="button">Open audience window</button>'; slot.appendChild(line); })(document.querySelector('.presenter-setup-slot'))`); await sleep(200);
    const height = await evaluate(`document.querySelector('.presenter-solo-hint > button').getBoundingClientRect().height`);
    check(height >= 24, `layout 233 presenter: the Open audience window button is ${height} px high (24 needed)`);
    await evaluate(`document.querySelector('.presenter-solo-hint')?.remove(); 1`);
    // Tab brings the focus to the Set up button: it must not lie under the sticky tools
    await evaluate(`window.scrollTo(0, 0); for (const e of document.querySelectorAll('.deck, .presenter-view, .presenter-main, .presenter-side, .presenter-notes')) e.scrollTop = 0; document.querySelector('.presenter-setup-open')?.focus(); 1`); await sleep(500);
    const at = await evaluate(`(() => { const n = document.querySelector('.presenter-setup-open'); if (!n || !n.getClientRects().length) return null; const r = n.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { rect: [r.x, r.y, r.width, r.height].map(Math.round), covered: !(hit === n || n.contains(hit)) && (hit && (hit.closest('button') ? hit.closest('button').className : hit.className)) }; })()`);
    check(at && !at.covered, `layout 233 presenter: the focused Set up button lies under another control ` + JSON.stringify(at));
  }
}

/** The part phone234. */
export async function phone234(ctx) {
  const { here, page, evaluate, waitFor, send, problems, check, device, touch, tap, swipe, middle, index, where } = ctx;
  // ---- Round 234: a tap on the slide picture of a phone never moves the talk (it opens the slide full screen: pinch zooms, a swipe down closes); the words panel is a keyboard stop and its tables never send the browser back;
  //      the lying remote fits its screen in two columns; the remote's pair screen leads with the laptop step; its English lines say lang="en" in a French deck; the reading view's menu button is 44 px and its page a keyboard stop
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); 1`);   // (a part before may have left the presenter view open in this tab, and the presenting page writes its place again as it leaves: ours clears after it)
  if (!await device(390, 844, '#quiz')) { problems.push('phone 234: the phone did not start'); return; }
  const slideAt = async () => (await index()) + ':' + await evaluate(`document.getElementById('slideCounter').textContent`);
  const wasAt = await slideAt();
  for (const where of ['.quiz-answers > *', '.hero, .content, .scene.is-active']) {   // (a quiz card, then the picture's own edge)
    const at = await middle(`document.querySelector('#stage .scene.is-active ${where.includes('quiz') ? where : ''}') || document.querySelector('#stage .scene.is-active')`);
    if (!at) continue;
    await tap(at[0], at[1]); await sleep(500);
    check(await slideAt() === wasAt, 'phone 234: a tap on the slide picture moved the slide (' + wasAt + ' to ' + await slideAt() + ')');
    const opened = await waitFor(`!!document.querySelector('.phone-slide-view .psv-stage')`, 3000);   // (the view builds a moment after the tap)
    check(opened, 'phone 234: a tap on the slide picture did not open it full screen');
    if (!opened) continue;
    if (where.includes('quiz')) {
      const pinchFrom = () => evaluate(`document.querySelector('.psv-stage').style.transform`);
      const before = await pinchFrom();
      await touch('touchStart', [[150, 420], [240, 420]]);
      for (let i = 1; i <= 8; i++) { await touch('touchMove', [[150 - i * 10, 420], [240 + i * 10, 420]]); await sleep(16); }
      await touch('touchEnd', []); await sleep(300);
      check(await pinchFrom() !== before && await evaluate(`document.querySelector('.phone-slide-view').classList.contains('is-zoomed')`), 'phone 234: a pinch does not zoom the full-screen slide');
      await touch('touchStart', [[195, 700]]); await touch('touchEnd', []); await sleep(80); await touch('touchStart', [[195, 700]]); await touch('touchEnd', []); await sleep(500);   // (a double tap fits it again)
      check(await evaluate(`!document.querySelector('.phone-slide-view').classList.contains('is-zoomed')`), 'phone 234: a double tap does not fit the full-screen slide');
    }
    if (where.includes('quiz')) {   // (round 242: upright, a swipe down closes; turned, swipes go along the slide and the Close button closes)
      if (await evaluate(`document.querySelector('.phone-slide-view').classList.contains('is-turned')`)) { const turn = await middle(`document.querySelector('.psv-turn')`); await tap(turn[0], turn[1]); await sleep(300); }
      check(await evaluate(`!document.querySelector('.phone-slide-view').classList.contains('is-turned')`), 'phone 234: the Turn button does not put the full-screen slide upright');
      await swipe(195, 300, 195, 520); await sleep(300);
      check(await evaluate(`!document.querySelector('.phone-slide-view')`), 'phone 234: a swipe down does not close the upright full-screen slide');
    } else {
      const close = await middle(`document.querySelector('.psv-close')`); await tap(close[0], close[1]); await sleep(300);
      check(await evaluate(`!document.querySelector('.phone-slide-view')`), 'phone 234: the Close button does not close the full-screen slide');
    }
    check(await slideAt() === wasAt, 'phone 234: closing the full-screen slide moved the talk');
  }
  { const box = await evaluate(`(b => ({ tab: b.tabIndex, label: b.getAttribute('aria-label') }))(document.querySelector('.phone-text'))`);
    check(box.tab === 0 && box.label, 'phone 234: the words panel is no keyboard stop ' + JSON.stringify(box));
    const contain = await evaluate(`(() => { const w = document.createElement('div'); w.className = 'rv-table'; document.querySelector('.phone-text').appendChild(w); const v = getComputedStyle(w).overscrollBehaviorX; w.remove(); return v; })()`);
    check(contain === 'contain', 'phone 234: a table of the words panel lets a back swipe leave the page (' + contain + ')'); }
  // the lying remote: every button inside the screen, with the pointer on
  if (await device(844, 390, '?view=remote&lang=fr')) {
    const pair = await evaluate(`(() => { const e = document.querySelector('.remote-page'); const order = [...e.querySelectorAll('[data-screen="pair"] > *')].map(n => n.className || n.tagName); return { order, resize: getComputedStyle(e.querySelector('textarea')).resize, summary: e.querySelector('.remote-paste summary').textContent }; })()`);
    check(pair.order.indexOf('remote-note remote-laptop-step') > -1 && pair.order.indexOf('remote-note remote-laptop-step') < pair.order.indexOf('remote-scan remote-big'), 'phone 234: the remote pair screen does not lead with the laptop step ' + JSON.stringify(pair.order));
    check(pair.resize === 'none', 'phone 234: the pair screen textarea can be resized'); check(/^Type or paste the laptop/.test(pair.summary), 'phone 234: the pair screen summary says ' + pair.summary);
    const langs = await evaluate(`['.remote-steps', '.remote-status', '.remote-count'].map(s => (n => n && n.closest('[lang]') ? n.closest('[lang]').lang : 'none')(document.querySelector(s)))`);
    check(langs.every(l => l === 'en'), 'phone 234: the remote\'s English lines carry lang ' + JSON.stringify(langs));
    await evaluate(`document.querySelectorAll('.remote-page section').forEach(s => { s.hidden = s.dataset.screen !== 'pad'; }); document.querySelector('.remote-pointer').hidden = false; 1`); await sleep(400);
    const out = await evaluate(`[...document.querySelectorAll('.remote-page [data-screen="pad"] :is(button, select, .remote-pointer, .remote-notes)')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return { n: e.className || e.tagName, r: Math.round(r.right), b: Math.round(r.bottom), t: Math.round(r.top), l: Math.round(r.left) }; }).filter(r => r.r > innerWidth || r.b > innerHeight || r.t < 0 || r.l < 0)`);
    check(!out.length, 'phone 234: the lying remote runs past the screen ' + JSON.stringify(out));
    const spill = await evaluate(`document.querySelector('.remote-page').scrollHeight > document.querySelector('.remote-page').clientHeight + 1`);
    check(!spill, 'phone 234: the lying remote scrolls');
    const notes = await middle(`document.querySelector('.remote-notes')`);
    if (notes) await swipe(notes[0] + 100, notes[1], notes[0] - 100, notes[1]);   // (no channel here: the swipe asks nothing and breaks nothing)
  } else problems.push('phone 234: the remote page did not start');
  // the reading view
  if (await device(390, 844, '?view=reading#numbers')) {
    await waitFor(`!!document.querySelector('.rv-page') && !!document.querySelector('.rv-look > summary') && !!document.querySelector('.rv-pill')`, 10000);   // (the reading view draws a moment after the page starts)
    const rv = await evaluate(`({ summary: document.querySelector('.rv-look > summary').getBoundingClientRect().height, tab: document.querySelector('.rv-page').tabIndex })`);
    check(rv.summary >= 44, 'phone 234: the reading view menu button is ' + rv.summary + ' px high');
    check(rv.tab === 0, 'phone 234: the reading view page is no keyboard stop');
    check(await evaluate(`(p => !!p && p.hidden && getComputedStyle(p).display === 'none')(document.querySelector('.rv-pill'))`), 'phone 234: the reading view\'s live pill is missing or shows without a talk behind it');   // (the pill's own states: tests/phone234.test.mjs)
  } else problems.push('phone 234: the reading view did not start');
}

/** The part phone237. */
export async function phone237(ctx) {
  const { page, evaluate, waitFor, key, problems, check, device, touch, tap, swipe, middle, index, goTo } = ctx;
  // ---- Round 237: one edge rule for the picture and the words; the full-screen slide: edges, Esc after a tap, no ring after a touch, no keyboard hint, a text equivalent, lang; the paused reading view follows its talk version
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const stepAt = () => evaluate(`document.getElementById('slideCounter').textContent`);
  if (!await device(390, 844, '#numbers')) { problems.push('phone 237: the phone did not start'); return; }
  // D2: a tap 8 px from the left edge goes the same way on the picture and on the words
  { const start = await index();
    await tap(8, 120); const onPicture = await index();
    await goTo('numbers', 300);
    const words = await evaluate(`(r => r ? Math.round(r.top + 40) : 0)(document.querySelector('.phone-text') && document.querySelector('.phone-text').getBoundingClientRect())`);
    await tap(8, words || 500); const onWords = await index();
    check(onPicture === start - 1 && onWords === start - 1, 'phone 237: edge taps differ: picture ' + (onPicture - start) + ', words ' + (onWords - start) + ' (both should be -1)'); }
  // D3: the full-screen slide
  await goTo('title', 300);
  await tap(195, 120); await sleep(500);
  const opened = await waitFor(`!!document.querySelector('.phone-slide-view .psv-stage')`, 3000);
  check(opened, 'phone 237: a tap on the picture did not open the full-screen slide');
  if (opened) {
    const info = await evaluate(`(v => { const close = v.querySelector('.psv-close'), cs = getComputedStyle(close), words = v.querySelector('#psvWords'); return { ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, keys: [...v.querySelectorAll('.on-keys')].filter(e => getComputedStyle(e).display !== 'none').length, words: words ? words.textContent.length : 0, lang: v.querySelector('.psv-stage').lang, wordsLang: words ? words.lang : '', root: document.documentElement.lang, turned: v.classList.contains('is-turned'), described: v.getAttribute('aria-describedby') }; })(document.querySelector('.phone-slide-view'))`);
    check(!info.ring, 'phone 237: the Close button shows a focus ring after a touch open');
    check(info.keys === 0, 'phone 237: a keyboard hint shows in the full-screen slide (' + info.keys + ')');
    check(info.words > 5 && info.described === 'psvWords', 'phone 237: the full-screen slide has no text equivalent ' + JSON.stringify(info));
    check(info.lang && info.lang === info.root && info.wordsLang === info.root, 'phone 237: the still has no lang ' + JSON.stringify(info));
    check(info.turned, 'phone 237: the slide did not open turned to fill the upright screen');
    const size = await evaluate(`(r => ({ w: Math.round(r.width), h: Math.round(r.height) }))(document.querySelector('.psv-stage').getBoundingClientRect())`);
    check(size.w <= 390 && size.h > 600 && size.h <= 844, 'phone 237: the turned slide does not fill the screen ' + JSON.stringify(size));
    await tap(195, 422); await sleep(300);   // (a tap on the slide moves the focus off the Close button)
    await key('Escape', 'Escape', 27); await sleep(400);
    check(await evaluate(`!document.querySelector('.phone-slide-view')`), 'phone 237: Esc after a tap on the slide does not close it');
  }
  await goTo('numbers', 300);
  await tap(195, 120); await sleep(500);
  if (await waitFor(`!!document.querySelector('.phone-slide-view .psv-stage')`, 3000)) {
    const before = await index(), nameIn = () => evaluate(`document.querySelector('.psv-stage .scene') ? document.querySelector('.psv-stage .scene').dataset.name : ''`), live = () => evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
    await tap(195, 740); await sleep(500);   // (the turned slide's right end is the screen's foot: on; round 241: the outer 24 px are the system's, the zone is a quarter of the slide)
    check(await index() === before + 1 && await evaluate(`!!document.querySelector('.phone-slide-view')`) && await nameIn() === await live(), 'phone 237: an edge tap in the full-screen slide does not go on and show the new slide');
    await tap(195, 50); await sleep(500);   // (the left end, the screen's head, in the margin above the slide: back)
    check(await index() === before && await evaluate(`!!document.querySelector('.phone-slide-view')`) && await nameIn() === await live(), 'phone 237: an edge tap in the full-screen slide does not go back and show the slide');
    await swipe(195, 520, 195, 300); await sleep(500);   // (round 242: on the turned slide the screen's up is the slide's left-to-right: on, and the view stays)
    check(await index() === before + 1 && await evaluate(`!!document.querySelector('.phone-slide-view')`) && await nameIn() === await live(), 'phone 237: a swipe up on the turned slide does not go on and show the new slide');
    check(await evaluate(`/Close/.test(document.querySelector('.psv-hint').textContent)`), 'phone 237: the turned slide\'s hint does not say how to close it');
    const close = await middle(`document.querySelector('.psv-close')`); await tap(close[0], close[1]); await sleep(300);
    check(await evaluate(`!document.querySelector('.phone-slide-view')`) && await index() === before + 1, 'phone 237: the Close button does not close the turned slide, or closing moved the talk');
  } else problems.push('phone 237: the full-screen slide did not open on the numbers slide');
  // D4: the reading view, paused, steps through the talk version (title, what-if, cockpit, ...), not the file order
  if (await device(390, 844, '?view=reading&route=v-5min#title')) {
    await waitFor(`!!document.querySelector('.rv-page') && !!document.querySelector('.rv-next')`, 10000);
    const shown = () => evaluate(`document.querySelector('.rv-page').getAttribute('data-slide')`);
    const route = ['title', 'what-if', 'cockpit', 'captions'];
    const seen = [await shown()];
    for (let i = 0; i < 3; i++) { await evaluate(`document.querySelector('.rv-next').click()`); await sleep(500); seen.push(await shown()); }
    check(JSON.stringify(seen) === JSON.stringify(route), 'phone 237: the reading view\'s Next left the talk version ' + JSON.stringify(seen));
    const back = [];
    for (let i = 0; i < 3; i++) { await evaluate(`document.querySelector('.rv-previous').click()`); await sleep(500); back.push(await shown()); }
    check(JSON.stringify(back) === JSON.stringify(['cockpit', 'what-if', 'title']), 'phone 237: the reading view\'s Previous left the talk version ' + JSON.stringify(back));
  } else problems.push('phone 237: the reading view did not start');
}

/** The part phone241. */
export async function phone241(ctx) {
  const { page, evaluate, waitFor, key, problems, check, device, tap, swipe, middle, tapOn } = ctx;
  // ---- Round 241 (SH1): the full-screen slide of a phone and a tablet: end zones of a quarter of the visible slide (at least 64 px) through the margins, never the outer 24 px,
  //      a chevron in each zone clear of the hint, a swipe sideways on the screen goes on or back, a click step says its new words in the slides' language, Esc closes
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const viewOpen = () => evaluate(`!!document.querySelector('.phone-slide-view')`);
  const shownIn = () => evaluate(`(s => s ? s.dataset.name : '')(document.querySelector('.psv-stage .scene'))`);
  const live = () => evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
  const stepNow = () => evaluate(`(document.getElementById('slideCounter')?.textContent || '').trim()`);
  const ends = () => evaluate(`(v => { if (!v) return null; const t = v.classList.contains('is-turned'), L = t ? v.clientHeight : v.clientWidth, A = t ? v.clientWidth : v.clientHeight, size = 1600 * Math.min(L / 1600, A / 900), from = (L - size) / 2; return { turned: t, L, A, from, to: from + size, zone: Math.max(64, size / 4) }; })(document.querySelector('.phone-slide-view'))`);   // (the slide's own left-to-right line on the screen)
  /** A screen point at `along` px on the slide's own left-to-right line, in the middle across it. */
  const pointAt = (e, along) => e.turned ? [e.A / 2, along] : [along, e.A / 2];
  const openView = async () => { const at = await middle(`document.querySelector('#stage .scene.is-active')`); if (at) await tap(at[0], Math.min(at[1], 140)); return waitFor(`!!document.querySelector('.phone-slide-view .psv-stage')`, 3000); };
  for (const [w, h] of [[390, 844], [768, 1024]]) {
    const label = 'phone 241 ' + w + 'x' + h;
    if (!await device(w, h, '?lang=nl#process')) { problems.push(label + ': the page did not start'); continue; }
    if (!await openView()) { problems.push(label + ': the full-screen slide did not open'); continue; }
    const e = await ends();
    check(e && e.turned, label + ': the slide did not open turned ' + JSON.stringify(e));
    // the chevrons: two, each in its zone, never in the outer 24 px, never on the hint
    const marks = await evaluate(`(() => { const v = document.querySelector('.phone-slide-view'), hint = v.querySelector('.psv-hint').getBoundingClientRect(); return [...v.querySelectorAll('.psv-chevron')].map(c => { const r = c.getBoundingClientRect(); return { back: c.classList.contains('is-back'), label: c.getAttribute('aria-label'), x: r.x + r.width / 2, y: r.y + r.height / 2, r: [r.left, r.top, r.right, r.bottom], onHint: !(r.right < hint.left || r.left > hint.right || r.bottom < hint.top || r.top > hint.bottom), shown: getComputedStyle(c).display !== 'none' && r.width > 0 }; }); })()`);
    check(marks.length === 2 && marks.every(m => m.shown && m.label && !m.onHint), label + ': the chevrons are missing or lie on the hint ' + JSON.stringify(marks));
    for (const m of marks) {
      const along = e.turned ? m.y : m.x;
      const inZone = m.back ? along >= 24 && along <= e.from + e.zone : along >= e.to - e.zone && along <= e.L - 24;
      check(inZone && m.r.every((v, i) => (i % 2 ? v >= 0 && v <= h : v >= 0 && v <= w)), label + ': a chevron is outside its end zone or the screen ' + JSON.stringify({ m, e }));
    }
    const hintPad = await evaluate(`parseFloat(getComputedStyle(document.querySelector('.psv-hint')).paddingLeft)`);
    check(hintPad >= 16, label + ': the hint has no side padding (' + hintPad + ')');
    // a tap on the visible slide inside the on zone: on, and the view shows the new place; its words are said in Dutch
    const start = await stepNow();
    await tap(...pointAt(e, e.to - e.zone * 0.5)); await sleep(500);
    check(await stepNow() !== start && await viewOpen() && await shownIn() === await live(), label + ': a tap in the on zone of the slide did not go on ' + JSON.stringify([start, await stepNow()]));
    await sleep(300);
    const said = await evaluate(`(r => r ? { text: r.textContent, lang: (r.closest('[lang]') || document.documentElement).lang, english: [...r.querySelectorAll('[lang="en"]')].map(s => s.textContent) } : null)(document.getElementById('srAnnouncer'))`);
    check(said && /Druk|Tik|Kies|Typ/.test(said.text) && said.lang === 'nl', label + ': a click step in the full-screen slide did not say its new words in Dutch ' + JSON.stringify(said));
    // a tap in the back zone: back
    const atStep = await stepNow();
    await tap(...pointAt(e, Math.max(30, e.from + e.zone * 0.5))); await sleep(500);
    check(await stepNow() !== atStep && await viewOpen(), label + ': a tap in the back zone of the slide did not go back');
    // the margin beyond the slide's end counts (a phone: the turned slide leaves a margin at the head and foot), the outer 24 px never do
    if (e.from > 40) {
      const before = await stepNow();
      await tap(...pointAt(e, e.L - (24 + e.from) / 2)); await sleep(500);
      check(await stepNow() !== before, label + ': a tap in the margin beyond the slide\'s right end did not go on');
      const after = await stepNow();
      await tap(...pointAt(e, (24 + e.from) / 2)); await sleep(500);
      check(await stepNow() !== after, label + ': a tap in the margin beyond the slide\'s left end did not go back');
    }
    { const before = await stepNow();
      await tap(...pointAt(e, 10)); await sleep(500, true);   // (fixed: longer than the double-tap window, else the next tap zooms)
      await tap(...pointAt(e, e.L - 10)); await sleep(500, true);   // (fixed: longer than the double-tap window, else the next tap zooms)
      check(await stepNow() === before && await viewOpen(), label + ': a tap in the outer 24 px (the system\'s gesture strip) moved the talk'); }
    { const before = await stepNow();
      await tap(...pointAt(e, e.L / 2)); await sleep(500, true);   // (fixed: longer than the double-tap window, else the next tap zooms)
      check(await stepNow() === before, label + ': a tap in the middle of the slide moved the talk'); }
    // a swipe sideways on the screen: to the left goes on, to the right goes back (whichever way the slide is turned)
    { const before = await stepNow();
      await (e.turned ? swipe(w / 2, h * 0.75, w / 2, h * 0.25) : swipe(w * 0.75, h / 2, w * 0.25, h / 2)); await sleep(400);   // (r242: a turned slide reads the swipe along its own line, which runs down the screen)
      const on = await stepNow();
      check(on !== before && await viewOpen() && await shownIn() === await live(), label + ': a swipe to the left did not go on ' + JSON.stringify([before, on]));
      await (e.turned ? swipe(w / 2, h * 0.25, w / 2, h * 0.75) : swipe(w * 0.25, h / 2, w * 0.75, h / 2)); await sleep(400);
      check(await stepNow() === before && await viewOpen(), label + ': a swipe to the right did not go back ' + JSON.stringify([before, await stepNow()])); }
    // a chevron press goes on
    { const before = await stepNow();
      await tapOn('.phone-slide-view .psv-chevron.is-on'); await sleep(400);
      check(await stepNow() !== before && await viewOpen(), label + ': the on chevron did not go on'); }
    // Esc closes
    await tap(...pointAt(e, e.L / 2)); await sleep(300);
    await key('Escape', 'Escape', 27); await sleep(400);
    check(!await viewOpen(), label + ': Esc does not close the full-screen slide');
  }
}

/** The part whatif241. */
export async function whatif241(ctx) {
  const { page, evaluate, problems, check, device, tap, middle, settle } = ctx;
  // ---- Round 241 final (PR11): a what-if on a phone held upright plays in the words: its slider and presets there move the slide's own, and no "turn your screen" for it
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  if (!await device(390, 844, '#what-if')) { problems.push('what-if 241: the page did not start'); return; }
  await settle(800);
  const parts = await evaluate(`(b => b && { range: !!b.querySelector('.phone-whatif input[type=range]'), chips: b.querySelectorAll('.phone-whatif-chips button').length, rotate: !!b.querySelector('.phone-rotate'), high: Math.round((b.querySelector('.phone-whatif input') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height) })(document.querySelector('.phone-text'))`);
  check(parts && parts.range && parts.chips > 0 && parts.high >= 44, 'what-if 241: the words of an upright phone have no finger-sized slider and presets ' + JSON.stringify(parts));
  const slideValue = () => evaluate(`document.querySelector('#stage .scene.is-active .fx-what-if .wi-controls input[type=range]').value`);
  const before = await slideValue();
  await evaluate(`(i => { i.value = String(Number(i.max)); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.phone-whatif input')); 1`); await sleep(600);
  const moved = await slideValue();
  check(moved !== before && moved === await evaluate(`document.querySelector('#stage .scene.is-active .fx-what-if .wi-controls input[type=range]').max`), 'what-if 241: the slider in the words did not move the slide\'s (' + before + ' -> ' + moved + ')');
  check(await evaluate(`(i => !!i && i.value === document.querySelector('#stage .scene.is-active .fx-what-if .wi-controls input[type=range]').value)(document.querySelector('.phone-whatif input'))`), 'what-if 241: the words\' slider does not show the slide\'s place after the redraw');
  const chipAt = await evaluate(`[...document.querySelectorAll('.phone-whatif-chips button')].findIndex(b => b.getAttribute('aria-pressed') !== 'true')`);
  if (chipAt >= 0) {
    const at = await middle(`document.querySelectorAll('.phone-whatif-chips button')[${chipAt}]`);
    await tap(at[0], at[1]); await sleep(600);
    const after = await evaluate(`({ pressed: document.querySelectorAll('.phone-whatif-chips button')[${chipAt}]?.getAttribute('aria-pressed'), slide: [...document.querySelectorAll('#stage .scene.is-active .fx-what-if .wi-chips button')].filter(b => b.getAttribute('aria-pressed') === 'true').length, live: (document.querySelector('#stage .scene.is-active') || {}).dataset?.name })`);
    check(after.pressed === 'true' && after.slide === 1 && after.live === 'what-if', 'what-if 241: a tap on a preset in the words did not set the slide\'s preset (or moved on) ' + JSON.stringify(after));
  } else problems.push('what-if 241: no preset to tap');
}

/** The part phone242. */
export async function phone242(ctx) {
  const { page, evaluate, waitFor, key, problems, check, device, touch, tap, swipe, tapOn, settle } = ctx;
  // ---- Round 242 (phone): the what-if in the words keeps its arrow keys and says things once; the full-screen slide reads swipes along its own line, keeps its chevrons off the words, gives the focus back,
  //      keeps its arrow keys; the miniature's what-if controls are out of reach; a tap on the rest of a touch-played slide opens it
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const stepNow = () => evaluate(`(document.getElementById('slideCounter')?.textContent || '').trim()`);
  const viewOpen = () => evaluate(`!!document.querySelector('.phone-slide-view')`);
  for (const [w, h] of [[390, 844], [320, 640], [768, 1024]]) {
    const label = 'phone 242 ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(800);
    const words = await evaluate(`(b => b && { range: !!b.querySelector('.phone-whatif input[type=range]'), rotate: !!b.querySelector('.phone-rotate'), more: !!b.querySelector('.phone-more'), valueLines: [...b.querySelectorAll('.rv-table tbody tr')].filter(r => r.firstElementChild && r.firstElementChild.textContent.trim() === b.querySelector('.phone-whatif input')?.getAttribute('aria-label')).length + 1, label: b.querySelector('.phone-whatif input')?.getAttribute('aria-label') })(document.querySelector('.phone-text'))`);
    const tablet = w >= 600;   // (round 244 P10: a tablet upright plays the what-if on its miniature: no copy of its controls in the words, and the miniature's stay live)
    const slider = tablet ? '#stage .scene.is-active .fx-what-if input[type=range]' : '.phone-whatif input';
    if (!words || (tablet ? words.range : !words.range)) { problems.push(label + (tablet ? ': the tablet still copies the what-if\'s slider into the words ' : ': the what-if has no slider in the words ') + JSON.stringify(words)); continue; }
    // P7: no "turn your screen" and no "Tap or swipe for more" beside a working slider; the slider's value once
    check(!words.rotate && !words.more, label + ': the words still say turn the screen or tap for more beside the working slider ' + JSON.stringify(words));
    if (!tablet) check(words.valueLines === 1, label + ': the slider\'s name and value stand in the words more than once ' + JSON.stringify(words));
    // P11: the miniature's controls are out of reach of Tab (round 244: on a tablet they are the ones to use, so every one is a Tab stop, read by a screen reader)
    const stops = await evaluate(`[...document.querySelectorAll('#stage .scene.is-active .fx-what-if :is(button, input)')].filter(e => !e.closest('[inert], [aria-hidden="true"]') && e.tabIndex >= 0).length`);
    const all = await evaluate(`document.querySelectorAll('#stage .scene.is-active .fx-what-if :is(.wi-controls, .wi-chips) :is(button, input)').length`);
    if (tablet) check(all >= 4 && stops === all, label + ': the tablet\'s miniature what-if controls are not all Tab stops (' + stops + ' of ' + all + ')');
    else check(stops === 0, label + ': the miniature\'s what-if controls are still Tab stops (' + stops + ')');
    // P1: arrow keys on the slider in the words move the slider, never the talk; the focus stays on it
    const slideBefore = await stepNow(), tableBefore = await evaluate(`document.querySelector('.phone-text .rv-table')?.textContent || ''`);
    const valueBefore = await evaluate(`(i => { i.focus(); return i.getAttribute('aria-valuetext') + '|' + i.value; })(document.querySelector(${JSON.stringify(slider)}))`);
    await key('ArrowLeft', 'ArrowLeft', 37); await sleep(500);
    await key('ArrowLeft', 'ArrowLeft', 37); await sleep(500);
    const afterKeys = await evaluate(`(i => ({ value: i && i.getAttribute('aria-valuetext') + '|' + i.value, focused: !!i && document.activeElement === i, slide: document.querySelector('#stage > section.scene.is-active').dataset.name }))(document.querySelector(${JSON.stringify(slider)}))`);
    check(afterKeys.slide === 'what-if' && await stepNow() === slideBefore, label + ': an arrow key on the words\' slider moved the talk ' + JSON.stringify([slideBefore, await stepNow()]));
    check(afterKeys.value && afterKeys.value !== valueBefore && afterKeys.focused, label + ': an arrow key on the words\' slider did not move it, or took its focus ' + JSON.stringify([valueBefore, afterKeys]));
    if (!tablet) check(await evaluate(`document.querySelector('.phone-whatif-value')?.textContent.includes(document.querySelector('.phone-whatif input').getAttribute('aria-valuetext'))`), label + ': the words do not show the slider\'s new value');
    else check(await evaluate(`document.querySelector('.phone-text .rv-table')?.textContent || ''`) !== tableBefore, label + ': the words\' table does not follow the miniature\'s slider');
    // P12: a tap on an empty part of the what-if (outside its controls) opens the slide full screen
    const empty = await evaluate(`(() => { const fx = document.querySelector('#stage > section.scene.is-active .fx-what-if'); if (!fx) return null; const r = fx.getBoundingClientRect(); for (let y = r.top + 4; y < r.bottom; y += 6) for (let x = r.left + 4; x < r.right; x += 6) { const t = document.elementFromPoint(x, y); if (t && fx.contains(t) && !t.closest('button, input, li, [role=button], label, select')) return [x, y]; } const stage = document.querySelector('#stage').getBoundingClientRect(); return [stage.left + stage.width / 2, stage.top + 20]; })()`);
    if (empty) await tap(empty[0], empty[1]);
    if (!await waitFor(`!!document.querySelector('.phone-slide-view .psv-stage')`, 3000)) { problems.push(label + ': a tap on the rest of the what-if slide did not open it full screen'); continue; }
    const e = await evaluate(`(v => { const t = v.classList.contains('is-turned'); return { turned: t }; })(document.querySelector('.phone-slide-view'))`);
    // P6/P2: the chevrons are solid on a dark disc, then fade after 2 s, and a touch brings them back; P13: Close has its own name
    const look = await evaluate(`(() => { const c = getComputedStyle(document.querySelector('.psv-chevron')); return { opacity: c.opacity, bg: c.backgroundColor, close: document.querySelector('.psv-close').getAttribute('aria-label') }; })()`);
    check(look.opacity === '1' && /0\.6\)?$|\/ 0\.6/.test(look.bg), label + ': the chevron is not solid on a 60% black disc ' + JSON.stringify(look));
    check(/full-screen slide/i.test(look.close), label + ': the full-screen Close button is named "' + look.close + '"');
    await sleep(2800, true);
    check(await evaluate(`Number(getComputedStyle(document.querySelector('.psv-chevron')).opacity) < 0.1`), label + ': the chevrons stay over the slide\'s words after 2 s');
    // P5: arrow keys 2.5 s after opening move the talk and keep the view open
    const before = await stepNow();
    await key('ArrowRight', 'ArrowRight', 39); await sleep(600);
    check(await viewOpen() && await stepNow() !== before, label + ': ArrowRight in the full-screen slide closed it or did not go on ' + JSON.stringify([before, await stepNow(), await viewOpen()]));
    await key('ArrowLeft', 'ArrowLeft', 37); await sleep(600);
    check(await viewOpen() && await stepNow() === before, label + ': ArrowLeft in the full-screen slide closed it or did not go back');
    // a touch brings the chevrons back
    await tap(w / 2, h / 2); check(await waitFor(`Number(getComputedStyle(document.querySelector('.psv-chevron')).opacity) > 0.9`, Math.max(3 * 300, 2000)),  label + ': a touch did not bring the chevrons back'); await quiet(evaluate, 300);
    // P3: a swipe is read along the slide's own line when it is turned: along it goes on and back; round 242 final: a swipe across the turned slide never closes it (Close, Esc or turning the phone do)
    if (e.turned) {
      const start = await stepNow();
      await swipe(w / 2, h * 0.75, w / 2, h * 0.25); await sleep(300);
      const on = await stepNow();
      check(on !== start && await viewOpen(), label + ': a swipe up the screen (left on the turned slide) did not go on ' + JSON.stringify([start, on]));
      await swipe(w / 2, h * 0.25, w / 2, h * 0.75); await sleep(300);
      check(await stepNow() === start && await viewOpen(), label + ': a swipe down the screen (right on the turned slide) did not go back or closed it');
      await swipe(w * 0.75, h / 2, w * 0.25, h / 2); await sleep(400);
      check(await stepNow() === start && await viewOpen(), label + ': a swipe across the turned slide (left on the screen) closed it or moved the talk');
      await tapOn('.psv-close'); await sleep(400);
    } else {
      await tapOn('.psv-close'); await sleep(400);
    }
    // P4: the focus goes to the words (never the page behind it)
    check(await evaluate(`!document.querySelector('.phone-slide-view')`), label + ': the full-screen slide did not close');
    const focus = await evaluate(`(a => ({ tag: a.tagName, cls: String(a.className).slice(0, 40), body: a === document.body }))(document.activeElement)`);
    check(!focus.body, label + ': the focus is lost after closing the full-screen slide ' + JSON.stringify(focus));
  }
}

/** The part phone243. */
export async function phone243(ctx) {
  const { page, call, evaluate, waitFor, key, problems, check, device, tap, swipe, tapOn, where, counter, settle, goTo } = ctx;
  // ---- Round 243 (phone): a what-if, poll or wheel opens LIVE in the full-screen slide (a finger drags the slider and taps a poll row on the big slide; the click state is the talk's),
  //      chevrons in the margin beyond the turned slide (P1), the hint a dark pill that fits (P2), the focus after a turn of the phone (P3) and after a finger's Close (P4),
  //      the ⋯ item and Enter on the picture (P5), one counter wording (P6), Turn before Close (P7), the live region after Close (P8)
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const viewOpen = () => evaluate(`!!document.querySelector('.phone-slide-view')`);
  const rectOf = css => evaluate(`(e => e && (r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }))(e.getBoundingClientRect()))(document.querySelector(${JSON.stringify(css)}))`);
  const overlaps = (a, b) => !!a && !!b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
  const openByMenu = async label => {
    await tapOn('#btnPhoneMore'); await sleep(300);
    const item = await evaluate(`[...document.querySelectorAll('.phone-menu [data-do="fullScreen"]')].length`);
    if (!item) { problems.push(label + ': the ⋯ menu has no "Open the slide full screen" item'); return false; }
    await tapOn('.phone-menu [data-do="fullScreen"]');
    return waitFor(`!!document.querySelector('.phone-slide-view .psv-stage')`, 3000);
  };
  for (const [w, h] of [[390, 844], [320, 640], [768, 1024]]) {
    const label = 'phone 243 ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(800);
    // P6: the bar counts the slide's parts
    const counted = await counter();
    check(/part 1 of \d/.test(counted) || w < 260, label + ': the bar does not say "part 1 of N" on the what-if ' + counted);
    if (!await openByMenu(label)) { problems.push(label + ': the ⋯ item did not open the slide full screen'); continue; }
    const live = await evaluate(`(v => ({ live: v.classList.contains('is-live'), still: v.classList.contains('still-slide'), lifted: v.querySelector('.psv-stage > section.scene')?.dataset.name || '', inStage: !!document.querySelector('#stage > section.scene[data-name="what-if"]'),
      turned: v.classList.contains('is-turned'), order: [...v.children].filter(e => e.matches('button')).map(e => e.className.split(' ')[0]).slice(0, 2), focus: document.activeElement.className }))(document.querySelector('.phone-slide-view'))`);
    check(live.live && !live.still && live.lifted === 'what-if' && !live.inStage, label + ': the what-if does not open live in the full-screen slide ' + JSON.stringify(live));
    check(live.order[0] === 'psv-turn' && live.order[1] === 'psv-close' && live.focus === 'psv-close', label + ': Turn is not before Close in the Tab order, or the first focus is not on Close ' + JSON.stringify(live));
    // P1: turned with a margin of 48 px or more, the chevrons sit in the margin, off the slide; P2: the hint is a dark pill, on one line when the full words do not fit below the slide
    const slideBox = await rectOf('.psv-stage > section.scene');
    const chevrons = [await rectOf('.psv-chevron.is-back'), await rectOf('.psv-chevron.is-on')], hint = await rectOf('.psv-hint');
    const hintLook = await evaluate(`(h => ({ bg: getComputedStyle(h).backgroundColor, short: h.classList.contains('is-short'), lines: Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)) }))(document.querySelector('.psv-hint'))`);
    const margin = live.turned ? (h - slideBox.h) / 2 : 0;
    if (live.turned && margin >= 48) check(!overlaps(chevrons[0], slideBox) && !overlaps(chevrons[1], slideBox), label + ': the chevrons sit on the turned slide although its margins are ' + Math.round(margin) + ' px ' + JSON.stringify({ chevrons, slideBox }));
    check(!overlaps(chevrons[1], hint), label + ': the on chevron sits on the hint ' + JSON.stringify({ chevron: chevrons[1], hint }));
    check(/rgba?\(0, 0, 0, 0\.[5-9]/.test(hintLook.bg), label + ': the hint has no dark pill ' + JSON.stringify(hintLook));
    check(!overlaps(hint, slideBox) || hintLook.lines <= 1, label + ': the hint lies over the slide on more than one line ' + JSON.stringify({ hint, slideBox, hintLook }));
    // the live slider: a finger drags it on the big slide; the talk stays where it is
    const before = await evaluate(`JSON.stringify([${'location.hash'}, document.getElementById('slideCounter').textContent, document.querySelector('.psv-stage .fx-what-if input[type=range]')?.value])`);
    const range = await rectOf('.psv-stage .fx-what-if input[type=range]');
    if (!range) problems.push(label + ': the live what-if has no slider');
    else {
      const vertical = range.h > range.w, at = f => vertical ? [range.l + range.w / 2, range.t + range.h * f] : [range.l + range.w * f, range.t + range.h / 2];
      const [x1, y1] = at(0.2), [x2, y2] = at(0.85);
      await swipe(x1, y1, x2, y2, 10); await sleep(400);
      const after = await evaluate(`JSON.stringify([${'location.hash'}, document.getElementById('slideCounter').textContent, document.querySelector('.psv-stage .fx-what-if input[type=range]')?.value])`);
      const [b, a] = [JSON.parse(before), JSON.parse(after)];
      check(a[2] !== b[2] && a[0] === b[0] && a[1] === b[1] && await viewOpen(), label + ': a finger on the live slider did not move it, or moved the talk or closed the view ' + JSON.stringify({ b, a }));
      check(await evaluate(`(i => i && (document.querySelector('.phone-whatif input')?.value === i.value))(document.querySelector('.psv-stage .fx-what-if input[type=range]'))`) || !await evaluate(`!!document.querySelector('.phone-whatif input')`), label + ': the words\' slider does not follow the live one');      // round 243 final: the words' redraw after the first change never makes the lifted slide's controls inert: a second drag moves the slider again, not the talk
      await sleep(500);
      const inertAfter = await evaluate(`[...document.querySelectorAll('.psv-stage .fx-what-if .wi-controls, .psv-stage .fx-what-if .wi-chips')].filter(box => box.inert).length`);
      check(!inertAfter, label + ': after the first change the live what-if\'s controls are inert (' + inertAfter + ')');
      const [x3, y3] = at(0.85), [x4, y4] = at(0.15);
      await swipe(x3, y3, x4, y4, 10); await sleep(400);
      const second = JSON.parse(await evaluate(`JSON.stringify([${'location.hash'}, document.getElementById('slideCounter').textContent, document.querySelector('.psv-stage .fx-what-if input[type=range]')?.value])`));
      check(second[2] !== a[2] && second[0] === a[0] && second[1] === a[1] && await viewOpen(), label + ': a second drag of the live slider did not move it, or moved the talk ' + JSON.stringify({ a, second }));
      const stepped = await evaluate(`(b => { if (!b) return null; b.click(); return true; })(document.querySelector('.psv-stage .fx-what-if .wi-chips button, .psv-stage .fx-what-if .wi-controls button'))`); await sleep(500);
      if (stepped) {
        const range3 = await rectOf('.psv-stage .fx-what-if input[type=range]'), third0 = await evaluate(`document.querySelector('.psv-stage .fx-what-if input[type=range]')?.value`);
        const at3 = f => vertical ? [range3.l + range3.w / 2, range3.t + range3.h * f] : [range3.l + range3.w * f, range3.t + range3.h / 2];
        const [x5, y5] = at3(third0 > 50 ? 0.1 : 0.9), [x6, y6] = at3(0.5);
        await swipe(x5, y5, x6, y6, 10); await sleep(400);
        const third = JSON.parse(await evaluate(`JSON.stringify([${'location.hash'}, document.getElementById('slideCounter').textContent, document.querySelector('.psv-stage .fx-what-if input[type=range]')?.value])`));
        check(third[0] === a[0] && third[1] === a[1] && await viewOpen() && !await evaluate(`[...document.querySelectorAll('.psv-stage .fx-what-if .wi-controls, .psv-stage .fx-what-if .wi-chips')].some(box => box.inert)`), label + ': after a preset the live slider moved the talk or its controls went inert ' + JSON.stringify({ a, third }));
      }
    }
    // an end tap goes on with the click state in step; leaving the slide puts the what-if back in the stage, the next slide shows as a still copy
    for (let i = 0; i < 8 && await evaluate(`document.querySelector('.psv-stage > section.scene')?.dataset.name === 'what-if' && !!document.querySelector('.psv-stage > section.scene.is-active')`); i++) {
      const on = await rectOf('.psv-chevron.is-on');
      await tap(on.l + on.w / 2, on.t + on.h / 2); await sleep(350);
    }
    const left = await evaluate(`({ open: !!document.querySelector('.phone-slide-view'), home: document.querySelector('#stage > section.scene[data-name="what-if"]') ? 'stage' : 'gone', active: document.querySelectorAll('#stage > section.scene.is-active').length,
      shown: document.querySelector('.psv-stage > section.scene')?.dataset.name, live: document.querySelector('#stage > section.scene.is-active')?.dataset.name, still: document.querySelector('.phone-slide-view')?.classList.contains('still-slide') })`);
    check(left.open && left.home === 'stage' && left.active === 1 && left.shown === left.live && left.live !== 'what-if' && left.still, label + ': leaving the live what-if by an end tap did not put it back or show the next slide ' + JSON.stringify(left));
    // P4: Close by a finger: no focus ring left; P8: the live region says it closed
    await tapOn('.psv-close'); await sleep(300);
    const closed = await evaluate(`({ open: !!document.querySelector('.phone-slide-view'), ring: document.activeElement.matches(':focus-visible'), body: document.activeElement === document.body, said: document.getElementById('srAnnouncer')?.textContent || '' })`);
    check(!closed.open && !closed.body && !closed.ring, label + ': Close by a finger leaves no focus or a focus ring ' + JSON.stringify(closed));
    check(!/is open full screen/.test(closed.said), label + ': the live region still says the slide is open full screen ' + JSON.stringify(closed));
    // P5: Enter on the slide's picture opens it full screen, the talk stays
    await goTo('what-if', 300);
    const hashBefore = await evaluate(`location.hash + document.getElementById('slideCounter').textContent`);
    await evaluate(`document.querySelector('.phone-open-slide').focus(); 1`);
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(500);
    check(await viewOpen() && await evaluate(`location.hash + document.getElementById('slideCounter').textContent`) === hashBefore, label + ': Enter on the slide picture did not open it full screen, or moved the talk');
    // P3: turning the phone closes it and the focus goes to a part that is seen
    await call('Emulation.setDeviceMetricsOverride', { width: h, height: w, deviceScaleFactor: 2, mobile: true, screenWidth: h, screenHeight: w }); await sleep(700);
    const turnedAway = await evaluate(`(a => ({ open: !!document.querySelector('.phone-slide-view'), body: a === document.body, seen: a.getClientRects().length > 0, name: a.id || String(a.className).slice(0, 30), lifted: !document.querySelector('#stage > section.scene[data-name="what-if"]')}))(document.activeElement)`);
    check(!turnedAway.open && !turnedAway.body && turnedAway.seen && !turnedAway.lifted, label + ': turning the phone did not close the full-screen slide, put the slide back, or give the focus to a part that is seen ' + JSON.stringify(turnedAway));
    const landscapeInert = await evaluate(`({ phone: document.getElementById('deck').classList.contains('is-phone-view'), inert: [...document.querySelectorAll('#stage .fx-what-if .wi-controls, #stage .fx-what-if .wi-chips')].filter(box => box.inert).length })`);
    check(landscapeInert.phone || !landscapeInert.inert, label + ': turned to lie down with the live what-if open, its controls stay inert ' + JSON.stringify(landscapeInert));   // (round 243 final)
    // the poll: a tap on a row of the big slide is this device's one vote
    if (!await device(w, h, '#poll')) { problems.push(label + ': the poll did not open'); continue; }
    await settle(600);
    if (!await openByMenu(label + ' poll')) continue;
    const rowsBefore = await evaluate(`[...document.querySelectorAll('.psv-stage .fx-poll .poll-votes')].map(b => b.textContent.trim()).join(',')`);
    await tapOn('.psv-stage .fx-poll:nth-child(2) .poll-label'); await sleep(400);
    const vote = await evaluate(`({ rows: [...document.querySelectorAll('.psv-stage .fx-poll .poll-votes')].map(b => b.textContent.trim()).join(','), mine: document.querySelector('.psv-stage .fx-poll.is-mine .poll-label')?.textContent, open: !!document.querySelector('.phone-slide-view'), name: document.querySelector('#stage > section.scene.is-active, .psv-stage > section.scene.is-active')?.dataset.name })`);
    check(vote.open && vote.rows !== rowsBefore && vote.mine === 'Google Slides' && vote.name === 'poll', label + ': a tap on a poll row of the live slide is no vote, or it moved or closed the view ' + JSON.stringify({ rowsBefore, vote }));
    await tapOn('.psv-stage .fx-poll:nth-child(3) .poll-label'); await sleep(400);
    const moved = await evaluate(`({ rows: [...document.querySelectorAll('.psv-stage .fx-poll .poll-votes')].map(b => b.textContent.trim()).join(','), mine: document.querySelector('.psv-stage .fx-poll.is-mine .poll-label')?.textContent })`);
    const sum = text => text.split(',').reduce((s, n) => s + (Number(n) || 0), 0);
    check(moved.mine === 'Keynote' && sum(moved.rows) === sum(vote.rows), label + ': a tap on another row does not move the one vote ' + JSON.stringify({ vote, moved }));
    await tapOn('.psv-close'); await sleep(300);
    check(await evaluate(`!!document.querySelector('#stage > section.scene[data-name="poll"]') && [...document.querySelectorAll('.phone-text .phone-vote[aria-pressed="true"]')].map(b => b.dataset.label).join() === 'Keynote'`), label + ': after Close the poll is not back in the stage, or the words do not show the vote');
  }
}
