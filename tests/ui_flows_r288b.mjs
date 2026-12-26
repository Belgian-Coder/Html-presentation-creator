// ui_flows part r288b (round 288, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r288b node tests/ui_flows.mjs).
//   B5 the Code layout: colours written in the slide, each click lights its lines and dims the rest (Back too), no line hidden from a screen reader.
//   B1 First steps: action labels, a step not done is a button that starts it, under 1500 px the count opens the list.
//   B3 + New slide "code" + Enter adds the Code layout, never the QR code.   B4 a fresh Code diff slide: no "Text does not fit", no Bold for code.
//   B8 the Animations tab names code parts by what they are, never "@@ …".   B6 File › Theme and settings opens on Look; the Quick tile says Light or dark.
//   B7 Share and export: only the first card's main button is primary (round 293: no Done); B8 the Settings title has the icon tile of the editor's windows.
import { quiet } from './quiet.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r288b({ call, evaluate, waitFor, sleep, check, problems, startEditor, leavePage, page, folder, press, click }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); };
  const menu = async (menuId, command) => { await evaluate(`document.querySelector('.editor-menubar [data-menu-id="${menuId}"]').click(); 1`); await sleep(350); const found = await evaluate(`(b => { if (!b) return false; b.click(); return true; })(document.querySelector('[data-command="${command}"]'))`); await sleep(900); return found; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // ---- B5: a slide made from the Code layout, presented ----
  const html = readFileSync(page, 'utf8');
  const template = /<section class="scene" data-name="template-code"[\s\S]*?<\/section>/.exec(html);
  if (!template) problems.push('r288b B5: Presentation.html has no template-code layout');
  else {
    const slide = template[0].replace('data-name="template-code"', 'data-name="r288-code"').replace('data-title="Template: Code"', 'data-title="Code"');
    const file = join(folder, 'r288b-code.html');
    writeFileSync(file, html.replace('<!-- ==================== END OF THE SLIDES', slide + '\n<!-- ==================== END OF THE SLIDES'));
    await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
    await leavePage(pathToFileURL(file).href + '#r288-code');
    if (!await waitFor(`!!document.querySelector('#stage > section.scene.is-active[data-name="r288-code"]')`, 60000)) problems.push('r288b B5: the code slide did not open');
    else {
      await sleep(1500); await evaluate(`document.body.focus(); 1`);
      const state = () => evaluate(`(s => { const lines = [...s.querySelectorAll('.code-line')], box = s.querySelector('.fx-code'), rect = box.getBoundingClientRect(), slide = s.getBoundingClientRect();
        return { live: box.classList.contains('fx-live'), dim: box.classList.contains('fx-code-focusing'), focus: lines.map((l, i) => (l.classList.contains('is-focus') ? i + 1 : 0)).filter(Boolean),
          opacity: lines.map(l => Math.round(parseFloat(getComputedStyle(l).opacity) * 100) / 100),
          ink: (() => { const rgb = c => (c.match(/[\\d.]+/g) || []).map(Number), lum = c => { const [r, g, b] = rgb(c).map(v => v / 255).map(v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; }, ratio = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
            let bgEl = box; while (bgEl && (/rgba\\(0, 0, 0, 0\\)|transparent/.test(getComputedStyle(bgEl).backgroundColor))) bgEl = bgEl.parentElement; const bg = bgEl ? getComputedStyle(bgEl).backgroundColor : 'rgb(255, 255, 255)';
            return lines.map(l => { const own = getComputedStyle(l).color, words = [...l.querySelectorAll('*')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => getComputedStyle(e).color); return { contrast: Math.round(ratio(own, bg) * 100) / 100, flat: words.every(c => c === own), opacity: parseFloat(getComputedStyle(l).opacity) }; }); })(),
          coloured: getComputedStyle(s.querySelector('.tok-k')).color !== getComputedStyle(lines[1]).color && getComputedStyle(s.querySelector('.tok-s')).color !== getComputedStyle(lines[1]).color,
          hidden: lines.some(l => l.inert || l.closest('[aria-hidden="true"]')), oneRow: box.scrollHeight <= box.clientHeight + 2 && lines.every(l => l.offsetHeight < 1.5 * parseFloat(getComputedStyle(l).lineHeight)), inside: rect.bottom <= slide.bottom + 1 && rect.right <= slide.right + 1 }; })(document.querySelector('#stage > section.scene[data-name="r288-code"]'))`);
      let now = await state();
      check(now.live && !now.dim && !now.focus.length && now.coloured && !now.hidden && now.inside && now.oneRow && now.opacity.every(value => value > .95), 'r288b B5: before the first click the code window is not whole (a line of code on one row, nothing cut), coloured and undimmed ' + JSON.stringify(now));
      const expect = [[2], [3, 4], [5]];
      for (const [n, lines] of expect.entries()) {
        await press('ArrowRight'); await sleep(900); now = await state();
        // (round 292: a dimmed line is one flat muted colour, not see-through: it stays readable at 4.5:1 or more, and still reads clearly fainter than a lit line (a third less contrast at most); its syntax colours go)
        const litInk = lines.map(line => now.ink[line - 1]), top = Math.min(...litInk.map(ink => ink.contrast));
        const lit = lines.every(line => now.opacity[line - 1] > .95), dimmed = now.ink.every((ink, index) => lines.includes(index + 1) || (ink.flat && ink.opacity > .95 && ink.contrast >= 4.5 && ink.contrast <= top / 1.5));
        check(now.dim && same(now.focus, lines) && lit && dimmed && !now.hidden, 'r288b B5: click ' + (n + 1) + ' does not light lines ' + lines.join(', ') + ' and dim the rest ' + JSON.stringify(now));
      }
      await press('ArrowLeft'); await sleep(900); now = await state();
      check(same(now.focus, [3, 4]), 'r288b B5: Back does not light the lines of the click before ' + JSON.stringify(now));
    }
  }

  // ---- B1: First steps after Start fresh (1600 wide: the steps; 1400: the count opens them) ----
  if (!await startEditor(1600, 900, false)) { problems.push('r288b: the editor did not open at 1600 x 900'); return; }
  await evaluate(`try { localStorage.removeItem('presentation-editor.firstrun'); } catch (e) {} 1`);
  if (!await menu('file', 'new')) problems.push('r288b B1: File has no New presentation');
  await evaluate(`(t => t && t.click())(document.querySelector('.editor-dialog:not([hidden]) .starter-tile.is-blank')); 1`); await sleep(500);
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-dialog:not([hidden]) .new-here')); 1`); await sleep(1500);
  const steps = () => evaluate(`(p => p && { buttons: [...p.querySelectorAll('button.firstrun-step')].map(b => b.dataset.firstrun + ':' + b.textContent.trim()), done: [...p.querySelectorAll('.firstrun-step.is-done')].map(s => s.textContent.trim()),
    listShown: !!p.querySelector('.firstrun-list') && p.querySelector('.firstrun-list').getClientRects().length > 0, count: (c => c && c.getClientRects().length ? c.getAttribute('aria-expanded') : null)(p.querySelector('.firstrun-count')) })(document.querySelector('.editor-firstrun'))`);
  let first = await steps();
  check(first && first.listShown && first.buttons.includes('title:Write the title') && first.buttons.includes('picture:Add a picture') && first.buttons.includes('slides:Add slides (1 of 3)') && first.buttons.includes('saved:Save the file'),
    'r288b B1: the First steps do not read as actions that can be pressed ' + JSON.stringify(first));
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-firstrun [data-firstrun="slides"]')); 1`); check(await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')`, Math.max(3 * 1000, 2000)),  'r288b B1: Add slides did not open + New slide'); await quiet(evaluate, 1000);
  await key('Escape', 'Escape', 27); await sleep(500);
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-firstrun [data-firstrun="title"]')); 1`); check(await waitFor(`!!document.querySelector('.editor-canvas :is(h1, h2).is-editor-selected, .editor-canvas .is-editor-selected :is(h1, h2)')`, Math.max(3 * 700, 2000)),  'r288b B1: Write the title did not select the title'); await quiet(evaluate, 700);
  check(await evaluate(`(t => !!t && t.contains(document.activeElement) && getSelection().toString().trim() === document.activeElement.textContent.trim())(document.querySelector('.editor-canvas :is(h1, h2)'))`), 'I24: Write the title left no cursor in the title, its words selected');
  await call('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false }); await sleep(700);
  first = await steps();
  check(first && !first.listShown && first.count === 'false', 'r288b B1: under 1500 px the First steps do not fold into their count ' + JSON.stringify(first));
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-firstrun .firstrun-count')); 1`); await sleep(400);
  first = await steps();
  const inside = await evaluate(`(l => { if (!l) return false; const r = l.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })(document.querySelector('.editor-firstrun.is-open .firstrun-list'))`);
  check(first && first.listShown && first.count === 'true' && inside, 'r288b B1: a press on the count does not show the steps on screen ' + JSON.stringify({ first, inside }));
  await key('Escape', 'Escape', 27); await sleep(300);
  first = await steps();
  check(first && !first.listShown && first.count === 'false', 'r288b G5: Esc does not close the folded First steps ' + JSON.stringify(first));
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-firstrun .firstrun-count')); 1`); await sleep(300);
  await click(`document.querySelector('.editor-canvas')`); await sleep(300);
  first = await steps();
  check(first && !first.listShown && first.count === 'false', 'r288b G5: a press outside does not close the folded First steps ' + JSON.stringify(first));

  // ---- B3: "code" + Enter adds the Code layout; B4: a fresh Code diff slide fits; B8: the Animations tab names its parts ----
  const pickLayout = async words => {
    await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('m', 'KeyM', 77, 2);
    if (!await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')`, 5000)) return null;
    await evaluate(`(i => { i.focus(); i.value = ${JSON.stringify(words)}; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')); 1`); await sleep(500);
    const firstTile = await evaluate(`(b => b && b.dataset.template)([...document.querySelectorAll('.editor-dialog:not([hidden]) [data-template]')].find(b => b.getClientRects().length))`);
    await key('Enter', 'Enter', 13); await sleep(1500);
    return firstTile;
  };
  const firstTile = await pickLayout('code');
  const added = await evaluate(`(s => s && { code: !!s.querySelector('.fx-code'), qr: !!s.querySelector('.qr-block, .qr-code') })(document.querySelector('.editor-canvas section.scene'))`);
  check(firstTile === 'template-code' && added && added.code && !added.qr, 'r288b B3: "code" + Enter in + New slide did not add the Code layout ' + JSON.stringify({ firstTile, added }));
  if (added && added.code) {
    await click(`document.querySelector('.editor-canvas .fx-code .code-line:nth-child(3)')`); await sleep(800);
    const panel = await evaluate(`({ fit: !!document.querySelector('.editor-panel-body .editor-fit-warning'), bold: !!document.querySelector('.editor-panel-body [data-action="bold"]'), selected: !!document.querySelector('.editor-canvas .fx-code .is-editor-selected, .editor-canvas .fx-code.is-editor-selected') && !!document.querySelector('.editor-tabs [data-tab="element"][aria-selected="true"]') })`);
    check(panel.selected && !panel.fit && !panel.bold, 'r288b B4: a line of a fresh Code slide shows Text does not fit or Bold ' + JSON.stringify(panel));
  }
  await key('Escape', 'Escape', 27); await sleep(300);
  await pickLayout('code diff');
  const diff = await evaluate(`!!document.querySelector('.editor-canvas .fx-code-diff')`);
  if (!diff) problems.push('r288b B4: "code diff" did not add the Code diff layout');
  else {
    await click(`document.querySelector('.editor-canvas .fx-code-diff .fx-hunk .ctx')`); await sleep(800);
    const panel = await evaluate(`({ fit: !!document.querySelector('.editor-panel-body .editor-fit-warning'), bold: !!document.querySelector('.editor-panel-body [data-action="bold"]'), selected: !!document.querySelector('.editor-canvas .fx-code-diff .is-editor-selected, .editor-canvas .fx-code-diff.is-editor-selected') && !!document.querySelector('.editor-tabs [data-tab="element"][aria-selected="true"]') })`);
    check(panel.selected && !panel.fit && !panel.bold, 'r288b B4: a fresh Code diff slide says Text does not fit, or offers Bold for code ' + JSON.stringify(panel));
    await key('Escape', 'Escape', 27); await sleep(300);
    await evaluate(`(b => b && b.click())(document.querySelector('.editor-tabs button[data-tab="animations"]')); 1`); await sleep(800);
    const names = await evaluate(`[...document.querySelectorAll('.anim-row .anim-label span')].map(s => s.textContent.trim())`);
    check(names.length && !names.some(name => name.startsWith('@@') || name.includes('+5')) && names.includes('Code window, change 1'), 'r288b B8: the Animations tab names code parts by their words ' + JSON.stringify(names));
  }

  // ---- G4: Insert a code block brings no click steps; G3: a long line is reported ----
  await key('Escape', 'Escape', 27); await sleep(300);
  if (!await menu('insert', 'insert-code')) problems.push('r288b G4: Insert has no Code block');
  else {
    const made = await evaluate(`(w => w && { steps: w.querySelectorAll('[data-reveal-step]').length, lines: w.querySelectorAll('.code-line').length })([...document.querySelectorAll('.editor-canvas .fx-code')].pop())`);
    check(made && made.lines > 0 && made.steps === 0, 'r288b G4: Insert a code block brought fixed click steps into the slide ' + JSON.stringify(made));
  }

  // ---- B6: File › Theme and settings opens on Look; the Quick tile says Light or dark; B8: the title's icon tile ----
  await key('Escape', 'Escape', 27); await sleep(300);
  if (!await menu('file', 'settings')) problems.push('r288b B6: File has no Theme and settings');
  await sleep(500);
  const look = await evaluate(`({ look: (t => t && t.getAttribute('aria-selected'))(document.getElementById('settingsTab-look')), title: document.getElementById('settingsTitle').textContent, tile: (h => h && getComputedStyle(h, '::before').width)(document.querySelector('.settings-header > h2')) })`);
  check(look.look === 'true' && look.title === 'Settings' && look.tile === '34px', 'r288b B6: File › Theme and settings does not open Settings on Look with the icon tile ' + JSON.stringify(look));
  await evaluate(`(t => t && t.click())(document.getElementById('settingsTab-quick')); 1`); await sleep(500);
  const tile = await evaluate(`(t => t && t.textContent.trim())(document.getElementById('quickName-theme'))`);
  check(!!tile && tile.startsWith('Light or dark'), 'r288b B6: the Quick tile of light and dark is still called Theme ' + JSON.stringify(tile));
  await key('Escape', 'Escape', 27); await sleep(600);

  // ---- B7: Share and export ----
  if (!await menu('file', 'share-export')) problems.push('r288b B7: File has no Share and export');
  await sleep(400);
  const share = await evaluate(`(d => d && { done: d.querySelector('[data-action="close-dialog"]').classList.contains('is-primary'), go: [...d.querySelectorAll('.share-cards [data-go]')].filter(b => b.getClientRects().length).map(b => b.classList.contains('is-primary')),
    label: (l => l && l.textContent.trim())(d.querySelector('.share-theme-only')) })(document.querySelector('.editor-dialog:not([hidden])'))`);
  check(share && !share.done && share.go.length >= 3 && share.go[0] && share.go.slice(1).every(b => !b) && /HTML/.test(share.label || ''), 'r288b B7 (round 293): only the first Share and export card has a primary button and the close control is not primary, or its Smaller copies box does not say HTML ' + JSON.stringify(share));
  await key('Escape', 'Escape', 27); await sleep(500);
}
