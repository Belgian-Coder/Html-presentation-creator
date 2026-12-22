// ui_flows part r305b (round 305 B, the design review of the sample deck and the editor's first screens): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r305b node tests/ui_flows.mjs).
//   W1 the thank-you fireworks never draw on the slide's texts (eyebrow, title, lines, the QR code and its caption) in en, nl and fr; they do draw elsewhere.
//   W2 next and myth-fact are cards: next three numbered cards in one row (the twin for a finger hidden), myth-fact two columns, the myth over its fact.
//   W3 the slides with a block under the heading stand balanced: the block ends in the lower third of the slide and starts near the heading.
//   W4 the eyebrows are 1.8rem (1.6rem for a menu path) or more: 24 px or more at 1920x1080.
//   W5 first states: the process steps and the Now column wait as a skeleton (bars, no words, the Now label shown), the chat's typing bubble waits, the poll tracks have no frame; all whole after the clicks.
//   W6 cockpit-timer has a line of its own under the shared heading; the title and thanks eyebrows are Dutch and French in nl and fr.
//   W7 the editor: Theme and colours… says its title once and each theme tile shows the slide being edited in that theme; the + of the Empty slide
//      tile stays off its sample title; the Slide tab opens with the name in the address folded away.
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The part, with the helpers of ui_flows.mjs. */
export async function r305b({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, startEditor, page }) {
  const url = pathToFileURL(page).href;
  const started = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
  const open = opened(problems, 'ui_r305b open', async (query, w = 1600, h = 900) => {
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await leavePage(url + query);
    if (!await waitFor(started, 60000)) { problems.push('r305b: the page did not start at ' + query); return false; }
    await sleep(2000); await evaluate(`document.body.focus(); 1`);
    return true;
  });
  const shot = async name => { if (process.env.R305B_SHOTS) writeFileSync(join(process.env.R305B_SHOTS, name + '.png'), Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };   // (R305B_SHOTS=folder: pictures to look at)
  const clicks = async count => { for (let k = 0; k < count; k++) { await press('ArrowRight'); await sleep(900); } await sleep(900); };

  try {
    // ---- W1: fireworks off the words of the thanks slide, in en, nl and fr ----
    for (const lang of ['en', 'nl', 'fr']) {
      if (!await open('?lang=' + lang + '#thanks')) continue;
      await evaluate(`window.__fw = { onText: 0, drawn: 0, frames: 0, eyebrow: '' };
        (function sample(left) {
          const scene = document.querySelector('#stage > section.scene.is-active'), canvas = scene && scene.querySelector('.fx-fireworks-canvas');
          if (canvas && canvas.width) {
            const box = canvas.getBoundingClientRect(), kx = canvas.width / box.width, ky = canvas.height / box.height, context = canvas.getContext('2d');
            const all = context.getImageData(0, 0, canvas.width, canvas.height).data;
            let drawn = 0; for (let i = 3; i < all.length; i += 4 * 16) if (all[i] > 40) drawn++;
            window.__fw.drawn = Math.max(window.__fw.drawn, drawn);
            scene.querySelectorAll('.content .eyebrow, .content h1, .content p, .content figcaption, .content .qr-code').forEach(text => {
              if (!text.getClientRects().length) return;
              const r = text.getBoundingClientRect(), x = Math.max(0, Math.floor((r.left - box.left) * kx)), y = Math.max(0, Math.floor((r.top - box.top) * ky)), w = Math.min(canvas.width - x, Math.ceil(r.width * kx)), h = Math.min(canvas.height - y, Math.ceil(r.height * ky));
              if (w <= 0 || h <= 0) return;
              const data = context.getImageData(x, y, w, h).data;
              for (let i = 3; i < data.length; i += 4) if (data[i] > 8) { window.__fw.onText++; break; }
            });
            window.__fw.frames++;
          }
          if (left > 0) setTimeout(() => sample(left - 1), 120);
        })(40); 1`);
      await sleep(5600, true);
      const fw = await evaluate(`Object.assign(window.__fw, { eyebrow: document.querySelector('#stage > section.scene.is-active .eyebrow').textContent })`);
      check(fw.frames >= 20 && fw.drawn > 0, 'r305b W1: the thanks fireworks did not draw in ' + lang + ' ' + JSON.stringify(fw));
      check(fw.onText === 0, 'r305b W1: the thanks fireworks drew on a text of the slide in ' + lang + ' ' + JSON.stringify(fw));
      if (lang !== 'en') check(!/presentation creator/.test(fw.eyebrow) && /demo|démo/.test(fw.eyebrow), 'r305b W6: the thanks eyebrow is not translated in ' + lang + ': ' + fw.eyebrow);
    }
    for (const lang of ['nl', 'fr']) {
      if (!await open('?lang=' + lang + '#title')) continue;
      const eyebrow = await evaluate(`document.querySelector('#stage > section.scene.is-active .eyebrow').textContent`);
      check(!/presentation creator/.test(eyebrow) && (lang === 'nl' ? /presentatiemaker/ : /Créateur de présentations/).test(eyebrow), 'r305b W6: the title eyebrow is not in ' + lang + ': ' + eyebrow);
    }

    // ---- W2: next and myth-fact as cards ----
    if (await open('#next')) {
      const next = await evaluate(`(() => { const items = [...document.querySelectorAll('#stage > section.scene.is-active .big-list > li')].filter(li => li.getClientRects().length);
        return items.map(li => { const r = li.getBoundingClientRect(), cs = getComputedStyle(li); return { top: Math.round(r.top), left: Math.round(r.left), h: Math.round(r.height), number: getComputedStyle(li, '::before').content, bg: cs.backgroundColor, border: cs.borderTopWidth }; }); })()`);
      check(next.length === 3 && next.every(card => card.top === next[0].top && card.h >= 200 && card.bg !== 'rgba(0, 0, 0, 0)' && parseFloat(card.border) >= 3) && next[0].left < next[1].left && next[1].left < next[2].left, 'r305b W2: next does not show three cards in one row ' + JSON.stringify(next));
      check(next.every(card => /counter\(next-card, decimal-leading-zero\)/.test(card.number)), 'r305b W2: the next cards are not numbered (01, 02, 03) ' + JSON.stringify(next.map(card => card.number)));
    }
    if (await open('#myth-fact')) {
      await clicks(4);
      const myth = await evaluate(`[...document.querySelectorAll('#stage > section.scene.is-active .big-list > li')].map(li => { const r = li.getBoundingClientRect(); return { kind: li.dataset.revealEffect, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), bg: getComputedStyle(li).backgroundColor }; })`);
      const ok = myth.length === 4 && myth[0].left === myth[1].left && myth[2].left === myth[3].left && myth[0].left < myth[2].left && myth[0].top === myth[2].top
        && Math.abs(myth[1].top - myth[0].bottom) <= 1 && myth.every(card => card.bg !== 'rgba(0, 0, 0, 0)');
      check(ok, 'r305b W2: myth-fact is not two columns of cards, each myth over its fact ' + JSON.stringify(myth));
    }

    // ---- W3: balanced blocks; W4: the eyebrows ----
    for (const name of ['numbers', 'share', 'compare', 'languages', 'captions', 'poll', 'next', 'myth-fact', 'process']) {
      if (!await open('#' + name)) continue;
      const room = await evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'), sb = s.getBoundingClientRect(), k = 900 / sb.height, c = s.querySelector('.content');
        const kids = [...c.children].filter(e => e.getClientRects().length && !e.matches('.speaker-notes, .eyebrow, h1, h2, .subtitle:not(:last-child)'));
        const head = c.querySelector(':scope > h2').getBoundingClientRect(), eyebrow = c.querySelector(':scope > .eyebrow');
        const block = kids[0].getBoundingClientRect(), last = kids[kids.length - 1].getBoundingClientRect();
        return { gap: Math.round((block.top - head.bottom) * k), end: Math.round((last.bottom - sb.top) * k), eyebrow: eyebrow ? parseFloat(getComputedStyle(eyebrow).fontSize) * k * 1.2 : 99 }; })()`);
      check(room.end >= 640 && room.gap >= 30 && room.gap <= 170, 'r305b W3: ' + name + ' is not balanced under its heading (block from ' + room.gap + ' px under the heading to ' + room.end + ' of 900)');
      check(room.eyebrow >= 24, 'r305b W4: the eyebrow of ' + name + ' is ' + room.eyebrow.toFixed(1) + ' px at 1920x1080');
    }

    // ---- W5: first states, then whole after the clicks ----
    if (await open('#process')) {
      const state = () => evaluate(`[...document.querySelectorAll('#stage > section.scene.is-active .process-steps > li')].map(li => { const b = li.querySelector('b'), cs = getComputedStyle(b); return { revealed: li.classList.contains('is-revealed'), bars: /gradient/.test(cs.backgroundImage), ink: cs.color, seen: parseFloat(cs.opacity), number: getComputedStyle(li, '::before').color }; })`);
      const before = await state();
      check(before.length === 4 && before.every(step => !step.revealed && step.bars && step.ink === 'rgba(0, 0, 0, 0)' && step.seen === 1), 'r305b W5: the process steps do not wait as a skeleton ' + JSON.stringify(before));
      await clicks(4);
      const after = await state();
      check(after.every(step => step.revealed && !step.bars && step.ink !== 'rgba(0, 0, 0, 0)'), 'r305b W5: the process steps are not whole after four clicks ' + JSON.stringify(after));
    }
    if (await open('#compare')) {
      const state = () => evaluate(`(c => ({ border: getComputedStyle(c).borderTopStyle, label: parseFloat(getComputedStyle(c.querySelector('h3')).opacity), lines: [...c.querySelectorAll('li')].map(li => ({ bars: /gradient/.test(getComputedStyle(li).backgroundImage), ink: getComputedStyle(li).color })) }))(document.querySelector('#stage > section.scene.is-active .compare-column.after'))`);
      const before = await state();
      check(before.border === 'dashed' && before.label === 1 && before.lines.length === 2 && before.lines.every(line => line.bars && line.ink === 'rgba(0, 0, 0, 0)'), 'r305b W5: the Now column does not wait as a dashed skeleton with its label ' + JSON.stringify(before));
      await clicks(1);
      const after = await state();
      check(after.border === 'solid' && after.lines.every(line => !line.bars && line.ink !== 'rgba(0, 0, 0, 0)'), 'r305b W5: the Now column is not whole after its click ' + JSON.stringify(after));
    }
    if (await open('#captions')) {
      const typing = () => evaluate(`(t => t && { on: t.classList.contains('fx-on'), shown: t.getClientRects().length > 0, me: t.classList.contains('me'), avatar: t.querySelector('.fx-avatar').textContent })(document.querySelector('#stage > section.scene.is-active .fx-typing'))`);
      const before = await typing();
      check(before && before.on && before.shown && before.me && before.avatar === 'EN', 'r305b W5: the captions chat is an empty box before the first click (no typing bubble on the first message\'s side) ' + JSON.stringify(before));
      await clicks(3); await sleep(1200);
      const after = await evaluate(`({ shown: document.querySelectorAll('#stage > section.scene.is-active .fx-msg.fx-in:not(.fx-typing)').length, typing: !!document.querySelector('#stage > section.scene.is-active .fx-typing.fx-on') })`);
      check(after.shown === 3 && !after.typing, 'r305b W5: after three clicks the chat does not show its three messages alone ' + JSON.stringify(after));
    }
    if (await open('#poll')) {
      const tracks = () => evaluate(`[...document.querySelectorAll('#stage > section.scene.is-active .poll-track')].map(t => getComputedStyle(t).borderTopColor)`);
      const before = await tracks();
      check(before.length === 5 && before.every(colour => colour === 'rgba(0, 0, 0, 0)'), 'r305b W5: the poll tracks are framed boxes before the votes ' + JSON.stringify(before));
      await clicks(1); await sleep(2500);
      const after = await tracks();
      check(after.every(colour => colour !== 'rgba(0, 0, 0, 0)'), 'r305b W5: the poll tracks did not get their frame with the votes ' + JSON.stringify(after));
    }

    // ---- W6: cockpit and cockpit-timer read as two slides ----
    if (await open('#cockpit-timer')) {
      const own = await evaluate(`(() => { const s = document.querySelector('#stage > section.scene.is-active'), p = s.querySelector('.content > .subtitle'), c = document.querySelector('#stage > section.scene[data-name="cockpit"] .content > .subtitle');
        return { line: p && p.getClientRects().length ? p.textContent : '', nl: p && p.getAttribute('data-tr-nl'), fr: p && p.getAttribute('data-tr-fr'), other: c ? c.textContent : '', end: Math.round(s.querySelector('.cards').getBoundingClientRect().bottom) }; })()`);
      check(own.line && own.nl && own.fr && own.line !== own.other && own.end <= 850, 'r305b W6: cockpit-timer has no line of its own (in en, nl and fr) under the heading, or its cards end low ' + JSON.stringify(own));
    }

    // ---- W7: the editor's first screens ----
    if (await startEditor(1600, 900, false, page, 'numbers')) {
      const slideTab = await evaluate(`(n => ({ name: !!n, hidden: !!n && !n.checkVisibility() && !n.closest('details').open, fold: n && n.closest('details') ? n.closest('details').dataset.more + ' ' + n.closest('details').open : 'none', chapter: !!document.querySelector('[data-slide-field="title"]')?.getClientRects().length }))(document.querySelector('.editor-panel-body [data-slide-field="name"]'))`);
      check(slideTab.name && slideTab.hidden && slideTab.chapter, 'r305b W7: the Slide tab shows the name in the address at first, or no chapter field ' + JSON.stringify(slideTab));
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="format"]').click(); 1`); await sleep(350);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-command="theme-colours"]')); 1`); await sleep(1600);
      const sheet = await evaluate(`(() => { const p = document.querySelector('.settings-panel.is-side-sheet:not([hidden])'); if (!p) return null;
        const titles = [...p.querySelectorAll('h2, h3')].filter(h => h.getClientRects().length && /Theme and colours/.test(h.textContent)).length;
        const tiles = [...p.querySelectorAll('#themePane > .gallery-tile')].map(t => (th => th && { slide: !!th.querySelector('.scene [data-name], .scene, section'), heading: (th.querySelector('h1, h2') || {}).textContent || '', bg: getComputedStyle(th).backgroundColor, w: Math.round(th.getBoundingClientRect().width), stage: Math.round(th.querySelector('.editor-thumb-stage').getBoundingClientRect().width) })(t.querySelector('.gallery-demo.has-slide > .editor-thumb')));
        return { titles, tiles }; })()`);
      await shot('r305b-theme-sheet');
      check(sheet && sheet.titles === 1, 'r305b W7: the Theme and colours sheet says its title more than once ' + JSON.stringify(sheet && sheet.titles));
      const tiles = sheet ? sheet.tiles : [];
      check(tiles.length >= 10 && tiles.every(tile => tile && tile.slide && /numbers/.test(tile.heading) && tile.stage > 0 && Math.abs(tile.stage - tile.w) <= 2), 'r305b W7: the theme tiles do not show the slide being edited, scaled to the tile ' + JSON.stringify(tiles.slice(0, 3)));
      check(new Set(tiles.filter(Boolean).map(tile => tile.bg)).size >= 5, 'r305b W7: the theme tiles do not differ in colour ' + JSON.stringify(tiles.filter(Boolean).map(tile => tile.bg)));
      await evaluate(`(t => t && t.click())([...document.querySelectorAll('#themePane > .gallery-tile')].find(t => t.dataset.name === 'Light')); 1`); await sleep(1500);
      const again = await evaluate(`[...document.querySelectorAll('#themePane > .gallery-tile')].filter(t => t.querySelector('.gallery-demo.has-slide .editor-thumb-stage > *')).length`);
      check(again >= 10, 'r305b W7: after a theme is picked the tiles lose the slide picture (' + again + ')');
      await press('Escape'); await sleep(700);
      await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1800);
      const blank = await evaluate(`(() => { const b = document.querySelector('.layout-tile button[data-template=""]'), g = b && b.querySelector('.layout-glyph'); if (!g) return null; const r = g.getBoundingClientRect();
        const words = [...b.querySelectorAll('.editor-thumb-stage :is(h1, h2, .eyebrow, p)')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect());
        return { glyph: [r.left, r.top, r.right, r.bottom].map(Math.round), words: words.length, over: words.filter(w => w.left < r.right && w.right > r.left && w.top < r.bottom && w.bottom > r.top).length }; })()`);
      await shot('r305b-gallery');
      check(blank && blank.words > 0 && blank.over === 0, 'r305b W7: the + of the Empty slide tile lies over its sample words ' + JSON.stringify(blank));
      await press('Escape'); await sleep(500);
    } else problems.push('r305b W7: the editor did not open');
  } finally {
    await call('Emulation.clearDeviceMetricsOverride').catch(() => {});
  }
}
