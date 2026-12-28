//@ Section 13: downloadFile, the export formats (time plan, run report, theme) and the importers.
//@ uses: CONFIG, deck, fileStem, COLOR_SETTINGS, THEME_STYLE_TOKENS, scenes, mainSlideCount, DEFAULT_TITLE, titleOf, hasOwn, askToConfirm, showToast, ui, presenterTimer, timePlan, paceTracker, updatePresenterView, isHexColor, isStyleValue, cleanThemeName, themeLibrary, colorSettings, settingsPanel, importTexts (from 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 10-timer, 10-presenter-bridges, 13-themes, 13-settings-panel, 14-texts)
//@ where: shared
  /* ---- Files: download and pick ---- */

  /** Lets the browser download `content` (text or bytes) as a file. */
  function downloadFile(fileName, content, mimeType) {
    const blob = new Blob([content], { type: mimeType }), url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    document.dispatchEvent(new CustomEvent('deck-file-made', { detail: { size: blob.size, download: true } }));   // (handed to the browser's downloads: the editor's Share and export notes what was made, and how big)
    setTimeout(() => URL.revokeObjectURL(url), 60000);   // (a slow confirmation, iPhone: the address still works)
    return blob.size;
  }

  /** The start of a saved file's name without the editor: this file's own name ("Talk-Q4.html" -> "Talk-Q4"; a preview tab: the stem it was given), '' for a default name or none. */
  function pageFileStem() {
    if (deck.getAttribute('data-preview-copy')) return deck.getAttribute('data-preview-copy');
    let own = addressFileName();
    own = /\.html?$/i.test(own) ? own.replace(/\.html?$/i, '') : '';
    return own && !/^(new-)?presentation(\s*\(\d+\))?$/i.test(own) ? fileStem(own, 60) : '';
  }

  /** "Talk-Q4-time-plan-2026-11-19-1432.json" (this file's name first; "presentation" for a default name); `stem`: another start (an export from the editor: exportStem). */
  function exportFileName(kind, extension, stem = pageFileStem() || CONFIG.exportFilePrefix) {
    const now = new Date();
    return stem + '-' + kind + '-' + formatDay(now) + '-' + formatClockTime(now).replace(':', '') + '.' + extension;
  }

  /** Lets the browser download `data` as a formatted JSON file named after `kind`. */
  function downloadJson(kind, data) {
    downloadFile(exportFileName(kind, 'json'), JSON.stringify(data, null, 2), 'application/json');
  }

  /** "1 min 06 s": readable, and Excel keeps it as text (it would read "1:06" as 1 hour 6 minutes). */
  function formatForSpreadsheet(seconds) {
    const sign = seconds < 0 ? '-' : '';
    const rounded = Math.abs(Math.round(seconds));
    return sign + Math.floor(rounded / 60) + ' min ' + String(rounded % 60).padStart(2, '0') + ' s';
  }

  /* ---- Export formats ----
     Every exported JSON file has a "type", so Import knows what it is. */

  /** The slides a time plan or report lists: the talk version's in its order, else every slide before the backup slides. */
  function planRows() { return talkRoutes.sequence || scenes.slice(0, mainSlideCount).map((scene, index) => index); }

  /** { type: 'presentation-time-plan', slides: [{ name, title, seconds }] } */
  function buildTimePlanExport() {
    return {
      type: 'presentation-time-plan',
      version: 1,
      presentation: DEFAULT_TITLE,
      exportedAt: new Date().toISOString(),
      totalSeconds: timePlan.totalMs() / 1000,
      slides: planRows().map(index => ({ name: scenes[index].dataset.name, title: titleOf(scenes[index]), seconds: timePlan.seconds[index] })),   // backup slides are not in the plan
    };
  }

  /** Planned against realized time per slide, from the presenter view timer.
      The slide on screen is still running, so it is marked "in progress". */
  function buildRunReport() {
    const marginSeconds = CONFIG.pace.slideMarginMs / 1000;
    const slides = planRows().map((index, at) => {   // backup slides are not in the report
      const scene = scenes[index];
      const plannedSeconds = timePlan.seconds[index];
      const actualSeconds = presenterTimer.initialized ? Math.round(paceTracker.spentOn(index) / 1000) : 0;
      let status = 'on time';
      if (actualSeconds === 0) status = 'not timed';
      else if (index === state.currentIndex) status = 'in progress';
      else if (actualSeconds > plannedSeconds + marginSeconds) status = 'longer';
      else if (actualSeconds < plannedSeconds - marginSeconds) status = 'shorter';
      return {
        number: at + 1, name: scene.dataset.name, title: titleOf(scene),
        plannedSeconds, actualSeconds, differenceSeconds: actualSeconds - plannedSeconds, status,
      };
    });
    const timed = slides.filter(slide => slide.actualSeconds > 0);
    const sum = (list, field) => list.reduce((total, slide) => total + slide[field], 0);
    return {
      type: 'presentation-run-report',
      version: 1,
      presentation: DEFAULT_TITLE,
      exportedAt: new Date().toISOString(),
      totals: {
        plannedSeconds: sum(slides, 'plannedSeconds'),
        actualSeconds: sum(slides, 'actualSeconds'),
        plannedSecondsOfTimedSlides: sum(timed, 'plannedSeconds'),   // compare like with like
        timedSlides: timed.length,
      },
      slides,
    };
  }

  /** The run report as a table for Excel: tab-separated UTF-16 with a byte-order mark, which every
      Excel language opens correctly (accents included). The (s) columns are numbers you can sum. */
  function runReportToSpreadsheet(report) {
    const cell = text => String(text).replace(/[\t\r\n]+/g, ' ');
    const rows = [['Slide', 'Title', 'Planned (s)', 'Actual (s)', 'Difference (s)', 'Planned', 'Actual', 'Difference', 'Status']];
    report.slides.forEach(slide => {
      const timed = slide.actualSeconds > 0;
      const title = /^["']*[=+\-@]/.test(slide.title) && !/^[+\-]\s*\d[\d.,\s]*%?$/.test(slide.title) ? "'" + slide.title : slide.title;   // (never a formula in Excel)
      rows.push([slide.number, title, slide.plannedSeconds, slide.actualSeconds, timed ? slide.differenceSeconds : '',
        formatForSpreadsheet(slide.plannedSeconds), formatForSpreadsheet(slide.actualSeconds), timed ? formatForSpreadsheet(slide.differenceSeconds) : '', slide.status]);
    });
    const totals = report.totals;
    const difference = totals.actualSeconds - totals.plannedSecondsOfTimedSlides;
    rows.push(['', 'Total (timed slides)', totals.plannedSecondsOfTimedSlides, totals.actualSeconds, difference,
      formatForSpreadsheet(totals.plannedSecondsOfTimedSlides), formatForSpreadsheet(totals.actualSeconds), formatForSpreadsheet(difference), totals.timedSlides + ' slides']);
    const text = rows.map(row => row.map(cell).join('\t')).join('\r\n') + '\r\n';
    const bytes = new Uint16Array(text.length + 1);   // UTF-16 little-endian, starting with the byte-order mark
    bytes[0] = 0xFEFF;
    for (let i = 0; i < text.length; i++) bytes[i + 1] = text.charCodeAt(i);
    return bytes;
  }

  /** { type: 'presentation-theme', name, colors } with the colours on screen now. */
  function buildThemeExport() {
    const name = colorSettings.hasOverrides() || !colorSettings.activeThemeName() ? 'Custom' : colorSettings.activeThemeName();
    return { type: 'presentation-theme', version: 1, name, colors: colorSettings.currentWithLook() };
  }

  /* ---- Using realized times as the plan ---- */

  /** Realized seconds per slide name that are worth keeping: finished slides of at least
      CONFIG.pace.minimumRealizedSeconds (the slide on screen is still running, so it is skipped). */
  function realizedSecondsByName(report) {
    const secondsByName = {};
    report.slides.forEach(slide => {
      if (slide.status === 'in progress' || slide.status === 'not timed') return;
      if (slide.actualSeconds >= CONFIG.pace.minimumRealizedSeconds) secondsByName[slide.name] = slide.actualSeconds;
    });
    return secondsByName;
  }

  /** Sets the plan from { slide name -> seconds } (in the editor ONE undo step); returns how many slides matched. */
  function applyPlanSeconds(secondsByName, toVersion) {
    const plan = {};
    scenes.forEach(scene => {
      const written = secondsByName[scene.dataset.name], seconds = typeof written === 'number' || (typeof written === 'string' && written.trim()) ? Number(written) : NaN;   // (null or an empty text is no time, not 0)
      if (hasOwn(secondsByName, scene.dataset.name) && Number.isFinite(seconds) && seconds >= 0 && seconds < CONFIG.pace.maxPlanSeconds) plan[scene.dataset.name] = Math.round(seconds);
    });
    const matched = Object.keys(plan).length;
    if (matched) timePlan.setMany(plan, undefined, toVersion);
    return matched;
  }

  /* ---- Import: one button, the file's "type" decides what happens ---- */

  /** The usable slide entries of an imported file; an error when it has none. */
  function slidesOf(data) {
    if (!Array.isArray(data.slides)) throw new Error('the file has no list of slides');
    return data.slides.filter(slide => slide && typeof slide === 'object' && typeof slide.name === 'string');
  }

  /** Import of a time-plan file: its seconds become the plan; returns what the toast says. */
  function importTimePlan(data) {
    const secondsByName = {};
    slidesOf(data).forEach(slide => { secondsByName[slide.name] = slide.seconds; });
    return ui('import.timePlan', { count: applyPlanSeconds(secondsByName) });
  }

  /** A realized-times file: its real times become the plan (short or untimed slides keep their time). */
  function importRunReport(data) {
    const report = { slides: slidesOf(data).map(slide => Object.assign({}, slide, { actualSeconds: Number(slide.actualSeconds) || 0 })) };
    return ui('import.runReport', { count: applyPlanSeconds(realizedSecondsByName(report)) });
  }

  /** Saves the theme of an imported file in this browser and uses it; returns what the toast says. */
  function importTheme(data) {
    if (!data.colors || typeof data.colors !== 'object' || Array.isArray(data.colors)) throw new Error('the file has no colours');
    if (colorSettings.hasOverrides() && !askToConfirm(ui('confirm.importThemeLosesColours'))) return ui('import.cancelled');
    const colors = {};
    let missing = 0;
    COLOR_SETTINGS.forEach(({ token }) => {
      const value = data.colors[token];
      if (isHexColor(value)) colors[token] = value.toLowerCase();
      else { colors[token] = colorSettings.cssDefaults[token]; missing++; }
    });
    THEME_STYLE_TOKENS.forEach(token => { if (isStyleValue(token, data.colors[token])) colors[token] = data.colors[token]; });   // (its fonts and shapes)
    let name = cleanThemeName(data.name, ui('theme.importedName'));
    if (themeLibrary.isBuiltIn(name)) name += ' ' + ui('theme.importedSuffix');
    const replaced = themeLibrary.isInBrowser(name);
    themeLibrary.save(name, colors);
    colorSettings.useTheme(name);
    return ui('import.theme', { name }) + (replaced ? ' ' + ui('import.themeReplaced') : '') +
      (missing ? ', ' + ui('import.themeMissingColours', { count: missing }) : '');
  }

  const IMPORTERS = { 'presentation-time-plan': importTimePlan, 'presentation-run-report': importRunReport, 'presentation-theme': importTheme, 'presentation-texts': importTexts };

  /** Reads a picked JSON file, hands it to the importer of its "type" and says what happened. */
  async function importFile(file) {
    try {
      const data = JSON.parse(await file.text());
      const type = data && typeof data === 'object' ? data.type : null;
      if (!hasOwn(IMPORTERS, type)) {
        showToast(ui('toast.importNotRecognized', { file: file.name }));
        return;
      }
      showToast(ui('toast.imported', { what: IMPORTERS[type](data) }));
    } catch (error) {
      console.warn('Import failed: ' + file.name, error);   // (the browser's own words, such as a JSON parse error, stay out of the message)
      showToast(ui('toast.importFailed', { file: file.name }));
    }
    settingsPanel.render();
    updatePresenterView();
  }

