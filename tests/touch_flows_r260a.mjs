// touch_flows part r260a (round 260): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r260a node tests/touch_flows.mjs Presentation.html).
//   P1 the gestures sheet is named Gestures.
//   F  a poll or quiz answer on the phone shows a result card; Add to My notes writes Q, A and the #link to the notebook.

/** The part, with the helpers of touch_flows.mjs. */
export async function r260a({ call, evaluate, waitFor, sleep, check, problems, device, pageOf, usePage }) {
  const { readFileSync, writeFileSync, mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const before = pageOf(), folder = mkdtempSync(join(tmpdir(), 'deck-r260a-')), viewer = join(folder, 'Viewer.html');
  let html = readFileSync(before, 'utf8');
  for (const kind of ['EDITOR', 'PRESENTER']) html = html.replace(new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g'), '');
  writeFileSync(viewer, html);
  usePage(viewer);
  try { await flows(); } finally { usePage(before); rmSync(folder, { recursive: true, force: true }); }
  async function flows() {
    if (!await device(390, 844, '#poll')) { problems.push('r260a: the page did not start'); return; }
    await evaluate(`Object.keys(localStorage).filter(x => /notebook/.test(x)).forEach(x => localStorage.removeItem(x)); 1`);
    await sleep(1300);
    for (let i = 0; i < 4 && !await evaluate(`!!document.querySelector('.phone-vote')`); i++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 1`); await sleep(500); }
    check(await evaluate(`!document.querySelector('.phone-take')`), 'r260a F: a result card shows before any vote');
    await evaluate(`document.querySelector('.phone-vote').click(); 1`); await waitFor(`!!document.querySelector('.phone-text .phone-take')`, 8000);
    const card = await evaluate(`(c => c ? { text: c.innerText, add: !!c.querySelector('.phone-take-add') } : null)(document.querySelector('.phone-text .phone-take'))`);
    check(card && /Your answer:/.test(card.text) && card.add, 'r260a F: no result card with Add to My notes after a vote ' + JSON.stringify(card));
    await evaluate(`document.querySelector('.phone-take-add').click(); 1`); await waitFor(`document.querySelector('.phone-take-add').getAttribute('aria-disabled') === 'true'`, 8000);
    const note = await evaluate(`(() => { const k = Object.keys(localStorage).find(x => /notebook/.test(x)); const d = k && JSON.parse(localStorage.getItem(k)); return d && d.items[0] ? d.items[0].note : ''; })()`);
    check(/^Q: .+\nA: .+\n.*#poll/.test(note || ''), 'r260a F: the note has no Q, A and #poll link ' + JSON.stringify(note));
    check(await evaluate(`document.querySelector('.phone-take-add').getAttribute('aria-disabled') === 'true'`), 'r260a F: the button does not say Added');
    await evaluate(`document.querySelector('.phone-take-add').click(); 1`); await sleep(300);
    const again = await evaluate(`(() => { const k = Object.keys(localStorage).find(x => /notebook/.test(x)); return JSON.parse(localStorage.getItem(k)).items[0].note; })()`);
    check(again === note, 'r260a F: a second tap added the note twice');
    // P1: the ⋯ menu
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await waitFor(`!!document.querySelector('.phone-menu [data-do="gestures"]')`, 8000);
    check(await evaluate(`getComputedStyle(document.querySelector('.phone-menu')).backgroundImage !== 'none'`), 'r260a G4: the open menu has no scroll-edge shadows (background-image is none)');
    await evaluate(`document.querySelector('.phone-menu [data-do="gestures"]').click(); 1`); await waitFor(`!!document.querySelector('.viewer-keys:not([hidden])')`, 8000);
    const sheet = await evaluate(`(s => s ? { label: s.getAttribute('aria-label'), h2: s.querySelector('h2')?.textContent } : null)(document.querySelector('.viewer-keys:not([hidden])'))`);
    check(sheet && sheet.label === 'Gestures' && sheet.h2 === 'Gestures', 'r260a P1: the gestures sheet is not named Gestures ' + JSON.stringify(sheet));
    // quiz
    if (await device(390, 844, '#quiz')) {
      await sleep(800);
      await evaluate(`document.querySelector('.phone-choice[data-index="0"]').click(); 1`); await waitFor(`!!document.querySelector('.phone-take')`, 8000);
      const quiz = await evaluate(`(c => c ? c.innerText : '')(document.querySelector('.phone-take'))`);
      check(/Your answer: A/.test(quiz) && /Not quite|Correct/.test(quiz) && !/Right answer/.test(quiz), 'r260a F: the quiz card is wrong or gives the right answer away early ' + JSON.stringify(quiz));
    } else problems.push('r260a: the quiz page did not start');
  }
}
