// ui_flows parts goto234, viewer234, skill235, pictures236, pack236, editor237, presenter237, startup237 (rounds 234 to 237): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=goto234 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { opened, dropExpected } from './helpers.mjs';
import { quiet, presenterReady } from './quiet.mjs';
import { mkdtempSync, readdirSync, rmSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { openDeck, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part goto234. */
export async function goto234(ctx) {
  const { page, call, evaluate, waitFor, send, problems, viewport, press, check, leavePage } = ctx;
    // ---- Round 234 Settings: Ctrl+K "Go to…" (slides and settings in one box, keyboard and touch), the settings search's chosen result, folds kept, the time table's slide headings, the tall screen
    const self = ((await call('Target.getTargetInfo')).result || {}).targetInfo || {};
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && t.targetId !== self.targetId && /Presentation\.html\?/.test(t.url)) await send('Target.closeTarget', { targetId: t.targetId });
    await call('Emulation.clearDeviceMetricsOverride'); await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await leavePage(); await sleep(200);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('goto 234: the presentation did not start'); return; }
    await evaluate(`localStorage.clear(); sessionStorage.clear(); 1`);
    if (!await openDeck({ call, waitFor }, page)) { problems.push('goto 234: the presentation did not start again'); return; }
    await sleep(1200);
    const ctrl = async (k, code, vk) => { for (const type of ['rawKeyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk, modifiers: 2 }); await sleep(250); };
    const typeWords = async text => { await call('Input.insertText', { text }); await sleep(350); };
    const box = () => evaluate(`(b => !b ? null : { open: !b.hidden, dialog: b.querySelector('[role=dialog]')?.getAttribute('aria-modal'), combo: (i => i && { role: i.getAttribute('role'), expanded: i.getAttribute('aria-expanded'), controls: i.getAttribute('aria-controls'), focused: document.activeElement === i, active: i.getAttribute('aria-activedescendant'), activeExists: !!document.getElementById(i.getAttribute('aria-activedescendant') || 'none') })(b.querySelector('input')), options: [...b.querySelectorAll('[role=option]')].map(o => ({ text: o.textContent, kind: o.closest('[role=group]')?.getAttribute('aria-labelledby'), selected: o.getAttribute('aria-selected'), lang: o.querySelector('.goto-name')?.lang })), listbox: !!b.querySelector('[role=listbox]') })(document.querySelector('.goto-box'))`);
    await evaluate(`document.body.focus(); 1`);
    await ctrl('k', 'KeyK', 75);
    let found = await box();
    check(found && found.open && found.dialog === 'true' && found.listbox && found.combo.role === 'combobox' && found.combo.expanded === 'true' && found.combo.controls === 'gotoList' && found.combo.focused && found.combo.activeExists, 'goto 234: Ctrl+K does not open a modal dialog with a combobox over a listbox and the keyboard in the field ' + JSON.stringify(found));
    await typeWords('numbers');
    found = await box();
    check(found && found.options.length > 0 && /numbers/i.test(found.options[0].text) && found.options[0].selected === 'true' && found.options[0].lang, 'goto 234: "numbers" does not find the slide first, marked, with its language ' + JSON.stringify(found && found.options.slice(0, 2)));
    await press('Enter'); await sleep(900);
    const shown = await evaluate(`({ box: document.querySelector('.goto-box').hidden, counter: document.getElementById('slideCounter').textContent, name: document.querySelector('section.scene.is-active')?.dataset.name })`);
    check(shown.box && /^5 \//.test(shown.counter), 'goto 234: Enter on "The numbers" does not go to slide 5 and close the box ' + JSON.stringify(shown));
    await ctrl('k', 'KeyK', 75); await typeWords('theme');
    found = await box();
    check(found && found.options.some(o => /Theme and colours/.test(o.text) && /S$/.test(o.text)), 'goto 234: "theme" does not list the Theme card with its key ' + JSON.stringify(found && found.options.slice(0, 3)));
    await press('Enter'); await sleep(1000);
    const opened = await evaluate(`({ box: document.querySelector('.goto-box').hidden, settings: !document.getElementById('settingsPanel').hidden, in: !!document.activeElement.closest('#settingsPanel'), page: document.querySelector('#settingsNav [aria-selected="true"]')?.dataset.page })`);
    check(opened.box && opened.settings && opened.in && opened.page === 'look', 'goto 234: a setting result does not open Settings at its card ' + JSON.stringify(opened));
    await press('Escape'); await sleep(500);
    await evaluate(`document.getElementById('btnPen').focus(); 1`);
    await ctrl('k', 'KeyK', 75); await press('Escape'); await sleep(400);
    check(await evaluate(`document.activeElement.id === 'btnPen' && document.querySelector('.goto-box').hidden`), 'goto 234: Esc does not return the keyboard to the button that had it');
    await ctrl('k', 'KeyK', 75); await ctrl('k', 'KeyK', 75);
    check(await evaluate(`document.querySelector('.goto-box').hidden`), 'goto 234: Ctrl+K again does not close the box');
    // Settings search: the chosen result alone has the ring and the Enter key; a fold a search opened closes again; a fold left open stays
    await evaluate(`document.body.focus(); 1`); await press('s'); await sleep(900);
    await evaluate(`document.getElementById('timesFold').open = true; 1`); await sleep(300);
    await typeWords('theme'); await press('ArrowDown'); await sleep(300);
    const ring = await evaluate(`(() => { const on = [...document.querySelectorAll('#settingsSections .is-active-result')], hit = [...document.querySelectorAll('#settingsSections .is-hit:not(.is-active-result)')]; const s = e => getComputedStyle(e).boxShadow; return { active: on.length, activeRing: on[0] && s(on[0]) !== 'none', key: on[0] && getComputedStyle(on[0], '::after').content !== 'none', hitRings: hit.filter(e => s(e) !== 'none').length, hits: hit.length }; })()`);
    check(ring.active === 1 && ring.activeRing && ring.key && ring.hitRings === 0 && ring.hits > 0, 'goto 234: the settings search does not tell the chosen result from the rows that only match ' + JSON.stringify(ring));
    await press('Escape'); await sleep(400);
    check(await evaluate(`document.getElementById('timesFold').open`), 'goto 234: a fold left open lost its state after a search');
    await evaluate(`document.getElementById('timesFold').open = false; 1`); await sleep(200);
    await typeWords('seconds'); await press('Escape'); await sleep(400);
    check(await evaluate(`!document.getElementById('timesFold').open && ![...document.querySelectorAll('#settingsSections details')].some(d => d.open)`), 'goto 234: a search left a fold open after it was cleared');
    // The time table: the slide's own heading, the chapter once above its slides
    await evaluate(`document.getElementById('timesFold').open = true; 1`); await sleep(500);
    const table = await evaluate(`({ titles: [...document.querySelectorAll('#estimateInputs tr:not(.estimate-group) td:nth-child(2)')].slice(0, 3).map(td => td.textContent), groups: [...document.querySelectorAll('#estimateInputs .estimate-group:not([hidden])')].map(tr => tr.textContent), label: document.getElementById('estimateTitle0')?.textContent })`);
    check(table.titles.length === 3 && new Set(table.titles).size === 3 && table.groups.length > 0 && !table.titles.includes(table.groups[0]), 'goto 234: the time table does not show each slide\'s own heading under its chapter ' + JSON.stringify(table));
    await press('Escape'); await sleep(400);
    // A tall screen: the card is 88% of the window high
    await viewport(1920, 1080); await sleep(700);
    await press('s'); await sleep(900);
    const tall = await evaluate(`document.querySelector('.settings-card').getBoundingClientRect().height / innerHeight`);
    check(tall > 0.84 && tall < 0.92, 'goto 234: at 1920x1080 the Settings card is not about 88% of the window high: ' + tall);
    await press('Escape'); await sleep(400);
    // Touch: the box opens (a keyboard on a touch screen), a tap on a result goes, a tap on the dim part closes
    await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await sleep(800);
    await evaluate(`document.body.focus(); 1`);
    await ctrl('k', 'KeyK', 75); await typeWords('layouts');
    const phone = await evaluate(`(r => ({ open: !document.querySelector('.goto-box').hidden, inside: r && r.left >= 0 && r.right <= innerWidth && r.height >= 44, n: document.querySelectorAll('.goto-option').length, tap: r && [r.x + r.width / 2, r.y + r.height / 2] }))(document.querySelector('.goto-option')?.getBoundingClientRect())`);
    check(phone.open && phone.inside && phone.n > 0, 'goto 234: on a phone the box or its first result does not fit the screen ' + JSON.stringify(phone));
    if (phone.tap) { for (const type of ['touchStart', 'touchEnd']) await call('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ x: phone.tap[0], y: phone.tap[1] }] : [] }); await sleep(900); }
    const tapped = await evaluate(`({ box: document.querySelector('.goto-box').hidden, counter: document.getElementById('slideCounter').textContent })`);
    check(tapped.box && /^4 \//.test(tapped.counter), 'goto 234: a tap on a result does not go to the slide ' + JSON.stringify(tapped));
    await call('Emulation.clearDeviceMetricsOverride'); await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await sleep(600);
}

/** The part viewer234. */
export async function viewer234(ctx) {
  const { waitFor, page, call, evaluate, problems, touchScreen, press, check, freshPage } = ctx;
    // ---- Round 234 viewer: the keys sheet is modal and gives the keyboard back; no key hint over it; the slide list as a grid (filter, arrow keys, type-ahead); a touch screen shows gesture chips; a phone's progress bar is one slider
    const load = async (width, height, extra = {}, touch = false) => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch, ...extra });
      await touchScreen(touch);
      const ok = await freshPage(pathToFileURL(page).href + '?viewer=1');   // (a fresh page: the part before may have left its editor or presenter view, which the tab keeps for the file's next visit)
      await sleep(1500); await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} document.body.focus(); 1`);
      return ok;
    };
    if (!await load(1366, 768)) { problems.push('viewer 234: the page did not load'); return; }
    await evaluate(`document.querySelector('#btnPen, #btnSettings')?.focus(); 1`);
    const opener = await evaluate(`document.activeElement && document.activeElement.id`);
    await press('?'); await sleep(500);
    check(await evaluate(`document.querySelector('.viewer-keys').getAttribute('aria-modal') === 'true'`), 'viewer 234: the keys sheet has no aria-modal');
    check(await evaluate(`!!document.querySelector('.viewer-keys:not([hidden])') && !document.querySelector('.viewer-keys .gesture-chip')`), 'viewer 234: the keys sheet shows no keyboard keys on a desktop');
    await press('Escape'); await sleep(400);
    check(await evaluate(`document.activeElement && document.activeElement.id`) === opener && !!opener, 'viewer 234: Esc on the keys sheet did not return the keyboard to ' + opener + ' (' + await evaluate(`document.activeElement && (document.activeElement.id || document.activeElement.tagName)`) + ')');
    // the slide list as a grid
    await evaluate(`document.querySelector('#slideCounter').click(); 1`); await sleep(500);
    check(await evaluate(`!!document.querySelector('.slide-jump .slide-jump-mode') && !document.querySelector('.slide-jump:not(.viewer-keys)').classList.contains('is-grid')`), 'viewer 234: the slide list has no grid switch');
    const names = await evaluate(`[...document.querySelectorAll('.slide-jump:not(.viewer-keys) ol button span:first-of-type')].map(s => s.textContent)`);
    const letter = names.map(n => n[0].toLowerCase()).find((c, i, all) => /[a-z]/.test(c) && all.indexOf(c) === i && names.findIndex(n => n[0].toLowerCase() === c) !== 0 && names.filter(n => n[0].toLowerCase() === c).length >= 1);
    await press(letter); check(await waitFor(`document.activeElement.querySelector('span').textContent.toLowerCase().startsWith(${JSON.stringify(letter)})`, Math.max(3 * 200, 2000)),  'viewer 234: typing ' + letter + ' in the list did not go to a title starting with it'); await quiet(evaluate, 200);
    await evaluate(`document.querySelector('.slide-jump-mode').click(); 1`); await sleep(900);
    const grid = await evaluate(`(l => ({ on: l.classList.contains('is-grid'), pictures: l.querySelectorAll('.slide-jump-picture').length, headers: l.querySelectorAll('.slide-jump-chapter').length, cols: new Set([...l.querySelectorAll('ol > li > button')].map(b => Math.round(b.getBoundingClientRect().left))).size, filter: !!l.querySelector('.slide-jump-filter'), current: (c => { if (!c) return false; const r = c.getBoundingClientRect(), o = l.getBoundingClientRect(); return r.top >= o.top - 1 && r.bottom <= o.bottom + 1; })(l.querySelector('[aria-current]')) }))(document.querySelector('.slide-jump:not(.viewer-keys)'))`);
    check(grid.on && grid.pictures > 0 && grid.headers > 0 && grid.cols >= 3 && grid.filter && grid.current, 'viewer 234: the grid is not drawn as expected ' + JSON.stringify(grid));
    // arrow keys by rows
    await evaluate(`document.querySelector('.slide-jump:not(.viewer-keys) [aria-current]').focus(); 1`);
    const before = await evaluate(`document.activeElement.getBoundingClientRect().top`);
    const FOCUSED = `[...document.querySelectorAll('.slide-jump:not(.viewer-keys) button')].indexOf(document.activeElement)`, from = await evaluate(FOCUSED);
    await press('ArrowRight'); await sleep(150);
    const sameRow = await evaluate(`${FOCUSED} === ${from + 1}`);
    await press('ArrowDown'); await sleep(150);
    const down = await evaluate(`document.activeElement.getBoundingClientRect().top`);
    check(sameRow && down > before, 'viewer 234: the arrow keys do not move through the grid by rows ' + before + ' ' + down);
    // typing filters
    await press(names[names.length - 1].trim()[0].toLowerCase()); await sleep(300);
    const filtered = await evaluate(`(l => ({ value: l.querySelector('.slide-jump-filter').value, shown: l.querySelectorAll('ol > li:not([hidden]) > button').length, all: l.querySelectorAll('ol > li > button').length, focus: document.activeElement.className }))(document.querySelector('.slide-jump:not(.viewer-keys)'))`);
    check(filtered.value.length === 1 && filtered.shown >= 1 && filtered.shown < filtered.all && filtered.focus.includes('slide-jump-filter'), 'viewer 234: typing in the grid does not filter ' + JSON.stringify(filtered));
    await press('Escape'); await sleep(300);
    check(await evaluate(`document.querySelectorAll('.slide-jump:not(.viewer-keys) ol > li[hidden]').length === 0 && !document.querySelector('.slide-jump:not(.viewer-keys)').hidden`), 'viewer 234: Esc in the filter did not clear it');
    await press('Escape'); await sleep(300);
    // the key hint never shows over the open keys sheet
    // a touch screen: gesture chips, and the phone's progress bar is one slider
    if (!await load(390, 844, {}, true)) { problems.push('viewer 234: the phone page did not load'); return; }
    await sleep(800);
    const slider = await evaluate(`(bar => ({ role: bar.getAttribute('role'), tab: bar.tabIndex, h: Math.round(bar.getBoundingClientRect().height), now: bar.getAttribute('aria-valuenow'), text: bar.getAttribute('aria-valuetext'), inert: [...bar.children].filter(c => c.tagName === 'LI').every(c => c.inert), tabbable: [...bar.querySelectorAll('button')].filter(b => !b.closest('[inert]')).length }))(document.getElementById('chapterBar'))`);
    check(slider.role === 'slider' && slider.tab === 0 && slider.h >= 44 && slider.now === '1' && !!slider.text && slider.inert && slider.tabbable === 0, 'viewer 234: a phone progress bar is not one 44 px slider ' + JSON.stringify(slider));
    await evaluate(`document.getElementById('chapterBar').focus(); 1`); await press('ArrowRight'); await sleep(900);
    check(await evaluate(`document.getElementById('chapterBar').getAttribute('aria-valuenow')`) === '2', 'viewer 234: ArrowRight on the phone slider did not go to slide 2');
    await evaluate(`document.activeElement.blur(); document.body.focus(); 1`);
    await press('?'); await sleep(700);
    const touchKeys = await evaluate(`(k => k ? ({ chips: k.querySelectorAll('.gesture-chip').length, caps: k.querySelectorAll('kbd').length, wide: Math.round(k.getBoundingClientRect().width), vw: innerWidth }) : null)(document.querySelector('.viewer-keys:not([hidden])'))`);
    check(touchKeys && touchKeys.chips === 0 && touchKeys.caps > 0 && touchKeys.wide >= touchKeys.vw - 2, 'viewer 234: the ? key on a touch screen shows no keycaps, or the sheet is not full width ' + JSON.stringify(touchKeys));
    await press('Escape'); await sleep(300);
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('.phone-menu [data-do="gestures"]').click(); 1`); await sleep(600);
    const gestureKeys = await evaluate(`(k => k ? ({ chips: k.querySelectorAll('.gesture-chip').length, caps: k.querySelectorAll('kbd').length, wide: Math.round(k.getBoundingClientRect().width), vw: innerWidth }) : null)(document.querySelector('.viewer-keys:not([hidden])'))`);
    check(gestureKeys && gestureKeys.chips >= 4 && gestureKeys.caps === 0 && gestureKeys.wide >= gestureKeys.vw - 2, 'viewer 234: the Gestures item of the phone menu shows no gesture chips or is not full width ' + JSON.stringify(gestureKeys));
    await press('Escape'); check(await waitFor(`document.activeElement === document.getElementById('btnPhoneMore')`, Math.max(3 * 300, 2000)),  'viewer 234: closing the Gestures sheet does not give the focus back to the ⋯ button'); await quiet(evaluate, 300);
    await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await call('Emulation.clearDeviceMetricsOverride');
}

/** The part skill235. */
export async function skill235(ctx) {
  const { folder, call, evaluate, waitFor, problems, press, check, startEditor } = ctx;
    // ---- Round 235: Help › Use with an AI assistant…: a modal window with five tabs (arrow keys), a command and Copy per tab, a first prompt that names the file,
    //      Save the skill (.zip) downloads one folder that Python's zipfile reads, Esc gives the keyboard back; nothing runs out of the window at 1366x768 and 390x844
    const overflow = () => evaluate(`(b => b ? ({ box: b.scrollWidth - b.clientWidth, card: (c => Math.round(c.right - innerWidth))(b.closest('.editor-dialog-card').getBoundingClientRect()), wide: [...b.querySelectorAll('code, p, button, li')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length }) : null)(document.querySelector('.skill-box'))`);
    if (!await startEditor(1366, 768)) { problems.push('skill 235: the editor did not open'); return; }
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="help"]').click(); 1`); check(await waitFor(`!!document.querySelector('[data-command="ai-skill"]')`, Math.max(3 * 400, 2000)),  'skill 235: the Help menu has no Use with an AI assistant…'); await quiet(evaluate, 400);
    await evaluate(`document.querySelector('[data-command="ai-skill"]').click(); 1`);
    if (!await waitFor(`!!document.querySelector('.skill-box')`, 5000)) { problems.push('skill 235: the window did not open'); return; }
    await sleep(500);
    const shape = await evaluate(`(d => ({ modal: d.getAttribute('aria-modal') || (d.matches(':modal') ? 'true' : ''), role: d.getAttribute('role') || d.tagName, named: (id => !!id && !!document.getElementById(id) && document.getElementById(id).textContent)(d.getAttribute('aria-labelledby')),
      tabs: [...d.querySelectorAll('[role="tab"]')].map(t => t.textContent), selected: d.querySelectorAll('[role="tab"][aria-selected="true"]').length, panel: (p => p && p.getAttribute('aria-labelledby'))(d.querySelector('[role="tabpanel"]')),
      unnamed: [...d.querySelectorAll('.skill-box button')].filter(b => !(b.getAttribute('aria-label') || b.textContent.trim())).length, focusIn: d.contains(document.activeElement),
      prompt: d.querySelector('.skill-command.is-prompt p').textContent }))(document.querySelector('.editor-dialog'))`);
    check((shape.modal === 'true' || shape.role === 'DIALOG' || shape.role === 'dialog') && shape.named === 'Use with an AI assistant', 'skill 235: the window is not a named modal dialog ' + JSON.stringify(shape));
    check(shape.tabs.join('|') === 'Claude app|Claude Code|Codex|Gemini CLI|Antigravity' && shape.selected === 1 && shape.panel === 'skillTab-claude-app', 'skill 235: the tabs are not as expected ' + JSON.stringify(shape));
    check(shape.unnamed === 0 && shape.focusIn, 'skill 235: a button has no name, or the keyboard is not in the window ' + JSON.stringify(shape));
    check(/Presentation\.html/.test(shape.prompt) && /animated-presentation/.test(shape.prompt), 'skill 235: the first prompt does not name the file ' + shape.prompt);
    let wide = await overflow();
    check(wide && wide.box <= 0 && wide.card <= 0 && wide.wide === 0, 'skill 235: something runs out of the window at 1366x768 ' + JSON.stringify(wide));
    // the arrow keys go along the tabs; each command is a named group with its own named Copy button (Codex: two steps, no &&)
    await evaluate(`document.querySelector('[data-skill-tab="claude-app"]').focus(); 1`);
    const commands = [];
    for (let k = 0; k < 4; k++) {
      await press('ArrowRight'); await sleep(250);
      commands.push(await evaluate(`({ tab: document.activeElement.getAttribute('data-skill-tab'), selected: document.activeElement.getAttribute('aria-selected'),
        commands: [...document.querySelectorAll('.skill-command:not(.is-prompt)')].map(g => ({ text: g.querySelector('code').textContent, role: g.getAttribute('role'), group: g.getAttribute('aria-label'), copy: g.querySelector('[data-skill-copy]').getAttribute('aria-label') })),
        labelled: document.querySelectorAll('code[aria-label], p[aria-labelledby]').length })`));
    }
    const wanted = [['claude-code', ['claude plugin install animated-presentation --marketplace Belgian-Coder/Html-presentation-creator']], ['codex', ['codex plugin marketplace add Belgian-Coder/Html-presentation-creator', 'codex plugin add animated-presentation@html-presentation-creator']],
      ['gemini', ['gemini skills install https://github.com/Belgian-Coder/Html-presentation-creator.git --path .claude/skills/animated-presentation']], ['antigravity', ['agy plugin install https://github.com/Belgian-Coder/Html-presentation-creator/tree/main/.claude']]];
    wanted.forEach(([tab, texts], at) => { const got = commands[at]; check(got && got.tab === tab && got.selected === 'true' && got.labelled === 0 && got.commands.map(c => c.text).join('\n') === texts.join('\n') && got.commands.every(c => c.role === 'group' && /^Command /.test(c.group || '') && /^Copy (the )?command /.test(c.copy || '')) && new Set(got.commands.map(c => c.copy)).size === texts.length,
      'skill 235: tab ' + tab + ' is not as expected ' + JSON.stringify(got)); });
    check(await evaluate(`/Inside Claude Code: \\/plugin marketplace add Belgian-Coder\\/Html-presentation-creator, then \\/plugin install animated-presentation@html-presentation-creator/.test((document.querySelector('[data-skill-tab="claude-code"]').click(), document.querySelector('.skill-panel').textContent))`), 'skill 235: the Claude Code note does not name the repository and marketplace');
    await evaluate(`document.querySelector('[data-skill-tab="codex"]').click(); 1`); await sleep(200);
    // Copy says Copied (the clipboard, or the old way)
    await evaluate(`document.querySelector('[data-skill-copy="command-1"]').click(); 1`); await sleep(400);
    check(await evaluate(`document.querySelector('[data-skill-copy="command-1"] span').textContent`) === 'Copied' || await evaluate(`!!document.querySelector('.toast')`), 'skill 235: Copy says neither Copied nor why it could not');
    // Save the skill (.zip): a real download that Python reads
    const before = new Set(readdirSync(folder));
    await evaluate(`document.querySelector('[data-skill-zip]').click(); 1`);
    let zip = null;
    for (let tries = 0; tries < 160 && !zip; tries++) { await sleep(250); zip = readdirSync(folder).find(name => !before.has(name) && name.endsWith('.zip')); }
    check(zip === 'animated-presentation-skill.zip', 'skill 235: Save the skill did not download animated-presentation-skill.zip (' + zip + ')');
    if (zip) {
      try {
        const read = JSON.parse(execFileSync('python', ['-I', '-c', 'import zipfile, sys, json\nz = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None\nprint(json.dumps({i.filename: len(z.read(i)) for i in z.infolist()}))', join(folder, zip)], { encoding: 'utf8' }));
        const names = Object.keys(read);
        check(names.length >= 6 && names.every(name => name.startsWith('animated-presentation/')) && read['animated-presentation/SKILL.md'] > 1000 && 'animated-presentation/scripts/deck.py' in read && !names.some(name => /evals\/|__pycache__/.test(name)),
          'skill 235: the zip is not one skill folder ' + names.join(', '));
      } catch (error) { problems.push('skill 235: Python could not read the zip: ' + error.message.split('\n')[0]); }
    }
    // Esc closes and gives the keyboard back to the Help menu button
    await evaluate(`document.querySelector('[data-skill-tab="gemini"]').focus(); 1`);
    await press('Escape'); await sleep(500);
    const after = await evaluate(`({ open: !!document.querySelector('.skill-box') && !document.querySelector('.editor-dialog').hidden, focus: document.activeElement && (document.activeElement.getAttribute('data-menu-id') || document.activeElement.className) })`);
    check(!after.open && after.focus === 'help', 'skill 235: Esc did not close the window and give the keyboard back to the Help menu ' + JSON.stringify(after));
    // a phone, 390x844: opened from Ctrl+K's search; no part runs out of the screen; the tabs wrap
    if (!await startEditor(390, 844, true)) { problems.push('skill 235: the editor did not open on a phone'); return; }
    for (let tries = 0; tries < 4 && !await evaluate(`!!document.querySelector('.palette-input')`); tries++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(700); }
    await evaluate(`(i => { i.value = 'use with an ai assistant'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`);
    if (!await waitFor(`!!document.querySelector('.skill-box')`, 5000)) { problems.push('skill 235: the window did not open from Ctrl+K on a phone'); }
    else {
      await sleep(600);
      for (const tab of ['claude-app', 'codex', 'antigravity']) {
        await evaluate(`document.querySelector('[data-skill-tab="${tab}"]').click(); 1`); await sleep(250);
        wide = await overflow();
        check(wide && wide.box <= 0 && wide.card <= 0 && wide.wide === 0, 'skill 235: something runs out of the screen at 390x844 on tab ' + tab + ' ' + JSON.stringify(wide));
      }
      const sizes = await evaluate(`[...document.querySelectorAll('.skill-box button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().height))`);
      check(sizes.length && Math.min(...sizes) >= 32, 'skill 235: a button is too small to tap on a phone ' + sizes.join(','));
      await press('Escape'); await sleep(400);
    }
    await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await call('Emulation.clearDeviceMetricsOverride');
}

/** The part pictures236. */
export async function pictures236(ctx) {
  const { page, folder, call, evaluate, waitFor, problems, press, check, startEditor } = ctx;
    // ---- Round 236 pictures: a pasted photo is saved small; File › Make this file smaller… (one window, one undo step)
    const overflow = () => evaluate(`(b => b ? ({ box: b.scrollWidth - b.clientWidth, card: (c => Math.round(c.right - innerWidth))(b.closest('.editor-dialog-card').getBoundingClientRect()), wide: [...b.querySelectorAll('p, button, li, b, span')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length }) : null)(document.querySelector('.shrink-file-box'))`);
    const ctrlZ = async () => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(900); };
    if (!await startEditor(1366, 768)) { problems.push('pictures 236: the editor did not open'); return; }
    // the test pictures, drawn in the page: a big noisy photo (JPEG), a big see-through PNG, and a bigger JPEG for the deck file
    const made = await evaluate(`(async () => {
      const photo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#2a6'); g.addColorStop(1, '#a42'); x.fillStyle = g; x.fillRect(0, 0, w, h);
        for (let i = 0; i < 600; i++) { x.fillStyle = 'hsl(' + (i * 37 % 360) + ',70%,' + (20 + i % 60) + '%)'; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 90, 0, 6.3); x.fill(); }
        const d = x.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const n = Math.random() * 14 - 7; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } x.putImageData(d, 0, 0); return c; };
      const url = (c, type, q) => new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, type, q));
      const logo = document.createElement('canvas'); logo.width = 1800; logo.height = 900; const lx = logo.getContext('2d'); const cols = ['#0a4', '#e60', '#26c', '#fc0', '#909', '#222'];
      for (let i = 0; i < 700; i++) { lx.fillStyle = cols[i % 6]; lx.fillRect(Math.floor(Math.random() * 1700), Math.floor(Math.random() * 800), 20 + Math.floor(Math.random() * 120), 10 + Math.floor(Math.random() * 60)); } lx.clearRect(0, 0, 300, 300);
      return { jpeg: await url(photo(3400, 2400), 'image/jpeg', 0.92), png: await url(logo, 'image/png') };
    })()`);
    check(made && made.jpeg.length > 400000, 'pictures 236: the test photo is too small to prove anything (' + (made && made.jpeg.length) + ')');
    const pasteFile = (dataUrl, name) => evaluate(`(async () => { const blob = await (await fetch(${JSON.stringify(dataUrl)})).blob(); const dt = new DataTransfer(); dt.items.add(new File([blob], ${JSON.stringify(name)}, { type: blob.type })); document.body.focus(); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })()`);
    const pictures = () => evaluate(`[...document.querySelectorAll('.editor-canvas img[data-asset]')].map(i => ({ asset: i.getAttribute('data-asset'), src: i.getAttribute('src') || '', ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth, h: i.naturalHeight, alt: i.getAttribute('alt') }))`);
    const known = (await pictures()).map(i => i.asset);
    await pasteFile(made.jpeg, 'holiday.jpg');
    for (let k = 0; k < 150 && !(await pictures()).some(i => !known.includes(i.asset) && i.ok); k++) await sleep(200);
    let now = (await pictures()).filter(i => !known.includes(i.asset));
    check(now.length === 1 && /^data:image\/webp/.test(now[0].src) && now[0].src.length < made.jpeg.length * 0.8 && now[0].ok && Math.max(now[0].w, now[0].h) === 2560 && /holiday/.test(now[0].asset), 'pictures 236: a pasted 3400x2400 photo was not stored as a smaller WebP of 2560 px that still shows ' + JSON.stringify(now.map(i => ({ ...i, src: i.src.slice(0, 30) + '#' + i.src.length }))) + ' from ' + made.jpeg.length);
    await ctrlZ();
    check((await pictures()).filter(i => !known.includes(i.asset)).length === 0, 'pictures 236: one Undo did not take the pasted photo away');
    await pasteFile(made.png, 'logo-colours.png');
    for (let k = 0; k < 150 && !(await pictures()).some(i => !known.includes(i.asset) && i.ok); k++) await sleep(200);
    now = (await pictures()).filter(i => !known.includes(i.asset));
    const alphaKept = now.length === 1 ? await evaluate(`(async () => { const i = new Image(); i.src = ${JSON.stringify(now[0].src)}; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [x.getImageData(5, 5, 1, 1).data[3], i.naturalWidth, i.naturalHeight]; })()`) : null;
    check(now.length === 1 && /^data:image\/(png|webp)/.test(now[0].src) && now[0].src.length <= made.png.length && alphaKept && alphaKept[0] === 0 && alphaKept[1] === 1800 && alphaKept[2] === 900, 'pictures 236: a see-through PNG lost its see-through part, its size or got bigger ' + JSON.stringify(alphaKept) + ' ' + (now[0] && now[0].src.length) + ' from ' + made.png.length);
    await ctrlZ();
    // a deck file that holds un-shrunk files: a big photo on the first slide (with an alt text and a credit), an unused big PNG, a sound on the first slide
    const deckFile = join(folder, 'pictures236.html');
    let html = readFileSync(page, 'utf8');
    html = html.replace(/(<script type="application\/json" id="deckAssets">\s*\{)/, (all, start) => start + '\n  "img/big.jpg": ' + JSON.stringify(made.jpeg) + ',\n  "img/old.png": ' + JSON.stringify(made.png) + ',\n  "img/voice.mp3": ' + JSON.stringify('data:audio/mpeg;base64,' + 'A'.repeat(90000)) + ',');
    html = html.replace(/(<section class="scene[^"]*"[^>]*data-name="title"[^>]*?)>/, '$1 data-narration="img/voice.mp3"><img data-asset="img/big.jpg" alt="Test photo" data-credit="Photo: Test" style="position:absolute;left:0;top:0;width:200px">');
    writeFileSync(deckFile, html);
    if (!await startEditor(1366, 768, false, deckFile)) { problems.push('pictures 236: the editor did not open on the test deck'); return; }
    const imgState = () => evaluate(`(i => i ? ({ asset: i.getAttribute('data-asset'), type: (i.getAttribute('src') || '').slice(5, 15), alt: i.getAttribute('alt'), credit: i.getAttribute('data-credit') }) : null)(document.querySelector('.editor-canvas img[alt="Test photo"]'))`);
    const before = await imgState();
    check(before && before.asset === 'img/big.jpg', 'pictures 236: the test deck does not show its big photo ' + JSON.stringify(before));
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="file"]').click(); 1`); check(await waitFor(`!!document.querySelector('[data-command="shrink-file"]')`, Math.max(3 * 400, 2000)),  'pictures 236: the File menu has no Make this file smaller…'); await quiet(evaluate, 400);
    await evaluate(`document.querySelector('[data-command="shrink-file"]').click(); 1`);
    if (!await waitFor(`!!document.querySelector('.shrink-file-box')`, 5000)) { problems.push('pictures 236: the window did not open'); return; }
    check(await waitFor(`/^The file gets/.test(document.querySelector('.media-shrink-total').textContent)`, 40000), 'pictures 236: the window did not work out a total: ' + await evaluate(`document.querySelector('.media-shrink-total').textContent`));
    const shape = await evaluate(`(d => ({ modal: d.getAttribute('aria-modal') || (d.matches(':modal') ? 'true' : ''), named: (id => !!id && document.getElementById(id).textContent)(d.getAttribute('aria-labelledby')), heads: [...d.querySelectorAll('.shrink-file-section h3')].map(h => h.textContent),
      rows: [...d.querySelectorAll('.shrink-file-section li')].map(li => [li.dataset.name, li.dataset.kind, li.querySelector('.shrink-size').textContent]), total: d.querySelector('.media-shrink-total').textContent, live: d.querySelector('.media-shrink-total').getAttribute('aria-live'),
      apply: !d.querySelector('.shrink-file-apply').disabled, unnamed: [...d.querySelectorAll('.shrink-file-box button')].filter(b => !b.textContent.trim()).length }))(document.querySelector('.editor-dialog'))`);
    check(shape.named === 'Make this file smaller' && shape.heads.length >= 3 && shape.heads.some(h => /^Pictures/.test(h)) && shape.heads.some(h => /no slide uses/.test(h)) && shape.heads.some(h => /Video and sound/.test(h)), 'pictures 236: the window is not as expected ' + JSON.stringify(shape));
    const rowOf = name => (shape.rows.find(row => row[0] === name) || [])[2] || '';
    check(/→.*\(−\d+%\)/.test(rowOf('img/big.jpg')) && /dropped/.test(rowOf('img/old.png')) && /stays as it is/.test(rowOf('img/voice.mp3')) && shape.apply && shape.live === 'polite' && shape.unnamed === 0, 'pictures 236: rows are not as expected ' + JSON.stringify(shape.rows));
    let wide = await overflow();
    check(wide && wide.box <= 0 && wide.card <= 0 && wide.wide === 0, 'pictures 236: something runs out of the window at 1366x768 ' + JSON.stringify(wide));
    await evaluate(`document.querySelector('.shrink-file-apply').focus(); document.querySelector('.shrink-file-apply').click(); 1`); await sleep(2500);
    check(await evaluate(`!!document.activeElement && document.activeElement.matches('.editor-dialog [data-action="close-dialog"]')`), 'pictures 236: after Make smaller the keyboard is not on Done (the window was drawn again): ' + await evaluate(`document.activeElement && document.activeElement.outerHTML.slice(0, 80)`));
    const after = await imgState();
    check(after && after.type === 'image/webp' && after.asset === 'img/big.webp' && after.alt === 'Test photo' && after.credit === 'Photo: Test', 'pictures 236: after Make smaller the photo is not a WebP with its alt text and credit ' + JSON.stringify(after));
    check(await evaluate(`[...document.querySelectorAll('.editor-canvas img[alt="Test photo"]')].every(i => i.complete && i.naturalWidth > 0)`), 'pictures 236: the smaller photo does not show');
    check(!await evaluate(`!!document.querySelector('.shrink-file-section li[data-name="img/old.png"]')`), 'pictures 236: the unused file is still listed after Make smaller');
    await press('Escape'); await sleep(500);
    await ctrlZ();
    const undone = await imgState();
    check(undone && undone.asset === 'img/big.jpg', 'pictures 236: ONE Undo did not bring the photo back ' + JSON.stringify(undone));
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="file"]').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('[data-command="shrink-file"]').click(); 1`);
    await waitFor(`/^The file gets/.test(document.querySelector('.media-shrink-total')?.textContent || '')`, 40000);
    check(await evaluate(`!!document.querySelector('.shrink-file-section li[data-name="img/old.png"]') && /→/.test(document.querySelector('.shrink-file-section li[data-name="img/big.jpg"] .shrink-size').textContent)`), 'pictures 236: after Undo the unused file and the photo are not listed again');
    await press('Escape'); await sleep(400);
    // a phone, 390x844: nothing runs out of the screen, buttons can be tapped
    if (!await startEditor(390, 844, true, deckFile)) { problems.push('pictures 236: the editor did not open on a phone'); return; }
    for (let tries = 0; tries < 4 && !await evaluate(`!!document.querySelector('.palette-input')`); tries++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); 1`); await sleep(700); }
    await evaluate(`(i => { i.value = 'make this file smaller'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`);
    if (!await waitFor(`!!document.querySelector('.shrink-file-box')`, 5000)) problems.push('pictures 236: the window did not open from Ctrl+K on a phone');
    else {
      await waitFor(`/^The file gets/.test(document.querySelector('.media-shrink-total')?.textContent || '')`, 40000);
      wide = await overflow();
      check(wide && wide.box <= 0 && wide.card <= 0 && wide.wide === 0, 'pictures 236: something runs out of the screen at 390x844 ' + JSON.stringify(wide));
      const sizes = await evaluate(`[...document.querySelectorAll('.shrink-file-box button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().height))`);
      check(sizes.length && Math.min(...sizes) >= 40, 'pictures 236: a button is too small to tap on a phone ' + sizes.join(','));
      await press('Escape'); await sleep(400);
    }
    await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await call('Emulation.clearDeviceMetricsOverride');
}

/** The part pack236. */
export async function pack236(ctx) {
  const { here, page, folder, call, evaluate, waitFor, errors, problems, check, startEditor } = ctx;
    // ---- Round 236 final review: the packed file's start-up (a message, never a blank page; one message; aria-busy; noscript), a Retina
    //      screenshot keeps its size, a second paste waits, and an own Save keeps the interface texts packed (reopened, extracted, deck.py)
    const html = readFileSync(page, 'utf8');
    const flip = (text, at) => text.slice(0, at) + (text[at] === 'A' ? 'B' : 'A') + text.slice(at + 1);
    const firstPiece = name => { const m = new RegExp(`data-pack="${name}">`).exec(html); return m.index + m[0].length; };
    const variants = {
      normal: html,
      badcss: flip(html, firstPiece('css') + 5000),
      badjs: flip(html, firstPiece('js') + 5000),
      baduitexts: html.replace(/(id="deckUiTexts">)/, '$1!!'),
    };
    for (const [name, text] of Object.entries(variants)) writeFileSync(join(folder, 'pack-' + name + '.html'), text);
    const PROBE = `document.addEventListener('DOMContentLoaded', () => { window.__busyAtReady = document.documentElement.getAttribute('aria-busy'); });`;
    const DAMAGED = /^This presentation file is damaged/, BROWSER = /^This presentation cannot start in this browser/, SLOW_NOTE = /^Still starting\u2026 This presentation is taking longer than usual/;
    const cases = [
      ['normal', '', 'runs'],
      ['badcss', '', DAMAGED], ['badjs', '', DAMAGED], ['baduitexts', '', 'texts'],
      ['normal', `window.DecompressionStream = class { constructor() { throw new TypeError('blocked by a policy'); } };`, BROWSER],
      ['normal', `window.DecompressionStream = undefined;`, BROWSER],
      ['normal', `Response.prototype.text = function () { return new Promise(() => {}); };`, SLOW_NOTE],   // (a decoder that never answers: the 15 s watchdog says "Still starting", round 245: usually a slow device)
    ];
    for (const [file, pre, expected] of cases) {
      const added = await call('Page.addScriptToEvaluateOnNewDocument', { source: pre + PROBE });
      const from = errors.length;
      await call('Page.navigate', { url: pathToFileURL(join(folder, 'pack-' + file + '.html')).href });
      const label = file + (pre ? ' (' + pre.slice(0, 60) + ')' : '');
      await waitFor(`document.readyState === 'complete' && (!!document.querySelector('p[data-deck-unpacked]') || (!!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')))`, /never answers|Promise\(\(\) => \{\}\)/.test(pre) ? 20000 : 15000);
      await sleep(600);
      const state = await evaluate(`({ notes: [...document.querySelectorAll('p[data-deck-unpacked]')].map(p => ({ text: p.textContent, lang: p.getAttribute('lang'), role: p.getAttribute('role'), shown: p.getBoundingClientRect().width > 100 })),
        hold: !!document.querySelector('style[data-deck-hold]'), busy: document.documentElement.getAttribute('aria-busy'), busyAtReady: window.__busyAtReady, active: !!document.querySelector('#stage > section.scene.is-active'),
        named: [...document.querySelectorAll('script[data-deck-unpacked]')].some(s => s.src.startsWith('blob:') && /^\\/\\* presentation-main\\.js: /.test(s.textContent) && s.textContent.length < 200), uiWord: typeof document.querySelector('#btnSettings')?.getAttribute('aria-label') === 'string' && !/^[a-z]+\\.[a-zA-Z]+$/.test(document.querySelector('#btnSettings').getAttribute('aria-label')) })`);
      await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added.result.identifier });
      if (expected === 'texts') {   // (damaged interface texts never stop the talk: it runs and a toast names them)
        const said = await evaluate(`[...document.querySelectorAll('.toast')].map(t => t.textContent).join('|')`);
        check(state.active && !state.notes.length && !state.hold && state.busy === null && /cannot be read: INTERFACE TEXTS/.test(said), 'pack 236: damaged interface texts did not let the talk run with a message that names them ' + JSON.stringify({ state, said }));
      } else if (expected === 'runs') {
        check(state.active && !state.notes.length && !state.hold && state.busy === null && state.busyAtReady === 'true' && state.named && state.uiWord, 'pack 236: the packed page did not start as it should (aria-busy until the main script ran, a blob script whose element keeps only the short marker (round 245), interface words) ' + JSON.stringify(state));
      } else {
        check(state.notes.length === 1 && expected.test(state.notes[0].text) && state.notes[0].lang === 'en' && state.notes[0].role === 'alert' && state.notes[0].shown && !state.hold && state.busy === null && !state.active,
          'pack 236: ' + label + ' did not show ONE message (' + expected + ', lang="en", role="alert"; no hold, no aria-busy) ' + JSON.stringify(state));
      }
      if (expected !== 'runs') errors.splice(from);   // (a damaged file logs its error on purpose; a healthy start's errors stay)
    }
    // with JavaScript off: the <noscript> note, in English, over the raw page
    await call('Emulation.setScriptExecutionDisabled', { value: true });
    await call('Page.navigate', { url: pathToFileURL(join(folder, 'pack-normal.html')).href }); await sleep(2500);
    const quiet = await evaluate(`(p => p ? ({ text: p.textContent, lang: p.getAttribute('lang'), wide: p.getBoundingClientRect().width, position: getComputedStyle(p).position }) : null)(document.querySelector('noscript p'))`).catch(error => ({ error: String(error) }));
    await call('Emulation.setScriptExecutionDisabled', { value: false });
    check(quiet && /needs JavaScript/.test(quiet.text) && quiet.lang === 'en' && quiet.wide > 300 && quiet.position === 'fixed', 'pack 236: with JavaScript off the page shows no <noscript> note ' + JSON.stringify(quiet));
    // a Retina screenshot (2880x1800, flat, sharp text) pasted keeps its size; a second paste while the first is made smaller is not pasted twice
    if (!await startEditor(1366, 768)) { problems.push('pack 236: the editor did not open'); return; }
    const shot = await evaluate(`(async () => { const c = document.createElement('canvas'); c.width = 2880; c.height = 1800; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 2880, 1800); x.fillStyle = '#e8eef4'; x.fillRect(0, 0, 2880, 120); x.fillStyle = '#123';
      x.font = '28px sans-serif'; for (let row = 0; row < 50; row++) x.fillText('Quarterly report ' + row + ': the numbers of this line ' + (row * 37 % 101) + ' and more words to read', 60, 180 + row * 32);
      return new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png')); })()`);
    const pasteShot = () => evaluate(`(async () => { const blob = await (await fetch(${JSON.stringify(shot)})).blob(); const dt = new DataTransfer(); dt.items.add(new File([blob], 'screenshot.png', { type: 'image/png' })); document.body.focus(); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })()`);
    const shown = () => evaluate(`[...document.querySelectorAll('.editor-canvas img[data-asset]')].map(i => ({ asset: i.getAttribute('data-asset'), w: i.naturalWidth, h: i.naturalHeight, ok: i.complete && i.naturalWidth > 0 }))`);
    const known = (await shown()).map(i => i.asset);
    await pasteShot(); await sleep(80); await pasteShot();
    const busyNote = await waitFor(`[...document.querySelectorAll('.toast')].some(t => /Making the picture smaller/.test(t.textContent))`, 2500);
    for (let k = 0; k < 150 && !(await shown()).some(i => !known.includes(i.asset) && i.ok); k++) await sleep(200);
    const pasted = (await shown()).filter(i => !known.includes(i.asset));
    check(pasted.length === 1 && pasted[0].ok && pasted[0].w === 2880 && pasted[0].h === 1800, 'pack 236: a pasted 2880x1800 screenshot was not kept at its own size, once ' + JSON.stringify(pasted));
    check(busyNote, 'pack 236: no "Making the picture smaller…" message while a pasted picture was made smaller');
    check(!await evaluate(`[...document.querySelectorAll('.toast')].some(t => /Making the picture smaller/.test(t.textContent))`), 'pack 236: the "Making the picture smaller…" message stays after the picture is in');
    // the own Save (Ctrl+S, a download here) keeps the interface texts packed; the saved file opens, extracts and validates
    await evaluate(`window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
      const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download, blob: window.__blobs[this.href] }); else ac.call(this); }; 1`);
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); 1`);
    if (!await waitFor(`window.__files.length > 0`, 20000)) { problems.push('pack 236: Save wrote no file'); return; }
    const saved = await evaluate(`window.__files[window.__files.length - 1].blob.text()`);
    const savedFile = join(folder, 'pack-saved.html');
    writeFileSync(savedFile, saved);
    check(/<script type="application\/x-gzip-base64" id="deckUiTexts">/.test(saved) && saved.length < html.length + 2000000, 'pack 236: Save wrote the interface texts plain (' + (/<script type="([^"]+)" id="deckUiTexts">/.exec(saved) || [])[1] + ')');
    if (!await openDeck({ call, waitFor }, savedFile)) problems.push('pack 236: the saved file did not start');
    else check(await evaluate(`!document.querySelector('p[data-deck-unpacked]') && !/^[a-z]+\\.[a-zA-Z]+$/.test(document.querySelector('#btnSettings').getAttribute('aria-label') || 'x.y')`), 'pack 236: the saved file shows a message or interface keys');
    const work = mkdtempSync(join(tmpdir(), 'pack236-'));
    try {
      cpSync(join(here, '..', 'src'), join(work, 'src'), { recursive: true });
      cpSync(join(here, '..', 'build.py'), join(work, 'build.py'));
      const run = args => spawnSync(process.env.PYTHON || 'python', args, { cwd: work, encoding: 'utf8' });
      const extracted = run([join(work, 'build.py'), '--extract', savedFile]);
      check(extracted.status === 0 && readFileSync(join(work, 'src', 'data', 'ui-texts.html'), 'utf8') === readFileSync(join(here, '..', 'src', 'data', 'ui-texts.html'), 'utf8'), 'pack 236: build.py --extract of the saved file failed or changed the interface texts ' + extracted.stdout + extracted.stderr);
      const validated = run([join(here, '..', '.claude', 'skills', 'animated-presentation', 'scripts', 'deck.py'), 'validate', savedFile]);
      check(validated.status === 0, 'pack 236: deck.py validate of the saved file failed ' + (validated.stdout + validated.stderr).slice(-600));
    } finally { rmSync(work, { recursive: true, force: true }); }
}

/** The part editor237. */
export async function editor237(ctx) {
  const { here, page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, check, startEditor, openPanel, rect, askNow } = ctx;
    // ---- Round 237 editor: the download card is not under the ask field, Set up button and Checking..., Stop during the check, the slide list at 1366 and 2560, slide languages in the editor and the slide list, 24 px targets
    const NO_MODEL = `(() => { const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: async () => '{}' };
      window.LanguageModel = { availability: () => new Promise(done => setTimeout(() => done('downloadable'), window.__availabilityDelay || 0)), create: async () => session, params: async () => ({}) }; })(); 1`;
    const { result: { identifier: noModel } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: NO_MODEL });
    if (!await startEditor(1366, 768, false)) problems.push('editor237: the editor did not open');
    else if (!await openPanel()) problems.push('editor237: the AI panel did not open');
    else {
      check(await waitFor(`!!document.querySelector('.ai-model-setup') && !document.querySelector('.ai-model-setup').hidden`, 8000), 'editor237: a model that is not downloaded shows no Set up button');
      check(await evaluate(`!/Loading the model/.test(document.querySelector('.ai-model-state').textContent)`), 'editor237: the model card says Loading the model for a model that is not downloaded');
      check(await askNow('Make this shorter') === false, 'editor237: a question without a model gave a proposal');
      check(await waitFor(`!!document.querySelector('.ai-download-ask')`, 8000), 'editor237: the download card did not show');
      const covered = await evaluate(`(() => { const yes = document.querySelector('.ai-download-ask .is-primary'), no = document.querySelector('.ai-download-ask button:not(.is-primary)'); return [yes, no].map(b => { const r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return hit === b || b.contains(hit); }); })()`);
      check(covered[0] && covered[1], 'editor237: the Download or Cancel button of the download card is covered (' + JSON.stringify(covered) + ')');
      await evaluate(`document.querySelector('.ai-download-ask button:not(.is-primary)').click(); 1`); await sleep(300);
      check(await evaluate(`!document.querySelector('.ai-download-ask') && !document.querySelector('.editor-assistant').classList.contains('is-asking')`), 'editor237: Cancel left the download card or the hidden ask field');
      // Stop while the availability check runs: no download card afterwards
      await evaluate(`window.__availabilityDelay = 1500; 1`);
      await evaluate(`document.querySelector('.editor-assistant textarea').value = 'Make this shorter'; document.querySelector('[data-ai="ask"]').click(); 1`); await sleep(300);
      await evaluate(`document.querySelector('[data-ai="stop"]')?.click(); 1`); await sleep(2200, true);
      check(await evaluate(`!document.querySelector('.ai-download-ask')`), 'editor237: Stop during the availability check still opened the download card');
    }
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: noModel });
    // the slide list folded to its tab (below 1100 px since round 253) names the open slide (22); at 1366x768 the thin list shows it (round 253), at 2560x1440 it is in view
    const slides = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].map(s => s.dataset.name)`);
    const at22 = slides[21];
    if (await startEditor(1050, 768, false, page, at22)) {
      const list = await rect('.editor-slides');
      const tabAt = await evaluate(`getComputedStyle(document.querySelector('.editor-edge-tab.is-left'), '::after').content`);
      check(list && tabAt === '"22"' && await evaluate(`document.querySelector('.editor').classList.contains('left-unpinned')`), 'editor237: at 1050x768 the slide list is folded to its tab and the tab names the open slide ' + JSON.stringify({ width: list && Math.round(list.width), tabAt }));
    } else problems.push('editor237: the editor did not open at 1050x768');
    if (await startEditor(1366, 768, false, page, at22)) {
      await sleep(900);
      const thin = await evaluate(`(() => { const item = document.querySelector('.editor-slide-list li.is-selected'), list = document.querySelector('.editor-slide-list'); if (!item) return null; const a = item.getBoundingClientRect(), b = list.getBoundingClientRect(); return { thin: document.querySelector('.editor').classList.contains('is-thin-list'), inView: a.top >= b.top - 1 && a.bottom <= b.bottom + 1, index: item.dataset.index }; })()`);
      check(thin && thin.thin && thin.inView && thin.index === '21', 'editor237: at 1366x768 the thin slide list does not show the open slide 22 (round 253) ' + JSON.stringify(thin));
    } else problems.push('editor237: the editor did not open at 1366x768');
    if (await startEditor(2560, 1440, false, page, at22)) {
      await sleep(1500);
      const seen = await evaluate(`(() => { const item = document.querySelector('.editor-slide-list li.is-selected'), list = document.querySelector('.editor-slides'); if (!item) return null; const a = item.getBoundingClientRect(), b = list.getBoundingClientRect(); return { top: a.top, bottom: a.bottom, listTop: b.top, listBottom: b.bottom, index: item.dataset.index }; })()`);
      check(seen && seen.top >= seen.listTop - 1 && seen.bottom <= seen.listBottom + 1, 'editor237: at 2560x1440 the open slide 22 is outside the slide list view ' + JSON.stringify(seen));
    } else problems.push('editor237: the editor did not open at 2560x1440');
    // ?lang=nl: the canvas and the slide list's titles carry nl, their buttons stay English; the slide list window too
    if (await startEditor(1366, 768, false, page, '', '?lang=nl')) {
      const langs = JSON.parse(await evaluate(`JSON.stringify({ stage: (document.querySelector('.editor-stage')?.closest('[lang]') || {}).lang, title: (document.querySelector('.editor-slide-title [lang]') || {}).lang, bar: (document.querySelector('.editor-bar')?.closest('[lang]') || {}).lang })`));
      check(langs.stage === 'nl' && langs.title === 'nl' && langs.bar === 'en', 'editor237: ?lang=nl: the canvas, the slide-list titles and the top bar say ' + JSON.stringify(langs) + ' (nl, nl, en expected)');
    } else problems.push('editor237: the editor did not open at ?lang=nl');
    const startAt = async query => { await viewport(1366, 768); await call('Page.navigate', { url: pathToFileURL(page).href + query }); const started = await waitFor(PAGE_STARTED, 60000); await sleep(1800); return started; };
    if (await startAt('?lang=nl')) {
      await evaluate(`document.body.focus(); document.getElementById('slideCounter').click(); 1`); await sleep(600);
      const jump = JSON.parse(await evaluate(`JSON.stringify({ frame: document.querySelector('.slide-jump')?.getAttribute('lang'), title: (document.querySelector('.slide-jump li button span:not(.slide-jump-picture)') || {}).lang, tools: (document.querySelector('.slide-jump-mode')?.closest('[lang]') || {}).lang })`));
      check(jump.frame === 'en' && jump.title === 'nl' && jump.tools === 'en', 'editor237: ?lang=nl: the slide list says ' + JSON.stringify(jump) + ' (en, nl, en expected)');
      // the grid's filter keeps the keyboard when the box is emptied
      await evaluate(`document.querySelector('.slide-jump-mode').click(); 1`); await sleep(500);
      await evaluate(`(f => { f.focus(); f.value = 'a'; f.dispatchEvent(new Event('input', { bubbles: true })); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.slide-jump-filter')); 1`); await sleep(300);
      check(await evaluate(`document.activeElement === document.querySelector('.slide-jump-filter')`), 'editor237: emptying the slide grid filter moved the keyboard out of the box');
      await press('Escape'); await sleep(300);
      // Go to...: Enter on Close closes and does not go to the selected result
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500);
      const here = await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
      await call('Input.insertText', { text: 'e' }); await sleep(300);
      for (let k = 0; k < 3 && await evaluate(`document.querySelector('.goto-option.is-active')?.classList.contains('is-current')`); k++) { await press('ArrowDown'); await sleep(100); }
      await evaluate(`document.querySelector('.goto-close').focus(); 1`); await press('Enter'); await sleep(500);
      check(await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`) === here, 'editor237: Enter on the Go to... Close button went to the selected result');
    } else problems.push('editor237: ?lang=nl did not start');
    // 24 px targets: the picture handle, the About buttons, the switches
    if (await startEditor(1366, 768, false)) {
      await evaluate(`document.querySelector('.editor-slide-list li')?.click(); 1`); await sleep(400);
      const sizes = JSON.parse(await evaluate(`JSON.stringify({ dot: [...document.querySelectorAll('.help-dot')].map(e => { const r = e.getBoundingClientRect(); return r.width ? Math.min(r.width, r.height) : 99; }).sort((a, b) => a - b)[0], about: [...document.querySelectorAll('.help-about')].map(e => e.getBoundingClientRect().height).sort((a, b) => a - b)[0] || 99, sw: [...document.querySelectorAll('.editor-panel-body.is-cards .editor-check input')].map(e => { const r = e.getBoundingClientRect(); return r.width ? r.height : 99; }).sort((a, b) => a - b)[0] || 99 })`));
      check(sizes.dot >= 24 && sizes.about >= 24 && sizes.sw >= 24, 'editor237: a target is under 24 px ' + JSON.stringify(sizes));
      // + Insert: a search box filters the tiles
      await evaluate(`document.querySelector('[data-action="insert-menu"], .editor-insert-button')?.click(); 1`); await sleep(700);
      if (await evaluate(`!!document.querySelector('.insert-search')`)) {
        const total = await evaluate(`document.querySelectorAll('.editor-insert-menu .gallery-tile:not([hidden])').length`);
        await evaluate(`(f => { f.focus(); f.value = 'quote'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.insert-search')); 1`); await sleep(400);
        const left = await evaluate(`[...document.querySelectorAll('.editor-insert-menu .gallery-tile:not([hidden])')].map(t => t.title)`);
        check(left.length >= 1 && left.length < total && left.every(name => /quote/i.test(name)), 'editor237: the Insert search for "quote" left ' + JSON.stringify(left) + ' of ' + total);
        await evaluate(`(f => { f.value = 'zzzz'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.insert-search')); 1`); await sleep(300);
        check(await evaluate(`!document.querySelector('.insert-none').hidden`), 'editor237: the Insert search found nothing but said nothing');
      } else problems.push('editor237: the + Insert list has no search box');
    } else problems.push('editor237: the editor did not open for the targets');
}

