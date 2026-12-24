// touch_flows parts round-213, round-222, phone-aria, poll-vote-mark, phone-words-224, editor225, swipe-hint, editor226, keys226, title-one-hint, editor228, editor229, presenter229, final229, presenter230 (rounds 213 to 230): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=NAME node tests/touch_flows.mjs runs one).
//   Moved out of touch_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of touch_flows.mjs.
import { opened } from './helpers.mjs';
import { quiet, presenterReady } from './quiet.mjs';
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part round-213. */
export async function round213(ctx) {
  const { call, evaluate, key, problems, check, device, touch, tap, swipe, middle, tapOn, index, counter } = ctx;
  // ---- 16. Round 213: phone and tablet presenter, phone view, forced colours, Settings
  for (const [w, h] of [[1024, 768], [1180, 820]]) {   // the tablet lying down: a tap on Next is Next, not the Black tool that used to lie under it
    if (!await device(w, h)) { problems.push(`tablet presenter ${w}x${h}: the presentation did not start`); continue; }
    await evaluate(`document.getElementById('btnPresenter')?.click(); 1`); await presenterReady(evaluate);
    const hit = await evaluate(`(n => { if (!n) return null; const r = n.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!top && !!top.closest('.presenter-nav-next'); })(document.querySelector('.presenter-nav-next'))`);
    check(hit === true, `tablet presenter ${w}x${h}: the middle of the Next button is not Next (a tool lies over it)`);
    const slide0 = await index(); await tapOn('.presenter-nav-next'); await sleep(500);
    check(!await evaluate(`document.getElementById('deck').classList.contains('is-blank')`), `tablet presenter ${w}x${h}: a tap on Next blanked the screen`);
    check(await index() !== slide0 || await evaluate(`document.querySelectorAll('#stage .is-revealed').length`) > 0, `tablet presenter ${w}x${h}: a tap on Next did not move the talk`);
    const cut = await evaluate(`[...document.querySelectorAll('.presenter-tools > button .presenter-tool-label')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)`);
    check(cut.length === 0, `tablet presenter ${w}x${h}: tool labels are cut: ${cut.join(', ')}`);
  }
  for (const lang of ['nl', 'fr']) {   // the tablet's tool words in Dutch and French (Pauze, Spotlight) are not cut either
    if (!await device(1024, 768, '?lang=' + lang)) { problems.push(`tablet presenter ${lang}: the presentation did not start`); continue; }
    await evaluate(`document.getElementById('btnPresenter')?.click(); 1`); await presenterReady(evaluate);
    const cut = await evaluate(`[...document.querySelectorAll('.presenter-tools > button .presenter-tool-label')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)`);
    check(cut.length === 0, `tablet presenter 1024x768 ${lang}: tool labels are cut: ${cut.join(', ')}`);
  }
  for (const lang of ['en', 'nl', 'fr']) {   // the phone presenter: the Set up row stays clear of the pinned tools, no tool word is cut
    if (!await device(390, 844, '?lang=' + lang)) { problems.push(`phone presenter ${lang}: the presentation did not start`); continue; }
    await tapOn('#btnPhoneMore'); await tapOn('.phone-menu [data-opens="btnPresenter"]'); await sleep(1500);
    const rows = await evaluate(`(() => { const r = s => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; }; const setup = r('.presenter-setup'), tools = r('.presenter-controls'), notes = r('.presenter-notes'), nav = r('.presenter-phone-nav');
      return { setup: setup && [setup.top, setup.bottom, setup.height], tools: tools && tools.top, notes: notes && [notes.height, notes.bottom], nav: nav && nav.top, cut: [...document.querySelectorAll('.presenter-tools > button .presenter-tool-label')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent) }; })()`);
    if (lang === 'en') {   // round 226: the notes of the first slide show the line for a finger ("Swipe left to start"), not "Press →"
      const said = await evaluate(`(n => n ? n.innerText : '')(document.querySelector('.presenter-notes'))`);
      check(/Swipe left/.test(said) && !/Press →/.test(said), 'phone presenter notes: on a touch screen the notes say "' + said.slice(-60).replace(/\n/g, ' ') + '", not the finger line');
    }
    check(rows.setup && rows.tools && rows.setup[1] <= rows.tools + 1 && rows.setup[2] >= 40, `phone presenter ${lang}: the Set up row is squeezed or hidden under the tools ${JSON.stringify(rows)}`);
    check(rows.notes && rows.notes[0] >= 70 && rows.notes[1] <= rows.nav + 4, `phone presenter ${lang}: the notes are under 70 px or run under the Back / Next bar ${JSON.stringify(rows.notes)}`);
    check(rows.cut.length === 0, `phone presenter ${lang}: tool words are cut: ${rows.cut.join(', ')}`);
    if (lang === 'en') {   // Find takes the whole screen on a phone
      await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true })); 1`); await sleep(900);
      const find = await evaluate(`(e => e && e.getBoundingClientRect().height)(document.querySelector('.qa-search:not([hidden])'))`);
      check(find >= 800, `phone presenter: Find is only ${find} px tall (the whole screen wanted)`);
    }
  }
  await evaluate(`document.querySelector('.presenter-exit')?.click(); 1`); await sleep(800);   // (a presenter view left open is open again after a reload: close it, so the phone view starts)
  if (await device(390, 844, '?lang=en')) {   // the progress bar: a drag shows a bubble and goes at the lift, a tap goes to the tapped slide, Back to the slide before
    const bar = await evaluate(`(r => [r.left, r.top + r.height / 2, r.width])(document.querySelector('.chapter-bar').getBoundingClientRect())`);
    await touch('touchStart', [[bar[0] + 5, bar[1]]]);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [[bar[0] + 5 + (bar[2] - 10) * 0.6 * i / 8, bar[1]]]); await sleep(20); }
    const mid = { counter: await counter(), bubble: await evaluate(`document.querySelector('.chapter-scrub')?.textContent || ''`) };
    check(/^1 \//.test(mid.counter) && /^\d+\S/.test(mid.bubble), 'phone progress bar: a drag changed the slide before the finger lifted or showed no bubble ' + JSON.stringify(mid));
    await touch('touchEnd', []); await sleep(600);
    check(!/^1 \//.test(await counter()), 'phone progress bar: the slide did not change when the finger lifted');
    check(await evaluate(`!document.querySelector('.chapter-scrub')`), 'phone progress bar: the bubble stays after the finger lifted');
    check(await tapOn('.toast button'), 'phone progress bar: a jump of several slides offers no Back to');
    await sleep(500); check(/^1 \//.test(await counter()), 'phone progress bar: Back to did not return to slide 1');
    await tap(bar[0] + bar[2] * 0.8, bar[1]); await sleep(300);
    check(!/^1 \//.test(await counter()), 'phone progress bar: a tap on the bar did not go to that place');
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })); 1`); await sleep(700);
    await touch('touchStart', [[bar[0] + bar[2] * 0.7, bar[1]]]);   // a swipe up from the bar is not a tap
    for (let i = 1; i <= 6; i++) { await touch('touchMove', [[bar[0] + bar[2] * 0.7, bar[1] - 12 * i]]); await sleep(20); }
    await touch('touchEnd', []); await sleep(500);
    check(/^1 \//.test(await counter()), 'phone progress bar: a vertical swipe starting on the bar changed the slide');
  }
  if (await device(390, 844, '#three-in-one')) {   // a name stands over its words, not run together
    for (let i = 0; i < 6 && !await evaluate(`!!document.querySelector('.phone-text p.rv-pair')`); i++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 1`); await sleep(400); }   // (the names of the cards appear by click)
    await sleep(500);
    const pair = await evaluate(`(b => b ? getComputedStyle(b).display : null)(document.querySelector('.phone-text p.rv-pair > b'))`);
    check(pair === 'block', 'phone words: the name of a pair runs into its words (display ' + pair + ')');
  }
  if (await device(390, 844)) {   // a tap on the words of the first slide starts the talk
    check(await index() === 0, 'phone: not on slide 1 at the start');
    const at = await middle(`document.querySelector('.phone-text p')`);
    if (at) { await tap(at[0], at[1]); await sleep(500); }
    check(await index() === 1, 'phone: a tap on the words of slide 1 did not go to slide 2');
  }
  if (await device(844, 390)) {   // lying down the slide is narrower than the screen: its edges fade
    const mask = await evaluate(`(s => getComputedStyle(s).maskImage || getComputedStyle(s).webkitMaskImage)(document.getElementById('stage'))`);
    check(/gradient/.test(mask || ''), 'phone lying down: the stage edge is a hard line (no fade): ' + mask);
  }
  if (await device(390, 844)) {   // Settings: a pull on the handle closes it past a threshold and springs back under it; searching "caption" puts the card named for it first; no key hint for a finger
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    const grip = await evaluate(`(r => [r.x + r.width / 2, r.y + 12])(document.querySelector('#settingsPanel .sheet-handle').getBoundingClientRect())`);
    await touch('touchStart', [[grip[0], grip[1]]]); for (let i = 1; i <= 6; i++) { await touch('touchMove', [[grip[0], grip[1] + 8 * i]]); await sleep(16); } await touch('touchEnd', []); await sleep(600);
    check(await evaluate(`!document.getElementById('settingsPanel').hidden`), 'settings sheet: a short pull on the handle closed it');
    await touch('touchStart', [[grip[0], grip[1]]]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [[grip[0], grip[1] + 25 * i]]); await sleep(16); } await touch('touchEnd', []); await sleep(900);
    check(await evaluate(`document.getElementById('settingsPanel').hidden`), 'settings sheet: a long pull on the handle did not close it');
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    await evaluate(`(f => { f.value = 'caption'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(700);
    const first = await evaluate(`(() => { const card = [...document.querySelectorAll('#settingsSections section')].find(c => c.getClientRects().length); return { title: card ? (card.querySelector('h3')?.textContent || '') : '', status: document.getElementById('settingsSearchStatus').textContent }; })()`);
    check(/caption/i.test(first.title), 'settings search "caption": the first card is not named for it: ' + first.title);
    check(!/arrow|Enter/i.test(first.status), 'settings search: a touch screen is told about arrows and Enter: ' + first.status);
  }
  if (await device(390, 844)) {   // round 215 final: the title slide says nothing twice; a poll tap shows its vote at once; a short toast goes soon; a toast stands above "Up next"
    const first = await evaluate(`[...document.querySelectorAll('.phone-text p:not(.phone-next)')].map(p => p.className + '|' + p.textContent.trim())`);
    check(first.length === 1 && /^phone-start\|\S/.test(first[0]), 'phone title slide: the words repeat the slide or lack "Tap to start": ' + JSON.stringify(first));
    await evaluate(`location.hash = 'poll'; 1`); await sleep(1300);
    for (let i = 0; i < 4 && !await evaluate(`!!document.querySelector('.phone-vote')`); i++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 1`); await sleep(500); }
    if (await tapOn('.phone-vote')) {
      const vote = await evaluate(`(b => ({ chip: b.querySelector('b')?.textContent || '', label: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed'), answer: b.dataset.label }))(document.querySelector('.phone-vote'))`);
      check(/\u2713/.test(vote.chip) && vote.pressed === 'true' && vote.label === vote.answer, 'phone poll: a tap did not mark this answer as the vote at once (round 247: aria-pressed says it, the name is the answer alone): ' + JSON.stringify(vote));
      const sum = () => evaluate(`[...document.querySelectorAll('section.scene.is-active .fx-poll .fx-adjust input')].reduce((t, i) => t + Number(i.value), 0)`);
      const total = await sum();
      await tapOn('.phone-vote');
      check(await sum() === total, 'phone poll: a second tap on the same answer added another vote');
      await tapOn('.phone-vote:nth-of-type(2)');
      check(await sum() === total && await evaluate(`document.querySelectorAll('.phone-vote b').length`) === 1, 'phone poll: a tap on another answer did not move the one vote');
    } else problems.push('phone poll: no answer button on the poll slide');
    await evaluate(`location.hash = 'what-if'; 1`); await sleep(1300);
    if (await tapOn('.phone-rotate')) {   // the headless browser cannot turn the screen: a plain toast with the long words of phone.turnByHand
      await sleep(700);
      const toast = await evaluate(`(t => { const n = document.querySelector('.phone-text .phone-next'), r = t && t.getBoundingClientRect(), q = n && n.getBoundingClientRect(); return { on: !!t, over: !!(r && q && q.height && r.bottom > q.top + 1 && r.top < q.bottom) }; })(document.querySelector('#deck > .toast'))`);
      check(!toast.on || !toast.over, 'phone toast: it stands over the Up next line');
      await sleep(2400, true);
      check(await evaluate(`!!document.querySelector('#deck > .toast')`), 'phone toast: a long message left after 3 s (60 ms a character wanted)');
    }
  }
  if (await device(844, 390)) {   // the orb of the title slide is cut by the slide's edge: it fades out (no vertical edge)
    const orb = await evaluate(`(s => s ? getComputedStyle(s).maskImage || getComputedStyle(s).webkitMaskImage : 'none')(document.querySelector('#stage > .scene.hero-art.is-active'))`);
    check(/gradient/.test(orb || ''), 'phone lying down: the title slide\'s orb stops at a hard edge: ' + orb);
  }
  if (await device(1366, 768)) {   // forced colours: no glow or grid behind the words, so no black plates under them
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] }); await sleep(500);
    const glow = await evaluate(`[...document.querySelectorAll('.glow')].every(e => getComputedStyle(e).display === 'none')`);
    check(glow, 'forced colours: the soft glow stays behind the slide (the words get black plates)');
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'none' }] });
  }
}

