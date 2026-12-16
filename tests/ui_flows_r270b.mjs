// ui_flows part r270b (round 270, fixer B, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r270b node tests/ui_flows.mjs).
//   E1 the first line typed in an empty notes row keeps the keyboard, E2 Enter in the middle of a point splits it, E3 Enter then Tab on a new point keeps it,
//   E4 Enter on an empty point leaves the caret at the end of the point above, E5 a multi-line paste into a point makes points, E6 a paste drops hidden characters,
//   E7 Backspace at the start of a point outdents (level 2) or joins the point above. Real key events; the paste is a ClipboardEvent (the clipboard itself is not reachable).

/** The part, with the helpers of ui_flows.mjs. */
export async function r270b({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0, text) => { await call('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk, ...(text ? { text } : {}) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(150); };
  const enter = () => key('Enter', 'Enter', 13, 0, '\r');
  const type = async words => { await call('Input.insertText', { text: words }); await sleep(120); };
  const mouse = (kind, x, y) => call('Input.dispatchMouseEvent', { type: kind, x, y, button: 'left', clickCount: 1 });
  const click = async sel => { const at = await evaluate(`(e => { if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${sel})`); if (!at) return false; await mouse('mouseMoved', at[0], at[1]); await mouse('mousePressed', at[0], at[1]); await mouse('mouseReleased', at[0], at[1]); await sleep(400); return true; };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps)`);
  const pts = () => evaluate(`[...document.querySelectorAll('.editor-canvas .big-list li')].map(l => (l.dataset.level || '1') + '|' + l.textContent.trim())`);
  const spans = i => `document.querySelectorAll('.editor-canvas .big-list li > span')[${i}]`;
  const where = () => evaluate(`(() => { const a = document.activeElement, s = getSelection(); const host = a && a.isContentEditable ? a : null; if (!host) return a ? a.tagName : 'none'; const r = document.createRange(); r.selectNodeContents(host); r.setEnd(s.anchorNode, s.anchorOffset); return host.textContent.trim() + '@' + r.toString().length; })()`);
  const paste = plain => evaluate(`(() => { const t = document.activeElement; const dt = new DataTransfer(); dt.setData('text/plain', ${JSON.stringify(plain)}); return !t.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); })()`);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (!await startEditor(1366, 768, false)) { problems.push('r270b: the editor did not open'); return; }
  const addLayout = async name => { await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200); await click(`[...document.querySelectorAll('.editor-template-grid span')].find(t => t.textContent.trim() === ${JSON.stringify(name)})`); await sleep(1200); };
  const fresh = async () => { await click(spans(0)); await key('a', 'KeyA', 65, 2); await type('alpha beta'); await enter(); await type('second'); await enter(); await type('third'); await sleep(1200); };

  await addLayout('Bullet points, one per click');
  // ---- E1: notes row, first line ----
  await key('n', 'KeyN', 78, 3); await sleep(900);
  const notesOpen = await evaluate(`!!document.querySelector('.editor-notes-pane .notes-text')`);
  if (notesOpen) {
    await type('abc'); await sleep(900); await type('x'); await sleep(900);
    const notes = await evaluate(`({ text: document.querySelector('.editor-notes-pane .notes-text').textContent, focus: document.activeElement.classList.contains('notes-text') })`);
    check(notes.text === 'abcx' && notes.focus, 'r270b E1: the first notes line lost the keyboard after the first words ' + JSON.stringify(notes));
  } else problems.push('r270b E1: the notes row did not open');
  await click(spans(0)); await sleep(300);

  // ---- E2: Enter in the middle of a point ----
  await fresh();
  await click(spans(0)); await key('Home', 'Home', 36); for (let i = 0; i < 5; i++) await key('ArrowRight', 'ArrowRight', 39);
  const s2 = await steps(); await enter(); await sleep(600);
  check(same(await pts(), ['1|alpha', '1|beta', '1|second', '1|third']) && (await steps()) - s2 === 1 && await where() === 'beta@0', 'r270b E2: Enter in the middle of a point did not split it ' + JSON.stringify([await pts(), await steps() - s2, await where()]));

  // ---- E3: Enter then Tab on a new empty point ----
  await click(spans(3)); await key('End', 'End', 35); await enter(); await sleep(500); await key('Tab', 'Tab', 9); await sleep(900);
  const e3 = await pts();
  check(e3.length === 5 && e3[4] === '2|' && (await where()).startsWith('@') && await evaluate(`!!document.activeElement.closest('li')`), 'r270b E3: Enter then Tab lost the new point or the keyboard ' + JSON.stringify([e3, await where()]));
  await key('Tab', 'Tab', 9, 8); await sleep(700);

  // ---- E4: Enter on an empty point ----
  const before4 = await pts(); const s4 = await steps(); await enter(); await sleep(700);
  const after4 = await pts();
  check(same(after4, ['1|alpha', '1|beta', '1|second', '1|third']) && (await where()).startsWith('third@5'), 'r270b E4: Enter on an empty point did not leave the caret at the end of the point above ' + JSON.stringify([before4, after4, await where()]));
  await key('Backspace', 'Backspace', 8); await sleep(500);
  check(same(await pts(), ['1|alpha', '1|beta', '1|second', '1|thir']), 'r270b E4: Backspace after the empty point removed more than a letter ' + JSON.stringify(await pts()));
  void s4;

  // ---- E7: Backspace at the start of a point ----
  await click(spans(2)); await key('Tab', 'Tab', 9); await sleep(800); await key('Home', 'Home', 36);
  const s7 = await steps(); await key('Backspace', 'Backspace', 8); await sleep(700);
  check(same(await pts(), ['1|alpha', '1|beta', '1|second', '1|thir']) && (await steps()) - s7 === 1, 'r270b E7: Backspace at the start of a sub-point did not take it out in one step ' + JSON.stringify([await pts(), await steps() - s7]));
  await key('Home', 'Home', 36); const s7b = await steps(); await key('Backspace', 'Backspace', 8); await sleep(700);
  check(same(await pts(), ['1|alpha', '1|betasecond', '1|thir']) && (await where()) === 'betasecond@4' && (await steps()) - s7b === 1, 'r270b E7: Backspace at the start of a point did not join it to the one above ' + JSON.stringify([await pts(), await where(), await steps() - s7b]));

  // ---- E5: a multi-line paste becomes points ----
  await click(spans(0)); await key('End', 'End', 35); const s5 = await steps();
  await paste('• one\n   • two\n• three');
  await sleep(700);
  const e5 = await pts();
  check(e5.slice(0, 3).join(',') === '1|alphaone,2|two,1|three' && e5.length === 5 && (await steps()) - s5 === 1, 'r270b E5: a multi-line paste did not make points ' + JSON.stringify([e5, await steps() - s5]));
  await key('z', 'KeyZ', 90, 2); await sleep(700);
  check((await pts()).length === 3, 'r270b E5: undo did not take the pasted points back in one step ' + JSON.stringify(await pts()));
  await click(spans(0)); await key('End', 'End', 35);
  await paste('single line'); await sleep(500);
  check((await pts())[0] === '1|alphasingle line', 'r270b E5: a single-line paste changed ' + JSON.stringify(await pts()));

  // ---- E6: a paste drops hidden characters ----
  await key('End', 'End', 35); await paste('a   b​c﻿d­e\tf'); await sleep(500);
  const e6 = await evaluate(`document.querySelector('.editor-canvas .big-list li > span').textContent`);
  check(e6.endsWith('a bcde f') && !/[\u200b\ufeff\u00ad\t\u00a0]/.test(e6), 'r270b E6: a paste kept hidden characters ' + JSON.stringify(e6));

  // ---- G1: a paste in the middle of typing keeps both undo steps ----
  await click(spans(0)); await key('End', 'End', 35); const t0 = (await pts())[0];
  await type('XY'); await key('ArrowLeft', 'ArrowLeft', 37); await paste('p1\np2'); await sleep(700);
  const g1a = await pts();
  await key('z', 'KeyZ', 90, 2); await sleep(700);
  const g1b = await pts();
  check(g1a.length === g1b.length + 1 && g1b[0] === t0 + 'XY', 'r270b G1: undo after a paste in the middle of typing lost words ' + JSON.stringify([t0, g1a, g1b]));
  await key('z', 'KeyZ', 90, 2); await sleep(700);
  check((await pts())[0] === t0, 'r270b G1: the second undo did not bring back the text before the typing ' + JSON.stringify([t0, await pts()]));

  // ---- G2, G3, G6: pasted words on an example line, private marks, shared click ----
  await evaluate(`(() => { const l = [...document.querySelectorAll('.editor-canvas .big-list li')]; const f = l[0]; f.setAttribute('id', 'zz'); f.setAttribute('data-rid', 'r9'); f.setAttribute('data-tr-nl', 'x'); f.setAttribute('data-reveal-step', '1'); l[1].setAttribute('data-reveal-step', '1'); const sp = f.querySelector('span'); sp.setAttribute('data-sample', ''); sp.classList.add('is-sample-text'); return 1; })()`);
  await click(spans(0)); await key('End', 'End', 35); await paste('gone\nthere'); await sleep(800);
  const g2 = await evaluate(`(() => { const l = [...document.querySelectorAll('.editor-canvas .big-list li')]; const sp = l[0].querySelector('span'); return { sample: sp.hasAttribute('data-sample') || sp.classList.contains('is-sample-text'), copy: ['id', 'data-rid', 'data-tr-nl'].filter(a => l[1].hasAttribute(a)), steps: l.slice(0, 3).map(i => i.dataset.revealStep || '') }; })()`);
  check(!g2.sample, 'r270b G2: pasted words on an example line stayed example text ' + JSON.stringify(g2));
  check(g2.copy.length === 0, 'r270b G3: a pasted point carried private attributes ' + JSON.stringify(g2));
  check(g2.steps[0] === g2.steps[1] && g2.steps[0] !== '', 'r270b G6: a pasted point did not share the click ' + JSON.stringify(g2));

  // ---- G4: Enter in a step's description splits the description, not the title ----
  await evaluate(`(() => { const f = document.querySelector('.editor-canvas .big-list li'); f.innerHTML = '<span contenteditable="true">TITLE</span><span contenteditable="true">desc words</span>'; return 1; })()`);
  await evaluate(`(() => { const d = document.querySelectorAll('.editor-canvas .big-list li')[0].children[1]; d.focus(); getSelection().collapse(d.firstChild, 4); return 1; })()`); await sleep(300);
  await enter(); await sleep(700);
  const g4 = await evaluate(`[...document.querySelectorAll('.editor-canvas .big-list li')].slice(0, 2).map(l => [...l.children].map(c => c.textContent).join('/'))`);
  check(g4[0] === 'TITLE/desc' && g4[1] === '/words', 'r270b G4: Enter in a step description split the title ' + JSON.stringify(g4));
}
