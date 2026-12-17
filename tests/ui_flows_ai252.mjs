// ui_flows part ai252 (round 252, AI / download / copies): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai252 node tests/ui_flows.mjs).
//   A1: Check my slides › Proofread every slide with a stand-in model that answers like a small local model at its worst (a line deleted, a line doubled, words joined
//   across two elements, a key renamed, words made up) on a deck with effects (<b>/<span> parts), keys (<kbd>), translations (data-tr-*) and glued labels: Fix all never
//   changes an element, an attribute or a translation, and changes the texts only by the spelling fixes it listed; a bigger change is listed apart and left to its own Fix;
//   the canvas shows Dutch, and the proofreading is asked in English (the language the texts are written in). Feature: Fit my talk from the time chip: the window, its
//   slider (aria-valuetext), the choices, the live plan, keys that stay in the window, Apply as one undo step, Show me, Esc back to the chip, inside the screen at 1280 x 720.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** A stand-in Prompt API whose proofreading answers are destructive in every way a small model was seen to be, with four real fixes among them (logged in window.__proofLog). */
const FAKE_252 = `(() => {
  window.__deckTestHooks = true;
  window.__proofLog = [];
  const answer = text => {
    const lines = text.split('\\n'), changes = [];
    for (const [wrong, right] of [['Teh', 'The'], ['recieve', 'receive'], ['fourty', 'forty'], ['big', 'large'], ['Ctrl', 'Control key'], ['Seconds per slide', 'Minutes']]) if (text.includes(wrong)) changes.push({ wrong, right, why: 'stand-in' });
    if (lines.length > 1) changes.push({ wrong: lines[lines.length - 1], right: '', why: 'deleted' });
    if (lines.length > 2) changes.push({ wrong: lines[1], right: lines[1] + ' ' + lines[1], why: 'doubled' });
    lines.forEach((line, at) => { const a = line.split(' ').pop(), b = (lines[at + 1] || '').split(' ')[0]; if (a && b) changes.push({ wrong: a + '\\n' + b, right: a + ' ' + b, why: 'joined' }); });
    if (lines[0]) changes.push({ wrong: lines[0], right: lines[0] + ' and many more exciting new things', why: 'made up' });
    return { changes };
  };
  const session = system => ({ inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session(system), destroy() {},
    prompt: text => { window.__proofLog.push({ system, text }); return Promise.resolve(JSON.stringify(answer(text))); } });
  window.LanguageModel = { availability: async () => 'available', create: async (o = {}) => session(((o.initialPrompts || []).find(p => p.role === 'system') || {}).content || ''), params: async () => ({}) };
})(); 1`;

/** The test slide: a heading and points with a translation each, a label glued to its value, keys, a bold word, and the shipped what-if effect stays in the deck. */
const SLIDE = `<section class="scene" data-name="proof252" data-title="Proof check" data-estimate="30">
    <div class="content">
      <h2 data-tr-nl="Het plan" data-tr-fr="Le plan">Teh plan</h2>
      <ul>
        <li><b data-tr-nl="Seconden per dia" data-tr-fr="Secondes par diapositive">Seconds per slide</b><span>35 s</span></li>
        <li data-tr-nl="Druk op <kbd>Ctrl</kbd>+<kbd>S</kbd>" data-tr-fr="Appuyez sur <kbd>Ctrl</kbd>+<kbd>S</kbd>">Press <kbd>Ctrl</kbd>+<kbd>S</kbd> to recieve a copy</li>
        <li data-tr-nl="Een <b>groot</b> idee" data-tr-fr="Une <b>grande</b> idée">A <b>big</b> idea for everyone</li>
        <li data-tr-nl="We groeiden met veertig mensen" data-tr-fr="Nous avons grandi de quarante personnes">We grew by fourty people</li>
      </ul>
    </div>
  </section>
  `;

/** The fixture: the shipped deck with the test slide before the end of the slides, and a 12-minute limit (the talk plans 15:00). */
function fixtureOf(page, folder) {
  let text = readFileSync(page, 'utf8');
  text = text.replace('<!-- ==================== END OF THE SLIDES', SLIDE + '<!-- ==================== END OF THE SLIDES');
  text = text.replace('data-talk-minutes="15"', 'data-talk-minutes="12"');
  const file = join(folder, 'proof252.html');
  writeFileSync(file, text);
  return file;
}

/** The slides of the saved file: each slide's elements with their attributes (the words left out), and its words. */
const SHAPE = `(() => { const d = new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html');
  const shape = e => e.tagName + [...e.attributes].map(a => ' ' + a.name + '=' + a.value).join('') + '[' + [...e.children].map(shape).join(',') + ']';
  return [...d.querySelectorAll('#stage > section.scene')].map(s => ({ name: s.getAttribute('data-name'), shape: shape(s), words: [...s.querySelectorAll('*')].filter(e => !e.closest('.speaker-notes')).map(e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join('')).join('|') })); })()`;