/** The part round-222. */
export async function round222(ctx) {
  const { page, evaluate, problems, warnings, check, device, touch, tap, tapOn, index, DECK } = ctx;
  // ---- 17. Round 222: Settings on a phone (390x844 en / nl / fr): the tab you are on is fully in view after a tap, a tab cut at an edge fades out; every switch is a 44 px row; the review copy's dots are one scrub strip
  for (const lang of ['', 'nl', 'fr']) {
    if (!await device(390, 844, lang ? '?lang=' + lang : '')) { problems.push('settings 222: the phone did not start (' + lang + ')'); continue; }
    if (lang) {   // round 231: the interface is English whatever language the slides show: the phone menu words are English, the slide words are not
      await tapOn('#btnPhoneMore'); await sleep(600);
      const menuWords = await evaluate(`[...document.querySelectorAll('.phone-menu button')].map(b => (b.getAttribute('aria-label') || b.textContent).trim()).join(' | ')`);
      check(menuWords && !/\b(Param[eè]tres|R[eé]glages|Pr[eé]sentateur|Instellingen|Presentatormodus|Sluiten|Fermer)\b/.test(menuWords) && /Settings/.test(menuWords), 'english 231 ' + lang + ': the phone menu is not English (' + menuWords + ')');
      check(await evaluate(`document.documentElement.getAttribute('lang') === ${JSON.stringify(lang)} && document.querySelector('.phone-menu').closest('[lang]').getAttribute('lang') === 'en'`), 'english 231 ' + lang + ': the phone menu says lang="en" while the slides are in ' + lang);
      await tapOn('#btnPhoneMore'); await sleep(400);
    }
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    for (const pageName of ['devices', 'voice', 'look', 'files', 'advanced', 'talk']) {
      const ok = await tapOn(`#settingsNav button[data-page="${pageName}"]`); await sleep(700);
      const fit = await evaluate(`(() => { const nav = document.getElementById('settingsNav'), b = nav.querySelector('.is-current'), r = b && b.getBoundingClientRect(), n = nav.getBoundingClientRect(); return b ? { page: b.dataset.page, l: Math.round(r.left - n.left), r: Math.round(n.right - r.right), more: nav.classList.contains('has-more'), less: nav.classList.contains('has-less'), mask: getComputedStyle(nav).maskImage } : null; })()`);
      check(ok && fit && fit.page === pageName && fit.l >= 0 && fit.r >= 0, 'settings 222 ' + lang + ': the tab "' + pageName + '" is not fully in view after a tap ' + JSON.stringify(fit));
      check(!fit || fit.mask === 'none' || /gradient/.test(fit.mask) === (fit.more || fit.less), 'settings 222 ' + lang + ': a tab strip cut at an edge has no fade (' + pageName + ')');
    }
    // every switch is inside a label row at least 44 px high, and a tap on the words toggles it
    for (const pageName of ['talk', 'voice', 'look']) {
      await tapOn(`#settingsNav button[data-page="${pageName}"]`); await sleep(500);
      const rows = await evaluate(`[...document.querySelectorAll('.settings-page:not([hidden]) input[type="checkbox"]')].filter(i => i.getClientRects().length).map(i => { const row = i.closest('label'), r = row && row.getBoundingClientRect(); return { label: !!row, h: r ? Math.round(r.height) : 0, id: i.id }; })`);
      for (const row of rows) check(row.label && row.h >= 44, 'settings 222 ' + lang + ': a switch (' + row.id + ') is not a 44 px row (' + JSON.stringify(row) + ')');
    }
  }
  // the dots of the progress bar: one scrub strip under a finger (lying phone: the bar is dense), a drag shows the bubble and the slide changes at the lift
  if (await device(844, 390)) {
    await evaluate(`${DECK}.classList.remove('is-idle'); 1`); await tap(420, 200); await sleep(500);
    const box = await evaluate(`(r => r ? [r.left, r.top, r.width, r.height, document.querySelector('.controls .chapter-bar').classList.contains('is-dense')] : null)(document.querySelector('.controls .chapter-bar')?.getBoundingClientRect())`);
    if (!box || !box[4]) warnings.set('round 222: the lying phone bar is not dense: the scrub check was skipped', 1);
    else {
      const y = box[1] + box[3] / 2, before = await index();
      await touch('touchStart', [[box[0] + 20, y]]);
      for (let i = 1; i <= 10; i++) { await touch('touchMove', [[box[0] + 20 + (box[2] - 40) * i / 10, y]]); await sleep(20); }
      const bubble = await evaluate(`!!document.querySelector('.chapter-scrub')`), during = await index();
      await touch('touchEnd', []); await sleep(900);
      check(bubble, 'dense progress bar under a finger: a drag shows no bubble');
      check(during === before && await index() > before, 'dense progress bar under a finger: the slide must change at the lift, not during the drag (' + before + ' ' + during + ' ' + await index() + ')');
    }
  }
}

