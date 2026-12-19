// ui_flows parts final242, final243, editor244, editor245 (the editor, rounds 242 to 245): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=final242 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part final242. */
export async function final242(ctx) {
  const { page, folder, PAGE_STARTED, call, evaluate, waitFor, problems, click, check, startEditor } = ctx;
    // ---- Round 242 final: a box as wide as the slide still moves by the arrow keys (the stop at the edge is said once); a gallery with no free room says so; the menu path of a Dutch eyebrow is English to a screen reader
    const deckFile = join(folder, 'final242.html');
    const slidesHtml = '<section class="scene" data-name="f242-wide" data-title="Wide"><div class="content"><h2>A wide box</h2></div><p class="text-box is-free" style="--x: 0px; --y: 500px; --w: 1600px">Words as wide as the slide</p><p class="text-box is-free" style="--x: 1300px; --y: 700px; --w: 300px">At the right edge</p></section>' +
      '<section class="scene" data-name="f242-full" data-title="Full"><div class="content"><h2>No room left</h2><ul class="big-list"><li>A first long point that fills its whole line of the slide</li><li>A second long point that fills its whole line of the slide</li><li>A third long point that fills its whole line of the slide</li><li>A fourth long point that fills its whole line of the slide</li><li>A fifth long point that fills its whole line of the slide</li></ul></div><div class="image-placeholder is-free" style="--x: 40px; --y: 40px; --w: 1520px; --h: 820px"></div></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(200); };
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    if (await startEditor(1366, 768, false, deckFile, 'f242-wide')) {
      const xOf = n => evaluate(`Math.round(parseFloat(document.querySelectorAll('.editor-canvas .text-box.is-free')[${n}].style.getPropertyValue('--x')))`);
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`); await sleep(300); await blurText();
      await keyDown('ArrowRight', 'ArrowRight', 39); await keyDown('ArrowRight', 'ArrowRight', 39); const right = await xOf(0);
      await keyDown('ArrowLeft', 'ArrowLeft', 37); await keyDown('ArrowLeft', 'ArrowLeft', 37); await keyDown('ArrowLeft', 'ArrowLeft', 37); const left = await xOf(0);
      check(right > 0 && left < 0, 'final 242: a box as wide as the slide did not move by the arrow keys ' + JSON.stringify({ right, left }));
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[1]`); await sleep(300); await blurText();
      await evaluate(`(r => r && (r.textContent = ''))(document.getElementById('srAnnouncer')); 1`);
      await keyDown('ArrowRight', 'ArrowRight', 39); await sleep(200);
      const said = await evaluate(`(r => r ? r.textContent : '')(document.getElementById('srAnnouncer'))`);
      check(/edge of the slide/i.test(said) && await xOf(1) === 1300, 'final 242: a box at the edge moved, or its stop was not said (' + said + ')');
    } else problems.push('final 242: the editor did not open on the wide slide');
    if (await startEditor(1366, 768, false, deckFile, 'f242-full')) {
      const made = await evaluate(`(async () => { const out = []; for (const colour of ['#36c', '#c63']) { const c = document.createElement('canvas'); c.width = 900; c.height = 600; const x = c.getContext('2d'); x.fillStyle = colour; x.fillRect(0, 0, 900, 600); out.push(await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png'))); } return out; })()`);
      await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`);
      await evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(made)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
        const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 2`, 8000); await sleep(800);
      check(await evaluate(`[...document.querySelectorAll('.toast')].some(t => /no free room/i.test(t.textContent))`), 'final 242: a gallery dropped on a slide with no free room lands on the words without a word');
    } else problems.push('final 242: the editor did not open on the full slide');
    // the eyebrow's menu path stays English (lang="en") in the Dutch slides
    await call('Emulation.clearDeviceMetricsOverride');
    await call('Page.navigate', { url: pathToFileURL(page).href + '?lang=nl' });
    if (await waitFor(PAGE_STARTED, 60000)) {
      const eyebrows = await evaluate(`['languages', 'versions'].map(name => (e => e ? e.closest('[lang]').getAttribute('lang') + ':' + e.textContent.trim() : 'none')(document.querySelector('section.scene[data-name="' + name + '"] .eyebrow.is-path')))`);
      check(eyebrows.every(line => /^en:Settings/.test(line)), 'final 242: the English menu path of a Dutch eyebrow is not marked lang="en" ' + JSON.stringify(eyebrows));
    } else problems.push('final 242: the Dutch slides did not start');
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
}

