// ui_flows parts editor239, final239, cards239, editor241, editor242, editor243 (the editor, rounds 239 to 243): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=editor239 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openDeck, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';
import { quiet } from './quiet.mjs';

/** The part editor239. */
export async function editor239(ctx) {
  const { page, folder, call, evaluate, problems, check, startEditor } = ctx;
    // ---- Round 239 editor: a pasted or dropped photo is half the slide wide, in the free area, never over the title, keeping its shape; Hide logo redraws the canvas and undo brings the logo back
    const photo = await evaluate(`(async () => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const x = c.getContext('2d'); x.fillStyle = '#2a6'; x.fillRect(0, 0, 4000, 3000); x.fillStyle = '#a42'; x.fillRect(500, 500, 2000, 1500); return await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png')); })()`);
    const deckFile = join(folder, 'editor239.html');
    const words = n => Array.from({ length: n }, (_, i) => 'Point number ' + (i + 1) + ' says something fairly long about the topic of this slide').map(t => '<li>' + t + '</li>').join('');
    const slidesHtml = '<section class="scene" data-name="e239-empty" data-title="Empty"><div class="content"></div></section>' +
      '<section class="scene" data-name="e239-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></section>' +
      '<section class="scene" data-name="e239-full" data-title="Full"><div class="content"><h2>A full slide with a long title that takes room</h2><ul class="big-list">' + words(5) + '</ul><p>' + words(1).replace(/<\/?li>/g, '') + ' and a closing paragraph with more words.</p><ul class="big-list">' + words(3) + '</ul></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const ctrlZ = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(500); };
    const bring = kind => evaluate(`(async () => { const blob = await (await fetch(${JSON.stringify(photo)})).blob(); const dt = new DataTransfer(); dt.items.add(new File([blob], 'holiday.png', { type: blob.type })); document.body.focus();
      if (${JSON.stringify(kind)} === 'paste') document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      else { const t = document.querySelector('.editor-canvas .scene, .editor-canvas section') || document.querySelector('.editor-canvas'); t.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: 300, clientY: 300 })); }
      return 1; })()`);
    const picState = () => evaluate(`(() => { const scene = document.querySelector('.editor-canvas section.scene.is-active, .editor-canvas section.scene') ; const img = [...document.querySelectorAll('.editor-canvas img[data-asset]')].find(i => /holiday/.test(i.getAttribute('data-asset'))); if (!img || !scene) return null;
      const frame = img.closest('.image-frame') || img, f = frame.getBoundingClientRect(), s = scene.getBoundingClientRect(), t = scene.querySelector('h1, h2'), tb = t && t.getBoundingClientRect();
      const texts = [...scene.querySelectorAll('h1, h2, li, p')].map(e => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; }).flat();
      const hit = texts.some(r => r.width > 1 && r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top);
      return { w: Math.round(f.width), h: Math.round(f.height), slideW: Math.round(s.width), ratio: +(f.width / f.height).toFixed(2), inside: f.left >= s.left - 1 && f.right <= s.right + 1 && f.top >= s.top - 1 && f.bottom <= s.bottom + 1, hit, free: frame.classList.contains('is-free') }; })()`);
    for (const [slide, kind] of [['e239-empty', 'paste'], ['e239-list', 'paste'], ['e239-full', 'paste'], ['e239-list', 'drop']]) {
      if (!await startEditor(1366, 768, false, deckFile, slide)) { problems.push('editor239: the editor did not open'); break; }
      await bring(kind); await sleep(3500);
      const got = await picState();
      check(got && got.w >= got.slideW * 0.3 && got.w <= got.slideW * 0.62 && Math.abs(got.ratio - 4 / 3) < 0.05 && got.inside && !got.hit, 'editor239: a ' + kind + 'ed photo on ' + slide + ' is not big (30 to 62% of the slide wide, 4:3), on the slide and clear of the texts ' + JSON.stringify(got));
    }
    // Hide logo (Slide tab): the canvas stage takes the mark at once and undo takes it away again
    if (await startEditor(1366, 768, false, deckFile, 'e239-list')) {
      const tabs = 'panel tabs';
      if (!await evaluate(`!!document.querySelector('[data-slide-field="hideLogo"]')`)) for (let i = 0; i < 8 && !await evaluate(`!!document.querySelector('[data-slide-field="hideLogo"]')`); i++) { await evaluate(`(b => b && b.click())([...document.querySelectorAll('.editor-panel [role="tab"]')][${i}]); 1`); await sleep(400); }
      const box = () => evaluate(`document.querySelector('[data-slide-field="hideLogo"]')`);
      if (!await box()) problems.push('editor239: no Hide logo box in the panel ' + JSON.stringify(tabs));
      else {
        const marked = () => evaluate(`document.querySelector('.editor-stage').hasAttribute('data-hide-logo')`);
        check(!await marked(), 'editor239: the canvas starts with the logo hidden');
        await evaluate(`document.querySelector('[data-slide-field="hideLogo"]').click(); 1`); await sleep(500);
        check(await marked(), 'editor239: ticking Hide logo did not hide the logo on the canvas at once');
        await ctrlZ();
        check(!await marked(), 'editor239: Undo did not bring the logo back on the canvas');
      }
    } else problems.push('editor239: the editor did not open for Hide logo');
}