// round 222: in the phone view the words panel is the one reading: no text of the stage is left for a screen reader, no control of it is a Tab stop; nothing scrolls for the swipe pill; numbers keep their unit; a tap on the slide goes on
export async function phoneAria(ctx) {
  const { page, evaluate, problems, check, device, tap, swipe } = ctx;
    if (!await device(390, 844)) { problems.push('phone-aria: the page did not open'); return; }
    const names = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].filter(s => !/template/i.test(s.className) && !s.closest('[hidden]')).map(s => s.dataset.name)`);
    const WALK = `(() => { const scene = document.querySelector('#stage > .scene.is-active'); if (!scene) return { text: ['no active slide'], stops: [] };
      const hidden = e => { for (let n = e; n && n !== document; n = n.parentElement) { if (n.getAttribute && (n.getAttribute('aria-hidden') === 'true' || n.hasAttribute('inert') || n.hidden)) return true; const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') return true; } return false; };
      const text = [], walker = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) { const words = node.textContent.replace(/\\s+/g, ' ').trim(); if (words && !node.parentElement.closest('.speaker-notes, .sr-only, script, style, [data-goto], a[href], video[controls]') && !hidden(node.parentElement)) text.push(words.slice(0, 30)); }
      const stops = [...scene.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]')].filter(e => e.tabIndex >= 0 && !e.closest('[inert], [data-goto], a[href], video[controls]') && e.getClientRects().length).map(e => (e.className || e.tagName).toString().slice(0, 24));
      return { text, stops }; })()`;
    for (const name of names) {
      await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await sleep(950);
      const seen = await evaluate(WALK);
      check(!seen.text.length, 'phone ' + name + ': the stage text is still read twice by a screen reader: ' + seen.text.slice(0, 3).join(' | '));
      check(!seen.stops.length, 'phone ' + name + ': a control of the stage is a Tab stop: ' + seen.stops.slice(0, 3).join(', '));
      const next = await evaluate(`(n => n ? n.textContent : '')(document.querySelector('.phone-text .phone-next'))`);
      check(!/\d[ \t]+[\p{L}%]/u.test(next), 'phone ' + name + ': a number is parted from its unit in the Up next line: ' + next);
    }
    await evaluate(`location.hash = 'agenda'; 1`); await sleep(1100);
    const chapters = await evaluate(`({ stage: [...document.querySelectorAll('#stage > .scene.is-active [data-goto]')].filter(e => e.tabIndex >= 0 && !e.closest('[aria-hidden="true"], [inert]')).length, words: [...document.querySelectorAll('.phone-text .phone-goto')].filter(e => e.tabIndex >= 0 && !e.closest('[aria-hidden="true"], [inert]')).length })`);
    check(chapters.stage + chapters.words === 3 && chapters.words === 3, 'phone agenda: the chapter buttons must stay reachable for a screen reader and the keyboard, once, as buttons in the words (round 250) ' + JSON.stringify(chapters));
    await evaluate(`location.hash = 'title'; 1`); await sleep(1200);
    const scroll = await evaluate(`(t => ({ sh: t.scrollHeight, ch: t.clientHeight }))(document.querySelector('.phone-text'))`);
    check(scroll.sh <= scroll.ch + 1, 'phone title slide: the words box scrolls (' + scroll.sh + ' over ' + scroll.ch + ')');
    check(await evaluate(`document.querySelector('.phone-text').nextElementSibling === document.querySelector('.controls') || [...document.getElementById('deck').children].indexOf(document.querySelector('.phone-text')) < [...document.getElementById('deck').children].indexOf(document.querySelector('.controls'))`), 'phone: the words come after the bar in Tab order');
    await evaluate(`location.hash = 'numbers'; 1`); await sleep(1100);
    const before = await evaluate(`location.hash`);
    await tap(195, 120); await sleep(500);
    check(await evaluate(`location.hash`) === before && await evaluate(`!!document.querySelector('.phone-slide-view')`), 'phone: a tap on the slide picture moved the talk or did not open it full screen (round 234)');
    await swipe(195, 300, 195, 520);
}

// round 222 final: a phone lying down marks the row it tapped (the mark survives the effect's restart) and says a vote was added; a tablet adds votes and says nothing
export async function pollVoteMark(ctx) {
  const { page, evaluate, key, problems, check, device, tap } = ctx;
    const rows = `[...document.querySelectorAll('section.is-active .fx-poll')]`;
    const read = () => evaluate(`({ mine: ${rows}.map(p => p.classList.contains('is-mine') ? 1 : 0).join(''), votes: ${rows}.map(p => p.querySelector('.fx-adjust input').value).join(','), toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|') })`);
    const place = at => evaluate(`(r => { const b = r.getBoundingClientRect(); return [b.x + b.width * .3, b.y + b.height / 2]; })(${rows}[${at}])`);
    for (const [w, h, lying] of [[844, 390, true], [1024, 768, false]]) {
      if (!await device(w, h, '#poll')) { problems.push(`poll vote ${w}x${h}: the page did not open`); continue; }
      await key('ArrowRight', 'ArrowRight', 39); await sleep(2500);
      const first = await read(), a = await place(0);
      await tap(a[0], a[1]);
      const one = await read();
      check(Number(one.votes.split(',')[0]) === Number(first.votes.split(',')[0]) + 1, `poll vote ${w}x${h}: a tap did not add a vote (${first.votes} to ${one.votes})`);
      if (lying) {
        check(one.mine === '10000', `poll vote ${w}x${h}: the tapped row has no vote mark (${one.mine})`);
        check(/added/i.test(one.toast), `poll vote ${w}x${h}: no line says a vote was added (${one.toast})`);
        check(await evaluate(`getComputedStyle(${rows}[0].querySelector('.poll-label'), '::after').content === '"Your vote"'`), `poll vote ${w}x${h}: the tapped row does not say "Your vote"`);
        const b = await place(1); await tap(b[0], b[1]);
        const two = await read();
        check(two.mine === '01000', `poll vote ${w}x${h}: the mark did not move to the row tapped last (${two.mine})`);
      } else check(one.mine === '00000' && !one.toast, `poll vote ${w}x${h}: a tablet marks a vote or says a word (${one.mine} ${one.toast})`);
    }
}

/** The part phone-words-224 // round 224: a card's number leads its title on one line; no key hints in the words; the last click says what a swipe does. */
export async function phoneWords224(ctx) {
  const { page, evaluate, problems, check, device, counter } = ctx;
    if (!await device(390, 844, '#agenda')) { problems.push('phone words 224: the page did not open'); return; }
    await sleep(2500);
    const numbered = await evaluate(`(() => { const line = document.querySelector('.phone-text p.phone-numbered'), p = line && (line.querySelector(':scope > .phone-goto') || line); if (!p) return null; const a = p.firstElementChild.getBoundingClientRect(), b = p.children[1].getBoundingClientRect(); return Math.abs(a.top - b.top) < 6; })()`);
    check(numbered === true, 'phone words 224: a card number does not share a line with its title (round 250: inside the agenda\'s chapter button too) (' + numbered + ')');
    await evaluate(`location.hash = '#in-the-room'`); await sleep(1800);
    const room = await evaluate(`document.querySelector('.phone-text')?.innerText || ''`);
    check(room.includes('Laser pointer') && !/Hold Ctrl|Press D or H|Press L or Z/.test(room), 'phone words 224: the in-the-room words still name keys (' + room.slice(0, 120).replace(/\s+/g, ' ') + ')');
    await evaluate(`location.hash = '#numbers'`); await sleep(2200, true);   // round 233: a counting number has no invalid role; the final figure is read, the counter is hidden
    const stat = await evaluate(`(() => { const bs = [...document.querySelectorAll('.phone-text .phone-stat > b:first-child')]; return { n: bs.length, role: bs.filter(b => b.hasAttribute('role')).length, ok: bs.filter(b => b.querySelector(':scope > [aria-hidden="true"]') && b.querySelector(':scope > .sr-only')).length }; })()`);
    check(stat.n > 0 && stat.role === 0 && stat.ok === stat.n, 'phone stat a11y: a counting number keeps a role or lacks its hidden counter and final figure (' + JSON.stringify(stat) + ')');
}

/** The part editor225. */
export async function editor225(ctx) {
  const { evaluate, waitFor, problems, check, device, tap, tapOn } = ctx;
    // ---- 18. Round 225: a tablet lying down starts with no strip (the slide gets the room) and an open slide list never shows the strip beside it; a tap on the lower line of a two-line heading selects it
    const openEditor = opened(problems, 'touch_r213_230 openEditor', async (w, h) => {
      if (!await device(w, h)) { problems.push(`editor 225 ${w}: the presentation did not start`); return false; }
      await evaluate(`try { localStorage.removeItem('presentation-editor.strip'); } catch (e) {} document.getElementById('btnEditor').click(); 1`);
      if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 10000)) { problems.push(`editor 225 ${w}: the editor did not open`); return false; }
      await sleep(1500);
      await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
      return true;
    });
    if (await openEditor(1024, 768)) {
      const room = await evaluate(`({ strip: !!document.querySelector('.editor.has-bottom'), can: !!document.querySelector('.editor.can-bottom') })`);
      check(room.can && !room.strip, 'editor 225: a tablet lying down starts with the slide strip on: ' + JSON.stringify(room));
      await tapOn('.editor-strip-toggle'); await sleep(600);
      await tapOn('.editor-compact-slides'); await sleep(700);
      const both = await evaluate(`(b => !!b && getComputedStyle(b).visibility !== 'hidden' && b.getClientRects().length > 0)(document.querySelector('.editor-bottom'))`);
      check(!both, 'editor 225: the slide strip shows beside the open slide list (the slides twice)');
    }
    if (await openEditor(768, 1024)) {
      const lines = await evaluate(`(h => { if (!h) return null; const r = h.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.85 }; })(document.querySelector('.editor-canvas section.scene h1'))`);
      if (!lines) problems.push('editor 225: no heading on the first slide');
      else {
        await tap(lines.x, lines.y); check(await waitFor(`!!document.querySelector('.editor-canvas h1.is-editor-selected')`, Math.max(3 * 600, 2000)),  'editor 225: a tap on the lower line of the heading did not select it'); await quiet(evaluate, 600);
      }
    }
}