/** The part final243. */
export async function final243(ctx) {
  const { page, folder, call, evaluate, waitFor, problems, press, click, check, startEditor } = ctx;
    // ---- Round 243 final: Ctrl+Shift+arrows nudge a free element by 1 px (one Undo for a run; Ctrl+Shift+↑ is no layer order), in Help › Keyboard shortcuts; a paste in a heading ends with the slide name following it,
    //      and the next typing on another slide of that chapter keeps its name; a gallery's own slide carries none of the full slide's narration, cues, speaker, notes for the author or review ids
    const deckFile = join(folder, 'final243.html');
    const slidesHtml = '<section class="scene" data-name="f243-free" data-title="Free"><div class="content"><h2>Free</h2></div><p class="text-box is-free" style="--x: 300px; --y: 400px; --w: 400px">One</p><p class="text-box is-free" style="--x: 900px; --y: 400px; --w: 400px">Two</p></section>' +
      '<section class="scene" data-name="f243-sales" data-title="Sales"><div class="content"><h2>Sales</h2><p>The first slide of the chapter.</p></div></section>' +
      '<section class="scene" data-name="f243-q3" data-title="Sales"><div class="content"><h2>Q3 numbers</h2><p>The second slide of the chapter.</p></div></section>' +
      '<section class="scene" data-name="f243-full" data-title="Full" data-narration="Hello there" data-cues="Sound: intro music" data-speaker="Anna" data-editor-note="[Bo] fix this" data-rid="r9" data-advance="5"><div class="content"><h2 data-rid="r10">No room left</h2><ul class="big-list"><li>A first long point that fills its whole line of the slide</li><li>A second long point that fills its whole line of the slide</li><li>A third long point that fills its whole line of the slide</li><li>A fourth long point that fills its whole line of the slide</li><li>A fifth long point that fills its whole line of the slide</li></ul></div><div class="image-placeholder is-free" style="--x: 40px; --y: 40px; --w: 1520px; --h: 820px"></div><aside class="speaker-notes" data-tr-nl="&lt;p&gt;Geheim&lt;/p&gt;"><p>Secret</p></aside></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(200); };
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    const ctrlZ = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(600); };
    // 1. Ctrl+Shift+arrows: 1 px (modifiers 2 + 8 = Ctrl+Shift), never the layer order; one Undo takes the run back
    if (await startEditor(1366, 768, false, deckFile, 'f243-free')) {
      const place = () => evaluate(`(e => e ? [parseFloat(e.style.getPropertyValue('--x')), parseFloat(e.style.getPropertyValue('--y')), [...e.parentElement.children].indexOf(e)] : null)(document.querySelectorAll('.editor-canvas .text-box.is-free')[0])`);
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`); await sleep(300); await blurText();
      const start = await place();
      await keyDown('ArrowRight', 'ArrowRight', 39, 10); await keyDown('ArrowRight', 'ArrowRight', 39, 10); await keyDown('ArrowRight', 'ArrowRight', 39, 10);
      await keyDown('ArrowUp', 'ArrowUp', 38, 10);
      const moved = await place();
      check(start && moved && moved[0] - start[0] === 3 && moved[1] - start[1] === -1 && moved[2] === start[2], 'final 243: Ctrl+Shift+arrows did not move the free box by 1 px (or Ctrl+Shift+↑ changed its order) ' + JSON.stringify({ start, moved }));
      await ctrlZ();
      const back = await place();
      check(back && back[0] === start[0] && back[1] === start[1], 'final 243: one Undo did not take a run of 1 px nudges back ' + JSON.stringify({ start, back }));
      await keyDown('ArrowDown', 'ArrowDown', 40, 2); await sleep(200);   // (Ctrl+↓ alone is still the layer order)
      check((await place())[1] === start[1], 'final 243: Ctrl+↓ moved the box instead of changing its order');
      await press('?'); await waitFor(`!!document.querySelector('.shortcuts-sheet')`, 5000);
      check(await evaluate(`[...document.querySelectorAll('.shortcuts-sheet [data-find]')].some(row => row.dataset.find.includes("ctrl+shift+arrows") && row.dataset.find.includes("1 px"))`), 'final 243: Help › Keyboard shortcuts does not list Ctrl+Shift+arrows ' + await evaluate(`JSON.stringify([!!document.querySelector('.shortcuts-sheet'), [...document.querySelectorAll('.shortcuts-sheet [data-find]')].map(r => r.dataset.find).filter(f => /arrow/.test(f))])`));
      await press('Escape'); await sleep(300);
    } else problems.push('final 243: the editor did not open on the free slide');
    // 2. a paste in the chapter's first heading: the slide name follows at once; typing next in the second slide's heading keeps it in the chapter (round 286: the paste renamed the whole chapter, so the second slide is in "Revenue")
    if (await startEditor(1366, 768, false, deckFile, 'f243-sales')) {
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await evaluate(`(h => { h.focus(); document.getSelection().selectAllChildren(h); const dt = new DataTransfer(); dt.setData('text/plain', 'Revenue'); h.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })(document.querySelector('.editor-canvas h2'))`); await sleep(500);
      const named = await evaluate(`document.querySelector('.editor-canvas section.scene').getAttribute('data-title') + ' | ' + document.querySelector('.editor-canvas h2').textContent`);
      check(/^Revenue \| Revenue$/.test(named), 'final 243: after a paste in the heading the slide name did not follow it (' + named + ')');
      await blurText(); await press('Escape'); await sleep(300);
      await evaluate(`(l => l && l.click())([...document.querySelectorAll('.editor-slide-list > li')].find(li => /Q3 numbers/.test(li.textContent))); 1`); await sleep(900);
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await evaluate(`(h => { h.focus(); const r = document.createRange(); r.selectNodeContents(h); r.collapse(false); document.getSelection().removeAllRanges(); document.getSelection().addRange(r); return 1; })(document.querySelector('.editor-canvas h2'))`);
      await call('Input.insertText', { text: ' Europe' }); await sleep(300);
      await blurText(); await press('Escape'); await sleep(600);
      const kept = await evaluate(`document.querySelector('.editor-canvas section.scene').getAttribute('data-title') + ' | ' + document.querySelector('.editor-canvas h2').textContent`);
      check(/^Revenue \| Q3 numbers Europe$/.test(kept), 'final 243: typing in the second slide\'s heading after a paste elsewhere took it out of its chapter (the chapter is now named Revenue by the paste in its first slide; round 286) (' + kept + ')');
    } else problems.push('final 243: the editor did not open on the chapter');
    // 3. seven pictures on a full slide: their own slide, without the full slide's private marks
    if (await startEditor(1366, 768, false, deckFile, 'f243-full')) {
      const made = await evaluate(`(async () => { const out = []; for (let i = 0; i < 7; i++) { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 50 + ' 60% 50%)'; x.fillRect(0, 0, 300, 200); out.push(await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png'))); } return out; })()`);
      await evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(made)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
        const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 7`, 10000); await sleep(800);
      const own = await evaluate(`(s => ({ name: s.dataset.name, pictures: s.querySelectorAll('.image-frame img[data-asset]').length, marks: [s, ...s.querySelectorAll('*')].flatMap(e => [...e.attributes].map(a => a.name)).filter(n => /^data-(narration|cues|speaker|editor-note|review-ids|rid|advance)/.test(n)) }))(document.querySelector('.editor-canvas section.scene'))`);
      check(own.name !== 'f243-full' && own.pictures === 7 && !own.marks.length, 'final 243: the gallery\'s own slide kept marks of the full slide, or is not a new slide ' + JSON.stringify(own));
    } else problems.push('final 243: the editor did not open on the full slide');
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
}

/** The part editor244. */
export async function editor244(ctx) {
  const { here, page, folder, call, evaluate, waitFor, problems, press, middle, mouse, click, drag, check, startEditor } = ctx;
    // ---- Round 244 editor: a drop of several photos puts them where they fit and offers On this slide / New slide / One slide per photo (one undo step each), a gallery's own slide
    // drops the full slide's transcript, kept drawings and planned time, Esc leaves the Form view first, its agenda number is "Number" and its picture has the slide's layout, a copying drag
    // and a dropped photo name their undo steps, a box hanging off the slide keeps its middle for moving and a drag keeps it on the slide, a short tip on a short window, the Ctrl+D ghost
    const deckFile = join(folder, 'editor244.html');
    const slidesHtml = '<section class="scene" data-name="e244-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></section>' +
      '<section class="scene" data-name="e244-full" data-title="Full" data-estimate="45" data-transcript="said once" data-transcript-nl="ooit gezegd"><div class="content"><h2>No room left</h2><ul class="big-list"><li>A first long point that fills its whole line of the slide</li><li>A second long point that fills its whole line of the slide</li><li>A third long point that fills its whole line of the slide</li><li>A fourth long point that fills its whole line of the slide</li><li>A fifth long point that fills its whole line of the slide</li></ul></div><div class="image-placeholder is-free" style="--x: 40px; --y: 40px; --w: 1520px; --h: 820px"></div><svg class="ink-kept" data-ink="talk" viewBox="0 0 1600 900"><path d="M0 0L10 10"/></svg></section>' +
      '<section class="scene" data-name="e244-free" data-title="Free"><div class="content"><h2>Free</h2></div><p class="text-box is-free" style="--x: 200px; --y: 300px; --w: 300px">Box</p><p class="text-box is-free" style="--x: 600px; --y: 760px; --w: 500px; --h: 300px">Hanging</p></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(200); };
    const ctrlZ = async () => { await keyDown('z', 'KeyZ', 90, 2); await sleep(500); };
    const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
    const slideCount = () => evaluate(`document.querySelectorAll('.editor-slide-list > li').length`);
    const frameCount = () => evaluate(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length`);
    const canvasName = () => evaluate(`document.querySelector('.editor-canvas section.scene').dataset.name`);
    const pressed = () => evaluate(`(c => c ? (c.querySelector('[aria-pressed="true"]') || {}).dataset?.place || '' : null)(document.querySelector('.editor-drop-choice'))`);
    const lastToast = () => evaluate(`[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ')`);
    const pictures = count => evaluate(`(async () => { const out = []; for (let i = 0; i < ${count}; i++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 47 + ' 60% 50%)'; x.fillRect(0, 0, 400, 300); out.push(await new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png'))); } return out; })()`);
    const dropPictures = urls => evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(urls)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
      const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
    // 1. E3: three photos on a slide with room: on this slide, the chooser says so; New slide, then One slide per photo, each one undo step; one Undo takes it all away
    if (await startEditor(1366, 768, false, deckFile, 'e244-list')) {
      const slidesBefore = await slideCount();
      await dropPictures(await pictures(3));
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 3 && !!document.querySelector('.editor-drop-choice')`, 10000); await sleep(600);
      const chip = await evaluate(`(c => c && { role: c.getAttribute('role'), label: c.getAttribute('aria-label'), buttons: [...c.querySelectorAll('[data-place]')].map(b => b.textContent), inSlide: !!c.closest('section.scene') })(document.querySelector('.editor-drop-choice'))`);
      check(chip && chip.role === 'group' && chip.label && chip.buttons.length === 3 && !chip.inSlide && await pressed() === 'here' && await canvasName() === 'e244-list', 'editor244: three photos on a slide with room are not placed on it with a chooser ' + JSON.stringify({ chip, pressed: await pressed() }));
      await keyDown('t', 'KeyT', 84, 1);   // Alt+T: the keyboard goes to the chooser, on the pressed choice
      check(await evaluate(`!!document.activeElement && document.activeElement.matches('.editor-drop-choice [data-place="here"]')`), 'editor244: Alt+T did not reach the photo chooser');
      await keyDown('ArrowRight', 'ArrowRight', 39);
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await waitFor(`document.querySelector('.editor-drop-choice [data-place="slide"][aria-pressed="true"]') && !document.querySelector('.editor-drop-choice button:disabled')`, 8000); await sleep(500);
      const own = { slides: await slideCount(), name: await canvasName(), frames: await frameCount(), focus: await evaluate(`!!document.activeElement && document.activeElement.matches('.editor-drop-choice [data-place="slide"]')`) };
      check(own.slides === slidesBefore + 1 && own.name !== 'e244-list' && own.frames === 3 && own.focus, 'editor244: New slide did not move the three photos to a slide of their own ' + JSON.stringify(own));
      await click(`document.querySelector('.editor-drop-choice [data-place="each"]')`);
      await waitFor(`document.querySelector('.editor-drop-choice [data-place="each"][aria-pressed="true"]') && !document.querySelector('.editor-drop-choice button:disabled')`, 10000); await sleep(600);
      const each = await evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].length`);
      const perSlide = await evaluate(`(() => { const names = [...document.querySelectorAll('.editor-slide-list > li')].map(li => li.querySelector('.editor-thumb-stage section')?.dataset.name); return names; })()`);
      check(each === slidesBefore + 3 && await frameCount() === 1, 'editor244: One slide per photo did not make three slides of one photo each ' + JSON.stringify({ each, frames: await frameCount(), perSlide }));
      await click(`document.querySelector('.editor-drop-choice [data-place="here"]')`);
      await waitFor(`document.querySelector('.editor-drop-choice [data-place="here"][aria-pressed="true"]') && !document.querySelector('.editor-drop-choice button:disabled')`, 8000); await sleep(500);
      check(await slideCount() === slidesBefore && await canvasName() === 'e244-list' && await frameCount() === 3, 'editor244: On this slide did not bring the photos back to the slide ' + JSON.stringify({ slides: await slideCount(), name: await canvasName() }));
      await ctrlZ();
      check(await slideCount() === slidesBefore && await frameCount() === 0 && !await evaluate(`!!document.querySelector('.editor-drop-choice')`), 'editor244: one Undo did not take the photos (and the chooser) away ' + JSON.stringify({ slides: await slideCount(), frames: await frameCount() }));
      // E8: one dropped photo is the undo step "Add picture"
      await dropPictures(await pictures(1));
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 1`, 8000); await sleep(600);
      await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`);
      await ctrlZ();
      check(/Add picture/.test(await lastToast()), 'editor244: a dropped photo is not the undo step "Add picture": ' + await lastToast());
    } else problems.push('editor244: the editor did not open on the list slide');
    // 2. E3 + E1 + E2: three photos on a full slide go to a new slide (the chooser on New slide); the copy keeps no transcript, kept drawing or planned time
    if (await startEditor(1366, 768, false, deckFile, 'e244-full')) {
      const slidesBefore = await slideCount();
      await dropPictures(await pictures(3));
      await waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 3 && !!document.querySelector('.editor-drop-choice') && !document.querySelector('.editor-drop-choice button:disabled')`, 10000); await sleep(600);
      const copy = await evaluate(`(s => ({ name: s.dataset.name, attrs: s.getAttributeNames().filter(n => /transcript|estimate/.test(n)), ink: !!s.querySelector('svg[data-ink]') }))(document.querySelector('.editor-canvas section.scene'))`);
      check(await slideCount() === slidesBefore + 1 && copy.name !== 'e244-full' && await pressed() === 'slide' && !copy.attrs.length && !copy.ink, 'editor244: photos on a full slide did not go to a clean slide of their own ' + JSON.stringify({ copy, pressed: await pressed() }));
      await ctrlZ();
    } else problems.push('editor244: the editor did not open on the full slide');
    // 3. E9 + E8 + E-feature on the free slide
    if (await startEditor(1366, 768, false, deckFile, 'e244-free')) {
      const boxes = () => evaluate(`[...document.querySelectorAll('.editor-canvas .text-box.is-free')].map(e => [parseFloat(e.style.getPropertyValue('--x')), parseFloat(e.style.getPropertyValue('--y'))])`);
      // the hanging box: no bottom handles over its middle; a drag from its middle moves it; a drag far down keeps a strip of it on the slide
      const top = await evaluate(`(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + 12]; })(document.querySelectorAll('.editor-canvas .text-box.is-free')[1])`);
      await mouse('mouseMoved', top[0], top[1], { button: 'none' }); await mouse('mousePressed', top[0], top[1]); await mouse('mouseReleased', top[0], top[1]); await sleep(400); await blurText();
      const handles = await evaluate(`[...document.querySelectorAll('.editor-selection .editor-handle')].filter(h => getComputedStyle(h).display !== 'none').map(h => h.dataset.dir).join()`);
      check(!/(^|,)s/.test(handles) && /(^|,)n/.test(handles), 'editor244: a box hanging below the slide still shows bottom handles ' + handles);
      const mid = await evaluate(`(e => { const r = e.getBoundingClientRect(), s = document.querySelector('.editor-canvas section.scene').getBoundingClientRect(); return [r.left + r.width / 2, (r.top + Math.min(r.bottom, s.bottom)) / 2, s.bottom]; })(document.querySelectorAll('.editor-canvas .text-box.is-free')[1])`);
      const before = await boxes();
      await drag(mid[0], mid[1], mid[0] + 40, mid[1] + 400);
      const after = await boxes();
      const scale = await evaluate(`(s => s.getBoundingClientRect().width / s.offsetWidth)(document.querySelector('.editor-canvas section.scene'))`);
      check(after[1][0] > before[1][0] && after[1][1] <= 900 - 48 + 1 && after[1][1] >= before[1][1] && JSON.stringify(after[0]) === JSON.stringify(before[0]), 'editor244: the hanging box did not move from its middle, or left the slide ' + JSON.stringify({ before, after, scale }));
      await ctrlZ();
      // E8: Ctrl+drag of the small box: the undo step is "Duplicate"; E-feature: a ghost shows where Ctrl+D puts the next copy, and Ctrl+D puts it there
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`); await sleep(300); await blurText();
      const at = await middle(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`);
      await mouse('mouseMoved', at[0], at[1], { button: 'none', modifiers: 2 }); await mouse('mousePressed', at[0], at[1], { modifiers: 2 });
      for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', at[0] + 200 * i / 20, at[1], { buttons: 1, modifiers: 2 }); await sleep(16); }
      await mouse('mouseReleased', at[0] + 200, at[1], { modifiers: 2 }); await sleep(700);
      const ghost = await evaluate(`(g => g && !g.hidden && getComputedStyle(g).display !== 'none' ? { left: parseFloat(g.style.left), label: g.dataset.label } : null)(document.querySelector('.editor-dup-ghost'))`);
      const copies = await boxes();
      check(copies.length === 3 && ghost && /Ctrl\+D|⌘D/.test(ghost.label) && /px apart/.test(ghost.label), 'editor244: no ghost of the next Ctrl+D after a copying drag ' + JSON.stringify({ copies, ghost }));
      await keyDown('d', 'KeyD', 68, 2); await sleep(500);
      const third = await boxes(), landed = await evaluate(`(o => [parseFloat(o.style.left), parseFloat(o.style.top)])(document.querySelector('.editor-selection'))`);
      check(third.length === 4 && ghost && Math.abs(landed[0] - ghost.left) <= 1, 'editor244: Ctrl+D did not land where the ghost was ' + JSON.stringify({ third, ghost, landed }));
      await ctrlZ();
      await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`);
      await ctrlZ();
      check(/Copy by dragging/.test(await lastToast()), 'editor244: a Ctrl+drag copy is not the undo step "Copy by dragging": ' + await lastToast());
    } else problems.push('editor244: the editor did not open on the free slide');
    // 4. E5 + E6 + E7: the Form view on the agenda: the number field is "Number", its picture has the slide's layout, Esc goes back to the Slide view (the editor stays)
    if (await startEditor(1366, 768, false, deckFile, 'agenda')) {
      await evaluate(`document.querySelector('.editor-form-switch')?.click(); 1`); await sleep(900);
      const form = await evaluate(`(() => { const card = document.querySelector('.editor-form-card.is-current'); if (!card) return null; const lab = e => (e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') || '').split(' ').map(i => document.getElementById(i)?.textContent || '').join(' ')).trim();
        const fields = [...card.querySelectorAll('.editor-form-input')].map(e => [lab(e), e.textContent.trim()]);
        const thumb = card.querySelector('.editor-thumb-stage .agenda-item'), live = document.querySelector('.editor-canvas .agenda-item');
        return { fields: fields.filter(([, t]) => /^0\\d$/.test(t)), widths: thumb && live ? [thumb.offsetWidth, live.offsetWidth] : null, editable: !!card.querySelector('.editor-thumb-stage [contenteditable]') }; })()`);
      check(form && form.fields.length && form.fields.every(([label]) => /^Number/.test(label)), 'editor244: the agenda number field in the Form view is not called Number ' + JSON.stringify(form));
      check(form && form.widths && Math.abs(form.widths[0] - form.widths[1]) <= 2 && !form.editable, 'editor244: the Form view picture lays the agenda out unlike the slide ' + JSON.stringify(form));
      for (let i = 0; i < 3 && await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`); i++) await press('Escape');
      await sleep(400);
      check(!await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`) && await evaluate(`!!document.querySelector('.editor:not([hidden])') && !document.querySelector('.editor-close-ask, .editor-dialog:not([hidden])')`), 'editor244: Esc did not leave the Form view, or asked to close the editor first');
    } else problems.push('editor244: the editor did not open on the agenda');
    // 5. E10: at 683x384 the first-use tip of a text is its first sentence, in one line
    if (await startEditor(683, 384, false, deckFile, 'e244-list')) {
      await click(`document.querySelector('.editor-canvas h2')`); await sleep(500);
      const tip = await evaluate(`(t => t && { text: t.textContent, tip: t.classList.contains('is-tip'), height: t.getBoundingClientRect().height })([...document.querySelectorAll('.toast')].pop())`);
      check(tip && tip.tip && !/Press \//.test(tip.text) && tip.height <= 44, 'editor244: the first-use tip on a short window is not one short line ' + JSON.stringify(tip));
    } else problems.push('editor244: the editor did not open at 683x384');
}

