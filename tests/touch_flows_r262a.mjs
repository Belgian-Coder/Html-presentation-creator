// touch_flows part r262a (round 262): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r262a node tests/touch_flows.mjs Presentation.html).
//   F  Save as picture on the result card (a PNG file shared, else downloaded); P1 no placeholder result; P2 Share this slide: share sheet, else sheet with selected text;
//   P6 a viewer phone's Settings folds to Quick and Look until All settings; P9 the notebook heading keeps its number with its words.

/** The part, with the helpers of touch_flows.mjs. */
export async function r262a({ call, evaluate, waitFor, sleep, check, problems, device, pageOf, usePage }) {
  const { readFileSync, writeFileSync, mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const before = pageOf(), folder = mkdtempSync(join(tmpdir(), 'deck-r262a-')), viewer = join(folder, 'Viewer.html');
  let html = readFileSync(before, 'utf8');
  for (const kind of ['EDITOR', 'PRESENTER']) html = html.replace(new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g'), '');
  writeFileSync(viewer, html);
  usePage(viewer);
  try { await flows(); } finally { usePage(before); rmSync(folder, { recursive: true, force: true }); }
  async function flows() {
    if (!await device(390, 844, '#poll')) { problems.push('r262a: the page did not start'); return; }
    await evaluate(`Object.keys(localStorage).filter(x => /notebook/.test(x)).forEach(x => localStorage.removeItem(x)); 1`);
    await sleep(1300);
    for (let i = 0; i < 4 && !await evaluate(`!!document.querySelector('.phone-vote')`); i++) { await evaluate(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 1`); await sleep(500); }
    await evaluate(`document.querySelector('.phone-vote').click(); 1`); await waitFor(`!!document.querySelector('.phone-text .phone-take')`, 8000);
    const card = await evaluate(`(c => c ? { text: c.innerText, save: !!c.querySelector('.phone-take-save') } : null)(document.querySelector('.phone-text .phone-take'))`);
    check(card && card.save, 'r262a F: no Save as picture on the result card ' + JSON.stringify(card));
    check(card && !/split shows/.test(card.text), 'r262a P1: the card shows the placeholder as a result ' + JSON.stringify(card));
    await evaluate(`document.querySelector('.phone-take-add').click(); 1`); await waitFor(`document.querySelector('.phone-take-add').getAttribute('aria-disabled') === 'true'`, 8000);
    const note = await evaluate(`(() => { const k = Object.keys(localStorage).find(x => /notebook/.test(x)); const d = k && JSON.parse(localStorage.getItem(k)); return d && d.items[0] ? d.items[0].note : ''; })()`);
    check(/\nA: [^(\n]+\n/.test(note || '') && !/split shows/.test(note || ''), 'r262a P1: the note has a placeholder result ' + JSON.stringify(note));
    // feature: the postcard is shared as a PNG file
    await evaluate(`window.__shared = null; navigator.canShare = () => true; navigator.share = d => { window.__shared = d; return Promise.resolve(); }; 1`);
    await evaluate(`document.querySelector('.phone-take-save').click(); 1`); await waitFor(`!!window.__shared`, 8000);
    const shared = await evaluate(`(async () => { const d = window.__shared; if (!d || !d.files || !d.files[0]) return null; const f = d.files[0], b = new Uint8Array(await f.arrayBuffer()).slice(0, 4); return { name: f.name, type: f.type, size: f.size, sig: Array.from(b).join(',') }; })()`);
    if (process.env.R262A_DUMP) { const url = await evaluate(`(async () => { const f = window.__shared.files[0]; const b = new Uint8Array(await f.arrayBuffer()); let s = ''; b.forEach(x => s += String.fromCharCode(x)); return btoa(s); })()`); writeFileSync(process.env.R262A_DUMP, Buffer.from(url, 'base64')); }
    check(shared && shared.type === 'image/png' && shared.sig === '137,80,78,71' && shared.size > 3000 && /^slide-.+\.png$/.test(shared.name), 'r262a F: the postcard is not a PNG file shared ' + JSON.stringify(shared));
    // no file sharing: the picture is downloaded
    await evaluate(`window.__made = null; navigator.canShare = () => false; document.addEventListener('deck-file-made', e => { window.__made = e.detail; }, { once: true }); 1`);
    await evaluate(`document.querySelector('.phone-take-save').click(); 1`); await waitFor(`!!window.__made`, 8000);
    check(await evaluate(`!!window.__made && window.__made.download === true`), 'r262a F: without file sharing the postcard is not downloaded');
    // P2: share this slide, no navigator.share, clipboard refuses: a sheet with the text selected
    await evaluate(`navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true }); document.getElementById('btnPhoneMore').click(); 1`); await waitFor(`!!document.querySelector('.phone-menu [data-do="share"]')`, 8000);
    await evaluate(`document.querySelector('.phone-menu [data-do="share"]').click(); 1`); await waitFor(`(s => !!s && !s.hidden)(document.querySelector('.phone-share-sheet'))`, 8000);
    const sheet = await evaluate(`(s => { const t = s && s.querySelector('textarea'); return s && !s.hidden ? { value: t.value, selected: t.selectionEnd - t.selectionStart, readOnly: t.readOnly } : null; })(document.querySelector('.phone-share-sheet'))`);
    check(sheet && sheet.readOnly && sheet.selected > 5 && /#poll/.test(sheet.value), 'r262a P2: no sheet with the selected text when copying fails ' + JSON.stringify(sheet));
    await evaluate(`document.querySelector('.phone-share-sheet button').click(); 1`); await waitFor(`document.querySelector('.phone-share-sheet').hidden`, 8000);
    check(await evaluate(`document.querySelector('.phone-share-sheet').hidden`), 'r262a P2: the sheet does not close');
    // P2: navigator.share first
    await evaluate(`window.__s = null; navigator.share = d => { window.__s = d; return Promise.resolve(); }; document.getElementById('btnPhoneMore').click(); 1`); await waitFor(`!!document.querySelector('.phone-menu [data-do="share"]')`, 8000);
    await evaluate(`document.querySelector('.phone-menu [data-do="share"]').click(); 1`); await waitFor(`!!window.__s`, 8000);
    check(await evaluate(`!!window.__s && /#poll/.test(window.__s.text)`), 'r262a P2: Share this slide does not use navigator.share first');
    // P9: the number stays with the first word of the heading
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await waitFor(`!!document.querySelector('.phone-menu [data-do="notes"]')`, 8000);
    await evaluate(`document.querySelector('.phone-menu [data-do="notes"]').click(); 1`); await waitFor(`!!document.querySelector('.notebook-here-title')`, 8000);
    check(await evaluate(`/\\d+\\.\\u00a0/.test(document.querySelector('.notebook-here-title')?.textContent || '')`), 'r262a P9: the heading number can be split from its words ' + JSON.stringify(await evaluate(`document.querySelector('.notebook-here-title')?.textContent`)));
    await evaluate(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`); await sleep(300);
    // P6: a viewer copy on a phone shows Quick and Look, All settings shows the rest
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await waitFor(`[...document.querySelectorAll('#settingsNav button')].some(b => !b.hidden)`, 8000);
    const tabs = await evaluate(`[...document.querySelectorAll('#settingsNav button')].filter(b => !b.hidden).map(b => b.dataset.page)`);
    check(tabs.length >= 1 && tabs.length <= 3 && tabs.every(page => ['quick', 'look'].includes(page)), 'r262a P6: a viewer phone shows too many Settings tabs ' + JSON.stringify(tabs));
    await evaluate(`document.getElementById('btnQuickAll').click(); 1`); await sleep(500);
    const more = await evaluate(`[...document.querySelectorAll('#settingsNav button')].filter(b => !b.hidden).length`);
    check(more > tabs.length, 'r262a P6: All settings does not show the other tabs ' + more + ' vs ' + tabs.length);
  }
}