/** The part swipe-hint. */
export async function swipeHint(ctx) {
  const { call, evaluate, waitFor, problems, check, device, swipe } = ctx;
  // ---- round 226: a viewer who swipes before the swipe hint is due never sees the hint pop up afterwards
  if (!await device(390, 844)) { problems.push('swipe hint: the presentation did not start'); return; }
  await evaluate(`localStorage.clear(); sessionStorage.clear(); 1`);
  await call('Page.reload', {});
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 30000);
  await sleep(500);
  await swipe(300, 400, 80, 400);
  await sleep(1600, true);   // (the hint is due 1.8 s after the load and stays 3 s)
  check(!await evaluate(`!!document.querySelector('.fullscreen-hint')`), 'swipe hint 226: the swipe hint showed after the viewer had already swiped');
}

/** The part editor226. */
export async function editor226(ctx) {
  const { page, evaluate, waitFor, problems, check, device, touch } = ctx;
    // ---- 19. Round 226: closing the touch editor ends its toast room and the history step of an open sheet (the Back button then leaves the page's own history alone)
    if (!await device(390, 844)) { problems.push('editor 226: the presentation did not start'); return; }
    await evaluate(`document.getElementById('btnEditor').click(); 1`);
    if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 10000)) { problems.push('editor 226: the editor did not open'); return; }
    await sleep(1500);
    await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
    await evaluate(`document.querySelector('.editor-more-button')?.click(); 1`); await sleep(700);
    const open = await evaluate(`({ sheet: !!(history.state && history.state.sheet) })`);
    check(open.sheet, 'editor 226: an open More sheet did not take its own history step: ' + JSON.stringify(open));
    await evaluate(`document.getElementById('deck').style.setProperty('--toast-room', '60px'); document.querySelector('.editor-more-menu [data-more="close"]')?.click(); 1`); await sleep(1500);
    const after = await evaluate(`({ editor: !!document.querySelector('.editor') && !document.querySelector('.editor').hidden, room: document.getElementById('deck').style.getPropertyValue('--toast-room'), sheet: !!(history.state && history.state.sheet) })`);
    check(!after.editor && !after.room && !after.sheet, 'editor 226: closing the touch editor left its toast room or its sheet history step behind: ' + JSON.stringify(after));
}