/** The part final239. */
export async function final239(ctx) {
  const { here, page, folder, call, evaluate, problems, press, middle, click, check, startEditor } = ctx;
    // ---- Round 239, final review: a picture put into a layout's place stays there (drop on the placeholder, Replace), never lifted out; a full-bleed photo stays
    // full; a pasted photo keeps away from an empty "Your image here"; a tiny picture is not blown up; a dropped picture goes where it was dropped
    const template = (file, name, as) => { const text = readFileSync(join(here, '..', 'src', 'templates', file), 'utf8'), at = text.indexOf('data-name="' + name + '"'); return text.slice(text.lastIndexOf('<section', at), text.indexOf('</section>', at) + 10).replace(name, as).replace(/ data-category="[^"]*"/, ''); };
    const shortList = (name, extra = '') => `<section class="scene" data-name="${name}" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul>${extra}</div></section>`;
    const slidesHtml = template('layouts.html', 'template-image', 'f239-story') + template('layouts-4b.html', 'template-photo-full', 'f239-full') + template('layouts.html', 'template-image', 'f239-story2') +
      shortList('f239-list') + shortList('f239-drop') + shortList('f239-tall', '<p>' + 'A closing line that says what happens next. '.repeat(3) + '</p><ul class="big-list"><li>Fourth point</li><li>Fifth point</li></ul>');
    const deckFile = join(folder, 'final239.html');
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const pictures = { photo: [4000, 3000], tiny: [48, 36] };
    const fileOf = kind => `await (async () => { const c = document.createElement('canvas'); [c.width, c.height] = ${JSON.stringify(pictures[kind])}; const x = c.getContext('2d'); x.fillStyle = '#2a6'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#a42'; x.fillRect(c.width / 8, c.height / 8, c.width / 2, c.height / 2); const blob = await new Promise(d => c.toBlob(d, 'image/png')); return new File([blob], 'holiday-${kind}.png', { type: 'image/png' }); })()`;
    // a drop at a point of the slide or of an element (`on`; fractions of its width and height); a paste; a Replace through the Element tab's button (the file picker answered at once)
    const drop = (kind, [fx, fy], on = '') => evaluate(`(async () => { const file = ${fileOf(kind)}; const dt = new DataTransfer(); dt.items.add(file);
      const scene = document.querySelector('.editor-canvas section.scene'), s = (${JSON.stringify(on)} ? document.querySelector(${JSON.stringify(on)}) : scene).getBoundingClientRect();
      const x = s.left + s.width * ${fx}, y = s.top + s.height * ${fy};
      const under = document.elementFromPoint(x, y) || scene; under.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y })); under.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y })); return [x, y]; })()`);
    const paste = kind => evaluate(`(async () => { const dt = new DataTransfer(); dt.items.add(${fileOf(kind)}); document.body.focus(); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })()`);
    const replace = async (kind, selector, [fx, fy] = [0.5, 0.5]) => {   // (a press at that point of the picture selects it)
      const at = await evaluate(`(e => e && (r => [r.left + r.width * ${fx}, r.top + r.height * ${fy}])(e.getBoundingClientRect()))(document.querySelector(${JSON.stringify(selector)}))`);
      if (!at) return false;
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
      await sleep(600);
      await evaluate(`window.__pick = ${fileOf(kind).replace(/^await /, '')}; HTMLInputElement.prototype.click = (click => function () { if (this.type !== 'file') return click.call(this); window.__pick.then(file => { const dt = new DataTransfer(); dt.items.add(file); this.files = dt.files; this.dispatchEvent(new Event('change')); }); })(HTMLInputElement.prototype.click); 1`);
      return evaluate(`(b => { if (!b) return false; b.click(); return true; })([...document.querySelectorAll('[data-action="replace-image"]')].find(b => b.getClientRects().length))`);
    };
    const state = name => evaluate(`(() => { const scene = document.querySelector('.editor-canvas section.scene'), s = scene.getBoundingClientRect(), k = s.width / scene.offsetWidth;
      const img = [...scene.querySelectorAll('img[data-asset]')].reverse().find(i => /holiday/.test(i.getAttribute('data-asset'))); if (!img) return null;
      const frame = img.closest('.image-frame') || img, f = frame.getBoundingClientRect(), slot = scene.querySelector('.image-placeholder'), p = slot && slot.getBoundingClientRect();
      const texts = [...scene.querySelectorAll('h1, h2, li, p, .eyebrow')].filter(e => !frame.contains(e)).flatMap(e => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; });
      const meets = r => r.width > 1 && r.left < f.right - 1 && r.right > f.left + 1 && r.top < f.bottom - 1 && r.bottom > f.top + 1;
      return { free: frame.classList.contains('is-free'), bleed: frame.matches('.is-bleed.is-full'), parent: frame.parentElement.className, index: [...frame.parentElement.children].indexOf(frame), w: f.width / k, h: f.height / k, cx: (f.left + f.width / 2 - s.left) / k, cy: (f.top + f.height / 2 - s.top) / k,
        slideW: s.width / k, slideH: s.height / k, cover: f.width >= s.width - 2 && f.height >= s.height - 2, hitText: texts.some(meets), hitSlot: !!p && meets(p), natural: img.naturalWidth }; })()`);
    const open = async slide => { if (!await startEditor(1366, 768, false, deckFile, slide)) { problems.push('final239: the editor did not open on ' + slide); return false; } return true; };
    // 1. "Image with a story": a photo dropped on its placeholder fills the place in the two columns, and Replace keeps it there
    if (await open('f239-story')) {
      await drop('photo', [0.5, 0.5], '.editor-canvas .image-placeholder'); await sleep(3000);
      let got = await state();
      check(got && !got.free && /two-columns/.test(got.parent), 'final239: a photo dropped on the placeholder of "Image with a story" left its place in the layout ' + JSON.stringify(got));
      check(await replace('photo', '.editor-canvas .two-columns .image-frame'), 'final239: no Replace button for the picture of "Image with a story"');
      await sleep(3000); got = await state();
      check(got && !got.free && /two-columns/.test(got.parent), 'final239: Replace on the picture of "Image with a story" took it out of the layout ' + JSON.stringify(got));
    }
    // 1b. the full photo layout: filled and replaced it stays full-bleed (the whole slide, not a free box)
    if (await open('f239-full')) {
      await drop('photo', [0.1, 0.1], '.editor-canvas .image-placeholder'); await sleep(3000);   // (a corner: the words lie over its middle)
      let got = await state();
      check(got && !got.free && got.bleed && got.cover, 'final239: a photo dropped on the full photo layout is not full-bleed ' + JSON.stringify(got));
      check(await replace('photo', '.editor-canvas .image-frame.is-bleed', [0.1, 0.1]), 'final239: no Replace button for the full photo');
      await sleep(3000); got = await state();
      check(got && !got.free && got.bleed && got.cover, 'final239: Replace on the full photo made it a free box ' + JSON.stringify(got));
    }
    // 3. a photo pasted on a slide whose placeholder is still empty: never over "Your image here" or the words
    if (await open('f239-story2')) {
      await paste('photo'); await sleep(3500);
      const got = await state();
      check(got && !got.hitSlot && !got.hitText, 'final239: a pasted photo lies over the empty placeholder or the words ' + JSON.stringify(got));
    }
    // 4. a tiny picture (48 x 36) is at most 1.5 times its own size, in the flow and placed freely
    for (const slide of ['f239-list', 'f239-tall']) {
      if (!await open(slide)) continue;
      await paste('tiny'); await sleep(3000);
      const got = await state();
      check(got && got.w <= 48 * 1.5 + 2, 'final239: a 48 px picture pasted on ' + slide + ' was blown up ' + JSON.stringify(got));
    }
    // 10. a dropped picture goes where it was dropped: placed freely, near the drop point (not over the words); in the flow, after the block above the point
    const near = [];
    for (const point of [[0.8, 0.3], [0.8, 0.85]]) {
      if (!await open('f239-tall')) continue;
      await drop('photo', point); await sleep(3500);
      const got = await state();
      near.push(got);
      check(got && got.free && !got.hitText, 'final239: a photo dropped on a full slide is not placed freely clear of the words ' + JSON.stringify(got));
    }
    if (near.length === 2 && near[0] && near[1]) check(near[0].cy < near[1].cy - 40 && near[0].cx > near[0].slideW / 2 && near[1].cx > near[1].slideW / 2, 'final239: a photo dropped high or low on the right lands in the same place (the drop point is ignored) ' + JSON.stringify(near.map(n => [Math.round(n.cx), Math.round(n.cy)])));
    if (await open('f239-drop')) {
      const before = await evaluate(`[...document.querySelector('.editor-canvas section.scene > .content').children].map(e => e.tagName).join(' ')`);
      await drop('tiny', [0.9, 0.5], '.editor-canvas section.scene h2'); await sleep(3000);   // (on the title's row, right of its words)
      const got = await state();
      check(got && !got.free && got.index === 1, 'final239: a small picture dropped between the title and the list did not go after the title (' + before + ') ' + JSON.stringify(got));
    }
}

/** The part cards239. */
export async function cards239(ctx) {
  const { page, folder, call, evaluate, waitFor, viewport, middle, check } = ctx;
    // ---- Round 239, final review: cards (3, 4, 5, cols-4, cols-5) and a 5-item agenda in en, nl and fr: no word of up to 16 letters broken in the middle, nothing out of its card or below the slide
    const words = {
      en: [['Responsibilities', 'Our customer service answers insurance questions within twenty-four hours'], ['Accessibility', 'Recommendations for professional organisations'], ['Sustainability', 'Energy savings in office buildings and warehouses'], ['Collaboration', 'Quarterly reports and multiannual budgets'], ['Transparency', 'Understandable information for everyone']],
      nl: [['Klanttevredenheid', 'Onze klantenservice beantwoordt verzekeringsvragen binnen vierentwintig uur'], ['Opmerkingen', 'Ondersteuning voor alle medewerkers en vrijwilligers'], ['Duurzaamheid', 'Energiebesparing in kantoorgebouwen'], ['Samenwerking', 'Kwartaalrapporten en meerjarenbegroting'], ['Toegankelijkheid', 'Begrijpelijke informatie voor iedereen']],
      fr: [['Responsabilités', 'Nos conseillers répondent aux questions d’assurance en vingt-quatre heures'], ['Développement', 'Recommandations professionnelles pour les établissements'], ['Accessibilité', 'Informations compréhensibles pour tous les utilisateurs'], ['Collaboration', 'Rapports trimestriels et prévisions budgétaires pluriannuelles'], ['Durabilité', 'Mesures d’économie d’énergie']],
    };
    const longAgenda = {   // (the reviewer's long Dutch and French lines: the agenda still ends on the slide; words longer than 16 letters may break)
      en: words.en,
      nl: [['Klanttevredenheid', 'Onze klantenservicemedewerkers beantwoorden verzekeringsvragen binnen vierentwintig uur'], ['Verantwoordelijkheden', 'Arbeidsongeschiktheidsverzekering voor alle medewerkers'], ['Duurzaamheid', 'Energiebesparingsmaatregelen in kantoorgebouwen'], ['Samenwerking', 'Kwartaalrapportages en meerjarenbegrotingen'], ['Toegankelijkheid', 'Gebruiksvriendelijkheid voor iedereen']],
      fr: [['Responsabilités', 'Nos conseillers répondent aux questions d’assurance en vingt-quatre heures'], ['Développement', 'Anticonstitutionnellement et internationalisation des compétences'], ['Accessibilité', 'Recommandations professionnelles pour les établissements'], ['Collaboration', 'Rapports trimestriels et prévisions budgétaires pluriannuelles'], ['Durabilité', 'Mesures d’économie d’énergie']],
    };
    const icon = '<div class="card-icon"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 4h18v12H3z"/></svg></div>';
    const cards = (list, n, cls, withIcon) => `<div class="cards${cls}">${list.slice(0, n).map(([b, s]) => `<div class="card">${withIcon ? icon : ''}<b>${b}</b><span>${s}</span></div>`).join('')}</div>`;
    const agendaOf = list => `<div class="agenda">${list.map(([b, s]) => `<div class="agenda-item"><div class="agenda-number"></div><b>${b}</b><small>${s}</small></div>`).join('')}</div>`;
    const measure = name => evaluate(`(() => { const s = document.querySelector('#stage > section.scene[data-name="${name}"]'); if (!s) return ['no slide']; const sr = s.getBoundingClientRect(), out = [];
      s.querySelectorAll('.card, .agenda-item').forEach((c, i) => { const cr = c.getBoundingClientRect();
        if (c.scrollHeight > c.clientHeight + 2 || c.scrollWidth > c.clientWidth + 2) out.push('item ' + i + ' overflows');
        if (cr.bottom > sr.bottom + 1) out.push('item ' + i + ' ends ' + Math.round(cr.bottom - sr.bottom) + ' px below the slide');
        c.querySelectorAll('b, span, small').forEach(e => [...e.childNodes].filter(n => n.nodeType === 3).forEach(n => { const re = /[^\\s-]+/g; let m; while ((m = re.exec(n.textContent))) { if (m[0].length > 16) continue; const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); if (new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size > 1) out.push(e.tagName.toLowerCase() + ' ' + i + ' breaks "' + m[0] + '"'); } }));
      }); return out; })()`);
    const html = readFileSync(page, 'utf8');
    for (const lang of ['en', 'nl', 'fr']) {
      const list = words[lang];
      const slides = [[3, ''], [4, ''], [5, ''], [4, ' cols-4'], [5, ' cols-5']].map(([n, cls], i) => `<section class="scene" data-name="c239-${i}" data-title="Cards"><div class="content"><h2>Cards</h2>${cards(list, n, cls + (i > 2 ? ' draw-icons' : ''), i > 2)}</div></section>`).join('') +
        `<section class="scene" data-name="c239-ag" data-title="Agenda"><div class="content"><h2>Agenda</h2>${agendaOf(list)}</div></section><section class="scene" data-name="c239-agl" data-title="Agenda"><div class="content"><h2>Agenda</h2>${agendaOf(longAgenda[lang])}</div></section>`;
      const file = join(folder, 'cards239-' + lang + '.html');
      writeFileSync(file, html.replace('<html lang="en"', '<html lang="' + lang + '"').replace('<!-- ==================== END OF THE SLIDES', slides + '<!-- ==================== END OF THE SLIDES'));
      for (const [width, height] of [[960, 540], [1366, 768], [1920, 1080]]) {
        await viewport(width, height);
        await openDeck({ call, waitFor }, file); await sleep(600);
        for (const name of ['c239-0', 'c239-1', 'c239-2', 'c239-3', 'c239-4', 'c239-ag', 'c239-agl']) {
          await evaluate(`location.hash = '#${name}'; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === '${name}'`, 1300); await quiet(evaluate, 1300);   // (round 310: shown and still, at most the old 1.3 s)
          const found = await measure(name);
          check(!found.length, `cards239: ${lang} ${width}x${height} ${name}: ${found.join(' | ')}`);
        }
      }
    }
    // the shipped slides with cards and the agenda, in nl and fr, at the smallest size
    await viewport(960, 540);
    for (const lang of ['nl', 'fr']) {
      await call('Page.navigate', { url: pathToFileURL(page).href + '?lang=' + lang }); await waitFor(`!!document.querySelector('#stage > section.scene.is-active')`, 60000); await sleep(800);
      for (const name of ['agenda', 'cockpit', 'in-the-room', 'share']) {
        await evaluate(`location.hash = '#${name}'; 1`); await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === '${name}'`, 1500); await quiet(evaluate, 1500);   // (round 310: shown and still, at most the old 1.5 s)
        const found = await measure(name);
        check(!found.length, `cards239: shipped ${lang} ${name}: ${found.join(' | ')}`);
      }
    }
}

/** The part editor241. */
export async function editor241(ctx) {
  const { here, page, folder, call, evaluate, waitFor, problems, press, middle, mouse, click, drag, check, startEditor } = ctx;
    // ---- Round 241 editor: direct manipulation (a drag inside the selected card moves the card, a click takes the part; Alt+drag leaves a copy; the arrows nudge 1 % and 5 %;
    // Esc steps out one level), a screenshot pasted into a text becomes a free picture, a PDF-only paste adds nothing, a menu of the menu bar closes for Ctrl+K, typing on + Add reaches its search
    const deckFile = join(folder, 'editor241.html');
    const slidesHtml = '<section class="scene" data-name="e241-free" data-title="Free"><div class="content"><h2>A slide with a free box</h2></div><p class="text-box is-free" style="--x: 300px; --y: 600px; --w: 420px">Free words here</p></section>' +
      '<section class="scene" data-name="e241-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0, commands) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk, ...(commands ? { commands } : {}) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
    const ctrlZ = () => keyDown('z', 'KeyZ', 90, 2);
    const selectedIs = () => evaluate(`(s => s ? (s.className || '').replace(/\\s*is-editor-selected/, '').trim() || s.tagName : null)(document.querySelector('.editor-canvas .is-editor-selected'))`);
    const labels = () => evaluate(`[...document.querySelectorAll('.editor-canvas .stats > .stat .stat-label')].map(e => e.textContent.trim())`);
    const at = selector => middle(`document.querySelector(${JSON.stringify(selector)})`);
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    const shot = await evaluate(`(async () => { const c = document.createElement('canvas'); c.width = 1200; c.height = 800; const x = c.getContext('2d'); x.fillStyle = '#36c'; x.fillRect(0, 0, 1200, 800); return await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png')); })()`);
    const pasteInto = (where, files) => evaluate(`(async () => { const dt = new DataTransfer(); ${files}; const t = ${where}; t.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })()`);
    const pictures = () => evaluate(`document.querySelectorAll('.editor-canvas img[data-asset]:not(.logo img)').length`);
    // 1. the numbers slide: the first click on a card's words takes the card; a drag from its number moves the card (not the number); one Undo puts it back
    if (!await startEditor(1366, 768, false, deckFile, 'numbers')) { problems.push('editor241: the editor did not open'); return; }
    const order = await evaluate(`[...document.querySelectorAll('.editor-bar-group.is-history > button')].map(b => b.dataset.action).join(' ')`);
    check(order === 'undo redo history', 'editor241: the steps list button is not after Redo (' + order + ')');
    const before = await labels();
    const label = await at('.editor-canvas .stats > .stat:nth-child(1) .stat-label');
    await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`); await sleep(300);
    check(/\bstat\b/.test(await selectedIs() || ''), 'editor241: the first click on a card\'s words did not take the card (' + await selectedIs() + ')');
    const number = await at('.editor-canvas .stats > .stat:nth-child(1) .count-up'), third = await at('.editor-canvas .stats > .stat:nth-child(3)');
    if (!label || !number || !third) problems.push('editor241: no cards on the numbers slide');
    else {
      await drag(number[0], number[1], third[0] + 40, third[1], 24); await sleep(600);
      const after = await labels();
      const numbersHome = await evaluate(`[...document.querySelectorAll('.editor-canvas .stats > .stat')].every(s => s.querySelectorAll('.stat-value .count-up').length === 1)`);
      check(after.length === before.length && after[0] !== before[0] && after.includes(before[0]) && numbersHome, 'editor241: a drag from the number of the selected card did not move the card ' + JSON.stringify({ before, after, numbersHome }));
      await ctrlZ(); await sleep(500);
      check(JSON.stringify(await labels()) === JSON.stringify(before), 'editor241: one Undo did not put the moved card back ' + JSON.stringify(await labels()));
      // a click without moving on the number of the selected card takes the number; Esc steps out to the card, then to nothing
      await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(2) .stat-label')`); await sleep(300);
      await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(2) .count-up')`); await sleep(300);
      check(/count-up/.test(await selectedIs() || ''), 'editor241: a click on the number of the selected card did not take the number (' + await selectedIs() + ')');
      await blurText(); await press('Escape'); await sleep(300);
      check(/\bstat\b/.test(await selectedIs() || ''), 'editor241: Esc on the number did not step out to its card (' + await selectedIs() + ')');
      await press('Escape'); await sleep(300);
      check(await selectedIs() === null && await evaluate(`!!document.querySelector('.editor:not([hidden]) .editor-canvas')`), 'editor241: the second Esc did not leave nothing selected (or closed the editor) ' + await selectedIs());
      // a screenshot pasted with nothing selected lies inside the slide's margin, not flush at its edge over the cards
      await pasteInto('document.body', `dt.items.add(new File([await (await fetch(${JSON.stringify(shot)})).blob()], 'image.png', { type: 'image/png' }))`); await sleep(3000);
      const pasted = await evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene'), img = [...s.querySelectorAll('img[data-asset]')].find(i => /pasted/.test(i.getAttribute('data-asset'))), f = img && img.closest('.image-frame'); if (!f) return null; const a = s.getBoundingClientRect(), b = f.getBoundingClientRect(), k = a.width / s.offsetWidth;
        return { free: f.classList.contains('is-free'), gaps: [b.left - a.left, a.right - b.right, b.top - a.top, a.bottom - b.bottom].map(v => Math.round(v / k)) }; })()`);
      check(pasted && pasted.free && pasted.gaps.every(g => g >= 39), 'editor241: a screenshot pasted on the numbers slide is not placed freely inside the margin ' + JSON.stringify(pasted));
      await ctrlZ(); await sleep(500);
      // Esc on a button of the panel gives the keyboard back to the slide first; the editor stays open
      await evaluate(`(b => b && b.focus())([...document.querySelectorAll('.editor-panel button')].find(b => b.getClientRects().length)); 1`);
      await press('Escape'); await sleep(300);
      check(await evaluate(`!!document.querySelector('.editor-canvas') && document.querySelector('.editor-canvas').contains(document.activeElement) && !document.querySelector('.editor').hidden`), 'editor241: Esc on a panel button did not give the keyboard back to the slide ' + await evaluate(`document.activeElement && document.activeElement.className`));
    }
    // 2. the menu bar: an open menu closes when Ctrl+K opens Find an action
    await evaluate(`document.querySelector('.editor-menubar button').click(); 1`); await sleep(400);
    const menuOpen = await evaluate(`!!document.querySelector('.editor-menubar button[aria-expanded="true"]')`);
    await keyDown('k', 'KeyK', 75, 2); await sleep(500);
    const both = await evaluate(`({ menu: !!document.querySelector('.editor-menubar button[aria-expanded="true"]') || document.querySelector('.editor').classList.contains('has-menu-open'), palette: !!document.querySelector('.command-palette, [aria-modal="true"]') })`);
    check(menuOpen && both.palette && !both.menu, 'editor241: a menu of the menu bar stayed open under Find an action ' + JSON.stringify({ menuOpen, ...both }));
    await press('Escape'); await sleep(400);
    // 3. the free box: Alt+drag leaves a copy (one Undo takes it away), the arrows nudge 1 % (Shift 5 %), one Undo for a run of presses
    if (await startEditor(1366, 768, false, deckFile, 'e241-free')) {
      const boxes = () => evaluate(`document.querySelectorAll('.editor-canvas .text-box.is-free').length`);
      const place = () => evaluate(`(e => e ? [parseFloat(e.style.getPropertyValue('--x')), parseFloat(e.style.getPropertyValue('--y'))] : null)(document.querySelector('.editor-canvas .text-box.is-free.is-editor-selected') || document.querySelector('.editor-canvas .text-box.is-free'))`);
      await click(`document.querySelector('.editor-canvas .text-box.is-free')`); await sleep(300); await blurText();
      const box = await at('.editor-canvas .text-box.is-free');
      const count = await boxes();
      await mouse('mouseMoved', box[0], box[1], { button: 'none', modifiers: 1 }); await mouse('mousePressed', box[0], box[1], { modifiers: 1 });
      for (let i = 1; i <= 16; i++) { await mouse('mouseMoved', box[0] + 12 * i, box[1], { buttons: 1, modifiers: 1 }); await sleep(16); }
      await mouse('mouseReleased', box[0] + 192, box[1], { modifiers: 1 }); await sleep(600);
      check(await boxes() === count + 1, 'editor241: Alt+drag did not leave a copy of the free box (' + count + ' → ' + await boxes() + ')');
      await ctrlZ(); await sleep(500);
      check(await boxes() === count, 'editor241: one Undo did not take the Alt+drag copy away (' + await boxes() + ')');
      await click(`document.querySelector('.editor-canvas .text-box.is-free')`); await sleep(300); await blurText();
      const start = await place();
      await keyDown('ArrowRight', 'ArrowRight', 39); await keyDown('ArrowRight', 'ArrowRight', 39);
      await keyDown('ArrowDown', 'ArrowDown', 40, 8);
      const moved = await place(), slide = await evaluate(`(s => [s.offsetWidth, s.offsetHeight])(document.querySelector('.editor-canvas section.scene'))`);
      check(start && moved && moved[0] - start[0] === 2 * Math.round(slide[0] * .01) && moved[1] - start[1] === Math.round(slide[1] * .05), 'editor241: the arrows did not nudge 1 % (Shift 5 %) of the slide ' + JSON.stringify({ start, moved, slide }));
      await ctrlZ(); await sleep(500);
      const back = await place();
      check(back && back[0] === start[0] && back[1] === start[1], 'editor241: one Undo did not take a run of nudges back ' + JSON.stringify({ start, back }));
    } else problems.push('editor241: the editor did not open on the free slide');
    // 4. a screenshot pasted while a slide text is focused: a free picture, the title stays where it was; one Undo takes it away
    if (await startEditor(1366, 768, false, deckFile, 'e241-list')) {
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      const typing = await evaluate(`!!document.activeElement && document.activeElement.isContentEditable && document.activeElement.matches('h2')`);
      const titleTop = await evaluate(`Math.round(document.querySelector('.editor-canvas h2').getBoundingClientRect().top)`), count = await pictures();
      await pasteInto('document.activeElement', `dt.items.add(new File([await (await fetch(${JSON.stringify(shot)})).blob()], 'image.png', { type: 'image/png' }))`); await sleep(3000);
      const got = await evaluate(`(() => { const img = [...document.querySelectorAll('.editor-canvas img[data-asset]')].find(i => /pasted/.test(i.getAttribute('data-asset'))); const frame = img && img.closest('.image-frame'); return { free: !!frame && frame.classList.contains('is-free'), title: Math.round(document.querySelector('.editor-canvas h2').getBoundingClientRect().top), words: document.querySelector('.editor-canvas h2').textContent }; })()`);
      check(typing && await pictures() === count + 1 && got.free && Math.abs(got.title - titleTop) <= 1 && got.words === 'Three points', 'editor241: a screenshot pasted into the focused title is not a free picture, or the title moved ' + JSON.stringify({ typing, count, now: await pictures(), titleTop, ...got }));
      await ctrlZ(); await sleep(500);
      check(await pictures() === count, 'editor241: one Undo did not take the pasted screenshot away');
      // a PDF-only paste after a copy adds nothing (never the element copied before)
      await click(`document.querySelector('.editor-canvas li')`); await sleep(300); await blurText();
      await keyDown('c', 'KeyC', 67, 2, ['copy']); await sleep(300);
      const items = await evaluate(`document.querySelectorAll('.editor-canvas section.scene *').length`);
      await pasteInto('document.body', `dt.items.add(new File(['%PDF-1.4'], 'report.pdf', { type: 'application/pdf' }))`); await sleep(1200);
      check(await evaluate(`document.querySelectorAll('.editor-canvas section.scene *').length`) === items && await pictures() === count, 'editor241: a PDF-only paste added something to the slide');
    } else problems.push('editor241: the editor did not open on the list slide');
    // 5. + Add on a tablet: the first tile has the keyboard; typed letters go into the search field
    if (await startEditor(1024, 768, true, deckFile, 'e241-list')) {
      await evaluate(`document.querySelector('[data-action="insert-menu"], .editor-insert-button')?.click(); 1`); await sleep(700);
      const onTile = await evaluate(`!!document.activeElement && document.activeElement.matches('.gallery-tile')`);
      await keyDown('q', 'KeyQ', 81); await call('Input.insertText', { text: '' });
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'u', code: 'KeyU', text: 'u', windowsVirtualKeyCode: 85 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'u', code: 'KeyU', windowsVirtualKeyCode: 85 }); await sleep(300);
      const typed = await evaluate(`({ open: !!document.querySelector('.editor-insert-menu'), value: (document.querySelector('.insert-search') || {}).value, focused: document.activeElement === document.querySelector('.insert-search') })`);
      check(onTile && typed.open && typed.focused && typed.value === 'qu', 'editor241: letters typed on a tile of + Add did not reach its search field ' + JSON.stringify({ onTile, ...typed }));
    } else problems.push('editor241: the editor did not open on the tablet');
    // 6. the Form view in French on a 320 px phone: fields and notes carry lang="fr", the chapter label is the French title, the language notice wraps, the notes have no resize grip
    if (await startEditor(320, 640, true, deckFile, 'numbers', '?lang=fr')) {
      await waitFor(`document.querySelector('.editor').classList.contains('is-form-view') && !!document.querySelector('.editor-form-input.is-notes')`, 8000);
      const form = await evaluate(`(() => { const notes = [...document.querySelectorAll('.editor-form-input.is-notes')], fields = [...document.querySelectorAll('.editor-form-input:not(.is-notes)')], note = document.querySelector('.editor-form > .editor-lang-note');
        return { notes: notes.length, notesFr: notes.filter(n => n.lang === 'fr').length, fields: fields.length, fieldsFr: fields.filter(n => n.lang === 'fr').length, where: [...document.querySelectorAll('.editor-form-where')].map(w => w.textContent).join(' | '), resize: notes[0] && getComputedStyle(notes[0]).resize,
          note: note && !note.hidden ? { wraps: getComputedStyle(note).whiteSpace !== 'nowrap', cut: note.scrollWidth > note.clientWidth + 1 } : null }; })()`);
      check(form.notes > 0 && form.notesFr === form.notes && form.fields > 0 && form.fieldsFr === form.fields && /Voyez-le/.test(form.where) && form.resize === 'none' && (!form.note || (form.note.wraps && !form.note.cut)), 'editor241: the French Form view: lang, chapter title, notice or notes grip wrong ' + JSON.stringify(form).slice(0, 400));
    } else problems.push('editor241: the editor did not open in French on a phone');
}

/** The part editor242. */
export async function editor242(ctx) {
  const { here, page, folder, call, evaluate, waitFor, problems, press, middle, mouse, click, drag, check, startEditor } = ctx;
    // ---- Round 242 editor: Alt or Ctrl+drag copies a block of the layout too (and Ctrl+D repeats the distance), Alt during a drag no longer places freely, a drop of several pictures
    // becomes a tidy gallery (one undo step), the arrows stop at the slide's edge, the Form view keeps the keyboard, Make this file smaller starts on Done, an upright window with a mouse
    // gets the slide strip, its own icon for Make smaller, typing on + Add goes in at the caret, and a finger's drag of a card still only reorders
    const deckFile = join(folder, 'editor242.html');
    const slidesHtml = '<section class="scene" data-name="e242-free" data-title="Free"><div class="content"><h2>A slide with a free box</h2></div><p class="text-box is-free" style="--x: 300px; --y: 600px; --w: 300px">Free words here</p></section>' +
      '<section class="scene" data-name="e242-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(200); };
    const ctrlZ = () => keyDown('z', 'KeyZ', 90, 2);
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    const stats = () => evaluate(`[...document.querySelectorAll('.editor-canvas .stats .stat')].map(s => (s.classList.contains('is-free') ? 'free:' : '') + s.querySelector('.stat-label').textContent.trim())`);
    /** A mouse drag that holds `downMods` at the press and `moveMods` on the way (1 = Alt, 2 = Ctrl). */
    const dragWith = async (x1, y1, x2, y2, downMods, moveMods = downMods) => {
      await mouse('mouseMoved', x1, y1, { button: 'none', modifiers: downMods }); await mouse('mousePressed', x1, y1, { modifiers: downMods });
      for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', x1 + (x2 - x1) * i / 20, y1 + (y2 - y1) * i / 20, { buttons: 1, modifiers: moveMods }); await sleep(16); }
      await mouse('mouseReleased', x2, y2, { modifiers: moveMods }); await sleep(700);
    };
    // 1. E1: the numbers slide: Alt+drag of a card in the row leaves the card and puts a copy where it is dropped; one Undo; Ctrl+drag out of the row: a free copy, the card stays
    if (!await startEditor(1366, 768, false, deckFile, 'numbers')) { problems.push('editor242: the editor did not open'); return; }
    const before = await stats();
    await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`); await sleep(300); await blurText();
    const first = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .count-up')`), third = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(3)')`);
    await dragWith(first[0], first[1], third[0] + 60, third[1], 1);
    const copied = await stats();
    check(copied.length === before.length + 1 && copied[0] === before[0] && copied.filter(l => l === before[0]).length === 2 && !copied.some(l => l.startsWith('free:')), 'editor242: Alt+drag of a card in the row did not leave a copy in the row ' + JSON.stringify({ before, copied }));
    await ctrlZ(); await sleep(500);
    check(JSON.stringify(await stats()) === JSON.stringify(before), 'editor242: one Undo did not take the Alt+drag copy of the card away ' + JSON.stringify(await stats()));
    // Alt held only during the drag (not at the press): the card moves in the row, it is not placed freely and not copied
    await click(`document.querySelector('.editor-canvas h2')`); await sleep(300); await blurText();
    await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`); await sleep(300); await blurText();
    const again = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .count-up')`);
    await dragWith(again[0], again[1], third[0] + 60, third[1], 0, 1);
    const moved = await stats();
    check(moved.length === before.length && moved[0] !== before[0] && !moved.some(l => l.startsWith('free:')), 'editor242: Alt during a drag still placed the card freely (or copied it) ' + JSON.stringify(moved));
    await ctrlZ(); await sleep(500);
    // Ctrl at the press and pulled far out of the row: a free copy where it lands, the card stays in the row; one Undo
    await click(`document.querySelector('.editor-canvas h2')`); await sleep(300); await blurText();
    await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(2) .stat-label')`); await sleep(300); await blurText();
    const second = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(2) .count-up')`);
    const slideBox = await evaluate(`(r => [r.left, r.top, r.width, r.height])(document.querySelector('.editor-canvas section.scene').getBoundingClientRect())`);
    await dragWith(second[0], second[1], second[0], slideBox[1] + slideBox[3] * 0.12, 2);
    const out = await stats();
    check(out.length === before.length + 1 && out.filter(l => l.startsWith('free:')).length === 1 && out.filter(l => !l.startsWith('free:')).length === before.length, 'editor242: Ctrl+drag out of the row did not leave the card and place a free copy ' + JSON.stringify(out));
    await ctrlZ(); await sleep(500);
    check(JSON.stringify(await stats()) === JSON.stringify(before), 'editor242: one Undo did not take the Ctrl+drag copy back ' + JSON.stringify(await stats()));
    // 2. E1: the free box: Alt+drag leaves a copy, and Ctrl+D then puts the next copy the same distance further (smart repeat)
    if (await startEditor(1366, 768, false, deckFile, 'e242-free')) {
      const places = () => evaluate(`[...document.querySelectorAll('.editor-canvas .text-box.is-free')].map(e => Math.round(parseFloat(e.style.getPropertyValue('--x'))))`);
      await click(`document.querySelector('.editor-canvas .text-box.is-free')`); await sleep(300); await blurText();
      const box = await middle(`document.querySelector('.editor-canvas .text-box.is-free')`);
      await dragWith(box[0], box[1], box[0] + 150, box[1], 1);
      await keyDown('d', 'KeyD', 68, 2); await sleep(500);
      const xs = (await places()).sort((a, b) => a - b);
      check(xs.length === 3 && xs[1] - xs[0] > 100 && Math.abs((xs[2] - xs[1]) - (xs[1] - xs[0])) <= 1, 'editor242: Ctrl+D after an Alt+drag copy did not repeat the same distance ' + JSON.stringify(xs));
      await ctrlZ(); await sleep(400); await ctrlZ(); await sleep(400);
      check((await places()).length === 1, 'editor242: two Undos did not take the drag copy and the Ctrl+D copy away ' + JSON.stringify(await places()));
      // 3. E6: thirty Shift+→ stop at the slide's right edge
      await click(`document.querySelector('.editor-canvas .text-box.is-free')`); await sleep(300); await blurText();
      for (let i = 0; i < 30; i++) await keyDown('ArrowRight', 'ArrowRight', 39, 8);
      const edge = await evaluate(`(s => { const e = s.querySelector('.text-box.is-free'), a = s.getBoundingClientRect(), b = e.getBoundingClientRect(); return Math.round((a.right - b.right) / (a.width / s.offsetWidth)); })(document.querySelector('.editor-canvas section.scene'))`);
      check(edge >= 0 && edge <= 2, 'editor242: the arrows moved the free box past the slide edge (gap ' + edge + ')');
      await ctrlZ(); await sleep(400);
      check(JSON.stringify(await places()) === '[300]', 'editor242: one Undo did not take the run of nudges back ' + JSON.stringify(await places()));
    } else problems.push('editor242: the editor did not open on the free slide');
    // 4. E5: three pictures dropped together on the list slide: a tidy gallery of free pictures, same size, none overlapping each other or the words; one Undo takes all away
    if (await startEditor(1366, 768, false, deckFile, 'e242-list')) {
      const made = await evaluate(`(async () => { const out = []; for (const colour of ['#36c', '#c63', '#3a6']) { const c = document.createElement('canvas'); c.width = 900; c.height = 600; const x = c.getContext('2d'); x.fillStyle = colour; x.fillRect(0, 0, 900, 600); out.push(await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png'))); } return out; })()`);
      const count = () => evaluate(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length`);
      await evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(made)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
        const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 3`, 8000); await sleep(800);
      const gallery = await evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene'), k = s.getBoundingClientRect().width / s.offsetWidth, a = s.getBoundingClientRect();
        const box = e => { const b = e.getBoundingClientRect(); return { l: (b.left - a.left) / k, t: (b.top - a.top) / k, w: b.width / k, h: b.height / k }; };
        const frames = [...s.querySelectorAll('.image-frame')].map(f => ({ free: f.classList.contains('is-free'), ...box(f) }));
        const words = [...s.querySelectorAll('h2, li')].map(box), hit = (p, q) => p.l < q.l + q.w - 1 && p.l + p.w > q.l + 1 && p.t < q.t + q.h - 1 && p.t + p.h > q.t + 1;
        return { frames: frames.length, free: frames.every(f => f.free), same: frames.every(f => Math.abs(f.w - frames[0].w) < 2 && Math.abs(f.h - frames[0].h) < 2), apart: frames.every((f, i) => frames.slice(i + 1).every(g => !hit(f, g))),
          clear: frames.every(f => words.every(w => !hit(f, w))), onSlide: frames.every(f => f.l >= 0 && f.t >= 0 && f.l + f.w <= s.offsetWidth + 1 && f.t + f.h <= s.offsetHeight + 1), selected: document.querySelectorAll('.editor-overlay .editor-group-box').length }; })()`);
      check(gallery.frames === 3 && gallery.selected === 3 && gallery.free && gallery.same && gallery.apart && gallery.clear && gallery.onSlide, 'editor242: three dropped pictures are no tidy gallery in the empty part of the slide ' + JSON.stringify(gallery));
      await ctrlZ(); await sleep(600);
      check(await count() === 0, 'editor242: one Undo did not take the whole gallery away (' + await count() + ' left)');
      // 5. E11: + Add: a letter typed on a tile goes in at the caret of its search field
      await evaluate(`document.querySelector('[data-action="insert-menu"], .editor-insert-button')?.click(); 1`); await sleep(700);
      await evaluate(`(s => { s.value = 'ab'; s.setSelectionRange(1, 1); })(document.querySelector('.insert-search')); (t => t && t.focus())(document.querySelector('.editor-insert-menu .gallery-tile')); 1`);
      const onTile = await evaluate(`!!document.activeElement && document.activeElement.matches('.gallery-tile')`);
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'x', code: 'KeyX', text: 'x', windowsVirtualKeyCode: 88 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'x', code: 'KeyX', windowsVirtualKeyCode: 88 }); await sleep(300);
      const typed = await evaluate(`(document.querySelector('.insert-search') || {}).value`);
      check(onTile && typed === 'axb', 'editor242: a letter typed on + Add did not go in at the caret of its search ' + JSON.stringify({ onTile, typed }));
      await press('Escape'); await sleep(400);
      // 6. E2, E3: Edit as form puts the keyboard in the current slide's first field; Esc there goes to the slide's card (not the page), and the editor stays open; back to the slide: the slide area
      await evaluate(`document.querySelector('.editor-form-switch').click(); 1`); await waitFor(`!!document.activeElement && !!document.activeElement.closest('.editor-form-card.is-current') && document.activeElement.matches('.editor-form-input')`, Math.max(3 * 900, 2000)); await quiet(evaluate, 900);
      const inField = await evaluate(`!!document.activeElement && !!document.activeElement.closest('.editor-form-card.is-current') && document.activeElement.matches('.editor-form-input')`);
      check(inField, 'editor242: Edit as form did not put the keyboard in the current slide\'s first field (' + await evaluate(`document.activeElement && (document.activeElement.className || document.activeElement.tagName)`) + ')');
      await press('Escape'); await sleep(400);
      const onCard = await evaluate(`({ card: !!document.activeElement && document.activeElement.matches('.editor-form-card.is-current'), open: !!document.querySelector('.editor.is-form-view') })`);
      check(onCard.card && onCard.open, 'editor242: Esc in the Form view sent the keyboard to the page (or closed the editor) ' + JSON.stringify(onCard));
      await evaluate(`document.querySelector('.editor-form-switch').click(); 1`); await sleep(900);
      check(await evaluate(`!document.querySelector('.editor.is-form-view') && document.querySelector('.editor-canvas').contains(document.activeElement)`), 'editor242: back to the slide view, the keyboard is not on the slide area (' + await evaluate(`document.activeElement && (document.activeElement.className || document.activeElement.tagName)`) + ')');
      // 7. E7, E9: File › Make this file smaller… starts on Done; its menu row has another icon than Pictures and media…
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="file"]').click(); 1`); await sleep(400);
      const icons = await evaluate(`[...['media-inventory', 'shrink-file']].map(c => (r => r && r.querySelector('svg') ? r.querySelector('svg').innerHTML : null)(document.querySelector('[data-command="' + c + '"]')))`);
      check(icons[0] && icons[1] && icons[0] !== icons[1], 'editor242: Pictures and media… and Make this file smaller… share one icon');
      await evaluate(`document.querySelector('[data-command="shrink-file"]').click(); 1`);
      await waitFor(`!!document.querySelector('.shrink-file-box')`, 5000); check(await waitFor(`!!document.activeElement && document.activeElement.matches('[data-action="close-dialog"]')`, Math.max(3 * 400, 2000)),  'editor242: Make this file smaller… did not start on Done (' + await evaluate(`document.activeElement && (document.activeElement.className || document.activeElement.tagName)`) + ')'); await quiet(evaluate, 400);
      await press('Escape'); await sleep(400);
    } else problems.push('editor242: the editor did not open on the list slide');
    // 8. E8: an upright window with a mouse (768 x 1024): the slide strip under the slide, the slide uses the room
    if (await startEditor(768, 1024, false, deckFile, 'e242-list')) {
      await sleep(600);
      const upright = await evaluate(`({ strip: document.querySelector('.editor').classList.contains('has-bottom') && !!document.querySelector('.editor-filmstrip .film-item') && document.querySelector('.editor-filmstrip').getClientRects().length > 0 })`);
      check(upright.strip, 'editor242: an upright window with a mouse shows no slide strip ' + JSON.stringify(upright));
    } else problems.push('editor242: the editor did not open upright');
    // 9. a finger on a tablet: a drag of a card in the row only moves it (no copy, not free); one Undo
    if (await startEditor(1024, 768, true, deckFile, 'numbers')) {
      const tap = async (x, y) => { await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(500); };
      const fingerDrag = async (x1, y1, x2, y2) => { await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] }); for (let i = 1; i <= 20; i++) { await call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / 20, y: y1 + (y2 - y1) * i / 20 }] }); await sleep(20); } await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(800); };
      const start = await stats();
      const card = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`), last = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(3)')`);
      await tap(card[0], card[1]); await blurText(); await sleep(900);   // (not a double tap)
      const picked = await evaluate(`!!document.querySelector('.editor-canvas .stats > .stat.is-editor-selected')`);
      const grip = await middle(`(h => h && h.getClientRects().length ? h : null)(document.querySelector('.editor-overlay .editor-move'))`);   // (a finger in the selected card takes its part: the card moves by its move handle)
      if (grip) await fingerDrag(grip[0], grip[1], last[0] + 40, last[1] + grip[1] - card[1]);
      const after = await stats();
      check(picked && grip && after.length === start.length && after[0] !== start[0] && !after.some(l => l.startsWith('free:')), 'editor242: a finger\'s drag of a card did not just move it in the row ' + JSON.stringify({ picked, grip, start, after }));
      await ctrlZ(); await sleep(500);
      check(JSON.stringify(await stats()) === JSON.stringify(start), 'editor242: one Undo did not put the card moved by a finger back ' + JSON.stringify(await stats()));
    } else problems.push('editor242: the editor did not open on the tablet');
    await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await call('Emulation.clearDeviceMetricsOverride');
}

