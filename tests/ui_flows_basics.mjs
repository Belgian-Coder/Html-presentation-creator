// ui_flows parts captions, editor, share (captions, Export subtitles, the grid window, the editor, Share): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=captions node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { quiet } from './quiet.mjs';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { openDeck, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part captions. */
export async function captions(ctx) {
  const { page, folder, FAKE_TRANSLATOR, call, evaluate, waitFor, problems, press, click, check } = ctx;
    // ---- 0. Round 209: in a poll's number field the arrow keys move on to the + and − buttons (a number field has no caret to keep)
    await evaluate(`location.hash = 'poll'; 1`); await sleep(1800); await press('ArrowRight'); await sleep(2800);
    await evaluate(`document.querySelector('section.scene.is-active .fx-poll .fx-adjust input')?.focus(); 1`);
    await press('ArrowRight');
    check(await evaluate(`document.activeElement?.tagName === 'BUTTON' && !!document.activeElement.closest('.fx-adjust')`), 'poll: ArrowRight in the vote field did not move to the + button');
    await press('ArrowLeft');
    check(await evaluate(`document.activeElement?.tagName === 'INPUT' && !!document.activeElement.closest('.fx-adjust')`), 'poll: ArrowLeft from the + button did not come back to the vote field');
    await evaluate(`document.activeElement?.blur(); location.hash = ''; 1`); await sleep(600);
    // ---- 1. Export subtitles… downloads a zip that reads back
    await sleep(800);
    await press('s'); await sleep(600);
    const tick = (id, on) => evaluate(`(e => { if (e.checked !== ${on}) e.click(); return e.checked; })(document.getElementById('${id}'))`);
    await tick('transcriptKeep', true); await tick('captionsShow', false); await tick('captionsOn', true); await sleep(1000);
    await press('Escape');
    await evaluate(`window.__say('Hello and welcome to this talk'); 1`); await sleep(1300);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(1000);
    await evaluate(`window.__say('The second slide, café'); 1`); await sleep(1300);
    await press('s'); await sleep(500); await tick('captionsOn', false); await sleep(1000);
    await evaluate(`document.getElementById('btnTranscripts').click(); 1`);
    await waitFor(`document.querySelectorAll('.transcripts-dialog[open] .tx-lines li').length >= 2`, 5000);
    await evaluate(`window.__blobs = []; window.__downloads = []; const press = HTMLAnchorElement.prototype.click; window.__anchorClick = press; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__downloads.push({ name: this.download, href: this.href }); return press.call(this); }; const make = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__blobs.push(b); return make(b); }; 1`);   // (the zip's bytes are read from the page: a download that Chrome writes late under load is not the check)
    check(await click(`document.querySelector('.transcripts-dialog .tx-export')`), 'subtitles: no Export subtitles… button in the Transcripts window');
    await waitFor(`window.__blobs.length > 0`, 20000);
    const bytes = await evaluate(`(async () => { const b = window.__blobs.find(x => x.size > 0); return b ? Array.from(new Uint8Array(await b.arrayBuffer())).map(n => n.toString(16).padStart(2, '0')).join('') : ''; })()`);
    const saved = await evaluate(`(() => { HTMLAnchorElement.prototype.click = window.__anchorClick; return window.__downloads; })()`);   // (the bytes below are read from the page: that the download was started is checked here)
    check(saved.some(d => /\.zip$/.test(d.name) && /^blob:/.test(d.href)), 'subtitles: Export subtitles did not start a download of a .zip ' + JSON.stringify(saved));
    let zip = '';
    if (bytes) { zip = 'from-page.zip'; writeFileSync(join(folder, zip), Buffer.from(bytes, 'hex')); }
    else for (let i = 0; i < 360 && !zip; i++) { await sleep(250); zip = readdirSync(folder).find(name => name.endsWith('.zip')) || ''; }   // (no Blob seen: wait up to 90 s for the file)
    if (!zip) problems.push('subtitles: no zip downloaded (' + readdirSync(folder).join(', ') + ')');
    else {
      const read = execFileSync('python', ['-I', '-c', `import zipfile, sys, json
z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None
print(json.dumps({ name: z.read(name).decode('utf-8') for name in z.namelist() }))`, join(folder, zip)]).toString();
      const files = JSON.parse(read), names = Object.keys(files);
      const vtt = names.find(name => name.endsWith('-en.vtt')), srt = names.find(name => name.endsWith('-en.srt'));
      check(vtt && /^WEBVTT/.test(files[vtt]) && /-->/.test(files[vtt]) && files[vtt].includes('Hello and welcome to this talk') && files[vtt].includes('café'), 'subtitles: the .vtt in the zip is wrong: ' + JSON.stringify(files[vtt]));
      check(srt && /^1\r\n\d\d:\d\d:\d\d,\d{3} --> /.test(files[srt]) && files[srt].includes('The second slide, café'), 'subtitles: the .srt in the zip is wrong: ' + JSON.stringify(files[srt]));
    }
    await evaluate(`document.querySelector('.transcripts-dialog').close(); 1`);
    await press('Escape');

    // ---- 5. Live captions and two translations survive 50 slide changes
    await evaluate(FAKE_TRANSLATOR);
    await press('s'); await sleep(600);
    await tick('captionsShow', true); await tick('transcriptKeep', false); await tick('captionsOn', true); await sleep(800);
    for (const code of ['nl', 'fr']) await evaluate(`(e => { if (e && !e.checked) e.click(); return !!e; })(document.querySelector('#captionsTargets input[data-target="${code}"]'))`);
    await sleep(600);
    await press('Escape'); await sleep(300);
    const MOVES = [['ArrowRight', 39], ['ArrowLeft', 37], ['PageDown', 34], ['End', 35], ['Home', 36], [' ', 32], ['ArrowRight', 39], ['PageUp', 33]];
    const move = async ([name, code]) => { const id = name === ' ' ? 'Space' : name; await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: name, code: id, windowsVirtualKeyCode: code }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: id, windowsVirtualKeyCode: code }); };
    const captionNow = () => evaluate(`(b => b ? { shown: b.classList.contains('is-shown'), lines: [...b.querySelectorAll('.cap-line')].map(l => l.lang + ' ' + l.textContent) } : null)(document.querySelector('#stage .live-captions'))`);
    const complete = (got, probe) => !!got && got.shown && ['en', 'nl', 'fr'].every(lang => got.lines.some(text => text.startsWith(lang) && text.includes(probe)));
    let word = 0;
    const lost = [], stuck = [];
    const at = () => evaluate(`(s => [...document.querySelectorAll('#stage > section.scene')].indexOf(s) + ':' + s.querySelectorAll('.is-revealed').length)(document.querySelector('#stage > section.scene.is-active'))`);
    for (let i = 0; i < 50; i++) {
      let line = '';
      for (let w = 0; w < 5; w++) { line += (line ? ' ' : '') + 'w' + (++word); await evaluate(`window.__send(${JSON.stringify(line)}, ${w === 4}); 1`); await sleep(50); }
      const from = await at();
      await move(MOVES[i % MOVES.length]);
      if (i % 9 === 4) await evaluate(`window.__endNow(); 1`);
      if (i % 10 === 7) {   // the presenter clicks in the audience window: this window is away and the browser stops its recognition, again and again
        await evaluate(`window.__goAway(true); 1`);
        for (let k = 0; k < 3; k++) { await sleep(700); await move(MOVES[k]); }
        await evaluate(`window.__goAway(false); 1`);
      }
      await sleep(250);
      if (i % 10 !== 7 && await at() === from) stuck.push(i + ' ' + MOVES[i % MOVES.length][0] + ' at ' + from);
      const probe = 'probe' + i;
      let got = null;
      for (let k = 0; k < 12 && !complete(got, probe); k++) {
        if (!await evaluate(`window.__send(${JSON.stringify('w' + (++word) + ' ' + probe)}, false)`)) { await sleep(250); continue; }
        await sleep(250);
        got = await captionNow();
      }
      if (!complete(got, probe)) lost.push(i + ': ' + JSON.stringify(got));
    }
    check(stuck.length <= 3, `captions: the keys did not move the talk (${stuck.length} of 45), so those captions were not tested after a slide change: ` + stuck.slice(0, 6).join(', '));
    check(!lost.length, `captions: after a slide change the words or a translation stopped coming (${lost.length} of 50): ` + lost.slice(0, 3).join(' | '));
    await press('s'); await sleep(500); await tick('captionsOn', false); await press('Escape'); await sleep(300);
}