/** The part keys226. */
export async function keys226(ctx) {
  const { call, evaluate, key, problems, check, device, index, goTo } = ctx;
    // ---- 20. Round 226: on a phone, Enter or Space on a focused control acts on it and never moves the slide; the ⋯ menu takes ArrowUp and ArrowDown; a quiz question held back for a click stays hidden
    if (!await device(390, 844)) { problems.push('keys 226: the phone did not start'); return; }
    await goTo('title', 300);
    const where226 = () => evaluate(`JSON.stringify([[...document.querySelectorAll('#stage > section.scene')].indexOf(document.querySelector('#stage > section.scene.is-active')), document.querySelectorAll('#stage > section.scene.is-active .is-revealed').length])`);
    const before = await where226();
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(500);
    check(await evaluate(`!!document.querySelector('.phone-menu') && !document.querySelector('.phone-menu').hidden && document.activeElement.closest('.phone-menu') !== null`), 'keys 226: the ⋯ menu did not open with its first item focused');
    await key('ArrowDown', 'ArrowDown', 40); await sleep(150);
    const second = await evaluate(`[...document.querySelectorAll('.phone-menu button')].indexOf(document.activeElement)`);
    check(second === 1, 'keys 226: ArrowDown in the ⋯ menu did not move to the second item (' + second + ')');
    await key('ArrowUp', 'ArrowUp', 38); await sleep(150);
    check(await evaluate(`[...document.querySelectorAll('.phone-menu button')].indexOf(document.activeElement)`) === 0, 'keys 226: ArrowUp in the ⋯ menu did not go back to the first item');
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(900);
    check(await where226() === before, 'keys 226: Enter on a ⋯ menu item also moved the slide on (' + before + ' to ' + await where226() + ')');
    await evaluate(`document.querySelectorAll('.editor-close, #btnCloseSettings, .settings-close').forEach(b => b.click()); 1`); await sleep(500);
    if (!await device(390, 844, '#quiz')) { problems.push('keys 226: the phone did not restart'); return; }
    const picked = () => evaluate(`document.querySelectorAll('.phone-choice.is-picked').length`);
    const stepped = () => evaluate(`!!document.querySelector('#stage > section.scene.is-active .is-revealed')`);
    await evaluate(`document.querySelector('.phone-choice[data-index="2"]').focus(); 1`);
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(500);   // (with its text, as a real keyboard: the button's own press)
    check(await picked() === 1 && !await stepped(), 'keys 226: Enter on the third quiz answer did not pick it, or moved the slide on (picked ' + await picked() + ')');
    // a question held back for its click is not in the words before that click
    if (!await device(390, 844)) { problems.push('keys 226: the phone did not restart for the question'); return; }
    await evaluate(`(() => { const h = document.querySelector('[data-name="quiz"] h2'); h.classList.remove('reveal'); h.removeAttribute('style'); h.setAttribute('data-reveal-step', '1'); })(); location.hash = 'quiz'; 1`); await sleep(1800);
    const heading = await evaluate(`document.querySelector('[data-name="quiz"] h2').textContent.trim().slice(0, 12)`);
    const leaked = await evaluate(`[...document.querySelectorAll('.phone-quiz-question, .phone-text')].some(e => e.textContent.includes(${JSON.stringify(heading)}))`);
    check(!leaked, 'keys 226: the phone quiz showed its question before the click that shows it');
}