/** The part editor243. */
export async function editor243(ctx) {
  const { here, page, folder, call, evaluate, waitFor, send, problems, press, middle, mouse, click, drag, check, startEditor } = ctx;
    // ---- Round 243 editor: Esc on the menu bar goes to the slide, a drop of many photos (a grid, or a slide of their own when the slide is full), grab a selected card anywhere
    // (a "+" when the drag copies; a finger too), the start card is modal, no extra scrollbar in the filmstrip, the bottom hint for a mouse, a gallery off a big "01", a paste and a pause start a new undo step
    const deckFile = join(folder, 'editor243.html');
    const slidesHtml = '<section class="scene" data-name="e243-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></section>' +
      '<section class="scene" data-name="e243-full" data-title="Full"><div class="content"><h2>A full slide</h2><div class="card" style="height: 640px"><p>Words everywhere</p></div></div></section>' +
      '<section class="scene" data-name="e243-type" data-title="Type"><div class="content"><h2>Typing here</h2><p class="lead">Start</p></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(200); };
    const ctrlZ = () => keyDown('z', 'KeyZ', 90, 2);
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    const stats = () => evaluate(`[...document.querySelectorAll('.editor-canvas .stats .stat')].map(s => (s.classList.contains('is-free') ? 'free:' : '') + s.querySelector('.stat-label').textContent.trim())`);
    const slideCount = () => evaluate(`document.querySelectorAll('.editor-slide-list > li').length`);
    const pictures = count => evaluate(`(async () => { const out = []; for (let i = 0; i < ${count}; i++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 37 + ' 60% 50%)'; x.fillRect(0, 0, 400, 300); out.push(await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png'))); } return out; })()`);
    const dropPictures = urls => evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(urls)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
      const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
    const frameCount = () => evaluate(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length`);
    /** The pictures on the canvas slide: tidy (same size, apart), on the slide, and clear of the words (`words`: a selector of the texts). */
    const galleryOf = words => evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene'), k = s.getBoundingClientRect().width / s.offsetWidth, a = s.getBoundingClientRect();
        const box = e => { const b = e.getBoundingClientRect(); return { l: (b.left - a.left) / k, t: (b.top - a.top) / k, w: b.width / k, h: b.height / k }; };
        const frames = [...s.querySelectorAll('.image-frame')].map(f => ({ free: f.classList.contains('is-free'), ...box(f) }));
        const ink = e => { if (e.matches('h1, h2, .section-number')) return [box(e)]; const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].map(b => ({ l: (b.left - a.left) / k, t: (b.top - a.top) / k, w: b.width / k, h: b.height / k })); };   // (a heading's row, a big number's box, a point's words)
        const words = [...s.querySelectorAll(${JSON.stringify(words)})].flatMap(ink), hit = (p, q) => p.l < q.l + q.w - 1 && p.l + p.w > q.l + 1 && p.t < q.t + q.h - 1 && p.t + p.h > q.t + 1;
        return { boxes: frames.map(f => [f.l, f.t, f.w, f.h].map(Math.round)), words: words.map(f => [f.l, f.t, f.w, f.h].map(Math.round)), frames: frames.length, free: frames.every(f => f.free), same: frames.every(f => Math.abs(f.w - frames[0].w) < 2 && Math.abs(f.h - frames[0].h) < 2), apart: frames.every((f, i) => frames.slice(i + 1).every(g => !hit(f, g))),
          clear: frames.every(f => words.every(w => !hit(f, w))), onSlide: frames.every(f => f.l >= 0 && f.t >= 0 && f.l + f.w <= s.offsetWidth + 1 && f.t + f.h <= s.offsetHeight + 1), rows: new Set(frames.map(f => Math.round(f.t))).size }; })()`);
    // 1. E1: Esc on a menu-bar button with no menu open: the keyboard goes to the slide area, the editor stays open
    if (!await startEditor(1366, 768, false, deckFile, 'e243-list')) { problems.push('editor243: the editor did not open'); return; }
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id]').focus(); 1`); await sleep(200);
    await press('Escape'); await sleep(300);
    const afterEsc = await evaluate(`({ open: !!document.querySelector('.editor:not([hidden])'), onSlide: !!document.activeElement && !!document.activeElement.closest('.editor-canvas, .editor-stage-area, .editor-main') && !document.activeElement.closest('.editor-menubar'), on: document.activeElement && (document.activeElement.className || document.activeElement.tagName) })`);
    check(afterEsc.open && afterEsc.onSlide, 'editor243: Esc on a menu-bar button did not send the keyboard to the slide ' + JSON.stringify(afterEsc));
    // 2. E2: eight photos dropped on the list slide: a tidy grid of free pictures off the words, in two rows; one Undo takes all away
    await dropPictures(await pictures(8));
    await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 8`, 10000); await sleep(900);
    const eight = await galleryOf('h2, li');
    check(eight.frames === 8 && eight.free && eight.same && eight.apart && eight.clear && eight.onSlide && eight.rows === 2, 'editor243: eight dropped photos are no tidy grid off the words ' + JSON.stringify(eight));
    await ctrlZ(); await sleep(600);
    check(await frameCount() === 0, 'editor243: one Undo did not take the eight photos away (' + await frameCount() + ' left)');
    // nine photos on a full slide: a new slide right after it holds them as a grid; one Undo takes the slide and the photos away
    if (await startEditor(1366, 768, false, deckFile, 'e243-full')) {
      const slidesBefore = await slideCount();
      await dropPictures(await pictures(9));
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 9`, 10000); await sleep(900);
      const own = await evaluate(`({ name: document.querySelector('.editor-canvas section.scene').dataset.name, card: !!document.querySelector('.editor-canvas section.scene .card'), heading: !!document.querySelector('.editor-canvas section.scene h2') })`);
      const nine = await galleryOf('h2');
      check((await slideCount()) === slidesBefore + 1 && own.name !== 'e243-full' && !own.card && own.heading && nine.frames === 9 && nine.same && nine.apart && nine.clear && nine.rows === 3, 'editor243: nine photos on a full slide did not get a tidy slide of their own ' + JSON.stringify({ own, nine }));
      const fullFrames = await evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].length`);
      await ctrlZ(); await sleep(800);
      check((await slideCount()) === slidesBefore && fullFrames === slidesBefore + 1, 'editor243: one Undo did not take the gallery slide away (' + await slideCount() + ' slides)');
    } else problems.push('editor243: the editor did not open on the full slide');
    // 3. E7: three photos on the chapter slide keep off its big "01" (its element box) and the title
    if (await startEditor(1366, 768, false, deckFile, 'chapter-1')) {
      await dropPictures(await pictures(3));
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 3`, 10000); await sleep(900);
      const three = await galleryOf('.section-number, h2');
      check(three.frames === 3 && three.clear && three.apart, 'editor243: three photos lie over the big "01" or the title ' + JSON.stringify(three));
      await ctrlZ(); await sleep(500);
    } else problems.push('editor243: the editor did not open on the chapter slide');
    // 4. E3: the numbers slide: a selected card dragged by its own empty inside moves in the row (one Undo); with Ctrl a "+" shows by the pointer and a copy stays
    if (await startEditor(1366, 768, false, deckFile, 'numbers')) {
      const before = await stats();
      await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`); await sleep(300); await blurText();
      const spot = await evaluate(`(() => { const card = document.querySelector('.editor-canvas .stats > .stat:nth-child(1)'), r = card.getBoundingClientRect();
        for (let y = r.top + 3; y < r.bottom - 3; y += 3) for (let x = r.left + 12; x < r.right - 12; x += 6) if (document.elementFromPoint(x, y) === card) return [x, y, card.classList.contains('is-editor-selected')]; return null; })()`);
      const third = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(3)')`);
      if (spot && spot[2]) {
        await mouse('mouseMoved', spot[0], spot[1], { button: 'none' }); await mouse('mousePressed', spot[0], spot[1]);
        for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', spot[0] + (third[0] + 60 - spot[0]) * i / 20, spot[1] + (third[1] - spot[1]) * i / 20, { buttons: 1 }); await sleep(16); }
        await mouse('mouseReleased', third[0] + 60, third[1]); await sleep(700);
        const moved = await stats();
        check(moved.length === before.length && moved[0] !== before[0] && !moved.some(l => l.startsWith('free:')), 'editor243: a drag from the selected card\'s empty inside did not move it in the row ' + JSON.stringify({ before, moved }));
        await ctrlZ(); await sleep(500);
        check(JSON.stringify(await stats()) === JSON.stringify(before), 'editor243: one Undo did not put the grabbed card back ' + JSON.stringify(await stats()));
        // Ctrl at the press: a "+" by the pointer during the drag, a copy in the row after it, gone again after one Undo
        await click(`document.querySelector('.editor-canvas h2')`); await sleep(300); await blurText();
        await click(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`); await sleep(300); await blurText();
        await mouse('mouseMoved', spot[0], spot[1], { button: 'none', modifiers: 2 }); await mouse('mousePressed', spot[0], spot[1], { modifiers: 2 });
        let badge = false;
        for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', spot[0] + (third[0] + 60 - spot[0]) * i / 20, spot[1] + (third[1] - spot[1]) * i / 20, { buttons: 1, modifiers: 2 }); await sleep(16); if (i === 12) badge = await evaluate(`(b => !!b && b.textContent === '+' && b.getClientRects().length > 0)(document.querySelector('.editor-copy-badge'))`); }
        await mouse('mouseReleased', third[0] + 60, third[1], { modifiers: 2 }); await sleep(700);
        const copied = await stats(), gone = await evaluate(`!document.querySelector('.editor-copy-badge')`);
        check(badge && gone && copied.length === before.length + 1 && copied.filter(l => l === before[0]).length === 2, 'editor243: a Ctrl+drag of the selected card showed no "+" or left no copy ' + JSON.stringify({ badge, gone, copied }));
        await ctrlZ(); await sleep(500);
        check(JSON.stringify(await stats()) === JSON.stringify(before), 'editor243: one Undo did not take the Ctrl+drag copy away ' + JSON.stringify(await stats()));
      } else problems.push('editor243: no empty spot inside the selected card ' + JSON.stringify(spot));
    } else problems.push('editor243: the editor did not open on the numbers slide');
    // 5. E4: the start card is a modal dialog: the editor behind it is inert while it shows, and free again after Esc
    if (await startEditor(1366, 768, false, deckFile, 'e243-list')) {
      const inertBefore = await evaluate(`[...document.querySelector('.editor').children].map(n => n.inert).join()`);
      await evaluate(`document.querySelector('.editor-menubar [data-menu-id="help"]').click(); 1`); await sleep(400);
      await evaluate(`document.querySelector('[data-command="welcome"]').click(); 1`);
      await sleep(500);
      const modal = await evaluate(`(c => c ? { dialog: c.getAttribute('role') === 'dialog' && c.getAttribute('aria-modal') === 'true', inert: [...document.querySelector('.editor').children].filter(n => !n.classList.contains('editor-welcome')).every(n => n.inert || n.matches('script, style')), awake: [...document.querySelector('.editor').children].filter(n => !n.classList.contains('editor-welcome') && !n.inert).map(n => n.className) } : null)(document.querySelector('.editor-welcome-card'))`);
      await press('Escape'); await sleep(500);
      const freed = await evaluate(`!document.querySelector('.editor-welcome-card') && [...document.querySelector('.editor').children].filter(n => !n.classList.contains('editor-welcome')).map(n => n.inert).join() === ${JSON.stringify(inertBefore)}`);
      check(modal && modal.dialog && modal.inert && freed, 'editor243: the start card is not modal (or the editor stays inert after it) ' + JSON.stringify({ modal, freed }));
    } else problems.push('editor243: the editor did not open for the start card');
    // 6. E6: an upright window with a mouse: the bottom hint does not say "Tap"
    if (await startEditor(768, 1024, false, deckFile, 'e243-list')) {
      await sleep(500);
      const hint = await evaluate(`(h => h ? h.textContent : null)(document.querySelector('.editor-bottom-hint'))`);
      check(hint && !/^Tap\b/.test(hint), 'editor243: the bottom hint speaks of tapping to a mouse ' + JSON.stringify(hint));
    } else problems.push('editor243: the editor did not open upright');
    // 7. E8: words typed, a pause, more words: one Undo takes back only the last; a paste is its own undo step
    if (await startEditor(1366, 768, false, deckFile, 'e243-type')) {
      const lead = `document.querySelector('.editor-canvas .lead')`;
      await click(lead); await sleep(300); await click(lead); await sleep(300);
      await evaluate(`(e => { e.focus(); const r = document.createRange(); r.selectNodeContents(e); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })(${lead}); 1`);
      const typeText = async text => { for (const ch of text) { await call('Input.insertText', { text: ch }); await sleep(40); } };
      await typeText(' one'); await sleep(1500); await typeText(' two'); await sleep(200);
      await ctrlZ(); await sleep(600);
      const afterPause = await evaluate(`${lead}.textContent`);
      check(/one/.test(afterPause) && !/two/.test(afterPause), 'editor243: one Undo after a typing pause did not take back only the last words ' + JSON.stringify(afterPause));
      await click(lead); await sleep(300); await click(lead); await sleep(300);
      await evaluate(`(e => { e.focus(); const r = document.createRange(); r.selectNodeContents(e); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })(${lead}); 1`);
      await typeText(' x'); await sleep(100);
      await evaluate(`(e => { const dt = new DataTransfer(); dt.setData('text/plain', ' PASTED'); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); })(${lead}); 1`); await sleep(100);
      await typeText('y'); await sleep(200);
      await ctrlZ(); await sleep(500);
      const step1 = await evaluate(`${lead}.textContent`);
      await ctrlZ(); await sleep(500);
      const step2 = await evaluate(`${lead}.textContent`);
      check(/PASTED$/.test(step1.trim()) && /x$/.test(step2.trim()) && !/PASTED/.test(step2), 'editor243: a paste is not an undo step of its own ' + JSON.stringify({ step1, step2 }));
    } else problems.push('editor243: the editor did not open on the typing slide');
    // 8. a finger on a tablet: E3 a selected card dragged from its empty inside moves in the row (one Undo); E5 the upright filmstrip has no up-and-down scrollbar
    if (await startEditor(1024, 768, true, deckFile, 'numbers')) {
      const tap = async (x, y) => { await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(500); };
      const fingerDrag = async (x1, y1, x2, y2) => { await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] }); for (let i = 1; i <= 20; i++) { await call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / 20, y: y1 + (y2 - y1) * i / 20 }] }); await sleep(20); } await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(800); };
      const start = await stats();
      const label = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`);
      await tap(label[0], label[1]); await blurText(); await sleep(900);   // (not a double tap)
      const spot = await evaluate(`(() => { const card = document.querySelector('.editor-canvas .stats > .stat:nth-child(1)'), r = card.getBoundingClientRect();
        for (let y = r.top + 3; y < r.bottom - 3; y += 3) for (let x = r.left + 12; x < r.right - 12; x += 6) if (document.elementFromPoint(x, y) === card) return [x, y, card.classList.contains('is-editor-selected')]; return null; })()`);
      const last = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(3)')`);
      if (spot && spot[2]) await fingerDrag(spot[0], spot[1], last[0] + 40, last[1]);
      const after = await stats();
      check(spot && spot[2] && after.length === start.length && after[0] !== start[0] && !after.some(l => l.startsWith('free:')), 'editor243: a finger\'s drag from a selected card\'s empty inside did not move it in the row ' + JSON.stringify({ spot, start, after }));
      await ctrlZ(); await sleep(500);
      check(JSON.stringify(await stats()) === JSON.stringify(start), 'editor243: one Undo did not put the card moved by a finger back ' + JSON.stringify(await stats()));
    } else problems.push('editor243: the editor did not open on the tablet');
    if (await startEditor(768, 1024, true, deckFile, 'e243-list')) {
      await sleep(600);
      const strip = await evaluate(`(f => f && f.getClientRects().length ? { y: getComputedStyle(f).overflowY, extra: f.scrollHeight - f.clientHeight } : null)(document.querySelector('.editor-filmstrip'))`);
      check(strip && (strip.y === 'hidden' || strip.extra <= 0), 'editor243: the upright filmstrip scrolls up and down too ' + JSON.stringify(strip));
    } else problems.push('editor243: the editor did not open on the upright tablet');
    await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await call('Emulation.clearDeviceMetricsOverride');
}
