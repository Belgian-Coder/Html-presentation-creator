//@ Section 13: the settings panel (SETTINGS_GROUPS, SETTINGS_ICONS, settingsPanel).
//@ uses: printOnWhite, byId, CONFIG, storage, ui, showToast, timePlan, rehearsals, themeLibrary, colorSettings, paletteFrom, downloadFile, downloadJson, exportFileName, buildRunReport, importFile, buildPresentationCopy, projectorCheck, colorPicker, textEditor, boothMode, narratedPlay, liveCaptions, captionControls, formatMinutesSeconds, fileSlug (from 02-state, 01-config, 03-helpers, 04-texts, 03c-interface, 10-timer, 10-rehearsals, 13-themes, 13-files-import, 13-copy-policy, 13-projector-check, 13-colour-picker, 14-texts, 16-booth-captions, 16-live-captions, 16-caption-translation)
//@ where: shared
  /* ---- The settings panel ---- */
  /** The groups of cards of the panel, in the order of the tasks: the id (data-group of a card), its icon (UI_ICONS) and the text of its button in the list on the left.
      Rare cards of a group sit in its closed More fold (details.settings-more in the markup). */
  const SETTINGS_GROUPS = [['look', 'palette', 'settings.navLook'], ['time', 'clock', 'settings.navTime'], ['devices', 'check', 'settings.navDevices'], ['present', 'present', 'settings.navPresent'],
    ['files', 'file', 'settings.navFiles'], ['access', 'eye', 'settings.navAccess']];
  /** The picture of each card's heading, by the heading's interface text key. */
  const SETTINGS_ICONS = { 'settings.themeHeading': 'palette', 'route.heading': 'deck', 'settings.timesHeading': 'clock', 'rehearse.heading': 'timer', 'settings.spotlightHeading': 'pointer',
    'settings.boothHeading': 'play', 'narrated.heading': 'volume', 'settings.clickerHeading': 'keyboard', 'remote.heading': 'phone', 'readview.settingsHeading': 'book', 'lang.heading': 'globe', 'settings.calmHeading': 'pause',
    'settings.captionsHeading': 'text', 'settings.speechHeading': 'mic', 'connect.title': 'panel', 'settings.projectorHeading': 'eye', 'tech.heading': 'check', 'settings.exportHeading': 'download', 'settings.textsHeading': 'edit', 'settings.printHeading': 'printer', 'settings.fileHeading': 'file', 'settings.layoutsHeading': 'deck' };
  const settingsPanel = {
    element: byId('settingsPanel'),
    colorRows: [],        // { token, chip, hex, badge, against, min }
    stopThemePreview: null,   // ends the preview of the theme, palette or font under the pointer (watchGalleryPreview)
    paletteBase: null,    // the accent the palette suggestions start from (null: the accent on screen)
    paletteDark: null,    // true or false: the suggestions are for a dark or a light page (null: as the page is now)
    estimateInputs: [],   // one per slide
    realizedLabels: [],   // "took 1:06" next to each time field
    estimateTitles: [],   // the slide title next to each time field

    isOpen() { return !this.element.hidden; },
    open() { authorWindow.open(this, () => this.show()); },
    /** Shows the panel (open: in English when the editor opened it). */
    show() {
      if (this.element.hidden) { this.returnFocus = focusReturn.take(this.element); this.afterClose = modalWindow.claim(); }   // (where the keyboard goes back to; afterClose: the Connect window that sent us here)
      if (this.element.hidden && editorIsOpen()) editor.openThemeStep();   // (one undo step for the colours and theme changed here)
      this.render();
      byId('themeFold').open = colorSettings.hasOverrides();   // (the colours and fonts stay folded until someone changed a colour)
      if (byId('settingsSearch').value) this.search('');
      this.element.hidden = false;
      byId('settingsSections').scrollTop = 0;
      this.renderNav();   // (after the panel is shown: the cards have a place)
      const close = byId('btnCloseSettings');
      close.classList.add('is-first-focus');   // (the focus the panel opens with: a quiet ring until the keyboard moves on)
      close.addEventListener('blur', () => close.classList.remove('is-first-focus'), { once: true });
      close.focus();
    },
    /** Closes the panel; the keyboard goes back to the control that opened it (`toSlides`: to the slides, as a clicker
        key closed it and goes on to the slides). */
    close(toSlides) {
      if (this.element.hidden) return;
      this.element.hidden = true;
      authorWindow.close(this);
      this.stopThemePreview();
      if (editorIsOpen()) editor.closeThemeStep();
      clicker.cancel();   // (set-up or test of a clicker stops with the panel: no key press is held back from the talk)
      const target = toSlides ? null : this.returnFocus, after = toSlides ? null : this.afterClose;
      this.returnFocus = this.afterClose = null;
      if (after) after();
      else focusReturn.restore(target);
    },

    /** Closes the panel for a window of its own (`run` opens it); when that window closes, the panel opens again at button `id` (like Connect, round 169). */
    openBesides(run, id) {
      const back = this.returnFocus, after = this.afterClose;
      this.close(true);
      modalWindow.thenReturn(() => {
        this.open();
        this.returnFocus = back;   // (Close still goes back to what opened Settings)
        this.afterClose = after;
        byId(id).focus();
      });
      run();
    },
    /** Creates the pickers, the time fields and the button actions once. */
    build() {
      this.buildNav();
      this.buildHeads();
      const card = this.element.querySelector('.settings-card');   // (a phone: Settings is a sheet from the bottom; the handle and the title pull it down, so does a tap beside it)
      [card.querySelector('.sheet-handle'), card.querySelector('.settings-header')].forEach(handle => pullSheet(handle, card, (dy, far) => { if (far && dy > 0) this.close(); }, () => phoneWidth.matches));
      this.buildThemePane();
      this.buildColorPickers();
      colorPicker.build();
      this.buildEstimateFields();
      byId('routeSelect').addEventListener('change', event => talkRoutes.choose(event.target.value));   // the talk version presented (section 10)
      this.wirePresenting();
      this.wireTheme();
      this.wireTimePlan();
      this.wireFiles();
      clicker.setUp();   // Set up a clicker (round 17B)
      byId('btnProjectorCheck').addEventListener('click', () => { this.close(); projectorCheck.open(); });   // (a preview: nothing saved)
      if (hasPresenterView()) byId('btnTechCheck').addEventListener('click', () => this.openBesides(openTechCheck, 'btnTechCheck'));   // the Tech check (round 27B)
      if (hasPresenterView()) byId('btnConnect').addEventListener('click', () => { this.close(); openConnect('settings'); });   // (closing it comes back here)   // the Connect window (section 12e)
      if (hasPresenterView()) byId('btnScreens').addEventListener('click', () => { this.close(); openScreens(); });   // the screens and the window for screen sharing
      byId('btnCloseSettings').addEventListener('click', () => this.close());
      byId('settingsSearch').addEventListener('input', event => this.search(event.target.value));
      this.onClick('btnResetBrowser', () => this.resetBrowser());
      byId('btnEditorFonts').addEventListener('click', () => { this.close(true); editor.showDeckFonts(); });   // (in the editor the fonts are the file's: All slides › Fonts)
      // a click outside the card closes the panel (only when the press also started outside it,
      // so selecting text in a field and releasing outside does not close it)
      let pressStartedOutside = false;
      this.element.addEventListener('pointerdown', event => { pressStartedOutside = event.target === this.element; });
      this.element.addEventListener('click', event => {
        if (pressStartedOutside && event.target === this.element) this.close();
      });
    },

    /** Runs `action` when the button `id` is pressed, then draws the panel and the presenter view again. */
    onClick(id, action) {
      byId(id).addEventListener('click', () => { action(); this.render(); updatePresenterView(); });
    },

    /** Wires the presenting cards: spotlight, booth mode, narrated play, slide language, live captions and calm motion. */
    wirePresenting() {
      const onClick = (id, action) => this.onClick(id, action);
      // spotlight: size (% of the slide height), darkness (%) and "show while the mouse moves"
      const onSpotlightChange = (id, eventName, read) => byId(id).addEventListener(eventName, event => {
        spotlightSettings.save(read(event.target));
        pointerTools.applySpotlightSettings();
        this.renderSpotlight();
      });
      onSpotlightChange('spotlightSize', 'input', input => ({ sizePercent: Number(input.value) }));
      onSpotlightChange('spotlightDim', 'input', input => ({ dimPercent: Number(input.value) }));
      onSpotlightChange('spotlightFollow', 'change', input => ({ followEnabled: input.checked }));
      onClick('btnResetSpotlight', () => { spotlightSettings.reset(); pointerTools.applySpotlightSettings(); });

      // booth mode and live captions
      byId('boothSeconds').addEventListener('change', event => {
        const seconds = clamp(parseInt(event.target.value, 10) || CONFIG.booth.slideSeconds, CONFIG.booth.minSeconds, CONFIG.booth.maxSeconds);
        boothMode.saveSeconds(seconds);
        event.target.value = seconds;
      });
      byId('btnStartBooth').addEventListener('click', () => boothMode.start());
      byId('btnStartNarrated').addEventListener('click', () => narratedPlay.toggle());   // (round 24B)
      byId('slideLanguage').addEventListener('change', event => deckLanguages.choose(event.target.value));   // the language of the slides (section 4b; round 25A)
      const languageSelect = byId('captionsLanguage');
      CONFIG.captions.languages.forEach(({ code, label }) => languageSelect.append(new Option(label, code)));
      languageSelect.addEventListener('change', () => liveCaptions.saveLanguage(languageSelect.value));
      byId('captionsOn').addEventListener('change', event => { if (event.target.checked) liveCaptions.start(); else liveCaptions.stop(); });
      byId('captionsPause').addEventListener('input', event => { liveCaptions.save({ pauseMs: Number(event.target.value) * 1000 }); this.renderBoothAndCaptions(); });
      captionControls.wireSettings();   // offline state, download, translated languages (16-caption-translation)
      byId('calmMotion').addEventListener('change', event => calmMotion.set(event.target.checked));   // (round 26B)
      byId('letterKeys').addEventListener('change', event => letterKeys.set(event.target.checked));   // (round 169)
    },

    /** Wires the theme buttons: delete, save under a name, reset the colours (the tiles: buildThemePane). */
    wireTheme() {
      const onClick = (id, action) => this.onClick(id, action);
      onClick('btnDeleteTheme', () => {
        const name = colorSettings.activeThemeName();
        if (!themeLibrary.isInBrowser(name)) return;
        const colours = themeLibrary.colorsOf(name);
        themeLibrary.remove(name);
        colorSettings.reset();
        showToast(ui('toast.themeDeleted', { name }), undefined, { label: ui('toast.themeUndo'), run: () => { themeLibrary.save(name, colours); colorSettings.useTheme(name); this.render(); updatePresenterView(); } });
        const undo = document.querySelector('.toast button');
        if (undo) undo.focus({ preventScroll: true });   // (Delete is gone now: the keyboard goes on from Undo)
      });
      byId('themeName').addEventListener('keydown', event => { if (event.key === 'Enter') byId('btnSaveTheme').click(); });
      onClick('btnSaveTheme', () => {
        const typed = byId('themeName').value.trim();
        if (!typed) { showToast(ui('toast.themeNameNeeded')); return; }
        const name = cleanThemeName(typed, ui('theme.defaultName'));
        if (themeLibrary.isBuiltIn(name)) { showToast(ui('toast.themeNameBuiltIn', { name })); return; }
        const replaced = themeLibrary.isInBrowser(name);
        themeLibrary.save(name, colorSettings.currentWithLook());
        colorSettings.useTheme(name);
        byId('themeName').value = '';
        showToast(ui(replaced ? 'toast.themeUpdated' : 'toast.themeSaved', { name }));
      });
      onClick('btnResetColors', () => colorSettings.reset());
    },

    /** Wires the Time card: the talk length, reset the plan, and Plan from (this talk's realized times or rehearsals). */
    wireTimePlan() {
      const onClick = (id, action) => this.onClick(id, action);
      byId('talkMinutes').addEventListener('change', event => {
        timePlan.setTalkMinutes(clamp(Math.round(Number(event.target.value)) || 0, 0, 600));
        this.render();
        updatePresenterView();
      });
      onClick('btnResetEstimates', () => timePlan.reset());
      onClick('btnUsePlanFrom', () => {
        const source = byId('planSource').value, seconds = this.planSecondsOf(source), count = Object.keys(seconds).length;
        if (!count) { showToast(source === 'talk' ? ui('toast.noRealizedTimes', { seconds: CONFIG.pace.minimumRealizedSeconds }) : ui('rehearse.noTimes')); return; }
        if (!editorIsOpen() && !askToConfirm(ui('settings.confirmPlanFrom', { count }))) return;   // (in the editor Ctrl+Z takes it back)
        showToast(ui('settings.planUsed', { count: applyPlanSeconds(seconds) }));
      });
    },
    /** The choices of Plan from: this talk's realized times, the average of the kept rehearsals, each rehearsal (newest first). */
    planSources() {
      const runs = rehearsals.saved();
      return [['talk', ui('settings.planFromTalk')]].concat(runs.length > 1 ? [['average', ui('settings.planFromAverage')]] : [],
        runs.slice().reverse().map(run => ['run:' + run.at, ui('settings.planFromRun', { when: rehearsals.whenText(run.at) })]));
    },
    /** The seconds per slide name of a choice of planSources. */
    planSecondsOf(source) {
      if (source === 'talk') return realizedSecondsByName(buildRunReport());
      const runs = rehearsals.saved();
      return rehearsals.averages(source === 'average' ? runs : runs.filter(run => 'run:' + run.at === source));
    },

    /** Wires the file cards: export and import, print, the cue sheet, Save a copy and the layouts button. */
    wireFiles() {
      const onClick = (id, action) => this.onClick(id, action);
      // export and import
      onClick('btnExportPlan', () => downloadJson('time-plan', buildTimePlanExport()));
      onClick('btnExportReportCsv', () => downloadFile(exportFileName('realized-times', 'csv'), runReportToSpreadsheet(buildRunReport()), 'text/csv'));
      onClick('btnExportReportJson', () => downloadJson('realized-times', buildRunReport()));
      if (byId('btnExportTexts')) onClick('btnExportTexts', () => downloadJson('texts', slideTexts.buildExport()));
      if (byId('btnResetTexts')) onClick('btnResetTexts', () => {
        if (!slideTexts.hasChanges() && !Object.keys(interfaceTexts.overrides()).length) return;
        if (!askToConfirm(ui('confirm.resetTexts'))) return;
        textEditor.resetAll();
      });
      onClick('btnExportTheme', () => {
        const theme = buildThemeExport();
        const slug = fileSlug(theme.name) || 'theme';
        downloadJson('theme-' + slug, theme);
      });
      const fileInput = byId('importFile');
      byId('btnImport').addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', () => {
        if (fileInput.files[0]) importFile(fileInput.files[0]);
        fileInput.value = '';   // so the same file can be imported again
      });

      // presentation file
      const printFrom = withNotes => (hasEditor() && editorIsOpen() ? editor.exportPdf(withNotes) : printSlides(withNotes));   // (inside the editor: its own PDF export)
      onClick('btnPrintSlides', () => printFrom(false));
      ['Slides', 'Handout'].forEach(kind => { const box = byId('printWhite' + kind); if (box) box.addEventListener('change', () => printOnWhite.set(kind.toLowerCase(), box.checked)); });   // (Print on white, kept in this browser)
      if (byId('btnPrintHandout')) onClick('btnPrintHandout', () => printFrom(true));
      if (hasPresenterView()) {   // the cue sheet (round 17B): its start time and picture column are kept in this browser
        const cueOptions = () => ({ start: byId('cueStart').value, thumbs: byId('cueThumbs').checked });
        ['cueStart', 'cueThumbs'].forEach(id => byId(id).addEventListener('change', () => presenterView.saveCueOptions(cueOptions())));
        onClick('btnPrintCues', () => presenterView.printCues(cueOptions()));
      }
      onClick('btnSaveCopy', () => {
        try {
          downloadFile(CONFIG.copyFileName, buildPresentationCopy(), 'text/html');
        } catch (error) {
          showToast(ui('toast.saveCopyFailed', { error: error.message }));
        }
      });
      const isEmbedded = window.top !== window;   // inside a web page (e.g. the published artifact) downloads may be blocked
      byId('btnSaveCopy').hidden = isEmbedded;
      byId('saveCopyEmbeddedNote').hidden = !isEmbedded;
      byId('btnShowTemplates').closest('section').hidden = !byId('slideTemplates');   // a copy without the editor has none (Look › More: Slide layouts)
      byId('btnShowTemplates').dataset.ui = SHOW_TEMPLATES ? 'settings.hideTemplates' : 'settings.showTemplates';
      byId('btnShowTemplates').addEventListener('click', () => {
        const hasRealizedTimes = presenterTimer.initialized && scenes.some((scene, index) => paceTracker.spentOn(index) >= 1000);
        if (hasRealizedTimes && !askToConfirm(ui('confirm.reloadForTemplates'))) return;
        const url = new URL(location.href);
        url.hash = '';
        if (SHOW_TEMPLATES) url.searchParams.delete('templates');
        else { url.searchParams.set('templates', '1'); url.hash = 'template-title'; }
        location.href = url.href;
      });
    },

    /** Each card's heading gets a small picture tile (SETTINGS_ICONS, by the heading's text key). */
    buildHeads() {
      this.element.querySelectorAll('#settingsSections section > h3').forEach(heading => {
        const head = document.createElement('div');
        head.className = 'settings-head';
        heading.before(head);
        head.insertAdjacentHTML('beforeend', uiIcon(SETTINGS_ICONS[heading.dataset.ui] || 'settings'));
        head.append(heading);
      });
    },
    /** The section list on the left: one button per group of cards (SETTINGS_GROUPS); it scrolls to the group and follows the scrolling. */
    buildNav() {
      const nav = byId('settingsNav'), list = byId('settingsSections');
      nav.innerHTML = SETTINGS_GROUPS.map(([group, icon, key]) => '<button data-group="' + group + '">' + uiIcon(icon) + '<span data-ui="' + key + '"></span></button>').join('');
      nav.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (button) list.scrollTo({ top: this.firstCard(button.dataset.group).offsetTop - 8 });   // (smooth: css scroll-behavior)
      });
      list.addEventListener('scroll', () => this.renderNav());
    },
    /** The first card of a group that is shown now (a group of cards that are all hidden or filtered out has none). */
    firstCard(group) { return this.element.querySelector('#settingsSections section[data-group="' + group + '"]:not([hidden], .is-filtered-out)'); },
    /** The list shows only the groups that have a card; the one at the top of the scrolled list is marked. A More fold without a card shown is hidden. */
    renderNav() {
      const list = byId('settingsSections');
      list.querySelectorAll('.settings-more').forEach(more => { more.hidden = !more.querySelector('section:not([hidden], .is-filtered-out)'); });
      const buttons = Array.from(byId('settingsNav').children).filter(button => { button.hidden = !this.firstCard(button.dataset.group); return !button.hidden; });
      const atEnd = list.scrollTop + list.clientHeight >= list.scrollHeight - 4;
      const current = atEnd ? buttons[buttons.length - 1] : buttons.filter(button => this.firstCard(button.dataset.group).offsetTop <= list.scrollTop + 40).pop();
      buttons.forEach(button => { button.classList.toggle('is-current', button === current); button.toggleAttribute('aria-current', button === current); });
      if (current && current.parentElement.scrollWidth > current.parentElement.clientWidth) current.scrollIntoView({ inline: 'nearest', block: 'nearest' });   // (a phone: the strip shows the section you are in)
    },

    /** Shows only the cards whose texts (headings, notes, labels) hold the words typed in the search field, case and accents left out;
        the More folds open while searching. An empty search shows every card again (Esc in the field empties it: settingsPanelKey). */
    search(query) {
      const fold = text => text.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase();
      const words = fold(query.trim()).split(/\s+/).filter(Boolean);
      byId('settingsSearch').value = query;
      const cards = Array.from(this.element.querySelectorAll('#settingsSections section'));
      cards.forEach(card => {
        const text = fold(Array.from(card.querySelectorAll('[data-ui]'), part => part.textContent).join(' '));
        card.classList.toggle('is-filtered-out', !words.every(word => text.includes(word)));
      });
      this.element.querySelectorAll('.settings-more').forEach(more => { more.open = words.length > 0; });
      byId('settingsNoMatch').hidden = !words.length || cards.some(card => !card.hidden && !card.classList.contains('is-filtered-out'));
      byId('settingsSections').scrollTop = 0;
      this.renderNav();
    },
    /** Reset everything kept in this browser: after a yes, the theme and colours, the slide times, the spotlight and the changed texts go back to the file. */
    resetBrowser() {
      const what = this.browserValues();
      if (!what.length || !askToConfirm(ui('confirm.resetBrowser', { what: what.join(ui('source.and')) }))) return;
      colorSettings.reset();
      timePlan.reset();
      spotlightSettings.reset();
      pointerTools.applySpotlightSettings();
      if (slideTexts.changeCount() + Object.keys(interfaceTexts.overrides()).length) textEditor.resetAll();
    },

    /** The theme, palette and font tiles (the pointer or keyboard on one shows it for real until it leaves; a click keeps it). */
    buildThemePane() {
      const panes = [
        ['themePane', tile => tile.dataset.name, name => glide(() => colorSettings.useTheme(name)), name => colorSettings.tryOut(name)],
        ['palettePane', tile => this.palettes()[tile.dataset.index].colors, colors => colorSettings.set(colors), colors => colorSettings.tryOut(colors)],
        ['fontPane', tile => fontPairingTokens(FONT_PAIRINGS[tile.dataset.index]), tokens => colorSettings.set(tokens), tokens => colorSettings.tryOut(tokens)],
      ];
      const stops = panes.map(([id, valueOf, , tryOut]) => watchGalleryPreview(byId(id), tile => tryOut(valueOf(tile))));
      this.stopThemePreview = () => stops.forEach(stop => stop());
      panes.forEach(([id, valueOf, keep]) => byId(id).addEventListener('click', async event => {
        const tile = event.target.closest('.gallery-tile');
        if (!tile) return;
        const value = valueOf(tile);
        this.stopThemePreview();   // (what the pointer showed goes back first: the choice starts from the real one)
        if (id === 'themePane' && colorSettings.hasOverrides() && !askToConfirm(ui('confirm.switchThemeLosesColours', { name: value }))) return;
        await keep(value);
        this.render();
        byId(id).querySelector('.is-current')?.focus();
      }));
      const startFrom = (base, dark) => { this.paletteBase = base; this.paletteDark = dark; this.renderLook(); };
      byId('paletteAccent').addEventListener('click', event => colorPicker.open(event.currentTarget, this.paletteSource().accent, value => startFrom(value, this.paletteSource().dark)));
      byId('paletteDark').addEventListener('click', () => startFrom(this.paletteSource().accent, true));
      byId('paletteLight').addEventListener('click', () => startFrom(this.paletteSource().accent, false));
    },

    /** The accent and the kind of page (dark or light) the palette suggestions are made for. */
    paletteSource() {
      return { accent: this.paletteBase || colorSettings.valueOf('--color-accent'), dark: this.paletteDark === null ? isDarkColor(colorSettings.valueOf('--color-background')) : this.paletteDark };
    },

    /** One swatch per colour: its chip opens the colour picker; a badge says if it reads on what it is read on (WCAG 4.5:1, big shapes 3:1). */
    buildColorPickers() {
      const pickers = byId('colorPickers');
      COLOR_SETTINGS.forEach(({ token, labelKey, against, min }) => {
        const row = document.createElement('div');
        row.className = 'swatch';
        const label = document.createElement('span');
        label.dataset.ui = labelKey;   // applyInterfaceTexts refills it after a text change
        label.textContent = ui(labelKey);
        const chip = document.createElement('button'), hex = document.createElement('output'), badge = document.createElement('b'), detail = document.createElement('small');
        chip.type = 'button';
        chip.className = 'swatch-chip';
        chip.setAttribute('aria-haspopup', 'dialog');
        chip.addEventListener('click', () => colorPicker.open(chip, colorSettings.valueOf(token), value => { colorSettings.set({ [token]: value }); this.renderLook(); }));
        detail.append(hex, badge);
        row.append(chip, label, detail);
        pickers.appendChild(row);
        this.colorRows.push({ token, labelKey, chip, hex, badge, against, min });
      });
      const fix = document.createElement('p');   // "2 colours are hard to read [Fix]", beside Save as theme
      fix.className = 'settings-note colour-fix';
      fix.id = 'colourFix';
      fix.innerHTML = '<span></span> <button type="button" id="btnFixColours" data-ui="settings.fixColours"></button>';
      byId('btnSaveTheme').parentElement.prepend(fix);
      byId('btnFixColours').addEventListener('click', () => this.fixColours());
    },
    /** Fix: each colour that is hard to read becomes the nearest readable one (in the editor ONE undo step). */
    fixColours() {
      const fix = () => colorSettings.set(readableFixes(colorSettings.current()));
      if (editorIsOpen()) editor.ownThemeStep(fix, ui('editor.historyFixColours')); else fix();
      this.renderLook();
      byId('btnSaveTheme').focus();   // (the Fix button hides)
    },

    /** The chips, hex codes and contrast badges in the colours on screen. */
    paintColors() {
      const colors = colorSettings.current(), grades = ['theme.gradeAAA', 'theme.gradeAA', 'theme.gradeLarge', 'theme.gradeLow'];
      const hard = this.colorRows.filter(({ token, against, min }) => against && hexContrast(colors[token], colors[against]) < min).length;
      byId('colourFix').hidden = !hard;
      byId('colourFix').firstChild.textContent = ui(hard === 1 ? 'settings.coloursHardOne' : 'settings.coloursHard', { count: hard });
      this.colorRows.forEach(({ token, labelKey, chip, hex, badge, against, min }) => {
        chip.style.background = hex.textContent = colors[token];
        chip.setAttribute('aria-label', ui('theme.chipLabel', { name: ui(labelKey), hex: colors[token] }));
        if (!against) return;
        const ratio = hexContrast(colors[token], colors[against]);
        badge.textContent = ui(grades[ratio >= 7 ? 0 : ratio >= 4.5 ? 1 : ratio >= 3 ? 2 : 3]) + ' ' + ratio.toFixed(1);
        badge.className = 'contrast-badge ' + (ratio >= min ? 'is-pass' : 'is-low');
        badge.title = ui('theme.contrastTitle', { ratio: ratio.toFixed(1), against: ui(COLOR_SETTINGS.find(row => row.token === against).labelKey) });
      });
    },

    buildEstimateFields() {
      const list = byId('estimateInputs');
      scenes.slice(0, mainSlideCount).forEach((scene, index) => {   // backup slides are not in the time plan
        const row = document.createElement('tr');
        const [number, title, field, realized] = [1, 2, 3, 4].map(() => row.appendChild(document.createElement('td')));
        const input = document.createElement('input');
        number.textContent = index + 1;
        field.appendChild(input);
        this.estimateTitles.push(title);
        title.id = 'estimateTitle' + index;
        input.setAttribute('aria-labelledby', title.id + ' estimatePlanHead');   // (the field is named by its slide and its column)
        realized.className = 'realized-time';
        input.addEventListener('input', () => {
          const isInvalid = parseMinutesSeconds(input.value) === null;
          input.classList.toggle('is-invalid', isInvalid);
          input.setAttribute('aria-invalid', isInvalid ? 'true' : 'false');
        });
        input.addEventListener('blur', () => {      // leaving an invalid field shows the saved time again
          if (parseMinutesSeconds(input.value) !== null) return;
          input.value = formatMinutesSeconds(timePlan.seconds[index]);
          input.classList.remove('is-invalid');
          input.setAttribute('aria-invalid', 'false');
        });
        input.addEventListener('change', () => {
          const seconds = parseMinutesSeconds(input.value);
          if (seconds === null) return;          // keep the old value until the text is valid
          input.value = formatMinutesSeconds(seconds);   // "90" becomes "1:30"
          timePlan.set(index, seconds);
          this.render();
          updatePresenterView();
        });
        list.appendChild(row);
        this.estimateInputs.push(input);
        this.realizedLabels.push(realized);
      });
    },

    /** The theme tiles with the one in use marked ("Custom (not saved)" while single colours were changed). */
    renderThemeChoice() {
      const active = colorSettings.activeThemeName();
      const custom = colorSettings.hasOverrides() || !active;
      byId('themePane').innerHTML = themeLibrary.usableNames().map(name => themeLibrary.tileHtml(name, !custom && name === active, '')).join('');
      byId('themeCurrent').textContent = ui('settings.themeLabel') + ': ' + (custom ? ui('theme.customNotSaved') : themeLibrary.labelOf(active));
      const deletable = !custom && themeLibrary.isInBrowser(active);
      byId('btnDeleteTheme').disabled = byId('btnDeleteTheme').hidden = !deletable;   // (a built-in theme cannot be deleted: no button for it)
    },

    /** The editing area of the Look card: swatches with contrast badges, the palette suggestions and the font pairings, in the colours on screen. */
    renderLook() {
      this.renderThemeChoice();
      this.paintColors();
      const { accent, dark } = this.paletteSource(), look = colorSettings.look();
      byId('paletteAccent').style.background = accent;
      byId('paletteAccent').setAttribute('aria-label', ui('theme.chipLabel', { name: ui('theme.paletteStart'), hex: accent }));
      byId('paletteDark').setAttribute('aria-pressed', dark);
      byId('paletteLight').setAttribute('aria-pressed', !dark);
      byId('palettePane').innerHTML = this.palettes().map(({ name, colors }, index) =>
        galleryTileHtml({ attrs: 'data-index="' + index + '"', name, preview: 'palette ' + index, demo: themeLibrary.demoHtml(Object.assign({}, look, colors)) })).join('');
      byId('fontPane').innerHTML = FONT_PAIRINGS.map((pairing, index) => {
        const tokens = fontPairingTokens(pairing), font = token => ' style="font-family: ' + escapeHtml(tokens[token]) + '"';
        return galleryTileHtml({ attrs: 'data-index="' + index + '"', name: fontPairingName(pairing), preview: 'font ' + index,
          current: look['--font-display'] === tokens['--font-display'] && look['--font-body'] === tokens['--font-body'],
          demo: '<span class="gallery-demo gallery-fonts" aria-hidden="true"><b' + font('--font-display') + '>Aa</b><small' + font('--font-body') + '>' + escapeHtml(ui('theme.fontSample')) + '</small></span>' });
      }).join('');
      byId('fontPane').hidden = byId('fontPane').previousElementSibling.hidden = editorIsOpen();   // (in the editor: one place for fonts, its All slides tab)
      byId('fontsInEditor').hidden = !editorIsOpen();
      this.renderSource();   // (a colour changed: the note at the top follows, Custom and its Reset)
    },
    /** The palette suggestions for the accent and page kind in paletteSource. */
    palettes() {
      const { accent, dark } = this.paletteSource();
      return HARMONIES.map(([key, steps]) => ({ name: ui(key), colors: paletteFrom(accent, steps, dark) }));
    },

    /** The realized times: refreshed every presenter tick while the panel is open. */
    renderRealized() {
      const hasRun = presenterTimer.initialized;
      ['btnExportReportCsv', 'btnExportReportJson'].forEach(id => { byId(id).disabled = !hasRun; });
      const report = buildRunReport();
      report.slides.forEach((slide, index) => {
        const label = this.realizedLabels[index];
        if (!label) return;   // backup slides have no time field
        const time = formatMinutesSeconds(slide.actualSeconds);
        label.textContent = slide.actualSeconds > 0 ? ui(slide.status === 'in progress' ? 'settings.realizedNow' : 'settings.realizedTook', { time }) : '';
        label.classList.toggle('is-over-time', slide.status === 'longer');
      });
      if (byId('realizedNote')) byId('realizedNote').textContent = hasRun
        ? ui('settings.realizedSoFar', { actual: formatMinutesSeconds(report.totals.actualSeconds), slides: report.totals.timedSlides,
          planned: formatMinutesSeconds(report.totals.plannedSecondsOfTimedSlides) })
        : ui('settings.realizedExplained');
    },

    /** What this browser keeps of its own for this presentation (the theme or colours, slide times, spotlight, changed texts), as words. */
    browserValues() {
      const fromBrowser = [];
      if (storage.read(CONFIG.storageKeys.theme) || colorSettings.hasOverrides()) fromBrowser.push(ui('source.colours'));
      const savedTimes = Object.keys(storage.read(CONFIG.storageKeys.estimates) || {}).length;
      if (savedTimes) fromBrowser.push(ui('source.slideTimes', { count: savedTimes }));
      if (spotlightSettings.hasBrowserValues()) fromBrowser.push(ui('source.spotlight'));
      const changedTexts = slideTexts.changeCount() + Object.keys(interfaceTexts.overrides()).length;
      if (changedTexts) fromBrowser.push(ui('source.texts', { count: changedTexts }));
      return fromBrowser;
    },
    /** Says where the current settings come from, so a surprise is explainable; Reset everything kept in this browser shows when there is something. */
    renderSource() {
      const fromBrowser = editorIsOpen() ? [] : this.browserValues();
      byId('btnResetBrowser').hidden = !fromBrowser.length;
      const themeNote = byId('settingsThemeNote');
      themeNote.dataset.ui = editorIsOpen() ? 'settings.themeNoteEditor' : 'settings.themeNote';   // (data-ui: a later applyInterfaceTexts keeps it)
      themeNote.textContent = ui(themeNote.dataset.ui);
      byId('settingsSource').textContent = editorIsOpen() ? ui('source.editor') : fromBrowser.length
        ? ui('source.thisBrowser', { what: fromBrowser.join(ui('source.and')) })
        : ui('source.file');
    },

    /** Shows the current values. */
    render() {
      applyInterfaceTexts(this.element);
      this.element.querySelectorAll('.settings-more > summary').forEach(summary => {   // (More: Look, More: Time…: the group it belongs to)
        const group = SETTINGS_GROUPS.find(([id]) => id === summary.parentElement.querySelector('section').dataset.group);
        summary.textContent = ui('settings.more', { group: ui(group[2]) });
      });
      this.estimateTitles.forEach((title, index) => { title.textContent = titleOf(scenes[index]); });
      talkRoutes.fillPicker(byId('routeSelect'), byId('routeSection'));
      this.estimateInputs.forEach((input, index) => input.closest('tr').classList.toggle('is-off-route', talkRoutes.isLeftOut(index)));   // (faint: not in the version presented)
      this.renderLook();
      if (byId('btnPrintHandout')) byId('btnPrintHandout').hidden = !deck.querySelector('.speaker-notes');   // (a handout with notes needs a note somewhere)
      this.estimateInputs.forEach((input, index) => {
        if (input === document.activeElement) return;   // never overwrite what is being typed
        input.value = formatMinutesSeconds(timePlan.seconds[index]);
        input.classList.remove('is-invalid');
      });
      const [totalKey, totalValues] = planTotalText(timePlan.totalMs() / 1000, timePlan.talkMinutes());
      byId('estimateTotal').textContent = ui(totalKey, totalValues);
      byId('estimateTotal').classList.toggle('is-over-time', totalKey === 'settings.totalOver');
      if (byId('talkMinutes') !== document.activeElement) byId('talkMinutes').value = timePlan.talkMinutes() || '';
      const planSource = byId('planSource'), chosen = planSource.value;
      planSource.replaceChildren(...this.planSources().map(([value, label]) => new Option(label, value, false, value === chosen)));
      this.renderRealized();
      this.renderSource();
      this.renderNav();
      this.renderSpotlight();
      this.renderBoothAndCaptions();
      clicker.render();
      ['Slides', 'Handout'].forEach(kind => { const box = byId('printWhite' + kind); if (box) box.checked = printOnWhite.isOn(kind.toLowerCase()); });
      if (hasPresenterView()) { const cue = presenterView.cueOptions(); byId('cueStart').value = cue.start; byId('cueThumbs').checked = cue.thumbs; }   // (the cue sheet's fields)
      runSafely('rehearsals', () => rehearsals.renderView(byId('rehearsalView'), false));   // Settings › Rehearsals (section 10)
    },
    renderBoothAndCaptions() {
      byId('boothSeconds').value = boothMode.settings().slideSeconds;
      byId('narratedSection').hidden = !narratedPlay.hasAny();   // (Play narrated: only when a slide has a narration, round 24B)
      deckLanguages.renderSettings();   // (the language of the slides: only when the deck has a second language, round 25A)
      byId('captionsLanguage').value = liveCaptions.language();
      byId('captionsOn').checked = liveCaptions.on;
      const pause = liveCaptions.pauseMs() / 1000;
      byId('captionsPause').value = pause;
      byId('captionsPauseValue').textContent = ui('settings.captionsPauseValue', { seconds: pause.toLocaleString(document.documentElement.lang || undefined) });
      const systemCalm = matchMedia('(prefers-reduced-motion: reduce)').matches && !calmMotion.isOn();   // (the system asks for less motion: the switch shows it on, with a hint)
      byId('calmMotion').checked = calmMotion.isOn() || systemCalm;
      byId('letterKeys').checked = letterKeys.isOn();
      byId('calmMotion').disabled = systemCalm;
      byId('calmMotion').nextElementSibling.lastElementChild.textContent = ui(systemCalm ? 'settings.calmSystem' : 'settings.calmHint');
      byId('captionsOn').disabled = !liveCaptions.isSupported();
      byId('captionsUnsupported').hidden = liveCaptions.isSupported();
      captionControls.refresh();
    },
    renderSpotlight() {
      const settings = spotlightSettings.current();
      byId('spotlightSize').value = settings.sizePercent;
      byId('spotlightSizeValue').textContent = settings.sizePercent + ' %';   // the slider shows a number, no text
      byId('spotlightDim').value = settings.dimPercent;
      byId('spotlightDimValue').textContent = settings.dimPercent + ' %';
      byId('spotlightFollow').checked = settings.followEnabled;
      const preview = byId('spotPreview').style;   // the little slide shows the circle for real
      preview.setProperty('--spot-size', settings.sizePercent);
      preview.setProperty('--spot-dim', settings.dimPercent / 100);
    },
  };