/** The part title-one-hint. */
export async function titleOneHint(ctx) {
  const { call, evaluate, waitFor, problems, check, device, swipe } = ctx;
  // ---- round 226: the phone's title slide tells "Swipe left to start" once (in its words, large); the first-visit swipe pill stays away
  if (!await device(390, 844)) { problems.push('title hint: the presentation did not start'); return; }
  await evaluate(`localStorage.clear(); sessionStorage.clear(); 1`);
  await call('Page.reload', {});
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 30000);
  await sleep(3200, true);   // (the pill is due 1.8 s after the load)
  const seen = await evaluate(`(() => { const start = document.querySelector('.phone-text .phone-start'); return { pill: !!document.querySelector('.fullscreen-hint'), start: !!start, size: start ? parseFloat(getComputedStyle(start).fontSize) : 0 }; })()`);
  check(seen.start && !seen.pill, 'title hint 226: the title slide shows two swipe hints (the words and the pill): ' + JSON.stringify(seen));
  check(seen.size >= 24, 'title hint 226: the start words are small in the free room (' + seen.size + ' px)');
}

/** The part editor228. */
export async function editor228(ctx) {
  const { evaluate, waitFor, problems, check, device, touch, tap, middle, tapOn } = ctx;
    // ---- round 228 editor on tablets: the slide number is never cut by the warning, a side drawer ends above the status bar and its tabs show no half letters, the move grip of a card in a grid covers no words, a finger's free drop stays on the slide
    const openEditor = opened(problems, 'touch_r213_230 openEditor', async (w, h) => {
      if (!await device(w, h)) { problems.push(`editor 228 ${w}: the presentation did not start`); return false; }
      await evaluate(`try { localStorage.removeItem('presentation-editor.strip'); } catch (e) {} document.getElementById('btnEditor').click(); 1`);
      if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 10000)) { problems.push(`editor 228 ${w}: the editor did not open`); return false; }
      await sleep(1500);
      await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
      return true;
    });
    if (await openEditor(1024, 768)) {
      await tapOn('.editor-compact-panel'); await sleep(900);
      const dock = await evaluate(`(() => { const d = document.querySelector('.editor-panel'), b = document.querySelector('.editor-statusbar'); const clipped = [...document.querySelectorAll('.editor-tabs button')].filter(x => x.getClientRects().length).filter(x => { const l = x.querySelector('.tab-label'); return l && parseFloat(getComputedStyle(l).opacity) > 0.5 && (x.scrollWidth > x.clientWidth + 1 || l.scrollWidth > l.clientWidth + 1 || x.getBoundingClientRect().width < l.scrollWidth + 20); }).map(x => x.textContent.trim()); return { open: d.classList.contains('is-open'), gap: Math.round(b.getBoundingClientRect().top - d.getBoundingClientRect().bottom), clipped }; })()`);
      check(dock.open, 'editor 228: the Properties drawer did not open on the landscape tablet');
      check(dock.gap >= -1, 'editor 228: the Properties drawer covers the status bar by ' + (-dock.gap) + ' px');
      check(!dock.clipped.length, 'editor 228: Properties tabs with their name cut: ' + JSON.stringify(dock.clipped));
    }
    if (await openEditor(768, 1024)) {
      await evaluate(`(f => { f.hidden = false; f.textContent = '⚠ Content runs off the slide'; })(document.querySelector('.status-overflow')); 1`); await sleep(300);
      const cut = await evaluate(`(s => ({ cut: s.scrollWidth > s.clientWidth + 1, text: s.textContent }))(document.querySelector('.status-slide'))`);
      check(!cut.cut, 'editor 228: the slide number in the status bar is cut by the warning beside it: ' + JSON.stringify(cut));
      const boxes = await evaluate(`[...document.querySelector('.editor-statusbar').children].filter(c => c.getClientRects().length).map(c => { const r = c.getBoundingClientRect(); return [c.className.toString().slice(0, 24), Math.round(r.left), Math.round(r.right)]; })`);
      check(boxes.every((b, i) => !i || b[1] >= boxes[i - 1][2] - 1), 'editor 228: status bar parts overlap on a tablet: ' + JSON.stringify(boxes));
      // a card of the numbers slide: its grip lies over no words, and a finger's drop outside the slide stays on the slide
      await evaluate(`document.querySelectorAll('.film-item')[4]?.click(); 1`); await sleep(900);
      const card = await middle(`[...document.querySelectorAll('.editor-canvas section.scene *')].find(e => e.children.length === 0 && /file to share/.test(e.textContent))`);
      if (!card) problems.push('editor 228: no card text on the numbers slide');
      else {
        await tap(card[0], card[1]); await sleep(500);
        await tap(card[0], card[1] + 60); await sleep(500);   // (the card itself: a press beside its words)
        const geo = await evaluate(`(() => { const m = document.querySelector('.editor-selection .editor-move'); if (!m || !m.getClientRects().length) return null; const M = m.getBoundingClientRect();
          const words = [...document.querySelectorAll('.editor-canvas section.scene *')].filter(e => e.children.length === 0 && e.textContent.trim() && e.getClientRects().length).filter(e => { const r = e.getBoundingClientRect(); return M.left < r.right - 1 && M.right > r.left + 1 && M.top < r.bottom - 1 && M.bottom > r.top + 1; }).map(e => e.textContent.trim().slice(0, 20));
          return { words, at: [M.x + M.width / 2, M.y + M.height / 2] }; })()`);
        if (geo) {
          check(!geo.words.length, 'editor 228: the move grip of a card in a grid covers words: ' + JSON.stringify(geo.words));
          const target = await evaluate(`(() => { const e = document.querySelector('.editor-selection'); const s = document.querySelector('.editor-canvas section.scene'); return e && s ? { selected: !!document.querySelector('.is-editor-selected'), stageBottom: Math.round(s.getBoundingClientRect().bottom) } : null; })()`);
          await touch('touchStart', [geo.at]);
          for (let i = 1; i <= 12; i++) { await touch('touchMove', [[geo.at[0], geo.at[1] + i * 40]]); await sleep(20); }
          await touch('touchEnd', []); await sleep(700);
          const after = await evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene').getBoundingClientRect(); const f = [...document.querySelectorAll('.editor-canvas section.scene .is-free')].map(e => e.getBoundingClientRect()).filter(r => r.width); return { overshoot: Math.max(0, ...f.map(r => Math.round(r.bottom - s.bottom))), free: f.length }; })()`);
          check(after.overshoot <= 1, 'editor 228: a card dragged by its grip off the bottom hangs off the slide by ' + after.overshoot + ' px (' + JSON.stringify(target) + ')');
        }
      }
    }
}