/** The part presenter237. */
export async function presenter237(ctx) {
  const { page, PAGE_STARTED, call, evaluate, waitFor, problems, viewport, press, check, leavePage } = ctx;
    // ---- Round 237 presenter fixes: C1 Coming up fits, C2 lang of the cue, C4 announcements, C5 target sizes, C6 what-if clear of the bar, C7 chapter marker contrast, C11
    const openAt = opened(problems, 'ui_r234_237 openAt', async (width, height, query, hash) => {
      await viewport(width, height);
      await leavePage(pathToFileURL(page).href + (query || '') + (hash || ''));
      if (!await waitFor(PAGE_STARTED, 60000)) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`);
      return true;
    });
    const openPresenter = opened(problems, 'ui_r234_237 openPresenter', async (width, height, query) => { if (!await openAt(width, height, query)) return false; await press('p'); await presenterReady(evaluate); return !!await evaluate(`!!document.querySelector('.presenter-tools')`); });
    // C1: the Coming up titles stay in their tiles (a span in English too), nothing runs wider than the row, at 960x540 and 1366x768, English and Dutch
    for (const [width, height, query] of [[960, 540, ''], [1366, 768, ''], [960, 540, '?lang=nl'], [1366, 768, '?lang=nl']]) {
      if (!await openPresenter(width, height, query)) { problems.push('presenter 237 ' + width + 'x' + height + query + ': the presenter view did not open'); continue; }
      const fit = await evaluate(`(row => row ? ({ tiles: row.children.length, wide: row.scrollWidth - row.clientWidth, past: [...row.children].filter(t => t.getBoundingClientRect().right > row.getBoundingClientRect().right + 1).length, bare: [...row.querySelectorAll('.presenter-upnext-caption')].filter(c => !c.querySelector(':scope > span')).length, page: document.documentElement.scrollWidth - innerWidth }) : null)(document.querySelector('.presenter-upnext-row'))`);
      check(fit && fit.tiles > 1 && fit.wide <= 0 && fit.past === 0 && fit.bare === 0 && fit.page <= 0, 'presenter 237 C1 ' + width + 'x' + height + query + ': Coming up runs over its row ' + JSON.stringify(fit));
    }
    // C2: the cue "goes to 2. Title" names the title in the slides' language inside the English words
    if (await openPresenter(1366, 768, '?lang=nl')) {
      const cue = await evaluate(`(b => b ? ({ en: !!b.querySelector('[lang="en"]'), nl: !!b.querySelector('[lang="nl"]') }) : null)(document.querySelector('.presenter-cue b'))`);
      check(cue && cue.en && cue.nl, 'presenter 237 C2: the "goes to" cue has no lang on its parts at ?lang=nl ' + JSON.stringify(cue));
    }
    // C5: targets of at least 24 px: the checks row button, the compact Coming up tiles, the solo hint button
    if (await openPresenter(1366, 768, '')) {
      const sizes = await evaluate(`(() => { const row = document.querySelector('.presenter-checks'); row.insertAdjacentHTML('beforeend', '<span class="check is-warn"><i></i>x <button type="button" data-action="one-screen-ok">I use one screen</button></span>'); const up = document.querySelector('.presenter-upnext'); up.classList.add('is-compact'); up.classList.remove('has-room'); const h = e => Math.round(e.getBoundingClientRect().height); return { one: h(row.querySelector('button[data-action="one-screen-ok"]')), tiles: [...up.querySelectorAll('.presenter-upnext-tile')].map(h), hint: [...document.querySelectorAll('.presenter-solo-hint > button')].map(h) }; })()`);
      check(sizes.one >= 24 && sizes.tiles.every(h => h >= 24) && sizes.hint.every(h => h >= 24), 'presenter 237 C5: a target is under 24 px high ' + JSON.stringify(sizes));
    }
    // C7: the upcoming chapter marks reach 3:1 against the controls bar in all 10 themes
    if (await openAt(1366, 768, '')) {
      const ratios = await evaluate(`(() => {
        document.head.insertAdjacentHTML('beforeend', '<style>*, *::before, *::after { transition: none !important; }</style>');
        const themes = JSON.parse(document.getElementById('deckThemes').textContent).themes, root = document.documentElement, out = {};
        const px = layers => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); layers.forEach(l => { x.fillStyle = l; x.fillRect(0, 0, 1, 1); }); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
        const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
        const ratio = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((p, q) => q - p); return (l1 + .05) / (l2 + .05); };
        const bar = document.querySelector('.controls .chapter-bar'), up = [...bar.querySelectorAll('button')].find(b => !b.classList.contains('is-past') && !b.classList.contains('is-current'));
        Object.entries(themes).forEach(([name, tokens]) => { Object.entries(tokens).forEach(([k, v]) => root.style.setProperty(k, v)); const base = tokens['--color-background'], barBg = getComputedStyle(bar).backgroundColor, mark = getComputedStyle(up, '::before').backgroundColor; out[name] = ratio(px([base, barBg, mark]), px([base, barBg])); });
        return out; })()`);
      const names = Object.keys(ratios);
      check(names.length === 10 && names.every(name => ratios[name] >= 3), 'presenter 237 C7: the upcoming chapter marks are under 3:1 in ' + JSON.stringify(ratios));
    }
    // C6: at 1366x768 the awake controls bar leaves the what-if preset chips alone
    if (await openAt(1366, 768, '?c6=1', '#what-if')) {
      await waitFor(`document.querySelector('.scene.is-active').dataset.name === 'what-if'`, 10000); await sleep(1800);   // (the slide's entrance has played)
      await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 600, y: 748, button: 'none' }); await sleep(300);
      await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 650, y: 738, button: 'none' }); await sleep(900);
      const gap = await evaluate(`(() => { const bar = document.querySelector('.controls').getBoundingClientRect(), chips = document.querySelector('.scene.is-active .wi-chips'); return chips ? Math.round(bar.top - chips.getBoundingClientRect().bottom) : null; })()`);
      check(gap !== null && gap >= 8, 'presenter 237 C6: the controls bar covers the what-if chips at 1366x768 (gap ' + gap + ' px)');
    }
    // C4: Black, White, Spotlight and Zoom say themselves to a screen reader; the pen's message goes with the pen
    if (await openAt(1366, 768, '')) {
      const said = () => evaluate(`(document.getElementById('srAnnouncer') || {}).textContent || ''`);
      const heard = async (key, pattern, what) => { await press(key); await sleep(400); const text = await said(); check(pattern.test(text), 'presenter 237 C4: ' + what + ' was not announced (' + JSON.stringify(text) + ')'); };
      await heard('b', /black/i, 'Black on'); await heard('b', /off|screen/i, 'Black off');
      await heard('l', /spotlight on/i, 'Spotlight on'); await heard('l', /spotlight off/i, 'Spotlight off');
      await heard('z', /zoom on/i, 'Zoom on'); await heard('z', /zoom off/i, 'Zoom off');
      await press('d'); await sleep(400);
      check(await evaluate(`[...document.querySelectorAll('.toast')].some(t => /Pen/.test(t.textContent))`), 'presenter 237 C4: the pen message did not show');
      await press('Escape'); await sleep(400);
      check(!await evaluate(`[...document.querySelectorAll('.toast')].some(t => /Pen: draw/.test(t.textContent))`), 'presenter 237 C4: the pen message stays after the pen ended');
    }
    // C8: Esc leaves the presenter view while the timer runs (round 242: Esc twice, talk-safe): a message offers Undo, and Undo opens the view again
    if (await openPresenter(1366, 768, '')) {
      await press('ArrowRight'); await sleep(900); await press('Escape'); await press('Escape'); await sleep(600);
      const closed = await evaluate(`!document.querySelector('.presenter-tools')`), offered = await evaluate(`[...document.querySelectorAll('.toast')].some(t => /Presenter view closed/.test(t.textContent))`);
      check(closed && offered, 'presenter 237 C8: Esc in a running presenter view gave no Undo message ' + JSON.stringify({ closed, offered }));
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.toast button')].find(b => /Undo/.test(b.textContent)))`); await sleep(1000);
      check(await evaluate(`!!document.querySelector('.presenter-tools')`), 'presenter 237 C8: Undo did not open the presenter view again');
    }
    // C11: Settings is modal: the page behind is inert while it is open and free again after
    if (await openAt(1366, 768, '')) {
      await press('s'); await sleep(900);
      const behind = await evaluate(`({ open: !document.getElementById('settingsPanel').hidden, stage: !!document.querySelector('#stage').closest('[inert]') || !!document.querySelector('.controls').closest('[inert]') })`);
      check(behind.open && behind.stage, 'presenter 237 C11: the page behind Settings is not inert ' + JSON.stringify(behind));
      await press('Escape'); await sleep(700);
      check(await evaluate(`!document.querySelector('[inert]') || ![...document.querySelectorAll('[inert]')].some(e => e.matches('#stage, .controls') || e.contains(document.querySelector('#stage')))`), 'presenter 237 C11: the page stays inert after Settings closed');
    }
}

