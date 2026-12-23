// theme_check.mjs: switches a presentation through every theme and runs the editor's own "Check my slides" in each:
// which texts are hard to read (contrast) and which do not fit, per theme. It uses the same measurements as the editor
// (it clicks the theme tiles and the Check button of the open editor), so a finding here is a finding there.
//
//   node theme_check.mjs <file.html> [--templates] [--theme "Light,Dark"] [--width 1600 --height 900]
//   --templates: the slide layouts of + Slide are checked too (they are added as slides to a temporary copy of the file;
//                the file itself is never changed)
//   --theme a,b: only these themes (names as the theme gallery shows them)
//
// Node 22+ (built-in WebSocket), Chrome or Edge installed (CHROME_PATH to choose). Nothing else, no npm packages.
// Prints, per theme, the rows of the check that are a contrast or fit problem (a row is one slide and one kind of problem,
// with its count); exit code 1 when there are problems or script errors. The browser gets its own throw-away profile and
// is closed at the end, also when this script is force-stopped (a watchdog process closes it) or runs longer than 15 minutes.
// The browser (throw-away profile, Windows password-check answer, watchdog, sweep of old browsers, 30 s call limit) is
// browser.mjs, shared by render_check, theme_check and cue_parity: read its top comment before changing how a browser starts.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launch, sleep, parseOptions, openDeck } from './browser.mjs';

const args = process.argv.slice(2);
const { flag, withTemplates, width, height } = parseOptions(args, { slides: false });
const onlyThemes = flag('--theme', null);
const onlyThemeNames = onlyThemes ? new Set(onlyThemes.split(',').map(name => name.trim())) : null;
const [file] = args;
if (!file) { console.log('node theme_check.mjs <file.html> [--templates] [--theme "Light,Dark"] [--width W --height H]'); process.exit(2); }
const page = resolve(file);

const { profile, call, evaluate, waitFor, key, errors, close } = await launch({ width, height });

/** The file with its slide layouts added as slides before END OF THE SLIDES (the editor then checks them like any slide). */
function copyWithLayouts() {
  const html = readFileSync(page, 'utf8');
  const block = /<template id="slideTemplates">([\s\S]*?)<\/template>/.exec(html);
  const end = /^[ \t]*<!--[^\n]*END OF THE SLIDES[^\n]*-->/m.exec(html);
  if (!block || !end) return null;
  const folder = join(profile, 'copy');   // (inside the throw-away profile: removed with it, also by the watchdog)
  mkdirSync(folder, { recursive: true });
  const copy = join(folder, 'Presentation.html');
  writeFileSync(copy, html.slice(0, end.index) + block[1] + '\n' + html.slice(end.index));
  return copy;
}

// The editor's check, read from its screen: one row per slide and kind of problem.
const READ_ROWS = `[...document.querySelectorAll('.editor-check-item')].filter(row => /is-(contrast|fit)/.test(row.className)).map(row => {
  const title = (row.querySelector('p > b') || {}).textContent || '', text = row.querySelector('p').textContent.slice(title.length).trim();
  return { kind: /is-contrast/.test(row.className) ? 'contrast' : 'fit', slide: title.trim(), text, count: Number((/^(\\d+)\\s/.exec(text) || [])[1]) || 1 };
})`;

// The check is finished when its summary line is there (also with zero problems); while it measures a big deck only a progress note is.
const CHECK_DONE = `!!document.querySelector('.editor-check-summary') && !document.querySelector('[data-check-progress]')`;
const CHECK_MS = 120000;