/** The part editor229. */
export async function editor229(ctx) {
  const { evaluate, waitFor, problems, check, device } = ctx;
    // ---- round 229 editor on a phone: + New slide shows ▶ Preview only on a layout that moves or clicks, the star is a small badge, and a tile keeps no strip under its name
    if (!await device(390, 844)) { problems.push('editor 229: the presentation did not start on a phone'); return; }
    await evaluate(`try { localStorage.removeItem('presentation-editor.strip'); } catch (e) {} document.getElementById('btnEditor').click(); 1`);
    await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-canvas, .editor')`, 10000);
    await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(600);   // (a draft an earlier part left behind: discarded)
    if (!await waitFor(`!!document.querySelector('.editor-canvas, .editor')`, 10000)) { problems.push('editor 229: the editor did not open on a phone'); return; }
    await sleep(1500);
    await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
    await evaluate(`(b => b && b.click())(document.querySelector('[data-action="add-slide"]')); 1`);
    if (!await waitFor(`document.querySelectorAll('.layout-tile').length > 4`, 15000)) { problems.push('editor 229: + New slide did not show its layouts on a phone'); return; }
    await sleep(800);
    const tiles = await evaluate(`(() => { const visible = [...document.querySelectorAll('.layout-tile')].filter(t => t.getClientRects().length);
      const shown = (tile, selector) => { const e = tile.querySelector(selector); return !!e && getComputedStyle(e).display !== 'none'; };
      const still = visible.filter(t => !t.classList.contains('is-animated')), moving = visible.filter(t => t.classList.contains('is-animated'));
      const star = visible[0].querySelector('.layout-fav').getBoundingClientRect();
      return { still: still.length, moving: moving.length, stillWithPlay: still.filter(t => shown(t, '.layout-preview-pill')).length, movingWithoutPlay: moving.filter(t => !shown(t, '.layout-preview-pill')).length,
        strip: parseFloat(getComputedStyle(visible[0].querySelector(':scope > button')).paddingBottom), star: Math.round(star.width) }; })()`);
    check(tiles.still > 0 && tiles.stillWithPlay === 0, 'editor 229: ' + tiles.stillWithPlay + ' of ' + tiles.still + ' still layouts show ▶ Preview on a phone');
    check(tiles.movingWithoutPlay === 0, 'editor 229: ' + tiles.movingWithoutPlay + ' layouts that move show no ▶ Preview on a phone');
    check(tiles.strip <= 12, 'editor 229: a phone tile keeps ' + tiles.strip + ' px under its name');
    check(tiles.star <= 32, 'editor 229: the star badge on a phone tile is ' + tiles.star + ' px wide');
}