/** The part startup237. */
export async function startup237(ctx) {
  const { page, folder, call, evaluate, waitFor, errors, problems, press, check, startEditor } = ctx;
    // ---- Round 237 start-up and copies: the page stays hidden until the main script has started (no frame of an unset bar or stage,
    //      the deck's own background from the first frame), a start later than 15 s takes its message away, an error while starting shows
    //      the message; a slide that holds "@@deck-part-4@@" survives Save as and reopen; a copy without notes or for review has no narration.
    const html = readFileSync(page, 'utf8');
    const LIGHT = '#f4efe6';
    const FRAMES = `window.__frames = []; (function tick() { const h = document.documentElement, b = document.body; if (h) window.__frames.push({ ready: h.hasAttribute('data-ready'), shown: !!b && getComputedStyle(b).display !== 'none', bg: getComputedStyle(h).backgroundColor, deck: !!document.getElementById('deck') });
      if (!h || !h.hasAttribute('data-ready') || window.__frames.length < 3) requestAnimationFrame(tick); })();`;
    const open = async (file, pre, until, ms = 15000) => {
      const added = await call('Page.addScriptToEvaluateOnNewDocument', { source: pre });
      await call('Page.navigate', { url: pathToFileURL(file).href });
      await waitFor(until, ms);
      await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added.result.identifier });
    };
    const startedClean = `document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`;
    // 1. no flash: with a light theme kept in this browser, every frame before the main script ran shows nothing but the deck's own background
    const lightFile = join(folder, 'startup-light.html');   // (a file saved with a light theme: its data-backdrop; nothing kept in this browser)
    writeFileSync(lightFile, html.replace('data-deck-id="presentation"', 'data-deck-id="flashtest"').replace(/data-backdrop="#[0-9a-f]{6}"/i, 'data-backdrop="' + LIGHT + '"'));
    const runs = [[page, `localStorage.setItem('presentation-deck.backdrop', JSON.stringify('${LIGHT}'));`], [lightFile, `localStorage.removeItem('flashtest-deck.backdrop');`], [lightFile, `localStorage.removeItem('flashtest-deck.backdrop');`]];
    for (const [file, kept] of runs) {
      await open(file, kept + FRAMES, startedClean);
      await sleep(300);
      const frames = await evaluate(`window.__frames`);
      const early = frames.filter(f => !f.ready);
      check(!early.some(f => f.shown), 'startup 237: a frame showed the page before the main script had started ' + JSON.stringify(early.filter(f => f.shown).slice(0, 2)));
      check(!early.some(f => f.deck && f.bg !== 'rgb(244, 239, 230)'), 'startup 237: a frame before the start had another background than the deck\'s own ' + JSON.stringify(early.slice(0, 4)));
      check(frames.some(f => f.ready && f.shown), 'startup 237: no frame showed the started page');
    }
    await evaluate(`localStorage.removeItem('presentation-deck.backdrop'); localStorage.removeItem('flashtest-deck.backdrop'); 1`);
    // 2. a start later than 15 s after the page was read: the message at 15 s, then the deck starts and the message goes
    const SLOW = `(() => { const text = Response.prototype.text; Response.prototype.text = function () { const made = text.call(this); return document.readyState === 'loading' ? made : made.then(value => new Promise(done => setTimeout(() => done(value), 17500))); }; })();
      window.__notes = []; new MutationObserver(() => { const n = document.querySelector('p[data-deck-unpacked][role="alert"]'); if (n && !window.__notes.includes(n.textContent)) window.__notes.push(n.textContent); }).observe(document, { childList: true, subtree: true });`;
    await open(page, SLOW, startedClean + ` && !document.querySelector('p[data-deck-unpacked]')`, 30000);
    await sleep(500);
    const slow = await evaluate(`({ notes: window.__notes, left: document.querySelectorAll('p[data-deck-unpacked]').length, hold: !!document.querySelector('style[data-deck-hold]'), active: !!document.querySelector('#stage > section.scene.is-active'), busy: document.documentElement.getAttribute('aria-busy') })`);
    check(slow.notes.length === 1 && /^Still starting\u2026 /.test(slow.notes[0]) && slow.left === 0 && !slow.hold && slow.active && slow.busy === null, 'startup 237/245: a start after 15 s did not say "Still starting…" and end as a started deck without the message ' + JSON.stringify(slow));
    // 3. an error while the main script starts: the message (never a half-started page), aria-busy gone
    const beforeBroken = errors.length;
    await open(page, `window.ResizeObserver = function () { throw new TypeError('test: no ResizeObserver'); };`, `document.readyState === 'complete' && !!document.querySelector('p[data-deck-unpacked]')`, 15000);
    await sleep(400);
    const broken = await evaluate(`({ notes: [...document.querySelectorAll('p[data-deck-unpacked]')].map(p => ({ text: p.textContent, role: p.getAttribute('role'), lang: p.getAttribute('lang'), covers: (r => r.width >= innerWidth - 1 && r.height >= innerHeight - 1)(p.getBoundingClientRect()) })), busy: document.documentElement.getAttribute('aria-busy'), hold: !!document.querySelector('style[data-deck-hold]') })`);
    check(broken.notes.length === 1 && /^This presentation could not start\. Reload the page/.test(broken.notes[0].text) && !/browser/.test(broken.notes[0].text) && broken.notes[0].role === 'alert' && broken.notes[0].lang === 'en' && broken.notes[0].covers && broken.busy === null && !broken.hold,
      'startup 237: an error while starting did not show ONE covering message ' + JSON.stringify(broken));
    dropExpected(errors, beforeBroken, /test: no ResizeObserver/);   // (the error above is on purpose)
    // 3c. (round 244 review) a blob load that never ends (neither load nor error): the message after 15 s (round 246: "Still starting…"), never a blank page; the script never runs
    const NOTES = `window.__notes = []; new MutationObserver(() => { const n = document.querySelector('p[data-deck-unpacked][role="alert"]'); if (n && !window.__notes.includes(n.textContent)) window.__notes.push(n.textContent); }).observe(document, { childList: true, subtree: true });`;
    await open(page, `(() => { const after = Element.prototype.after; Element.prototype.after = function (node) { if (node && node.tagName === 'SCRIPT' && /^blob:/.test(node.src || '')) { window.__stalled = (window.__stalled || 0) + 1; return; } return after.apply(this, arguments); }; })(); ` + NOTES,
      `document.readyState === 'complete' && !!document.querySelector('p[data-deck-unpacked][role="alert"]')`, 30000);
    await sleep(400);
    const stalled = await evaluate(`({ stalled: window.__stalled, notes: window.__notes, hold: !!document.querySelector('style[data-deck-hold]'), busy: document.documentElement.getAttribute('aria-busy'), active: !!document.querySelector('#stage > section.scene.is-active'), runs: document.querySelectorAll('script[data-deck-unpacked]').length })`);
    check(stalled.stalled === 1 && stalled.notes.length === 1 && /^Still starting\u2026 .*reload the page\.$/.test(stalled.notes[0]) && !stalled.hold && stalled.busy === null && !stalled.active && stalled.runs === 0,   // (round 246, A13: a slow device's script may still start: "Still starting…", which says to reload if nothing changes)
      'startup 244/246: a blob load that never ends did not show ONE "Still starting… reload the page" message (or the script ran anyway) ' + JSON.stringify(stalled));
    const beforeSyntax = errors.length;
    // 3d. (round 244 review) a syntax error in the unpacked script: the message, and the console names the syntax error (not "did not finish its start-up")
    await open(page, `(() => { const B = Blob; window.Blob = function (parts, options) { return options && options.type === 'text/javascript' ? new B(['document.currentScript.deckRun(); )broken244('], options) : new B(parts, options); }; window.__logged = []; const log = console.error; console.error = function (x) { window.__logged.push(String(x && x.name ? x.name + ': ' + x.message : x)); return log.apply(this, arguments); }; })(); ` + NOTES,
      `document.readyState === 'complete' && !!document.querySelector('p[data-deck-unpacked][role="alert"]')`, 30000);
    await sleep(400);
    const syntax = await evaluate(`({ logged: window.__logged, notes: window.__notes, busy: document.documentElement.getAttribute('aria-busy') })`);
    check(syntax.notes.length === 1 && /^This presentation could not start\./.test(syntax.notes[0]) && syntax.busy === null && syntax.logged.some(line => /SyntaxError/.test(line)) && !syntax.logged.some(line => /did not finish its start-up/.test(line)),
      'startup 244: a syntax error in the unpacked script was not reported as one ' + JSON.stringify(syntax));
    dropExpected(errors, beforeSyntax, /SyntaxError|broken244/);
    const beforeLate = errors.length;
    // 3b. an error AFTER the first slide is up (a late start-up step): the deck stays, no "cannot start" screen
    await open(page, `performance.mark = () => { throw new TypeError('test: no performance.mark'); };`, startedClean, 15000);
    await sleep(500);
    const late = await evaluate(`({ notes: document.querySelectorAll('p[data-deck-unpacked]').length, active: !!document.querySelector('#stage > section.scene.is-active'), ready: document.documentElement.hasAttribute('data-ready'), busy: document.documentElement.getAttribute('aria-busy') })`);
    check(late.notes === 0 && late.active && late.ready && late.busy === null, 'startup 237: an error after the first slide was up hid the deck ' + JSON.stringify(late));
    dropExpected(errors, beforeLate, /test: no performance.mark/);
    // 4. a slide that holds the save markers' own words, narration in two languages: Save as and reopen; a copy without notes and one for review
    const tagged = html.replace('data-name="title" data-title="Welcome"', 'data-name="title" data-narration-tts="SECRET-TTS-en" data-narration-tts-nl="SECRET-TTS-nl" data-transcript="SECRET-TRANSCRIPT" data-title="Welcome"')
      .replace(/(<section class="scene hero-art hero-turn" data-name="title"[^>]*>)/, '$1<p class="marker-words">@@deck-part-0@@ @@deck-part-4@@ @@deck-part&amp;x-1@@</p>');
    check(tagged !== html && tagged.includes('marker-words'), 'startup 237: the test could not mark the title slide');
    const taggedFile = join(folder, 'startup-tagged.html');
    writeFileSync(taggedFile, tagged);
    if (!await startEditor(1366, 768, false, taggedFile)) { problems.push('startup 237: the editor did not open'); return; }
    await evaluate(`window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
      const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download, blob: window.__blobs[this.href] }); else ac.call(this); }; 1`);
    const fileCommand = async words => { await evaluate(`document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500); await call('Input.insertText', { text: words }); await sleep(600); await press('Enter'); await sleep(600); };   // (Ctrl+K, the command's words, Enter)
    const shareThen = async selector => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500); await call('Input.insertText', { text: 'share and export' }); await sleep(600); await press('Enter'); await sleep(900); await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); document.querySelector(${JSON.stringify(selector)}).click(); 1`); await sleep(800); };   // (round 287: the copies are cards of Share and export, no rows of Ctrl+K: this opens the window and presses the card's button)
    const nextFile = async (run, label) => { const before = await evaluate(`window.__files.length`); await run(); if (!await waitFor(`window.__files.length > ${before}`, 20000)) { problems.push('startup 237: ' + label + ' wrote no file'); return null; } await sleep(300); return evaluate(`window.__files[window.__files.length - 1].blob.text()`); };
    const savedAs = await nextFile(() => evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'S', code: 'KeyS', ctrlKey: true, shiftKey: true, bubbles: true })); 1`), 'Save as');
    const slidesOnly = await nextFile(async () => { await shareThen('.share-card[data-card=audience] [data-more]'); await waitFor(`!!document.querySelector('.scope-save:not([disabled])')`, 8000); await evaluate(`document.querySelector('.scope-save').click(); 1`); }, 'a copy with the slides only');
    const review = await nextFile(() => shareThen('.share-card[data-card=feedback] [data-go]'), 'a copy for review');
    if (savedAs) {
      check(/<p class="marker-words">@@deck-part-0@@ @@deck-part-4@@ @@deck-part&amp;x-1@@<\/p>/.test(savedAs) && !/@@deck-part&[a-z0-9]+-\d+@@/.test(savedAs.replace('@@deck-part&amp;x-1@@', '')) && savedAs.length > html.length * 0.9,
        'startup 237: Save as did not keep the slide\'s marker words, or left a marker in the file (' + savedAs.length + ' of ' + html.length + ')');
      const savedFile = join(folder, 'startup-saved.html');
      writeFileSync(savedFile, savedAs);
      await open(savedFile, '1', startedClean + ` || !!document.querySelector('p[data-deck-unpacked]')`, 20000);
      const back = await evaluate(`({ note: !!document.querySelector('p[data-deck-unpacked]'), words: (document.querySelector('.marker-words') || {}).textContent })`);
      check(!back.note && back.words === '@@deck-part-0@@ @@deck-part-4@@ @@deck-part&x-1@@', 'startup 237: the file saved with marker words did not reopen with them ' + JSON.stringify(back));
    }
    for (const [label, text] of [['slides only', slidesOnly], ['review', review]]) {
      if (text) check(!/SECRET-(TTS|TRANSCRIPT)|data-narration-tts|data-transcript=/.test(text), 'startup 237: the copy (' + label + ') still holds narration words: ' + (text.match(/.{40}SECRET-[A-Z-]+.{10}/) || [''])[0]);
    }
    // 5. File › Make this file smaller… says the file's size and its parts; with nothing to make smaller no button that cannot be pressed, and one way out
    // (two files made for it, so both outcomes are always checked: no files at all -> nothing to make smaller; one big file no slide uses -> Make smaller is offered)
    const assetsAt = html.indexOf('id="deckAssets">') + 'id="deckAssets">'.length, assetsEnd = html.indexOf('</script>', assetsAt);
    const bare = join(folder, 'shrink-nothing.html'), unusedFile = join(folder, 'shrink-unused.html');
    writeFileSync(bare, html.slice(0, assetsAt) + '\n{}\n' + html.slice(assetsEnd));
    writeFileSync(unusedFile, html.slice(0, assetsAt) + '\n{"img/old-unused.png": "data:image/png;base64,' + 'A'.repeat(40000) + '"}\n' + html.slice(assetsEnd));
    for (const [file, nothing] of [[bare, true], [unusedFile, false]]) {
      if (!await startEditor(1366, 768, false, file)) { problems.push('startup 237: the editor did not open on ' + (nothing ? 'the file without pictures' : 'the file with an unused picture')); return; }
      await fileCommand('Make this file smaller');
      await waitFor(`!!document.querySelector('.shrink-file-parts') && !/…/.test(document.querySelector('.shrink-file-parts').textContent) && !/Working/.test((document.querySelector('.media-shrink-total') || {}).textContent || '')`, 20000);
      const shrink = await evaluate(`(d => ({ parts: d.querySelector('.shrink-file-parts').textContent, lines: getComputedStyle(d.querySelector('.shrink-file-parts')).whiteSpace, total: (d.querySelector('.media-shrink-total') || {}).textContent || '', pictures: d.querySelectorAll('.shrink-file-section li[data-kind="picture"]').length,
        apply: (b => !!b && !!b.getClientRects().length)(d.querySelector('.shrink-file-apply')), closes: [...d.querySelectorAll('[data-action="close-dialog"], .editor-dialog-x')].filter(b => b.getClientRects().length).map(b => b.textContent.trim() || b.getAttribute('aria-label')) }))(document.querySelector('.editor-dialog'))`);
      check(/^File size when saved: [\d.,]+ MB\nFonts [\d.,]+ (MB|KB|kB)\n[\s\S]*\nInterface texts [\s\S]*\nSlides and the rest /.test(shrink.parts), 'startup 237: Make this file smaller does not say the file size and its parts: ' + shrink.parts);
      check(shrink.lines === 'pre-line', 'startup 237: the file size and its parts are not one a line (white-space ' + shrink.lines + ')');
      if (nothing) check(/Nothing gets smaller/.test(shrink.total) || !shrink.total, 'startup 237: a file without pictures did not say nothing gets smaller ' + JSON.stringify(shrink));
      if (nothing) check(!shrink.apply && shrink.closes.length === 1, 'startup 237: with nothing to make smaller the window still shows Make smaller or two ways out ' + JSON.stringify(shrink));
      else check(shrink.apply && shrink.closes.length === 2, 'startup 237: Make this file smaller lost its button or its × ' + JSON.stringify(shrink));
      const sizes = (shrink.parts.match(/[\d.,]+ (?:MB|KB|kB)/g) || []).length;
      check(sizes >= 6, 'startup 237: the parts line does not name the file and its parts ' + shrink.parts);
      await press('Escape'); await sleep(400);
    }
}
