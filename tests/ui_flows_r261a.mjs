// ui_flows part r261a (round 261, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r261a node tests/ui_flows.mjs).
//   E1 Bold after a pause is its own undo step (Ctrl+Z keeps the typed words), E2 Enter makes a new point and the frame follows it,
//   E3 Enter in a one-line text goes on to the next text (the keys never fall to the page), E8 no frame round the canvas after Esc, Esc,
//   the feature Ghost pace: a thin ghost line on the Run of show and the recovery card's words about the best kept rehearsal (nothing moves).
import { presenterReady } from './quiet.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r261a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, page, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const type = async text => { await call('Input.insertText', { text }); await sleep(200); };
  const mouse = (kind, x, y, clickCount = 1) => call('Input.dispatchMouseEvent', { type: kind, x, y, button: 'left', clickCount });
  const typeInto = async selector => {
    const at = await evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + 12, y: r.top + r.height / 2 }; })(${selector})`);
    if (!at) return false;
    for (const clickCount of [1, 2]) { await mouse('mousePressed', at.x, at.y, clickCount); await mouse('mouseReleased', at.x, at.y, clickCount); }
    await sleep(500); return true;
  };
  const addBullets = async () => {
    await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
    await evaluate(`[...document.querySelectorAll('.editor-template-grid span')].find(t => t.textContent.trim() === 'Bullet points, one per click')?.click(); 1`); await sleep(1500);
  };
  const FIRST = `document.querySelector('.editor-canvas .scene.is-active .big-list li > span, .editor-canvas .scene.is-active .big-list li')`;

  // ---- E1, E2, E3, E8 in the editor ----
  if (await startEditor(1366, 900, false)) {
    await addBullets();
    // E2: Enter in a point makes the next one and the frame (the selected element) is the new point, where the cursor is
    if (await typeInto(FIRST)) {
      await key('a', 'KeyA', 65, 2); await type('Alpha');
      for (const word of ['Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta']) { await key('Enter', 'Enter', 13); await type(word); }
      await sleep(300);
      const place = await evaluate(`(() => { const s = document.querySelector('.editor-canvas .is-editor-selected'), a = document.activeElement; return { selected: s ? s.textContent.trim() : null, active: a ? a.textContent.trim() : null, within: !!s && (s.contains(a) || a.contains(s)) }; })()`);
      check(place.within && /Theta/.test(place.selected || ''), 'r261a E2: after Enter the frame did not follow the new point ' + JSON.stringify(place));
      // E1: Alpha typed, a pause, Ctrl+A, Ctrl+B, Ctrl+Z: the words stay (Bold is its own step)
      await sleep(1300, true);   // (fixed: longer than typingPauseMs, 1 s, else typing and Bold are one undo step)
      await key('a', 'KeyA', 65, 2); await key('b', 'KeyB', 66, 2); await sleep(400);
      const bold = await evaluate(`!!document.querySelector('.editor-canvas .scene.is-active .big-list b, .editor-canvas .scene.is-active .big-list strong')`);
      await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
      await key('z', 'KeyZ', 90, 2); await sleep(700);
      const text = await evaluate(`document.querySelector('.editor-canvas .scene.is-active .big-list').textContent`);
      check(bold && /Alpha/.test(text) && /Theta/.test(text), 'r261a E1: Ctrl+Z after typing, a pause and Bold took the typed words away ' + JSON.stringify({ bold, text }));
    } else problems.push('r261a: no point to type in');
    // E3: Enter in the one-line title goes on to the next text, not to the page
    await addBullets();
    if (await typeInto(`document.querySelector('.editor-canvas .scene.is-active :is(h1, h2)')`)) {
      await key('a', 'KeyA', 65, 2); await type('Heading'); await key('Enter', 'Enter', 13); await sleep(400);
      const where = await evaluate(`(a => ({ tag: a.tagName, editable: a.isContentEditable, inCanvas: !!a.closest('.editor-canvas'), heading: !!a.closest('h1, h2') }))(document.activeElement)`);
      check(where.tag !== 'BODY' && where.inCanvas && !where.heading, 'r261a E3: Enter in the title left the keyboard on the page ' + JSON.stringify(where));
      // E8: Esc, Esc after typing leaves no key frame round the whole canvas
      await key('Escape', 'Escape', 27); await key('Escape', 'Escape', 27); await sleep(400);
      const ring = await evaluate(`!!document.querySelector('.editor-canvas.is-key-arrival')`);
      check(!ring, 'r261a E8: a key frame round the canvas after Esc, Esc');
    } else problems.push('r261a: no title to type in');
  } else problems.push('r261a: the editor did not open');

  // ---- Ghost pace in the presenter view ----
  const url = pathToFileURL(page).href;
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await touchScreen(false);
  const open = async keep => {
    if (keep) { await call('Page.navigate', { url: 'about:blank' }); await waitFor(`location.href === 'about:blank'`, 15000); await call('Page.navigate', { url: url + '#title' }); } else await leavePage(url + '#title');   // (keep: the seeded rehearsal stays)
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    await press('p'); await presenterReady(evaluate);
    return !!await evaluate(`!!document.querySelector('.presenter-tools')`);
  };
  const SEED = `(() => { const slides = {}; document.querySelectorAll('#stage > section.scene').forEach(s => { slides[s.dataset.name] = { ms: 1500, steps: [], early: [], visits: [1500] }; }); localStorage.setItem('presentation-deck.rehearsals', JSON.stringify([{ at: Date.now() - 86400000, kind: 'rehearsal', totalMs: 1500 * Object.keys(slides).length, slides }])); return 1; })()`;
  const BOXES = `JSON.stringify(['.presenter-runshow', '.presenter-main', '.presenter-head', '.presenter-next-row', '.presenter-preview-box', '.presenter-speaker'].map(s => [s, document.querySelector(s)]).filter(([s, e]) => e && e.getClientRects().length).map(([s, e]) => { const r = e.getBoundingClientRect(); return s + ' ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','); }))`;
    // with no kept rehearsal: no ghost line and no words on the card
  if (await open()) {
    await evaluate(`(() => { const real = Date.now.bind(Date); window.__late = 0; Date.now = () => real() + window.__late; })(); location.hash = '#numbers'; 1`); await sleep(1800);
    await evaluate(`window.__late = 6 * 60000; 1`); await waitFor(`(b => !!b && !b.hidden)(document.querySelector('.presenter-recover'))`, 5000); await sleep(800);
    const none = await evaluate(`({ ghost: document.querySelector('.presenter-runshow') ? document.querySelector('.presenter-runshow').classList.contains('has-ghost') : false, words: /best run/.test(document.querySelector('.presenter-recover')?.textContent || '') })`);
    check(!none.ghost && !none.words, 'r261a ghost: a ghost line or words without a kept rehearsal ' + JSON.stringify(none));
  } else problems.push('r261a: the presenter view did not open');
  await leavePage('about:blank');
  // with one: the line shows after Start, the card says how far behind or ahead, and no box moves
  if (await open()) {
    await evaluate(SEED);
    if (!await open(true)) { problems.push('r261a: the presenter view did not reopen (ghost)'); return; }
    await evaluate(`(() => { const real = Date.now.bind(Date); window.__late = 0; Date.now = () => real() + window.__late; })(); 1`);
    const before = JSON.parse(await evaluate(BOXES));
    const hadGhost = await evaluate(`document.querySelector('.presenter-runshow').classList.contains('has-ghost')`);
    await evaluate(`document.querySelector('.presenter-pause').click(); 1`); await sleep(1200);
    await evaluate(`document.querySelector('.presenter-nav-next').click(); 1`); await sleep(2500, true);
    const line = await evaluate(`(s => ({ on: s.classList.contains('has-ghost'), at: parseFloat(s.style.getPropertyValue('--ghost')), shown: getComputedStyle(s.querySelector('.runshow-ghost')).display }))(document.querySelector('.presenter-runshow'))`);
    const after = JSON.parse(await evaluate(BOXES));
    check(!hadGhost && line.on && line.at > 0 && line.at < 1 && line.shown !== 'none', 'r261a ghost: no ghost line on the Run of show after Start ' + JSON.stringify({ hadGhost, line }));
    check(JSON.stringify(before) === JSON.stringify(after), 'r261a ghost: Start moved or resized something ' + JSON.stringify({ before, after }));
    await evaluate(`location.hash = '#numbers'; 1`); await sleep(1800);
    await evaluate(`window.__late = 6 * 60000; 1`); await waitFor(`(b => !!b && !b.hidden)(document.querySelector('.presenter-recover'))`, 5000); await sleep(1200);
    const words = await evaluate(`document.querySelector('.presenter-recover')?.textContent || ''`);
    check(/(behind|ahead of) your best run\.|Level with your best run\./.test(words), 'r261a ghost: the recovery card does not compare with the best run ' + JSON.stringify(words));
  } else problems.push('r261a: the presenter view did not open (ghost)');
  await leavePage('about:blank');   // (clears what the part seeded)
}