/** The part presenter229. */
export async function presenter229(ctx) {
  const { evaluate, problems, check, device } = ctx;
  // ---- round 229: the phone presenter's More sheet in Dutch keeps each label whole (the status word sits on a second line); the notes row's size button shows an icon, not a bare rectangle
  if (!await device(390, 844, '?lang=nl')) { problems.push('phone presenter 229: the presentation did not start'); return; }
  await evaluate(`document.getElementById('btnPresenter')?.click(); 1`); await presenterReady(evaluate);
  const icon = await evaluate(`!!document.querySelector('.presenter-notes-label .presenter-preview-size svg')`);
  check(icon, 'phone presenter 229: the notes row size button has no icon');
  await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]')?.click(); 1`); await sleep(700);
  const rows = await evaluate(`[...document.querySelectorAll('.presenter-more-status')].filter(n => n.getClientRects().length).map(n => { const b = n.closest('button'), label = b.querySelector(':scope > span'), a = label.getBoundingClientRect(), c = n.getBoundingClientRect(); return { name: label.textContent.trim(), cut: label.scrollWidth > label.clientWidth + 1, below: c.top >= a.bottom - 1 }; })`);
  check(rows.length >= 3, 'phone presenter 229: the More sheet shows ' + rows.length + ' status words (3 expected: White screen, Connect, Voice)');
  check(rows.every(row => !row.cut && row.below), 'phone presenter 229: a status word squeezes its label: ' + JSON.stringify(rows.filter(row => row.cut || !row.below)));
}

/** The part final229. */
export async function final229(ctx) {
  const { evaluate, problems, check, device } = ctx;
  // ---- Round 229 final: a part held back for its click stays out of the phone words (the stage is aria-hidden there), and shows once its click has come
  if (!await device(390, 844, '#captions')) { problems.push('phone final 229: the presentation did not start'); return; }
  await sleep(1500);
  const stageHidden = await evaluate(`document.getElementById('stage').getAttribute('aria-hidden') === 'true' || !!document.querySelector('#stage > section.scene.is-active [data-phone-aria]')`);
  const before = await evaluate(`(document.querySelector('.phone-text') || { innerText: '' }).innerText`);
  check(stageHidden && /Live captions|speak/i.test(before), 'phone final 229: no words, or the stage is not hidden from a screen reader: ' + before.slice(0, 80));
  check(!/Bienvenue|Welkom/.test(before), 'phone final 229: a chat bubble held back for click 3 is already in the phone words');
}

/** The part presenter230. */
export async function presenter230(ctx) {
  const { page, call, evaluate, send, problems, check, device, tap } = ctx;
  // ---- Round 230 deferred: on a phone (390x844, 844x390) and a tablet (768x1024) a tap on Next, Start and opening an extra window move and resize nothing in the presenter view;
  //      the Extra windows chip is in the kept row and its Controls panel opens inside the screen over the column
  const frameNames = ['.presenter-view', '.presenter-main', '.presenter-notes-pane', '.presenter-notes', '.presenter-side', '.presenter-head', '.presenter-next-row', '.presenter-next-head', '.presenter-top', '.presenter-setup-slot', '.presenter-speaker', '.presenter-controls', '.presenter-tools'];
  const frame = () => evaluate(`JSON.stringify(${JSON.stringify(frameNames)}.map(s => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return s + ' none'; const r = e.getBoundingClientRect(); return [s, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
  const moves = (a, b) => a.map((line, i) => line === b[i] ? '' : line + ' -> ' + b[i].split(' ').slice(1).join(' ')).filter(Boolean);
  for (const [w, h] of [[390, 844], [844, 390], [768, 1024]]) {
    if (!await device(w, h)) { problems.push(`phone presenter 230 ${w}x${h}: the presentation did not start`); continue; }
    await evaluate(`try { localStorage.clear(); } catch (e) {} document.getElementById('btnPresenter')?.click(); 1`); await presenterReady(evaluate);
    if (!await evaluate(`!!document.querySelector('.presenter-tools') && document.querySelector('.presenter-tools').getClientRects().length > 0`)) { problems.push(`phone presenter 230 ${w}x${h}: the presenter view did not open`); continue; }
    const resting = await frame();
    const next = await evaluate(`(e => { const r = e && e.getBoundingClientRect(); return r && r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; })(document.querySelector('.presenter-phone-next, .presenter-nav-next'))`);
    if (next) await tap(next[0], next[1]);
    await sleep(700);
    const afterSlide = await frame();
    check(!moves(resting, afterSlide).length, `phone presenter 230 ${w}x${h}: a tap on Next moved or resized ` + moves(resting, afterSlide).slice(0, 3).join(' | '));
    await evaluate(`document.querySelector('.presenter-pause')?.click(); 1`); await sleep(900);
    const afterStart = await frame();
    check(!moves(afterSlide, afterStart).length, `phone presenter 230 ${w}x${h}: Start moved or resized ` + moves(afterSlide, afterStart).slice(0, 3).join(' | '));
    const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    await evaluate(`document.querySelector('.presenter-more, .presenter-tools button[aria-controls="presenterMorePanel"]')?.click(); 1`); await sleep(500);
    await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(800);
    await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="prompter"]')); 1` }); await sleep(2500, true);
    await evaluate(`document.querySelector('.connect-hub .close-x')?.click(); 1`); await sleep(700);
    const afterWindow = await frame();
    check(!moves(afterStart, afterWindow).length, `phone presenter 230 ${w}x${h}: opening the teleprompter window moved or resized ` + moves(afterStart, afterWindow).slice(0, 3).join(' | '));
    const chip = await evaluate(`(c => { const b = c && c.querySelector('.presenter-windows-toggle'), r = b && b.getBoundingClientRect(); return { shown: !!c && c.getClientRects().length > 0, tall: !!r && r.height >= 30, inside: !!r && r.right <= innerWidth && r.bottom <= innerHeight }; })(document.querySelector('.presenter-state[data-state="windows"]'))`);
    check(chip.shown && chip.tall && chip.inside, `phone presenter 230 ${w}x${h}: the Extra windows chip is not on screen with a finger-size Controls button ` + JSON.stringify(chip));
    const at = await evaluate(`(b => { const r = b && b.getBoundingClientRect(); return r && r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; })(document.querySelector('.presenter-windows-toggle'))`);
    if (at) {
      await tap(at[0], at[1]); await sleep(500);
      const pop = await evaluate(`(p => { const r = p.getBoundingClientRect(); return { open: !p.hidden && r.width > 0, inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 }; })(document.querySelector('.presenter-window-pop'))`);
      check(pop.open && pop.inside, `phone presenter 230 ${w}x${h}: the Controls panel of the extra windows does not open inside the screen ` + JSON.stringify(pop));
    }
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
  }
}