/** The part, with the helpers of ui_flows.mjs. */
export async function ai252({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, folder, page }) {
  const file = fixtureOf(page, folder);
  const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_252 });
  try {
    if (!await startEditor(1366, 900, false, file, 'proof252', '?lang=nl')) { problems.push('ai252: the editor did not open'); return; }
    // ---- A1: Proofread every slide, then Fix all ----
    const before = await evaluate(SHAPE);
    await evaluate(`[...document.querySelectorAll('.editor [role=tab], .editor-tabs button')].find(b => b.textContent.startsWith('All slides'))?.click(); 1`); await sleep(600);
    await evaluate(`document.querySelector('[data-action="check-deck"]')?.click(); 1`);
    if (!await waitFor(`!!document.querySelector('.editor-check-summary') && !!document.querySelector('[data-action="ai-proof-deck"]')`, 30000)) { problems.push('ai252 A1: Check my slides offered no proofreading'); return; }
    await evaluate(`document.querySelector('[data-action="ai-proof-deck"]').click(); 1`);
    if (!await waitFor(`!!document.querySelector('.ai-check [data-action="ai-proof-deck"]') && !document.querySelector('.ai-check [data-action="ai-proof-stop"]')`, 60000)) { problems.push('ai252 A1: the proofreading did not end'); return; }
    const found = await evaluate(`({ items: [...document.querySelectorAll('.ai-check-item')].map(i => ({ slide: i.querySelector('b').textContent, from: i.querySelector('del').textContent, to: i.querySelector('ins').textContent, bigger: /Not a plain spelling fix/.test(i.textContent) })),
      fixAll: document.querySelector('[data-action="ai-proof-fix-all"]')?.textContent || '', note: [...document.querySelectorAll('.ai-check > .editor-note')].map(n => n.textContent).join(' '), systems: [...new Set(window.__proofLog.map(l => l.system.slice(0, 40)))], asked: window.__proofLog.map(l => l.text).join('\\n---\\n') })`);
    const pairs = found.items.filter(item => item.slide === 'Proof check').map(item => item.from + '→' + item.to).sort(), others = found.items.filter(item => item.slide !== 'Proof check');
    check(JSON.stringify(pairs) === JSON.stringify(['Teh→The', 'big→large', 'fourty→forty', 'recieve→receive']) && found.items.find(item => item.from === 'big').bigger && others.every(item => item.from === 'Ctrl' && item.bigger),
      'ai252 A1: on the test slide only the four one-word fixes should be listed (none across two elements, in a key, deleting, doubling or making up words), "big → large" as a bigger change; elsewhere only a plain "Ctrl" (not a key) as a bigger change: ' + JSON.stringify(found.items));
    check(found.fixAll === 'Fix 3 spelling mistakes' && /makes only the plain spelling fixes/.test(found.note), 'ai252 A1: Fix all should name only the 3 spelling-sized fixes, and say why the bigger one is left out: ' + JSON.stringify({ fixAll: found.fixAll, note: found.note }));
    check(found.systems.length === 1 && /^You proofread text in English/.test(found.systems[0]) && /Teh plan/.test(found.asked) && /Seconds per slide\n35 s/.test(found.asked) && !/slide35/.test(found.asked) && !/Seconds per slide35/.test(found.asked) && !/Length of the talk/.test(found.asked),
      'ai252 A1: the canvas shows Dutch, yet the English texts are proofread in English; a label and its value are read apart; the effects are not sent: ' + JSON.stringify({ systems: found.systems, asked: found.asked.slice(0, 600) }));
    await evaluate(`document.querySelector('[data-action="ai-proof-fix-all"]').click(); 1`); await sleep(900);
    const after = await evaluate(SHAPE);
    const changed = before.map((slide, at) => ({ name: slide.name, shape: slide.shape !== (after[at] || {}).shape, words: slide.words !== (after[at] || {}).words })).filter(slide => slide.shape || slide.words);
    const own = after.find(slide => slide.name === 'proof252') || { words: '' };
    check(after.length === before.length && changed.length === 1 && changed[0].name === 'proof252' && !changed[0].shape,
      'ai252 A1: Fix all should change no element, attribute or translation anywhere, and the words of the test slide only: ' + JSON.stringify(changed));
    check(own.words === before.find(slide => slide.name === 'proof252').words.replace('Teh', 'The').replace('recieve', 'receive').replace('fourty', 'forty'),
      'ai252 A1: the words should differ only by the three spelling fixes ("big" stays): ' + JSON.stringify({ before: before.find(slide => slide.name === 'proof252').words, after: own.words }));
    const left = await evaluate(`[...document.querySelectorAll('.ai-check-item')].map(i => i.querySelector('del').textContent)`);
    check(left.length === 1 + others.length && left.includes('big') && left.filter(word => word !== 'big').every(word => word === 'Ctrl'), 'ai252 A1: the bigger changes should stay listed with its own Fix: ' + JSON.stringify(left));

    // ---- Feature: Fit my talk from the time chip ----
    if (!await startEditor(1280, 720, false, file, 'title')) { problems.push('ai252 feature: the editor did not open'); return; }
    const chip = await evaluate(`(c => c ? { text: c.textContent, over: c.classList.contains('is-over'), popup: c.getAttribute('aria-haspopup') } : null)(document.querySelector('.status-time'))`);
    check(chip && /^≈ 15:30 of 12:00 Fit…$/.test(chip.text) && chip.over && chip.popup === 'dialog', 'ai252 feature: the time chip should show 15:30 (the shipped 15:00 and the test slide) of 12:00, over the limit with its Fit… step (round 292), and say it opens a window: ' + JSON.stringify(chip));
    await evaluate(`document.querySelector('.status-time').focus(); document.querySelector('.status-time').click(); 1`); await sleep(500);
    const open = await evaluate(`(b => b ? { role: b.getAttribute('role'), label: document.getElementById(b.getAttribute('aria-labelledby'))?.textContent, now: b.querySelector('.fit-talk-now').textContent, focus: document.activeElement?.type, value: b.querySelector('input[type=range]').getAttribute('aria-valuetext'),
      choices: [...b.querySelectorAll('[data-fit-choice]')].map(c => [c.textContent, c.disabled]), apply: !b.querySelector('[data-fit-apply]').hidden, box: (r => [r.left, r.top, r.right, r.bottom])(b.getBoundingClientRect()), vw: innerWidth, vh: innerHeight,
      small: [...b.querySelectorAll('button, input')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect()).filter(r => r.height < 24 || r.width < 24).length } : null)(document.querySelector('.fit-talk'))`);
    check(open && open.role === 'dialog' && open.label === 'Fit my talk' && /^Now 15:30 · your limit 12:00$/.test(open.now) && open.focus === 'range' && open.value === '15:30, no chapter left out' && !open.apply,
      'ai252 feature: the chip should open Fit my talk with the keyboard on the slider at the whole talk, no Apply yet: ' + JSON.stringify(open));
    check(open && JSON.stringify(open.choices) === JSON.stringify([['−5 min', false], ['−10 min', true], ['Fit in 12 min', false]]), 'ai252 feature: the choices −5 min and Fit in 12 min should be on, −10 min (under half the talk) off: ' + JSON.stringify(open && open.choices));
    check(open && open.box[0] >= 0 && open.box[1] >= 0 && open.box[2] <= open.vw && open.box[3] <= open.vh && open.small === 0, 'ai252 feature: the window should be inside the screen at 1280 x 720 with 24 px targets: ' + JSON.stringify(open));
    // keys stay in the window: the slider's arrows move it, not the slide
    const slide = await evaluate(`document.querySelector('.editor-slide-list [aria-current="true"], .editor-slides .is-selected')?.textContent?.slice(0, 30) || ''`);
    await press('ArrowLeft'); await press('ArrowLeft'); await sleep(300);
    const moved = await evaluate(`({ value: document.querySelector('.fit-talk input[type=range]').value, text: document.querySelector('.fit-talk input[type=range]').getAttribute('aria-valuetext'), open: !!document.querySelector('.fit-talk'), plan: !!document.querySelector('.fit-talk .ai-shorter-line'), slide: document.querySelector('.editor-slide-list [aria-current="true"], .editor-slides .is-selected')?.textContent?.slice(0, 30) || '' })`);
    check(moved.open && moved.value === '98' && /^15:10, (no chapter|\d chapters?) left out$/.test(moved.text) && moved.plan && moved.slide === slide, 'ai252 feature: the arrows should move the slider (in steps of 5 s) and draw the plan, not move the slide: ' + JSON.stringify(moved));
    await evaluate(`document.querySelector('.fit-talk [data-fit-choice="limit"]').click(); 1`); await sleep(300);
    const planned = await evaluate(`({ text: document.querySelector('.fit-talk input[type=range]').getAttribute('aria-valuetext'), value: document.querySelector('.fit-talk input[type=range]').value, line: document.querySelector('.fit-talk .ai-shorter-line')?.textContent || '',
      bars: document.querySelectorAll('.fit-talk .ai-shorter-bar').length, apply: (b => !b.hidden && b.textContent)(document.querySelector('.fit-talk [data-fit-apply]')), pressed: document.querySelector('.fit-talk [data-fit-choice="limit"]').getAttribute('aria-pressed') })`);
    check(/^12:00, [12] chapters? left out$/.test(planned.text) && planned.value === '77' && /^15:30 → 12:00: /.test(planned.line) && planned.bars === 2 && planned.apply === 'Make the “12 min” version' && planned.pressed === 'true',
      'ai252 feature: Fit in 12 min should set 12:00 with the plan line and the Now and After strip, and Apply named: ' + JSON.stringify(planned));
    const routesBefore = await evaluate(`new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html').getElementById('deck').getAttribute('data-routes')`);
    await evaluate(`document.querySelector('.fit-talk [data-fit-apply]').click(); 1`); await sleep(800);
    const made = await evaluate(`(() => { const d = new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html'), routes = JSON.parse(d.getElementById('deck').getAttribute('data-routes') || '[]'), v = routes.find(r => r.name === '12 min');
      const sum = v ? v.slides.reduce((t, n) => t + (v.times && n in v.times ? v.times[n] : 0), 0) : -1;
      return { v: !!v, sum, slides: d.querySelectorAll('#stage > section.scene').length, said: document.querySelector('.fit-talk-said')?.textContent, focus: document.activeElement && document.activeElement.hasAttribute('data-fit-show'), show: document.querySelector('.fit-talk [data-fit-show]')?.textContent }; })()`);
    check(made.v && made.sum === 720 && /“12 min” is ready: \d+ slides, 12:00\./.test(made.said) && made.focus && made.show === 'Show me “12 min”', 'ai252 feature: Apply should make the 12 min version (720 s of its own times), say so and put the keyboard on Show me: ' + JSON.stringify(made));
    await press('Escape'); await sleep(400);
    const closed = await evaluate(`({ open: !!document.querySelector('.fit-talk'), focus: document.activeElement && document.activeElement.classList.contains('status-time') })`);
    check(!closed.open && closed.focus, 'ai252 feature: Esc should close the window and put the keyboard back on the time chip: ' + JSON.stringify(closed));
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(700);
    const undone = await evaluate(`new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html').getElementById('deck').getAttribute('data-routes')`);
    check(undone === routesBefore, 'ai252 feature: one Ctrl+Z should take the version back: ' + JSON.stringify({ undone, routesBefore }));
    // Show me opens Talk versions at the version
    await evaluate(`document.querySelector('.status-time').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('.fit-talk [data-fit-choice="minus5"]').click(); 1`); await sleep(200);
    await evaluate(`document.querySelector('.fit-talk [data-fit-apply]').click(); 1`); await sleep(600);
    // final review: Ctrl+Z inside the window takes the version back and Show me goes (Apply again, with the keyboard); the window follows a resize
    const routesMade = await evaluate(`new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html').getElementById('deck').getAttribute('data-routes')`);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(700);
    const inside = await evaluate(`(b => b && { show: !b.querySelector('[data-fit-show]').hidden, apply: !b.querySelector('[data-fit-apply]').hidden && b.querySelector('[data-fit-apply]').textContent, focus: document.activeElement && document.activeElement.hasAttribute('data-fit-apply'),
      routes: new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html').getElementById('deck').getAttribute('data-routes') })(document.querySelector('.fit-talk'))`);
    check(inside && !inside.show && /^Make the “/.test(inside.apply || '') && inside.focus && inside.routes === routesBefore && routesMade !== routesBefore,
      'ai252 final review: Ctrl+Z in Fit my talk after Apply should take the version back, hide Show me and offer Apply again with the keyboard on it: ' + JSON.stringify(inside));
    await call('Emulation.setDeviceMetricsOverride', { width: 900, height: 600, deviceScaleFactor: 1, mobile: false }); await sleep(600);
    const resized = await evaluate(`(b => b && (r => ({ box: [r.left, r.top, r.right, r.bottom], vw: innerWidth, vh: innerHeight, above: r.bottom <= document.querySelector('.status-time').getBoundingClientRect().top + 1 }))(b.getBoundingClientRect()))(document.querySelector('.fit-talk'))`);
    check(resized && resized.box[0] >= 0 && resized.box[1] >= 0 && resized.box[2] <= resized.vw && resized.box[3] <= resized.vh && resized.above, 'ai252 final review: Fit my talk should stay on the screen above the time chip after a resize to 900 x 600: ' + JSON.stringify(resized));
    await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }); await sleep(600);
    await evaluate(`document.querySelector('.fit-talk [data-fit-apply]').click(); 1`); await sleep(600);
    await evaluate(`document.querySelector('.fit-talk [data-fit-show]').click(); 1`); await sleep(700);
    const shown = await evaluate(`!document.querySelector('.fit-talk') && !!document.querySelector('.editor-dialog .editor-routes')`);
    check(shown, 'ai252 feature: Show me should close the window and open Talk versions');
    await press('Escape'); await sleep(400);
  } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
}
