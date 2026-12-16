// touch_flows part r273a (round 273): run by tests/touch_flows.mjs (TOUCH_FLOWS_ONLY=r273a node tests/touch_flows.mjs Presentation.html).
//   A real pairing (WebRTC, two pages): P1 the remote's clock is the talk time (00:00, then 00:SS after the first Next), P2 "Next:" names the click while clicks remain,
//   P3 the slide list has its own row at 390 px, P4 the keep-awake note without a screen lock, P5 a press on a dead link says so and buzzes twice,
//   and the talk pulse: a bar under the clock, amber at 80 % of the slide's data-estimate with one buzz, red when over with two, nothing without a plan.
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of touch_flows.mjs (`send`: the raw session; `pageOf`: the file under test). */
export async function r273a({ call, evaluate, waitFor, sleep, check, problems, device, send, pageOf }) {
  await call('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: 0 } }).catch(() => {});
  await call('Page.navigate', { url: 'about:blank' }); await sleep(300);
  if (!await device(1280, 800)) { problems.push('r273a: the laptop did not start'); return; }
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await call('Emulation.setTouchEmulationEnabled', { enabled: false });
  const { targetId } = (await send('Target.createTarget', { url: 'about:blank' })).result;
  const { sessionId } = (await send('Target.attachToTarget', { targetId, flatten: true })).result;
  const callB = (method, params) => send(method, params, sessionId);
  const evB = async text => { const r = await callB('Runtime.evaluate', { expression: text, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result && r.result.result ? r.result.result.value : undefined; };
  try {
    await callB('Runtime.enable'); await callB('Page.enable');
    await callB('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await callB('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await callB('Page.addScriptToEvaluateOnNewDocument', { source: `window.__buzz = []; Object.defineProperty(navigator, 'vibrate', { value: p => { window.__buzz.push(p); return true; }, configurable: true });
      Object.defineProperty(navigator, 'wakeLock', { value: { request: () => Promise.reject(new Error('no lock')) }, configurable: true });
      const send = RTCDataChannel.prototype.send; RTCDataChannel.prototype.send = function (text) { if (window.__dead) throw new Error('dead'); return send.call(this, text); };` });
    await callB('Page.navigate', { url: pathToFileURL(pageOf()).href + '?view=remote' });
    await sleep(2500);
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(400);
    await evaluate(`document.getElementById('settingsTab-devices').click(); 1`); await sleep(300);
    await evaluate(`document.getElementById('btnPhoneRemote').click(); 1`); await sleep(2500);
    const offer = await evaluate(`document.querySelector('.phone-remote-text textarea').value`);
    await evB(`(() => { const t = document.querySelector('.remote-paste textarea'); t.closest('details').open = true; t.value = ${JSON.stringify(offer)}; document.querySelector('.remote-use').click(); return 1; })()`);
    await sleep(3500);
    const typed = await evB(`document.querySelector('.remote-typed').textContent`);
    await evaluate(`(() => { document.querySelector('.phone-remote-typed textarea').value = ${JSON.stringify(typed)}; document.querySelector('.phone-remote-connect').click(); return 1; })()`);
    if (!await waitForB(evB, sleep, `document.querySelector('.remote-page').dataset.screen === 'pad'`, 15000)) { problems.push('r273a: the phone did not pair'); return; }
    await sleep(800);
    const field = selector => evB(`(e => e ? e.textContent : null)(document.querySelector(${JSON.stringify(selector)}))`);
    const tap = async selector => { await evB(`document.querySelector(${JSON.stringify(selector)}).click(); 1`); await sleep(900); };

    // P3 the slide list has a row of its own; Black screen stays on one line
    const box = await evB(`(() => { const rect = s => document.querySelector(s).getBoundingClientRect(); const go = rect('.remote-go'), black = rect('.remote-black'); return { go: go.width, black: black.height, spill: document.querySelector('.remote-page').scrollWidth > innerWidth + 1 }; })()`);
    check(box.go > 300 && box.black < 70 && !box.spill, 'r273a P3: the slide list is a full row and Black screen one line: ' + JSON.stringify(box));

    // P4 no screen lock here: the note says to keep the screen on
    check(await evB(`!document.querySelector('.remote-keepon').hidden`), 'r273a P4: the Keep this screen on note shows when the phone gives no screen lock');

    // P1 the clock is the talk time: 00:00 before the talk, minutes and seconds after the first Next
    check(await field('.remote-clock') === '00:00' && await evB(`document.querySelector('.remote-clock').getAttribute('aria-label')`) === 'Talk time', 'r273a P1: before the talk the clock reads 00:00, named Talk time: ' + await field('.remote-clock'));
    await tap('.remote-forward'); await sleep(1500);
    check(/^00:0\d$/.test(await field('.remote-clock')), 'r273a P1: after the first Next the clock runs as talk time: ' + await field('.remote-clock'));

    // P2 a slide with clicks: Next is the click, then the next slide's title
    const clicky = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.querySelector('[data-reveal-step]') && !s.hasAttribute('data-backup'))`);
    if (clicky >= 0) {
      await evB(`(s => { s.value = ${JSON.stringify(String(clicky))}; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.remote-go'))`); await sleep(1200);
      const first = await field('.remote-next b');
      check(/^Click 1 of \d+$/.test(first), 'r273a P2: with clicks left, "Next:" names the click: ' + first);
      for (let i = 0; i < 12 && /^Click/.test(await field('.remote-next b')); i++) await tap('.remote-forward');
      const last = await field('.remote-next b');
      check(!/^Click/.test(last) && last.length > 0, 'r273a P2: with no click left, "Next:" names the next slide: ' + last);
    }

    // the talk pulse: slide 2 planned for 4 s
    await evaluate(`(() => { const at = [...document.querySelectorAll('#stage > section.scene')].indexOf(document.querySelector('#stage > section.scene.is-active')), i = document.querySelectorAll('#estimateInputs input')[at]; i.value = '0:04'; i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);   // (the plan of this browser, as the presenter's pulse reads it)
    await evB(`window.__buzz.length = 0; 1`);
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 1`); await sleep(300);
    await evaluate(`(() => { const at = [...document.querySelectorAll('#stage > section.scene')].indexOf(document.querySelector('#stage > section.scene.is-active')), i = document.querySelectorAll('#estimateInputs input')[at]; i.value = '0:04'; i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);   // (the plan of this browser, as the presenter's pulse reads it)
    await evB(`window.__buzz.length = 0; 1`);
    await sleep(1500);
    let pulse = await evB(`(e => ({ hidden: e.hidden, level: e.dataset.level, scale: getComputedStyle(e.firstElementChild).transform }))(document.querySelector('.remote-pulse'))`);
    check(!pulse.hidden && pulse.level === '0', 'r273a pulse: a planned slide shows the bar, calm at first: ' + JSON.stringify(pulse));
    await waitForB(evB, sleep, `document.querySelector('.remote-pulse').dataset.level !== '0'`, 6000);
    pulse = await evB(`({ level: document.querySelector('.remote-pulse').dataset.level, buzz: JSON.stringify(window.__buzz.filter(p => !(p === 12 || p === 10))) })`);
    check(pulse.level === '1' && pulse.buzz === '[200]', 'r273a pulse: at 80 % the bar turns amber and the phone buzzes once: ' + JSON.stringify(pulse));
    await waitForB(evB, sleep, `document.querySelector('.remote-pulse').dataset.level === '2'`, 6000);
    await sleep(1200);
    pulse = await evB(`({ level: document.querySelector('.remote-pulse').dataset.level, buzz: JSON.stringify(window.__buzz.filter(p => !(p === 12 || p === 10))) })`);
    check(pulse.level === '2' && pulse.buzz === '[200,[200,120,200]]', 'r273a pulse: over the plan the bar turns red and the phone buzzes twice, once more only: ' + JSON.stringify(pulse));
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 1`); await sleep(1500);
    await evaluate(`(() => { const at = [...document.querySelectorAll('#stage > section.scene')].indexOf(document.querySelector('#stage > section.scene.is-active')), i = document.querySelectorAll('#estimateInputs input')[at]; i.value = '0'; i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`); await sleep(1200);
    check(await evB(`document.querySelector('.remote-pulse').hidden`), 'r273a pulse: a slide without a plan shows no bar');

    // P5 a press on a dead link says so and buzzes twice
    await evB(`window.__dead = true; window.__buzz.length = 0; 1`);
    await tap('.remote-forward');
    const dead = await evB(`({ status: document.querySelector('.remote-status').textContent, buzz: JSON.stringify(window.__buzz) })`);
    check(/unsteady/.test(dead.status) && dead.buzz === '[[40,60,40]]', 'r273a P5: a press that cannot be sent says so and buzzes twice: ' + JSON.stringify(dead));
    await flipResets({ evaluate, sleep, check });
  } finally {
    await send('Target.closeTarget', { targetId }).catch(() => {});
  }
}

/** Waits until `expression` is true in the phone's page. */
async function waitForB(evB, sleep, expression, ms) {
  for (let spent = 0; spent < ms; spent += 300) { if (await evB(expression).catch(() => false)) return true; await sleep(300); }
  return false;
}

/** P6: flip every control a page's Reset names (those this copy shows), press the Reset, and see each one back at its start. */
async function flipResets({ evaluate, sleep, check }) {
  await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(500);
  const pages = [['talk', 'btnResetEstimates'], ['voice', 'btnResetVoice'], ['files', 'btnResetPrint']];
  for (const [page, button] of pages) {
    const flipped = await evaluate(`(() => {
      const ids = { talk: ['ignoreNextBuilding', 'zoomReading', 'boothSeconds'], voice: ['captionsShow', 'transcriptKeep', 'speechRate'], files: ['printWhiteSlides', 'printWhiteHandout', 'cueThumbs', 'cueStart'] }[${JSON.stringify(page)}];
      const done = [];
      for (const id of ids) {
        const box = document.getElementById(id);
        if (!box || box.disabled || box.closest('section[hidden]')) continue;
        if (box.type === 'checkbox') box.checked = !box.checked; else if (id === 'boothSeconds') box.value = '77'; else if (id === 'cueStart') box.value = '09:30'; else box.value = [...box.options].map(o => o.value).find(v => v !== box.value);
        box.dispatchEvent(new Event('change', { bubbles: true }));
        done.push(id);
      }
      return done;
    })()`);
    await sleep(300);
    const enabled = await evaluate(`!document.getElementById(${JSON.stringify(button)}).disabled`);
    check(flipped.length > 0 && enabled, 'r273a P6: ' + page + ': after flipping ' + flipped.join(', ') + ' its Reset is on: ' + enabled);
    await evaluate(`document.getElementById(${JSON.stringify(button)}).click(); 1`); await sleep(700);
    const left = await evaluate(`(() => { const base = { ignoreNextBuilding: false, zoomReading: true, boothSeconds: 20, captionsShow: true, transcriptKeep: false, speechRate: '1', printWhiteSlides: true, printWhiteHandout: true, cueThumbs: false, cueStart: '' };
      return ${JSON.stringify(flipped)}.filter(id => { const box = document.getElementById(id); return (box.type === 'checkbox' ? box.checked : id === 'boothSeconds' ? Number(box.value) : box.value) !== base[id]; }); })()`);
    check(left.length === 0, 'r273a P6: ' + page + ': after Reset these are not back: ' + left.join(', '));
  }
  // P7 the search finds typos and phrasings, and nothing for gibberish
  const found = async words => {
    await evaluate(`(box => { box.value = ${JSON.stringify(words)}; box.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch'))`); await sleep(350);
    return evaluate(`document.querySelectorAll('#settingsSections section:not(.is-filtered-out):not([hidden])').length`);
  };
  for (const words of ['captons', 'colur', 'timr', 'remote control', 'pdf export', 'dyslexic font', 'volume', 'stopwatch', 'red dot', 'colour blind', 'delete data', 'nl']) check(await found(words) > 0, 'r273a P7: the search for "' + words + '" finds a card');
  check(await found('zzzz') === 0, 'r273a P7: the search for "zzzz" finds nothing');
  check(await found('captions') > 0, 'r273a P7: an exact word still finds');
}