/** The part editor245. */
export async function editor245(ctx) {
  const { page, folder, call, evaluate, waitFor, problems, middle, mouse, click, drag, check, startEditor } = ctx;
    // ---- Round 245 editor: the photo chooser, the selection bar, the messages and the selection never cover each other (683x384, 768x1024, 1366x768), New slide chosen by hand
    // says so, the chooser's × has its own name, a long tip is cut at ";", Ctrl+Z while typing keeps the keyboard on the slide, a hanging box's middle handles stay on the slide,
    // the chooser goes with the editor, and Fill the row / Make a grid from the Ctrl+D ghost (one undo step each, by keyboard too, never off the slide)
    const deckFile = join(folder, 'editor245.html');
    const slidesHtml = '<section class="scene" data-name="e245-list" data-title="List"><div class="content"><h2>Three points</h2><ul class="big-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></section>' +
      '<section class="scene" data-name="e245-free" data-title="Free"><div class="content"><h2>Free</h2></div><p class="text-box is-free" style="--x: 100px; --y: 300px; --w: 200px">Card</p><p class="text-box is-free" style="--x: 600px; --y: 760px; --w: 500px; --h: 300px">Hanging</p></section>';
    writeFileSync(deckFile, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slidesHtml + '<!-- ==================== END OF THE SLIDES'));
    const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
    const ctrlZ = async () => { await keyDown('z', 'KeyZ', 90, 2); await sleep(500); };
    const pictures = count => evaluate(`(async () => { const out = []; for (let i = 0; i < ${count}; i++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 47 + ' 60% 50%)'; x.fillRect(0, 0, 400, 300); out.push(c.toDataURL()); } return out; })()`);
    const dropPictures = urls => evaluate(`(async () => { const dt = new DataTransfer(); const urls = ${JSON.stringify(urls)}; for (let i = 0; i < urls.length; i++) dt.items.add(new File([await (await fetch(urls[i])).blob()], 'photo-' + (i + 1) + '.png', { type: 'image/png' }));
      const s = document.querySelector('.editor-canvas section.scene'), r = s.getBoundingClientRect(); s.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); return 1; })()`);
    const ready = () => waitFor(`document.querySelectorAll('.editor-canvas section.scene .image-frame img[data-asset]').length >= 3 && !!document.querySelector('.editor-drop-choice') && !document.querySelector('.editor-drop-choice button:disabled')`, 12000);
    // what lies on what: the chooser, the bar, the messages (each against the others and against the selection)
    const overlaps = () => evaluate(`(() => { const box = (name, e) => { const r = e.getBoundingClientRect(); return r.width && r.height ? { name, l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
      const floating = [...document.querySelectorAll('.editor-drop-choice')].map(e => box('chooser', e)).concat([...document.querySelectorAll('.editor-quickbar:not([hidden])')].filter(e => getComputedStyle(e).visibility !== 'hidden').map(e => box('bar', e)), [...document.querySelectorAll('#deck > .toast:not(.is-waiting)')].map(e => box('toast: ' + e.textContent.slice(0, 40), e))).filter(Boolean);
      const selected = [...document.querySelectorAll('.editor-canvas section.scene .image-frame.is-free')].map(e => box('photo', e)).filter(Boolean);
      const on = (a, b) => a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1, found = [];
      floating.forEach((a, i) => { floating.slice(i + 1).forEach(b => { if (on(a, b)) found.push(a.name + ' on ' + b.name); }); selected.forEach(b => { if (on(a, b)) found.push(a.name + ' on ' + b.name); }); });
      return { found, floating: floating.map(f => f.name) }; })()`);
    // 1. E1 + E4 + E5: at three sizes, three dropped photos: nothing floating lies on another or on the photos; a click on New slide reaches New slide
    for (const [width, height] of [[683, 384], [768, 1024], [1366, 768]]) {
      if (!await startEditor(width, height, false, deckFile, 'e245-list')) { problems.push('editor245: the editor did not open at ' + width + 'x' + height); continue; }
      await dropPictures(await pictures(3));
      if (!await ready()) { problems.push('editor245: no photo chooser at ' + width + 'x' + height); continue; }
      await sleep(700);
      const seen = await overlaps();
      check(!seen.found.length && seen.floating.includes('chooser'), 'editor245: at ' + width + 'x' + height + ' floating parts cover each other or the photos ' + JSON.stringify(seen));
      const hit = await evaluate(`(b => { const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!at && !!at.closest('[data-place="slide"]'); })(document.querySelector('.editor-drop-choice [data-place="slide"]'))`);
      check(hit, 'editor245: at ' + width + 'x' + height + ' a click on New slide does not reach it');
      if (width === 683) {
        const tip = await evaluate(`(t => t && { text: t.textContent, height: t.getBoundingClientRect().height })([...document.querySelectorAll('#deck > .toast')].find(t => /^Picture/.test(t.textContent)))`);
        check(tip && tip.text === 'Picture: drag a corner to size it.' && tip.height <= 44, 'editor245: the picture tip at 683x384 is not one short line ' + JSON.stringify(tip));
        const close = await evaluate(`document.querySelector('.editor-drop-choice [data-place-close]').getAttribute('aria-label')`);
        check(close === 'Close the photo choices', 'editor245: the chooser\'s × is named ' + close);
      }
      if (width === 1366) {   // E3: New slide chosen by hand: the message says where they went, not that the slide had no room
        await evaluate(`document.querySelectorAll('#deck > .toast').forEach(t => t.remove()); 1`);
        await click(`document.querySelector('.editor-drop-choice [data-place="slide"]')`);
        await waitFor(`document.querySelector('.editor-drop-choice [data-place="slide"][aria-pressed="true"]') && !document.querySelector('.editor-drop-choice button:disabled')`, 10000); await sleep(600);
        const said = await evaluate(`[...document.querySelectorAll('#deck > .toast')].map(t => t.textContent).join(' | ')`);
        check(/3 photos on a new slide of their own/.test(said) && !/no free room/.test(said), 'editor245: New slide chosen by hand says ' + said);
        const after = await overlaps();
        check(!after.found.length, 'editor245: after New slide floating parts cover each other or the photos ' + JSON.stringify(after));
        // E8: the editor closes while the chooser shows: it goes with it
        await evaluate(`document.querySelector('.editor-bar [data-action="close"]').click(); 1`); await sleep(500);   // (Close: changes not in the file, so the question; its third choice closes)
        await evaluate(`(b => b && b.click())(document.querySelectorAll('.draft-ask .draft-ask-buttons button')[2]); 1`); await sleep(800);
        const closed = await evaluate(`({ open: !!document.querySelector('.editor:not([hidden])'), chooser: !!document.querySelector('.editor-drop-choice'), ask: (a => a && a.textContent.slice(0, 80))(document.querySelector('.draft-ask')) })`);
        check(closed.open || !closed.chooser, 'editor245: the photo chooser stays after the editor closed ' + JSON.stringify(closed));
        check(!closed.open, 'editor245: Esc did not close the editor ' + JSON.stringify(closed));
      }
    }
    // 2. E6: Ctrl+Z while typing in a text: the keyboard stays on the slide area, never the page
    if (await startEditor(1366, 768, false, deckFile, 'e245-list')) {
      await click(`document.querySelector('.editor-canvas h2')`); await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      await evaluate(`document.execCommand('insertText', false, ' now'); 1`); await sleep(300);
      await evaluate(`document.activeElement.blur(); 1`); await sleep(300);
      await click(`document.querySelector('.editor-canvas h2')`); await click(`document.querySelector('.editor-canvas h2')`); await sleep(300);
      const typing = await evaluate(`!!document.activeElement && document.activeElement.isContentEditable`);
      await ctrlZ(); await sleep(300);
      const focus = await evaluate(`(a => a === document.body || !a ? 'body' : a.closest('.editor-canvas') ? 'canvas' : a.className)(document.activeElement)`);
      check(typing && focus === 'canvas', 'editor245: Ctrl+Z while typing left the keyboard on ' + focus + ' (typing: ' + typing + ')');
    } else problems.push('editor245: the editor did not open for Ctrl+Z');
    // 3. E7 + E-feature on the free slide
    if (await startEditor(1366, 768, false, deckFile, 'e245-free')) {
      const blurText = () => evaluate(`(a => { if (a && a.isContentEditable) a.blur(); })(document.activeElement); 1`);
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[1]`); await sleep(300); await blurText();
      const handles = await evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene').getBoundingClientRect(); return [...document.querySelectorAll('.editor-selection .editor-handle')].filter(h => getComputedStyle(h).display !== 'none' && /^[ew]$/.test(h.dataset.dir)).map(h => { const r = h.getBoundingClientRect(); return [h.dataset.dir, Math.round(r.top + r.height / 2), Math.round(s.bottom)]; }); })()`);
      check(handles.length === 2 && handles.every(([, y, bottom]) => y < bottom - 4), 'editor245: the middle handles of a box hanging below the slide lie off it ' + JSON.stringify(handles));
      const cards = () => evaluate(`[...document.querySelectorAll('.editor-canvas section.scene .text-box.is-free')].filter(e => e.textContent === 'Card').map(e => [parseFloat(e.style.getPropertyValue('--x')), parseFloat(e.style.getPropertyValue('--y')), e.offsetWidth, e.offsetHeight])`);
      const copyRight = async () => {   // a Ctrl+drag 300 px to the right: a copy, and the ghost of the next one as far again
        const at = await middle(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`);
        await mouse('mouseMoved', at[0], at[1], { button: 'none', modifiers: 2 }); await mouse('mousePressed', at[0], at[1], { modifiers: 2 });
        for (let i = 1; i <= 20; i++) { await mouse('mouseMoved', at[0] + 150 * i / 20, at[1], { buttons: 1, modifiers: 2 }); await sleep(16); }
        await mouse('mouseReleased', at[0] + 150, at[1], { modifiers: 2 }); await sleep(700);
      };
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`); await sleep(300); await blurText();
      await copyRight();
      const fill = await evaluate(`(c => c && !c.hidden ? { buttons: [...c.querySelectorAll('button:not([hidden])')].map(b => b.textContent || b.getAttribute('aria-label')), label: c.getAttribute('aria-label'), size: [...c.querySelectorAll('button:not([hidden])')].map(b => Math.round(b.getBoundingClientRect().height)) } : null)(document.querySelector('.editor-dup-fill'))`);
      check(fill && /^Fill the row \+\d+$/.test(fill.buttons[0]) && fill.buttons.some(b => /^Grid \d+ × \d+$/.test(b)) && fill.size.every(h => h >= 24), 'editor245: no Fill the row / grid chip by the Ctrl+D ghost ' + JSON.stringify(fill));
      const two = await cards();
      // keyboard: Alt+T reaches the chip, Enter fills the row: one undo step, every copy on the slide, the same step
      await keyDown('t', 'KeyT', 84, 1);
      const reached = await evaluate(`!!document.activeElement && document.activeElement.matches('.editor-dup-fill [data-fill="row"]')`);
      check(reached, 'editor245: Alt+T did not reach the fill chip');
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(700);
      const row = await cards(), count = fill ? Number(/\+(\d+)/.exec(fill.buttons[0])[1]) : 0;
      const step = two.length === 2 ? two[1][0] - two[0][0] : 0;
      check(row.length === 2 + count && row.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= 1600 && y + h <= 900) && row.slice(1).every((card, i) => Math.abs(card[0] - row[i][0] - step) <= 1 && card[1] === row[0][1]),
        'editor245: Fill the row did not add copies at the same step on the slide ' + JSON.stringify({ two, row, count }));
      check(await evaluate(`!!document.activeElement && !!document.activeElement.closest('.editor-canvas')`), 'editor245: after Fill the row the keyboard left the slide area');
      await ctrlZ();
      check((await cards()).length === 2, 'editor245: one Ctrl+Z did not take the whole row back ' + (await cards()).length);
      // Make a grid with a click: one undo step, all on the slide
      await keyDown('z', 'KeyZ', 90, 2); await sleep(500);   // (back to one card)
      await click(`document.querySelectorAll('.editor-canvas .text-box.is-free')[0]`); await sleep(300); await blurText();
      await copyRight();
      const gridLabel = await evaluate(`(b => b && !b.hidden ? b.textContent : '')(document.querySelector('.editor-dup-fill [data-fill="grid"]'))`);
      await click(`document.querySelector('.editor-dup-fill [data-fill="grid"]')`); await sleep(700);
      const grid = await cards(), size = /(\d+) × (\d+)/.exec(gridLabel);
      check(size && grid.length === Number(size[1]) * Number(size[2]) && grid.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= 1600 && y + h <= 900) && new Set(grid.map(card => card[1])).size === Number(size[2]),
        'editor245: Make a grid did not make the grid it offered, on the slide ' + JSON.stringify({ gridLabel, grid }));
      await ctrlZ();
      check((await cards()).length === 2, 'editor245: one Ctrl+Z did not take the whole grid back ' + (await cards()).length);
    } else problems.push('editor245: the editor did not open on the free slide');
}