/** The part editor. */
export async function editor(ctx) {
  const { here, page, call, evaluate, waitFor, problems, viewport, press, middle, mouse, click, drag, check, slideIndex, dropDrafts } = ctx;
    // ---- 2. The grid window and Esc
    await press('e');
    await waitFor(`!!document.querySelector('.editor-canvas')`, 10000); await sleep(900);
    await waitFor(`!!localStorage.getItem('presentation-editor.toured')`, 10000);   // (round 253: the start screen is decided, and shown, with this mark; under the full run's load it came after the press below, and took the click on the chart)
    await evaluate(`[...document.querySelectorAll('button')].find(b => /Look around|See the example/.test(b.textContent))?.click(); 1`); await sleep(300);
    const goSlide = async name => { await evaluate(`document.querySelectorAll('.editor-slide-list > li')[${await slideIndex(name)}].click(); 1`); await sleep(700); };
    await goSlide('race');
    // (round 253: each step waits for the one before it to show: under the full run's load nine browsers share the machine, and fixed pauses let the click land before the chart or its button was there)
    await waitFor(`!!document.querySelector('.editor-canvas section.scene figure.chart')`, 10000);
    await click(`document.querySelector('.editor-canvas section.scene figure.chart')`);
    await click(`document.querySelector('.editor [data-tab="element"]')`);
    await waitFor(`!!document.querySelector('.editor-grid-open')`, 10000);
    const gridOpen = () => evaluate(`!!document.querySelector('.is-grid-window') && !document.querySelector('.editor-dialog').hidden`);
    const openGrid = async () => { await evaluate(`(b => { const d = b && b.closest('details'); if (d) d.open = true; return 1; })(document.querySelector('.editor-grid-open'))`); await click(`document.querySelector('.editor-grid-open')`); await waitFor(`!!document.querySelector('.is-grid-window') && !document.querySelector('.editor-dialog').hidden`, 5000); await sleep(200); };
    await openGrid();
    if (!await gridOpen()) problems.push('grid: Edit data… did not open the window ' + await evaluate(`JSON.stringify({ chart: !!document.querySelector('.editor-canvas section.scene figure.chart'), button: !!document.querySelector('.editor-grid-open'), dialog: !!document.querySelector('.editor-dialog:not([hidden])'), selected: (document.querySelector('.editor-canvas .is-editor-selected') || {}).tagName || '', welcome: !!document.querySelector('.editor-welcome') })`));
    else {
      check(await evaluate(`!!document.activeElement.closest('.is-grid-window [data-r][data-c]')`), 'grid: no cell has the keyboard after opening');
      await press('Escape'); await sleep(300);
      check(!await gridOpen(), 'grid: Esc in a cell (nothing typed) did not close the window');
      await openGrid();
      await press('ArrowDown');
      const was = await evaluate(`document.activeElement.value`);
      await call('Input.insertText', { text: '99' }); await sleep(200);
      await press('Escape'); await sleep(300);
      check(await gridOpen() && await evaluate(`document.activeElement.value`) === was, 'grid: the first Esc after typing did not take the typing back (or closed the window)');
      await press('Escape'); await sleep(300);
      check(!await gridOpen(), 'grid: the second Esc did not close the window');
    }

    // ---- 3. Reordering the animation rows: grip drag and ▲
    await goSlide('process');
    await click(`document.querySelector('.editor [data-tab="animations"]')`);
    const rows = () => evaluate(`[...document.querySelectorAll('.anim-row')].filter(r => r.querySelector(':scope > .anim-grip')).map(r => r.dataset.path + ' ' + (r.querySelector('.anim-target, .anim-name')?.textContent || r.textContent).trim().slice(0, 30))`);
    const texts = list => list.map(line => line.replace(/^\S+ /, ''));
    const before = texts(await rows());
    const grips = await evaluate(`[...document.querySelectorAll('.anim-grip')].filter(g => g.getClientRects().length).map(g => { const r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.height]; })`);
    if (before.length < 2 || grips.length < 2) problems.push('animations: fewer than two rows with a grip on the process slide');
    else {
      await drag(grips[0][0], grips[0][1], grips[1][0], grips[1][1] + grips[1][2] * 0.6);
      const dragged = texts(await rows());
      check(dragged[0] === before[1] && dragged[1] === before[0], 'animations: dragging the first grip below the second did not swap them: ' + JSON.stringify([before.slice(0, 2), dragged.slice(0, 2)]));
      check(await click(`[...document.querySelectorAll('.anim-row')].filter(r => r.querySelector(':scope > .anim-grip'))[1]?.querySelector('[data-action="anim-earlier"]')`), 'animations: no ▲ button on the second row');
      const moved = texts(await rows());
      check(moved[0] === before[0] && moved[1] === before[1], 'animations: ▲ on the second row did not move it up: ' + JSON.stringify(moved.slice(0, 2)));
    }
    // ---- 4. A new picture or camera on a full slide keeps a visible size
    for (const name of ['numbers', 'cockpit', 'process', 'title']) {
      await goSlide(name);
      for (const kind of ['image', 'camera']) {
        await evaluate(`[...document.querySelectorAll('.editor-canvas section.scene .content > *')].filter(e => e.getClientRects().length).pop()?.click(); 1`);   // (the last block on show: a touch-only line is hidden here) await sleep(300);
        const count = `document.querySelectorAll('.editor-canvas section.scene :is(.image-frame, .fx-webcam)').length`;
        const was = await evaluate(count);
        await evaluate(`(b => { const c = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.type !== 'file') return c.call(this); this.dispatchEvent(new Event('cancel')); };   // (round 306: Insert › Picture opens the file chooser first; here it is cancelled, which leaves the place for a picture)
          try { b.dataset.action = 'insert-kind'; b.dataset.kind = '${kind}'; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); } finally { HTMLInputElement.prototype.click = c; } return 1; })(document.createElement('button'))`); await sleep(900);
        const got = await evaluate(`(() => { const scene = document.querySelector('.editor-canvas section.scene'), frame = [...scene.querySelectorAll(':is(.image-frame, .fx-webcam)')].pop(); if (!frame) return null;
          const r = frame.getBoundingClientRect(), s = scene.getBoundingClientRect(); return { height: r.height / s.height, width: r.width / s.width, on: r.top >= s.top - 1 && r.bottom <= s.bottom + 1, selected: frame.classList.contains('is-editor-selected') }; })()`);
        check(got && got.height > 0.08 && got.width > 0.08 && got.on && got.selected, `insert: a new ${kind} on the ${name} slide is not a visible, selected element on the slide: ` + JSON.stringify(got));
        await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(600);
        check(await evaluate(count) === was, `insert: one Undo did not take the new ${kind} off the ${name} slide`);
      }
    }
    // round 212: Insert > Heading on the first slide offers no "little room left" slide (only a squeezed block does)
    await evaluate(`document.querySelectorAll('.editor-slide-list > li')[0].click(); 1`); await sleep(700);
    await evaluate(`(b => { b.dataset.action = 'insert-kind'; b.dataset.kind = 'heading'; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); return 1; })(document.createElement('button'))`); await sleep(1100);
    check(!await evaluate(`/little room left|Put it on a new slide/.test(document.body.innerText)`), 'insert: a new heading on the first slide offered "little room left"');
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(600);
    // ---- 6. Mouse (round 206): a drag from the selected box's edge moves it out of the layout; no frame round the canvas under a menu; the top bar stays one row at 1092 px
    await evaluate(`document.querySelectorAll('.editor-slide-list > li')[0].click(); 1`); await sleep(700);
    if (await click(`document.querySelector('.editor-canvas section.scene h1')`)) {
      const sel = await evaluate(`(r => r ? [r.left, r.top, r.width, r.height] : null)(document.querySelector('.editor-selection')?.getBoundingClientRect())`);
      if (!sel) problems.push('edge drag: clicking the title did not select it');
      else {
        await drag(sel[0] + 2, sel[1] + sel[3] / 2, sel[0] + 2 + 120, sel[1] + sel[3] / 2 + 300);
        check(await evaluate(`!!document.querySelector('.editor-canvas section.scene h1')?.closest('.is-free')`), 'edge drag: pulling the selected title by its edge out of the layout did not place it freely');
        await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(500);
      }
    } else problems.push('edge drag: no title on the first slide');
    // a line only a touch screen shows ("Swipe left to start") stays hidden on the canvas with a mouse, until its keys twin is selected (round 207)
    const touchLine = () => evaluate(`(e => e ? getComputedStyle(e).display : 'none')(document.querySelector('.editor-canvas section.scene .on-touch'))`);
    if (await evaluate(`!!document.querySelector('.editor-canvas section.scene .on-touch')`)) {
      await click(`document.querySelector('.editor-canvas section.scene h1')`);
      check(await touchLine() === 'none', 'touch line: "Swipe left to start" shows on the canvas with a mouse while another element is selected');
      await click(`document.querySelector('.editor-canvas section.scene .on-keys')`);
      check(await touchLine() !== 'none', 'touch line: selecting "Press → to start" does not show its touch twin to edit');
    }
    // no frame round the whole canvas after a click and a key (round 207: right-click a text, Esc, Ctrl+Z; a click on the canvas background, Enter); F6 still shows it
    const frame = () => evaluate(`getComputedStyle(document.querySelector('.editor-canvas')).outlineStyle`);
    const ctrlZ = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(500); };
    const titleAt = await middle(`document.querySelector('.editor-canvas section.scene h1')`);
    if (titleAt) {
      await mouse('mouseMoved', titleAt[0], titleAt[1], { button: 'none' }); await mouse('mousePressed', titleAt[0], titleAt[1], { button: 'right' }); await mouse('mouseReleased', titleAt[0], titleAt[1], { button: 'right' }); await sleep(400);
      await press('Escape'); await ctrlZ();
      check(await frame() === 'none', 'focus: a frame stays round the whole canvas after a right-click on a text, Esc and Ctrl+Z');
    }
    await evaluate(`document.querySelector('.editor-slide-list > li.is-selected')?.focus(); 1`);
    const backAt = await evaluate(`(c => [(c.left + c.right) / 2, c.bottom - 12])(document.querySelector('.editor-canvas').getBoundingClientRect())`);
    await mouse('mouseMoved', backAt[0], backAt[1], { button: 'none' }); await mouse('mousePressed', backAt[0], backAt[1]); await mouse('mouseReleased', backAt[0], backAt[1]); await sleep(400);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(400);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(300);
    await ctrlZ();
    check(await frame() === 'none', 'focus: a frame is drawn round the whole canvas after a click on its background, Enter, an arrow and Ctrl+Z');
    let ringed = false;
    for (let i = 0; i < 5 && !ringed; i++) { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'F6', code: 'F6', windowsVirtualKeyCode: 117 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'F6', code: 'F6', windowsVirtualKeyCode: 117 }); await sleep(350); ringed = await evaluate(`document.activeElement === document.querySelector('.editor-canvas')`); }
    check(ringed && await frame() !== 'none', 'focus: F6 to the slide area shows no frame round it (the keyboard user loses the place)');
    await evaluate(`document.querySelector('.editor-canvas')?.focus(); 1`);
    await click(`document.querySelector('.editor-menubar button')`);
    check(await evaluate(`getComputedStyle(document.querySelector('.editor-canvas')).outlineStyle === 'none'`), 'focus: a frame is drawn round the whole canvas while a menu is open');
    await press('Escape');
    await viewport(1092, 614); await sleep(900);
    const barHeight = await evaluate(`document.querySelector('.editor-bar').getBoundingClientRect().height`);
    check(barHeight < 60, `top bar: at 1092x614 the bar wraps to two rows (${Math.round(barHeight)} px high)`);
    await viewport(1366, 768); await sleep(600);

    // ---- 7. The top bar never moves after the editor opens (round 208): with an on-device AI API whose answer comes late, the AI menu is
    //      there at the first draw and Undo, Insert and Find keep their place; Esc on the start screen leaves no ring on a button (1092x614)
    await viewport(1092, 614);
    const { result: { identifier: lateAI } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: `window.Summarizer = { availability: () => new Promise(done => setTimeout(() => done('available'), 2500)), create: async () => ({ summarize: async text => text, destroy() {} }) };` });
    await evaluate(`localStorage.clear(); 1`); await dropDrafts();   // (a draft saved by the edits above (a busy machine saves it sooner) would ask "Go on with your draft?" first)
    if (!await openDeck({ call, waitFor }, page)) problems.push('top bar: the page did not start again');
    else {
      await sleep(800); await evaluate(`document.body.focus(); 1`); await press('e');
      if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);
      if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) problems.push('top bar: the editor did not open with E');
      const places = () => evaluate(`['#editorMenu-ai', '.editor-bar [data-action="undo"]', '.editor-bar [data-action="insert-menu"]', '.editor-bar [data-action="command-palette"]'].map(s => (e => e && e.getClientRects().length ? Math.round(e.getBoundingClientRect().x) : null)(document.querySelector(s)))`);
      const first = await places();
      check(first[0] !== null, 'top bar: with an on-device AI API the AI menu is not drawn when the editor opens (it comes later and the bar shifts)');
      await sleep(400);
      const ringed = () => evaluate(`[...document.querySelectorAll('.editor button')].filter(b => b.getClientRects().length && getComputedStyle(b).outlineStyle !== 'none' && parseFloat(getComputedStyle(b).outlineWidth) > 0).map(b => b.className || b.textContent.trim().slice(0, 20))`);
      if (await evaluate(`!!document.querySelector('.welcome-tile')`)) {
        await press('Escape'); await sleep(600);
        const left = await ringed();
        check(!left.length, 'focus: Esc on the start screen leaves a ring on ' + left.join(', '));
      }
      await sleep(3000);
      const later = await places();
      check(JSON.stringify(first) === JSON.stringify(later), 'top bar: the bar moved after the on-device AI answered: ' + JSON.stringify([first, later]));
      await click(`document.querySelector('.editor-canvas section.scene h1')`); await click(`document.querySelector('.editor-canvas section.scene h1')`); await press('End'); await call('Input.insertText', { text: 'x' }); await sleep(600); await press('Escape');
      check(JSON.stringify(first) === JSON.stringify(await places()), 'top bar: the bar moved after an edit: ' + JSON.stringify([first, await places()]));
      // (round 213) typing at the end of the cover title: the size shrinks as it grows, and the pause's full fit keeps the same number of lines (no jump from 96 px on 4 lines to 124 px on 5)
      {
        const h1 = `document.querySelector('.editor-canvas section.scene h1')`;
        await click(h1); await click(h1); await press('End');
        for (const ch of ' and a much longer title that keeps on going and going on') { await call('Input.insertText', { text: ch }); await sleep(30); }
        const lines = () => evaluate(`(h => Math.round(h.offsetHeight / parseFloat(getComputedStyle(h).lineHeight)))(${h1})`);
        const typed = await lines(); await sleep(900); const paused = await lines();
        check(typed === paused, 'typing: the cover title had ' + typed + ' lines while typing and ' + paused + ' after the pause (it jumps)');
        await press('Escape'); await sleep(300);
      }
      // (round 209) typing in a text: a drag that starts 3 px inside its border selects words, it does not move the box
      await click(`document.querySelector('.editor-canvas section.scene h1')`); await click(`document.querySelector('.editor-canvas section.scene h1')`); await sleep(300);
      const box = await evaluate(`(r => [r.left, r.top, r.right, r.bottom])(document.querySelector('.editor-canvas section.scene h1').getBoundingClientRect())`);
      const midY = (box[1] + box[3]) / 2;
      await mouse('mouseMoved', box[0] + 3, midY, { button: 'none' }); await mouse('mousePressed', box[0] + 3, midY); await mouse('mouseMoved', box[2] - 20, midY, { button: 'left' }); await mouse('mouseReleased', box[2] - 20, midY); await sleep(300);
      const after = await evaluate(`[(r => [r.left, r.top])(document.querySelector('.editor-canvas section.scene h1').getBoundingClientRect()), String(getSelection()).length]`);
      check(after[1] > 0 && Math.abs(after[0][0] - box[0]) < 2 && Math.abs(after[0][1] - box[1]) < 2, 'typing: a drag from 3 px inside the text\'s edge moved the box or selected nothing: ' + JSON.stringify(after));
      await press('Escape');
      await click(`document.querySelector('#editorMenu-ai')`);
      check(await evaluate(`!!document.querySelector('.editor-menubar-menu [data-command="ai-status"]')`), 'top bar: the AI menu does not open with its On-device AI row');
      await press('Escape');
    }
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: lateAI });
    await viewport(1366, 768); await sleep(300);
    // ---- 8. A message raised while an editor dialog is open stays a small card (round 209: it was a tall empty card covering the dialog)
    const ctrlKey = async (k, code, vk) => { for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk, modifiers: 2 }); };
    await evaluate(`document.querySelector('.editor-dock-head .editor-dock-more').click(); document.querySelector('.editor-menu:not([hidden]) [data-menu="duplicate-slide"]').click(); 1`); await sleep(300);   // (Duplicate: in the slide list's ⋯ since round 253)
    await evaluate(`(b => b && !b.disabled && b.click())(document.querySelector('[data-action="add-slide"]'))`); await sleep(600);
    for (let k = 0; k < 4; k++) { await ctrlKey('z', 'KeyZ', 90); await sleep(40); await ctrlKey('y', 'KeyY', 89); await sleep(40); }
    await sleep(250);
    const toastHeight = await evaluate(`Math.max(0, ...[...document.querySelectorAll('.toast')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect().height))`);
    check(toastHeight < 120, `toast: with a dialog open a message is ${Math.round(toastHeight)} px high (a tall empty card)`);
    await evaluate(`document.querySelectorAll('.editor-dialog:not([hidden]) [data-action="close"], .editor-dialog:not([hidden]) .editor-dialog-close').forEach(b => b.click()); 1`); await press('Escape'); await sleep(400);
    // ---- 9. Round 219 (final): at 1024 the Properties drawer lies over the slide: the selection shifts clear of it, a press on that element keeps the drawer and the slide still, a new slide clears the shift; the status words stay on one line
    await viewport(1024, 768); await sleep(900);
    await goSlide('numbers'); await sleep(400);
    const rightmost = await evaluate(`(() => { const els = [...document.querySelectorAll('.editor-canvas section.scene .content *')].filter(e => e.getClientRects().length && e.children.length === 0 && e.textContent.trim() && e.getBoundingClientRect().width < 400); els.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right); if (!els[0]) return null; const r = els[0].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    const drawerState = () => evaluate(`(() => ({ shift: document.querySelector('.editor-stage-box').style.translate, open: document.querySelector('.editor-dock[data-dock=right]').classList.contains('is-open'), selected: !!document.querySelector('.editor-canvas .is-editor-selected') }))()`);
    check(!!rightmost, 'drawer at 1024: no element near the right side of the slide to press');
    if (rightmost) {
      await mouse('mouseMoved', rightmost[0], rightmost[1], { button: 'none' }); await mouse('mousePressed', rightmost[0], rightmost[1]); await mouse('mouseReleased', rightmost[0], rightmost[1]); await sleep(500);
      await mouse('mouseMoved', 1012, 384, { button: 'none' }); await mouse('mousePressed', 1012, 384); await mouse('mouseReleased', 1012, 384); await sleep(900);
      const opened = await drawerState();
      check(opened.open && opened.shift, 'drawer at 1024: a press on the edge tab did not open the Properties drawer beside the element (' + JSON.stringify(opened) + ')');
      if (opened.open && opened.shift) {
        const now = await evaluate(`(() => { const r = document.querySelector('.editor-canvas .is-editor-selected').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
        await mouse('mouseMoved', now[0], now[1], { button: 'none' }); await mouse('mousePressed', now[0], now[1]); await mouse('mouseReleased', now[0], now[1]); await sleep(900);
        check((await drawerState()).open, 'drawer at 1024: a press on the selected element closed the Properties drawer (the slide jumps)');
        await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
        for (const type of ['rawKeyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'PageDown', code: 'PageDown', windowsVirtualKeyCode: 34 });
        await sleep(900);
        const after = await drawerState();
        check(!after.selected && !after.shift, 'drawer at 1024: after PageDown nothing is selected but the slide stays shifted (' + JSON.stringify(after) + ')');
      }
    }
    // round 220 (final): a drawer opened by hovering the edge tab closes again when the pointer goes over an element and then onto the empty slide
    if (rightmost) {
      await evaluate(`document.activeElement && document.activeElement.blur(); 1`); await press('Escape'); await sleep(500);
      const tab = await evaluate(`(() => { const r = document.querySelector('.editor-edge-tab[data-dock=right]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      const empty = await evaluate(`(() => { const r = document.querySelector('.editor-canvas').getBoundingClientRect(); return [r.x + 8, r.y + r.height / 2]; })()`);
      await mouse('mouseMoved', tab[0], tab[1], { button: 'none' }); await sleep(700);
      check((await drawerState()).open, 'drawer at 1024: the pointer on the edge tab did not open the Properties drawer');
      if ((await drawerState()).open) {
        await mouse('mouseMoved', rightmost[0], rightmost[1], { button: 'none' }); await sleep(700);
        await mouse('mouseMoved', empty[0], empty[1], { button: 'none' }); await sleep(900);
        check(!(await drawerState()).open, 'drawer at 1024: a hover-opened Properties drawer stays open over the empty slide after the pointer crossed an element');
      }
    }
    const nowrap = await evaluate(`['.editor-status', '.status-slide'].map(s => getComputedStyle(document.querySelector('.editor-statusbar ' + s)).whiteSpace)`);
    check(nowrap.every(w => w === 'nowrap'), 'status bar at 1024: the save state or the word count may wrap onto two lines (' + nowrap + ')');
    await viewport(1366, 768); await sleep(600);
}

/** The part share. */
export async function share(ctx) {
  const { page, folder, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, click, check } = ctx;
    // ---- 10. Round 213: Share and export and Settings, at every size
    // (round 253: a card lists only what the deck holds: the deck gets a kept transcript and an editor comment, so the audience card has more than four private things and its "+N more")
    const sharePage = join(folder, 'share253.html');
    writeFileSync(sharePage, readFileSync(page, 'utf8').replace(' id="deck"', ' id="deck" data-transcripts=\'[{"id":"t253","at":1,"lines":[]}]\'').replace(/(<section class="scene[^"]*" data-name="title"[^>]*)>/, '$1 data-editor-note="Check this">'));
    const shareAt = async (width, height, query, touch) => {
      await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);   // (the flows before leave the presenter view open in storage)
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!touch });
      await call('Emulation.setTouchEmulationEnabled', { enabled: !!touch, maxTouchPoints: 5 });
      await call('Page.navigate', { url: pathToFileURL(sharePage).href + (query || '') });
      if (!await waitFor(PAGE_STARTED, 60000)) return 'the page did not load';
      await sleep(1500); await evaluate(`document.body.focus(); 1`); await press('e');
      if (await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`);   // (a draft the flows before left behind: Discard)
      if (!await waitFor(`!!document.querySelector('.editor-menubar [data-menu-id]')`, 30000)) return 'the editor did not open (' + await evaluate(`[document.activeElement?.className, document.querySelector('.deck')?.className, [...document.querySelectorAll('[role=dialog]:not([hidden]),[role=alertdialog]')].filter(e => e.getClientRects().length).map(e => e.className).join('|')].join(' / ')`) + ')';
      await sleep(4500); await press('Escape'); await sleep(400);
      await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(400);
      await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); if (!(await waitFor(`!!document.querySelector('.share-cards')`, Math.max(3 * 900, 2000)) && (await quiet(evaluate, 900), true))) return 'Share and export did not open';
      await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); 1`); await sleep(300);   // (round 287: More formats… opens first, so every card is measured as before)
      return await evaluate(`document.querySelectorAll('.share-card').length === 10 && !document.querySelector('.share-more').hidden`) ? '' : 'More formats did not show all ten cards (nine ready, one not ready yet)';
    };
    for (const [width, height, query, touch] of [[1366, 768, '', false], [1920, 1080, '', false], [2560, 1440, '', false], [768, 1024, '?lang=nl', true], [768, 1024, '?lang=fr', false], [390, 844, '?lang=fr', true]]) {
      const where = `share ${width}x${height}${query}${touch ? ' touch' : ''}`;
      { const why = await shareAt(width, height, query, touch); if (why) { problems.push(where + ': ' + why); continue; } }
      const m = await evaluate(`(() => {
        const card = document.querySelector('.editor-dialog-card'), bad = [];
        for (const e of document.querySelectorAll('.share-card *')) { if (!e.getClientRects().length || e.closest('.share-pic i') || ['svg', 'path'].includes(e.localName)) continue; if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1) bad.push(e.localName + '.' + e.className + ' ' + e.scrollWidth + '>' + e.clientWidth); }
        const more = [...document.querySelectorAll('.share-more-private')].map(e => e.getBoundingClientRect().height);
        const pics = [...document.querySelectorAll('.share-pic')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(), b = e.querySelector('b').getBoundingClientRect(); return Math.max(b.right - r.right, b.bottom - r.bottom); });
        const lines = [...document.querySelectorAll('.share-head h3')].filter(e => e.getClientRects().length).map(e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)));
        return { bad, more, pics, lines, tall: card.scrollHeight - card.clientHeight, over: card.scrollWidth > card.clientWidth + 1, cols: getComputedStyle(document.querySelector('.share-cards')).gridTemplateColumns.split(' ').length, focus: document.activeElement === card, ring: getComputedStyle(document.querySelector('.share-choices button')).outlineStyle };
      })()`);
      check(!m.bad.length, where + ': a text runs out of its box (' + m.bad.slice(0, 3).join(', ') + ')');
      check(m.more.length && m.more.every(h => h >= (touch ? 44 : 32) - 1), where + ': the "+N more" button is ' + m.more.join('/') + ' px high');
      check(m.pics.every(d => d <= 0.5), where + ': a file badge sticks out of its picture box');
      check(!m.over, where + ': the window scrolls sideways');
      if (width >= 1800 && !touch) check(m.tall <= 1, where + ': the window scrolls (' + m.tall + ' px too tall): the three rows of cards must fit');
      check(m.focus && m.ring === 'none', where + ': the keyboard is not on the window itself, or a choice carries a ring when it opens');
      if (width >= 1366 && !touch) check(Math.max(...m.lines) <= 2 && m.cols >= 3, where + ': ' + m.cols + ' columns, a title on ' + Math.max(...m.lines) + ' lines');
    }
    // a save window the browser refuses: the copy is downloaded, with the plain words (no browser error)
    const refusedWhy = await shareAt(1366, 768, '', false);
    if (refusedWhy) problems.push('share refused save: ' + refusedWhy);
    else {
      await evaluate(`window.showSaveFilePicker = async () => { throw new DOMException('The user aborted a request.', 'AbortError'); }; document.querySelector('.share-card[data-card=colleague] [data-go]').click(); 1`); await sleep(1200);   // (Esc in the save window: nothing was made)
      await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(300);
      await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(700);
      check(await evaluate(`!document.querySelector('.share-card[data-card=colleague] .share-last')`), 'share: "Last made" shows after Esc in the save window');
      await evaluate(`window.showSaveFilePicker = async () => { throw new DOMException("Failed to execute 'showSaveFilePicker' on 'Window': Must be handling a user gesture", 'SecurityError'); }; document.querySelector('.share-card[data-card=colleague] [data-go]').click(); 1`); await sleep(1200);
      const said = await evaluate(`[...document.querySelectorAll('.toast')].map(e => e.textContent).join(' | ')`);
      check(/Downloads folder/.test(said) && !/showSaveFilePicker|user gesture/.test(said), 'share: a refused save window says "' + said.slice(0, 120) + '"');
      await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(300);
      await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(700);
      check(await evaluate(`!!document.querySelector('.share-card[data-card=colleague] .share-last [data-again]')`), 'share: a card made before has no "Last made" line with Make it again');
    }
    // Settings: the search opens with a thin ring, the print button is the main one, the version picker never cuts its text, a finger gets bigger switches
    for (const [width, height, query, touch] of [[1366, 768, '', false], [390, 844, '?lang=fr', true]]) {
      const where = `settings ${width}x${height}${query}${touch ? ' touch' : ''}`;
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
      await call('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 });
      await call('Page.navigate', { url: pathToFileURL(page).href + query });
      if (!await waitFor(PAGE_STARTED, 60000)) { problems.push(where + ': did not start'); continue; }
      await sleep(1200); await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      await evaluate(`document.querySelector('#settingsNav [data-page="talk"]').click(); 1`); await sleep(300);   // (round 253: Settings opens on Quick; the switches and the version picker are on Talk)
      const s = await evaluate(`(() => { const sel = document.getElementById('routeSelect'), sw = document.querySelector('.settings-card input[type=checkbox]').getBoundingClientRect(), search = document.getElementById('settingsSearch');
        return { cut: sel && !sel.closest('section').hidden ? sel.scrollWidth > sel.clientWidth + 1 : false, sw: [Math.round(sw.width), Math.round(sw.height)], thin: ${touch} || (search.classList.contains('is-fresh') && getComputedStyle(search).boxShadow === 'none'), nav: document.getElementById('settingsNav').scrollWidth }; })()`);
      check(!s.cut, where + ': the Version picker cuts its text');
      check(touch ? s.sw[0] >= 48 && s.sw[1] >= 28 : s.sw[0] >= 42, where + ': a switch is ' + s.sw.join('x'));
      check(s.thin, where + ': the search opens with the strong ring');
      await evaluate(`document.querySelector('#settingsNav button[data-page=files]').click(); 1`); await sleep(500);
      const print = await evaluate(`getComputedStyle(document.getElementById('btnPrint')).backgroundColor`);
      check(/^rgb\(/.test(print) && print !== 'rgb(0, 0, 0)' && !/0, 0, 0, 0/.test(print), where + ': Print or save as PDF is not the main button (' + print + ')');
    }
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });   // (the Settings loop above ends on a touch screen: the keys sheet shows gesture chips there, not keys)
    // Keys sheet (round 230): at 1366x768 the list is longer than the sheet; ArrowDown and End scroll it, PageDown scrolls before it closes
    {
      await viewport(1366, 600);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (await waitFor(PAGE_STARTED, 60000)) {
        await sleep(1200); await evaluate(`document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'keyDown', key: '?', code: 'Slash', text: '?', modifiers: 8, windowsVirtualKeyCode: 191 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: '?', code: 'Slash', modifiers: 8, windowsVirtualKeyCode: 191 }); await sleep(500);
        const list = `document.querySelector('.viewer-keys')`;
        if (await evaluate(`${list} && ${list}.scrollHeight > ${list}.clientHeight + 1`)) {
          await press('ArrowDown'); await sleep(150);
          check(await evaluate(`${list}.scrollTop > 0 && !document.querySelector('.viewer-keys').hidden`), 'keys sheet: ArrowDown scrolls the list');
          await press('End'); await sleep(150);
          check(await evaluate(`${list}.scrollTop + ${list}.clientHeight >= ${list}.scrollHeight - 2`), 'keys sheet: End goes to the last row');
          await press('Home'); await press('PageDown'); await sleep(150);
          check(await evaluate(`${list}.scrollTop > 0 && !document.querySelector('.viewer-keys').hidden`), 'keys sheet: PageDown scrolls before it closes');
        } else problems.push('keys sheet: the list fits, nothing to scroll');
      } else problems.push('keys sheet: did not start');
    }
    // Settings search (round 220): Enter on "caption" goes to the live captions card (not a card in a fold); Esc with words typed clears them first, a second Esc closes
    {
      await viewport(1366, 768);
      await call('Page.navigate', { url: pathToFileURL(page).href });
      if (await waitFor(PAGE_STARTED, 60000)) {
        await sleep(1200); await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
        await evaluate(`(s => { s.focus(); s.value = 'caption'; s.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(400);
        // Enter on a result never flips a switch
        const boxes = `[...document.querySelectorAll('#settingsSections input[type=checkbox]')].map(c => +c.checked).join('')`;
        await evaluate(`(s => { s.focus(); s.value = 'show live captions'; s.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(400);
        const beforeSwitch = await evaluate(boxes);
        await press('Enter'); await sleep(300);
        check(await evaluate(boxes) === beforeSwitch, 'settings search: Enter on a switch row does not turn it');
        await evaluate(`(s => { s.focus(); s.value = 'caption'; s.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(400);
        await evaluate(`(s => { s.focus(); s.value = 'caption'; s.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(400);
        await evaluate(`document.querySelector('#settingsSections .settings-page:not([hidden]) section:not(.is-filtered-out) :is(input, select, button)').focus(); 1`);
        await press('Escape'); await sleep(300);
        check(await evaluate(`!document.getElementById('settingsPanel').hidden && document.getElementById('settingsSearch').value === ''`), 'settings search: the first Esc clears the words (Settings stays open)');
        await press('Escape'); await sleep(300);
        check(await evaluate(`document.getElementById('settingsPanel').hidden`), 'settings search: the second Esc closes Settings');
      } else problems.push('settings search: did not start');
    }
    // Round 230 (settings2): the keys sheet shows whole at 1366x768 in two columns and lights the pressed key; the Undo message docks under the cards; Settings at 200% zoom has a one-row head
    {
      const load = async (width, height) => {
        await viewport(width, height);
        await call('Page.navigate', { url: pathToFileURL(page).href });
        return waitFor(PAGE_STARTED, 60000);
      };
      if (await load(1366, 768)) {
        await sleep(1200); await evaluate(`document.body.focus(); 1`);
        await call('Input.dispatchKeyEvent', { type: 'keyDown', key: '?', code: 'Slash', text: '?', modifiers: 8, windowsVirtualKeyCode: 191 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: '?', code: 'Slash', modifiers: 8, windowsVirtualKeyCode: 191 }); await sleep(500);
        const sheet = await evaluate(`(() => { const e = document.querySelector('.viewer-keys'); if (!e || e.hidden) return null; return { scroll: e.scrollHeight - e.clientHeight, columns: getComputedStyle(e.querySelector('.keys-drawer-list')).gridTemplateColumns.split(' ').length, top: Math.round(e.getBoundingClientRect().top) }; })()`);
        check(!!sheet && sheet.scroll <= 1, 'keys sheet at 1366x768: no scrolling (' + JSON.stringify(sheet) + ')');
        check(!!sheet && sheet.columns === 2 && sheet.top >= 0, 'keys sheet at 1366x768: two columns, inside the window (' + JSON.stringify(sheet) + ')');
        await press('W'); await sleep(150);
        check(await evaluate(`!!document.querySelector('.viewer-keys [data-action="white"].is-pressed')`), 'keys sheet: pressing W lights its row');
        const sizes = await evaluate(`(() => { const out = {}; document.querySelectorAll('.viewer-keys kbd').forEach(k => { if (/^[→←↓↑]$/.test(k.textContent)) { const r = document.createRange(); r.selectNodeContents(k); out[k.textContent] = Math.round(r.getBoundingClientRect().height); } }); return out; })()`);
        check(Object.keys(sizes).length === 4 && new Set(Object.values(sizes)).size === 1, 'keys sheet: the four arrow keycaps are one height (' + JSON.stringify(sizes) + ')');
        await press('Escape'); await sleep(200);
        // the Undo message of a Settings change stands under the cards, never over one
        await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
        await evaluate(`document.querySelector('#settingsNav button[data-page=look]').click(); 1`); await sleep(500);
        await evaluate(`document.getElementById('settingsSections').style.scrollBehavior = 'auto'; document.querySelector('#calmMotion').scrollIntoView({ block: 'center' }); 1`); await sleep(400);
        await evaluate(`document.querySelectorAll('.toast').forEach(t => { if (t.stopToast) t.stopToast(); t.remove(); }); 1`);   // (no message of an earlier step of this part's shard is left to be mistaken for the Undo message)
        await click(`document.querySelector('#calmMotion')`);
        for (let waited = 0; waited < 40 && !await evaluate(`!!document.querySelector('.toast[data-settings-undo].is-docked')`); waited++) await sleep(150);   // (wait for the message itself: a slow shard places it later than 1.2 s)
        const toast = await evaluate(`(() => { const t = document.querySelector('.toast'), s = document.getElementById('settingsSections').getBoundingClientRect(); if (!t) return null; const r = t.getBoundingClientRect(); return { docked: t.classList.contains('is-docked'), over: r.top < s.bottom - 1 && r.bottom > s.top }; })()`);
        check(!!toast && toast.docked && !toast.over, 'settings: the Undo message is docked below the cards (' + JSON.stringify(toast) + ')');
        const chip = await evaluate(`(() => { const c = document.querySelector('#settingsNow .settings-chip[data-toggle="calmMotion"]'); return c ? c.getAttribute('aria-checked') : null; })()`);
        check(chip === 'true', 'settings: the Calm motion chip is a switch that shows On (' + chip + ')');
        await click(`document.querySelector('#settingsNow .settings-chip[data-toggle="calmMotion"]')`); await sleep(500);
        check(await evaluate(`!document.getElementById('calmMotion').checked`), 'settings: a press on the Calm motion chip turns the switch off');
        await evaluate(`document.getElementById('settingsPanel').hidden || document.getElementById('btnCloseSettings').click(); 1`); await sleep(400);
      } else problems.push('round 230 settings2: did not start at 1366x768');
      if (await load(683, 384)) {
        await sleep(1200); await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
        const head = await evaluate(`(() => { const s = document.getElementById('settingsSections').getBoundingClientRect(), n = document.getElementById('settingsNav').getBoundingClientRect(), t = document.getElementById('settingsTitle').getBoundingClientRect(); return { top: Math.round(s.top), sameRow: Math.abs(n.top + n.height / 2 - t.top - t.height / 2) < 20, focus: document.activeElement && document.activeElement.id }; })()`);
        check(head.top <= 90 && head.sameRow, 'settings at 683x384: the head is one row of at most 90 px (' + JSON.stringify(head) + ')');
        check(head.focus !== 'settingsSearch', 'settings at 683x384: the search does not take the keyboard on opening');
        await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(300);
      } else problems.push('round 230 settings2: did not start at 683x384');
    }
    // Settings, Voice and captions (round 215): at 768 and 683x384 no select is cut and the models table stays inside the card; a language change opens Settings again
    for (const [width, height, query] of [[768, 1024, '?lang=fr'], [768, 1024, '?lang=en'], [683, 384, '?lang=fr']]) {
      const where = `settings voice ${width}x${height}${query}`;
      await viewport(width, height);
      await call('Page.navigate', { url: pathToFileURL(page).href + query });
      if (!await waitFor(PAGE_STARTED, 60000)) { problems.push(where + ': did not start'); continue; }
      await sleep(1200); await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
      await evaluate(`document.querySelector('#settingsNav button[data-page=voice]').click(); (f => { if (f) f.open = true; })(document.getElementById('modelsFold')); 1`); await sleep(500);
      const bad = await evaluate(`[...document.querySelectorAll('.settings-card :is(select, .models-table, .models-table *)')].filter(e => e.getClientRects().length && !e.closest('thead') && e.scrollWidth > e.clientWidth + 1).map(e => e.localName + '#' + e.id + ' ' + e.scrollWidth + '>' + e.clientWidth).slice(0, 3).join(', ')`);
      check(!bad, where + ': a text runs out of its box (' + bad + ')');
      check(await evaluate(`(s => s.scrollWidth <= s.clientWidth + 1)(document.getElementById('settingsSections'))`), where + ': the card scrolls sideways');
    }
    {
      await viewport(1366, 768);
      await call('Page.navigate', { url: pathToFileURL(page).href + '?lang=fr' });
      if (await waitFor(PAGE_STARTED, 60000)) {
        await sleep(1200); await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(700);
        await evaluate(`document.querySelector('#quickTiles [data-quick="language"]').click(); 1`); await sleep(400);   // (round 253: from Quick, the Language tile opens its card)
        await evaluate(`(s => { s.value = 'en'; s.dispatchEvent(new Event('change')); })(document.getElementById('slideLanguage')); 1`); await sleep(3500);
        check(await evaluate(`!document.getElementById('settingsPanel').hidden && [...document.querySelectorAll('.toast')].length === 0 && !!document.querySelector('#settingsNow .settings-chip')`), 'settings: after a change of the slides\' language Settings is open again with its chip and no toast over it');
        await sleep(800);
        check(await evaluate(`document.activeElement && document.activeElement.id === 'slideLanguage'`), 'settings: after a change of the slides\' language the keyboard is back on the language choice');
      } else problems.push('settings language: did not start');
    }
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await viewport(1366, 768);
}