const report = { file: page, size: { width, height }, withTemplates, themes: [], errors: [], problems: 0, unchecked: [] };
try {
  let target = page;
  if (withTemplates) {
    target = copyWithLayouts();
    if (!target) { console.log('--templates: no slide layouts were found (no readable SLIDE TEMPLATES block), so the layouts are not checked.'); process.exitCode = 2; target = page; }
  }
  if (!await openDeck({ call, waitFor }, target, { ms: 15000 })) { console.error('The presentation did not start (no active slide after 15 s).'); process.exitCode = 2; }
  else {
    // (fresh browser storage: no remembered theme or draft; the guided tour is marked as seen so it does not cover the editor)
    await evaluate(`localStorage.setItem('presentation-editor.toured', '1'); true`);
    // every font of the file loaded first: the first measurement after a theme change would else use a stand-in font
    await evaluate(`Promise.all(Array.from(document.fonts, face => face.load().catch(() => null))).then(() => document.fonts.ready).then(() => true)`);
    await key('e', 'KeyE', 69);
    const opened = await waitFor(`!!document.querySelector('.editor:not([hidden]) .editor-stage .scene') && !!document.querySelector('.editor-tabs [data-tab="deck"]')`, 10000);
    if (!opened) { console.error('The editor (E) did not open: a file saved without the editor cannot be checked.'); process.exitCode = 2; }
    else {
      await evaluate(`document.querySelector('.editor-tabs [data-tab="deck"]').click(); true`);   // (the All slides tab: the theme gallery and Check my slides)
      await sleep(400);
      // the slide list is drawn after the editor opens: wait for it (a 0 count is no check at all)
      await waitFor(`document.querySelectorAll('.editor-slide-list > li').length > 0`, 10000);
      const slideCount = await evaluate(`document.querySelectorAll('.editor-slide-list > li').length`);
      if (!slideCount) { console.error('The editor shows no slides: nothing was checked.'); process.exitCode = 2; }
      // the themes: an older file's theme pane (its button opens it; it closes after a pick), else the tiles of the Theme and colours sheet (opened once to read
      // their names; a pick is then a hidden pick-theme button, the editor's own one undo step per theme)
      const paneButton = await evaluate(`!!document.querySelector('[data-action="bar-theme"]')`);
      const openThemes = paneButton ? `document.querySelector('[data-action="pick-theme"]') || document.querySelector('[data-action="bar-theme"]').click(); true` : `true`;
      if (!paneButton) {
        await evaluate(`document.querySelector('.editor-panel-body [data-action="theme-settings"]').click(); true`);
        await waitFor(`document.querySelectorAll('#themePane .gallery-tile').length > 0`, 10000);
      }
      await evaluate(openThemes);
      const names = (await evaluate(paneButton ? `[...document.querySelectorAll('[data-action="pick-theme"]')].map(tile => tile.dataset.name)` : `[...document.querySelectorAll('#themePane .gallery-tile')].map(tile => tile.dataset.name)`)) || [];
      if (!paneButton) { await evaluate(`document.getElementById('btnCloseSettings').click(); true`); await sleep(400); }
      if (!names.length) { console.error('The theme gallery has no themes.'); process.exitCode = 2; }
      const unknown = Array.from(onlyThemeNames || []).filter(name => !names.includes(name));
      if (names.length && unknown.length) { console.error('No theme ' + unknown.map(name => '"' + name + '"').join(', ') + '. Themes: ' + names.join(', ')); process.exitCode = 2; }
      console.log(`${slideCount} slides${withTemplates && target !== page ? ' (with the layouts)' : ''}, ${names.length} themes.`);
      for (const name of slideCount ? names : []) {
        if (onlyThemeNames && !onlyThemeNames.has(name)) continue;
        const before = errors.length;
        await evaluate(openThemes);
        await evaluate(paneButton ? `document.querySelector('[data-action="pick-theme"][data-name="' + CSS.escape(${JSON.stringify(name)}) + '"]').click(); true`
          : `(() => { const b = document.createElement('button'); b.dataset.action = 'pick-theme'; b.dataset.name = ${JSON.stringify(name)}; b.hidden = true; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); return true; })()`);
        await sleep(400);
        await waitFor(`!!document.querySelector('[data-action="check-deck"]')`, 15000);   // (the theme change glides: the panel is drawn again after it)
        // (an old summary is taken away first, so only the one of this run counts)
        await evaluate(`document.querySelectorAll('.editor-check-summary').forEach(line => line.remove()); document.querySelector('[data-action="check-deck"]').click(); true`);
        const rows = await waitFor(CHECK_DONE, CHECK_MS) ? await evaluate(READ_ROWS).catch(() => null) : null;
        if (!rows) {
          console.error(`${name}: NOT CHECKED: Check my slides did not finish within ${CHECK_MS / 1000} s, or its result could not be read.`);
          report.unchecked.push(name);
          process.exitCode = 2;
          continue;
        }
        const problems = rows.reduce((sum, row) => sum + row.count, 0);
        report.themes.push({ theme: name, problems, rows, errors: errors.slice(before) });
        report.problems += problems;
        console.log(`${name}: ${problems ? problems + (problems === 1 ? ' problem' : ' problems') : 'no problems'}`);
        rows.forEach(row => console.log(`   ${row.slide ? row.slide + ': ' : ''}${row.text}`));
      }
    }
  }
  report.errors = errors;
} finally {
  await close();
}
console.log(`${report.themes.length} themes checked, ${report.problems} problems, ${report.errors.length} script errors.`);
if (report.unchecked.length) console.log(`${report.unchecked.length} themes NOT checked: ${report.unchecked.join(', ')}. This is not a pass.`);
report.errors.forEach(error => console.log('  - script error: ' + error));
process.exit(process.exitCode || (report.problems || report.errors.length ? 1 : 0));
