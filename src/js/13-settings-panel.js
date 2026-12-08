//@ Section 13: the settings panel (SETTINGS_GROUPS, SETTINGS_ICONS, foldSearchText, settingsMatch, settingsPanel: opening, wiring the cards, the section list, search, reset; the object continues in 13-settings-panel-2).
//@ uses: printOnWhite, byId, whenIdle, CONFIG, ui, showToast, timePlan, rehearsals, themeLibrary, colorSettings, downloadFile, downloadJson, exportFileName, buildRunReport, importFile, buildPresentationCopy, projectorCheck, colorPicker, textEditor, boothMode, narratedPlay, liveCaptions, captionControls, fileSlug (from 02-state, 01-config, 03-helpers, 04-texts, 03c-interface, 10-timer, 10-rehearsals, 13-themes, 13-files-import, 13-copy-policy, 13-projector-check, 13-colour-picker, 14-texts, 16-booth-captions, 16-live-captions, 16-caption-translation)
//@ where: shared
  /* ---- The settings panel ---- */
  /** The pages of the panel, in the order of the tasks: the id (data-page of a .settings-page), its icon (UI_ICONS) and the text of its button in the list on the left (a tab strip on a phone).
      Rare cards of a page sit in its closed More fold (details.settings-more in the markup). */
  const SETTINGS_GROUPS = [['talk', 'clock', 'settings.navTalk'], ['devices', 'panel', 'settings.navDevices'], ['voice', 'mic', 'settings.navVoice'], ['look', 'palette', 'settings.navLook'],
    ['files', 'printer', 'settings.navFiles'], ['advanced', 'sliders', 'settings.navAdvanced']];
  /** The picture of each card's heading, by the heading's interface text key. */
  const SETTINGS_ICONS = { 'settings.themeHeading': 'palette', 'route.heading': 'route', 'settings.timesHeading': 'clock', 'rehearse.heading': 'timer', 'settings.spotlightHeading': 'pointer',
    'settings.boothHeading': 'repeat', 'narrated.heading': 'volume', 'settings.clickerHeading': 'keyboard', 'remote.heading': 'phone', 'readview.settingsHeading': 'book', 'lang.heading': 'globe', 'settings.calmHeading': 'pause',
    'settings.captionsHeading': 'text', 'settings.captionsTranslate': 'globe', 'settings.transcriptHeading': 'file', 'settings.voiceNextHeading': 'mic', 'settings.readAloudHeading': 'volume', 'settings.modelsHeading': 'download',
    'settings.captionsMore': 'sliders', 'connect.title': 'panel', 'settings.projectorHeading': 'eye', 'tech.heading': 'check', 'settings.exportHeading': 'upload', 'settings.textsHeading': 'edit', 'settings.printHeading': 'printer',
    'settings.fileHeading': 'file', 'settings.layoutsHeading': 'deck', 'settings.keptHeading': 'history', 'settings.letterHeading': 'keyboard', 'devices.heading': 'sliders' };
  /** The state a card shows beside its heading, by the heading's text key: [words, needs attention]; '' shows nothing. Read after the cards were drawn. */
  const SETTINGS_STATES = {
    'settings.themeHeading': () => [colorSettings.hasOverrides() || !colorSettings.activeThemeName() ? ui('theme.customNotSaved') : themeLibrary.labelOf(colorSettings.activeThemeName())],
    'lang.heading': () => [selectedText('slideLanguage')],
    'route.heading': () => [selectedText('routeSelect').split(' \u00b7 ')[0]],   // (the version's name, without its slides and time)
    'settings.timesHeading': () => [ui('settings.stateMinutes', { minutes: timePlan.talkMinutes() || Math.max(1, Math.round(settingsPanel.planTotalSeconds() / 60)) })],
    'rehearse.heading': () => [rehearsals.saved().length ? ui('settings.stateKept', { count: rehearsals.saved().length }) : ''],
    'settings.clickerHeading': () => [ui(Object.values(clicker.learned).some(keys => keys.length) ? 'settings.stateOwnKeys' : 'settings.stateStandardKeys')],
    'settings.captionsHeading': () => captionsState(),
    'settings.captionsTranslate': () => [captionTranslation.targets().map(code => captionTranslation.nameOf(code)).join(', ') || ui('settings.stateOff')],
    'settings.transcriptHeading': () => [[byId('captionsShow').checked && ui('settings.stateOnSlide'), byId('transcriptKeep').checked && ui('settings.stateKeeping')].filter(Boolean).join(' \u00b7 ') || ui('settings.stateOff')],
    'settings.spotlightHeading': () => [spotlightSettings.current().sizePercent + ' %'],
    'settings.calmHeading': () => [switchState('calmMotion')],   // (no state beside the heading: its switch is there; only the chip at the top)
    'settings.boothHeading': () => [ui('settings.stateSeconds', { seconds: boothMode.settings().slideSeconds })],
    'settings.printHeading': () => [printOnWhite.isOn('slides') ? ui('settings.stateOnWhite') : ''],
    'settings.keptHeading': () => { const count = settingsPanel.browserValues().length; return [count ? ui(count === 1 ? 'settings.stateOne' : 'settings.stateItems', { count }) : ui('settings.stateNone')]; },
  };
  /** The "What's on now" chips at the top: [heading key of the card it opens, its short name, when it shows (else: whenever its card shows), its words (else: the card's state)]; the rest only when not the usual. */
  const SETTINGS_NOW = [['settings.timesHeading', 'settings.nowTalk', () => hasPresenterView()], ['route.heading', 'settings.nowVersion', () => !!byId('routeSelect').value], ['lang.heading', 'settings.nowLanguage', () => !!byId('slideLanguage').value, () => languageInText(selectedText('slideLanguage'), byId('slideLanguage').value, interfaceLanguage())],
    ['settings.captionsHeading', 'settings.nowCaptions'], ['settings.themeHeading', 'settings.nowTheme'], ['settings.calmHeading', 'settings.calmHeading', () => byId('calmMotion').checked],
    ['settings.keptHeading', 'settings.nowKept', () => !editorIsOpen() && settingsPanel.browserValues().length > 0]];
  /** The text of the chosen option of the select `id` ('' when there is none). */
  function selectedText(id) { const option = byId(id) && byId(id).selectedOptions[0]; return option ? option.text : ''; }
  /** On or Off, as the switch `id` stands. */
  function switchState(id) { return ui(byId(id).checked ? 'settings.stateOn' : 'settings.stateOff'); }
  /** The live captions' state: Off (Microphone blocked when it stopped for that: attention), On with the language, Needs a download (on, but the language is not on this computer: attention) or Not in this browser. */
  function captionsState() {
    if (!liveCaptions.isSupported()) return [ui('settings.stateUnavailable')];
    if (!liveCaptions.on) return liveCaptions.micBlocked ? [ui('settings.stateMicBlocked'), true] : [ui('settings.stateOff')];
    if (captionControls.downloadLabel()) return [ui('settings.stateNeedsDownload'), true];
    return [ui('settings.stateOn') + ' \u00b7 ' + liveCaptions.languageName()];
  }
  /** A language's name inside a sentence of the interface in `uiLanguage`: French writes it in French and in lower case ("Télécharger néerlandais",
      "Diapositives en français"); other languages keep `name`. `code`: the language's code ("nl-BE"). A name that stands alone (a list) keeps its capital. */
  function languageInText(name, code, uiLanguage) {
    if (!/^fr\b/i.test(String(uiLanguage || ''))) return name;
    const base = String(code || '').split('-')[0].toLowerCase();
    let french = '';
    try { french = base ? new Intl.DisplayNames(['fr'], { type: 'language' }).of(base) : ''; } catch (error) { french = ''; }   // (an unknown code: the name given)
    const text = french && french.toLowerCase() !== base ? french : String(name || '');
    return text.charAt(0).toLocaleLowerCase('fr') + text.slice(1);
  }
  /** A text as the settings search compares it: accents and case left out, every run of other signs (spaces, dashes, quotes, commas) one space. */
  function foldSearchText(text) { return String(text || '').normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
  /** True when every word typed (`query`) starts a word of `text`, case and accents left out ("phone" is not found in "microphone"; an empty query matches everything). */
  function settingsMatch(query, text) {
    const folded = ' ' + foldSearchText(text);
    return foldSearchText(query).split(' ').filter(Boolean).every(word => folded.includes(' ' + word));
  }
  /** How well a search result fits `query`, 0 to 7: the row's own name (`label`) is just the words typed 7; every word a whole word of it 6, the start of one 5; of its card's name (`title`) 4 or 3; of its other words (`text`: a hint, a description) 2 or 1; spread over them 1. */
  function settingsScore(query, { label = '', title = '', text = '' } = {}) {
    const words = foldSearchText(query).split(' ').filter(Boolean);
    if (!words.length) return 0;
    const fit = source => { const folded = ' ' + foldSearchText(source) + ' '; return Math.min(...words.map(word => (folded.includes(' ' + word + ' ') ? 2 : folded.includes(' ' + word) ? 1 : 0))); };
    const own = fit(label), card = fit(title), rest = fit(text);
    if (own === 2 && foldSearchText(label) === words.join(' ')) return 7;
    if (own) return 4 + own;
    if (card) return 2 + card;
    if (rest) return rest;
    return settingsMatch(query, label + ' ' + title + ' ' + text) ? 1 : 0;
  }
  const settingsPanel = {
    element: byId('settingsPanel'),
    colorRows: [],        // { token, chip, hex, badge, against, min }
    stopThemePreview: null,   // ends the preview of the theme, palette or font under the pointer (watchGalleryPreview)
    paletteBase: null,    // the accent the palette suggestions start from (null: the accent on screen)
    paletteDark: null,    // true or false: the suggestions are for a dark or a light page (null: as the page is now)
    estimateRows: [],     // one per slide of the plan: { name, row, input, title, realized ("took 1:06") }
    estimateNames: null,  // the slide names the rows were made for (buildEstimateFields makes them again when they change)

    isOpen() { return !this.element.hidden; },
    /** Lays the panel out once, unseen, in an idle moment after start-up: the first opening then plays without long frames. */
    warmUp() {
      whenIdle(() => {
        if (!this.element.hidden) return;
        this.render();
        Object.assign(this.element.style, { visibility: 'hidden', transition: 'none' });   // (no exit transition: it is gone again at once)
        this.element.hidden = false;
        void this.element.offsetWidth;
        this.element.hidden = true;
        void this.element.offsetWidth;
        this.element.removeAttribute('style');
      });
    },
    /** Opens the panel (authorWindow: from the editor its texts are English until it closes). */
    open() { authorWindow.open(this, () => this.show()); },
    /** Shows the panel (open: in English when the editor opened it). */
    show() {
      if (this.element.hidden) { this.returnFocus = focusReturn.take(this.element); this.afterClose = modalWindow.claim(); }   // (where the keyboard goes back to; afterClose: the Connect window that sent us here)
      if (this.element.hidden && !editorIsOpen() && (!this.returnFocus || this.returnFocus === deck)) this.returnFocus = byId('btnSettings');   // (opened with S from the slides: Esc goes back to the Settings button, a place on the page)
      if (this.element.hidden && editorIsOpen()) editor.openThemeStep();   // (one undo step for the colours and theme changed here)
      this.render();
      byId('themeFold').open = colorSettings.hasOverrides();   // (the colours and fonts stay folded until someone changed a colour)
      if (byId('settingsSearch').value) this.search('');
      this.showPage(this.page);   // (the page last shown, from its top; set while still hidden: the panel is laid out once, for its first frame)
      this.element.hidden = false;
      requestAnimationFrame(() => this.fitNavStrip());
      if (!matchMedia('(pointer: coarse)').matches) { byId('settingsSearch').focus(); return; }   // (the keyboard starts in Find a setting; a touch screen opens no keyboard by itself)
      this.element.querySelector('.settings-card').focus({ preventScroll: true });   // (a touch screen: the dialog itself, without a ring that looks like a pressed button)
    },
    /** Closes the panel; the keyboard goes back to the control that opened it (`toSlides`: to the slides, as a clicker
        key closed it and goes on to the slides). */
    close(toSlides) {
      if (this.element.hidden) return;
      byId('settingsSections').scrollTop = 0;   // (the next opening starts at the top)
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

    /** Tab order: the keyboard starts in Find a setting, and Tab from there reaches Close next (top right, before the
        settings; not after every one of them), then the page list. Shift+Tab keeps the order of the page. */
    closeAfterSearch() {
      const search = byId('settingsSearch'), close = byId('btnCloseSettings');
      let fromSearch = false;
      search.addEventListener('keydown', event => {
        if (event.key !== 'Tab' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || search.value) return;   // (a search typed: Tab goes on to what it found)
        event.preventDefault();
        fromSearch = true;
        close.focus();
      });
      close.addEventListener('keydown', event => {
        if (event.key !== 'Tab' || event.shiftKey || !fromSearch) return;
        const page = byId('settingsNav').querySelector('.is-current') || byId('settingsNav').querySelector('button');
        if (!page || !page.getClientRects().length) return;
        event.preventDefault();
        page.focus();
      });
      close.addEventListener('blur', () => { fromSearch = false; });
    },
    /** Closes the panel for a window of its own (`run` opens it); when that window closes, the panel opens again at button `id` (like Connect). */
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
      if (!hasPresenterView()) this.element.querySelectorAll('[data-presenter-tool]').forEach(card => { card.hidden = true; });   // (a copy for viewing: no talk length, clicker, projector check or voice Next; they are the presenter's tools)
      this.buildEstimateFields();
      byId('timesFold').addEventListener('toggle', () => this.renderTimes());   // (the time of each slide: drawn when the fold opens)
      byId('routeSelect').addEventListener('change', event => talkRoutes.choose(event.target.value));   // the talk version presented (section 10)
      this.wirePresenting();
      this.wireTheme();
      this.wireTimePlan();
      this.wireFiles();
      clicker.setUp();   // Set up a clicker
      byId('btnProjectorCheck').addEventListener('click', () => { this.close(); projectorCheck.open(); });   // (a preview: nothing saved)
      if (hasPresenterView()) byId('btnTechCheck').addEventListener('click', () => this.openBesides(openTechCheck, 'btnTechCheck'));   // the Tech check
      if (hasPresenterView()) byId('btnConnect').addEventListener('click', () => { this.close(); openConnect('settings'); });   // (closing it comes back here)   // the Connect window (section 12e)
      byId('btnCloseSettings').addEventListener('click', () => this.close());
      this.closeAfterSearch();
      byId('settingsSearch').addEventListener('input', event => this.search(event.target.value));
      this.onClick('btnResetBrowser', () => this.resetBrowser());
      this.onClick('btnResetVoice', () => this.resetVoice());
      this.wireUndo();
      byId('btnEditorFonts').addEventListener('click', () => { this.close(true); editor.showDeckFonts(); });   // (in the editor the fonts are the file's: All slides › Fonts)
      if (hasEditor()) { byId('btnEditorRoutes').hidden = false; byId('btnEditorRoutes').addEventListener('click', () => { this.close(true); editor.showTalkVersions(); }); }   // (talk versions are made in the editor: one press there)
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
        const next = Object.assign(spotlightSettings.current(), read(event.target)), file = spotlightSettings.defaults();
        if (Object.keys(file).every(key => file[key] === next[key])) spotlightSettings.reset(); else spotlightSettings.save(next);   // (back at the file's values: nothing kept in this browser)
        this.renderStates();
        pointerTools.applySpotlightSettings();
        this.renderSpotlight();
      });
      onSpotlightChange('spotlightSize', 'input', input => ({ sizePercent: Number(input.value) }));
      onSpotlightChange('spotlightDim', 'input', input => ({ dimPercent: Number(input.value) }));
      onSpotlightChange('spotlightFollow', 'change', input => ({ followEnabled: input.checked }));
      onClick('btnResetLook', () => this.resetLook());

      // booth mode and live captions
      byId('boothSeconds').addEventListener('change', event => {
        const seconds = clamp(parseInt(event.target.value, 10) || CONFIG.booth.slideSeconds, CONFIG.booth.minSeconds, CONFIG.booth.maxSeconds);
        boothMode.saveSeconds(seconds);
        event.target.value = seconds;
      });
      byId('btnStartBooth').addEventListener('click', () => boothMode.start());
      byId('btnStartNarrated').addEventListener('click', () => narratedPlay.toggle());
      byId('slideLanguage').addEventListener('change', event => deckLanguages.choose(event.target.value));   // the language of the slides (section 4b)
      const languageSelect = byId('captionsLanguage');
      CONFIG.captions.languages.forEach(({ code, label }) => languageSelect.append(new Option(label, code)));
      languageSelect.addEventListener('change', () => liveCaptions.saveLanguage(languageSelect.value));
      byId('captionsOn').addEventListener('change', event => { if (event.target.checked) liveCaptions.start(); else liveCaptions.stop(); });
      byId('captionsPause').addEventListener('input', event => { liveCaptions.save({ pauseMs: Number(event.target.value) * 1000 }); this.renderBoothAndCaptions(); });
      byId('captionsPlace').addEventListener('change', event => { liveCaptions.save({ place: event.target.value }); liveCaptions.resend(); });
      byId('captionsNoFillers').addEventListener('change', event => liveCaptions.save({ noFillers: event.target.checked }));   // (the next words heard leave out um and euh)   // (top or bottom of the slide; the slide keeps its size)
      captionControls.wireSettings();   // offline state, download, translated languages (16-caption-translation)
      transcriptKeeper.wireSettings();   // Show captions on the slide, Keep a transcript, Transcripts… (16-transcript-keeper)
      byId('calmMotion').addEventListener('change', event => calmMotion.set(event.target.checked));
      byId('letterKeys').addEventListener('change', event => letterKeys.set(event.target.checked));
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
      onClick('btnResetEstimates', () => this.resetTalk());
      onClick('btnFitTalk', () => { if (this.fitTalk()) { this.render(); updatePresenterView(); showToast(ui('settings.fitTalkDone', { minutes: timePlan.talkMinutes() })); } });
      onClick('btnUsePlanFrom', () => {
        const source = byId('planSource').value, seconds = this.planSecondsOf(source), count = Object.keys(seconds).length;
        if (!count) { showToast(source === 'talk' ? ui('toast.noRealizedTimes', { seconds: CONFIG.pace.minimumRealizedSeconds }) : ui('rehearse.noTimes')); return; }
        if (!editorIsOpen() && !askToConfirm(ui('settings.confirmPlanFrom', { count }))) return;   // (in the editor Ctrl+Z takes it back)
        showToast(ui('settings.planUsed', { count: applyPlanSeconds(seconds) }));
      });
    },
    /** Spread over N min: the planned times fit the talk length (with the editor open: its talk, one undo step). False without a talk length. */
    fitTalk() {
      if (!editorIsOpen()) return timePlan.fitToTalk();
      if (!timePlan.talkMinutes()) return false;
      editor.fitTimesTo(timePlan.talkMinutes());
      timePlan.load();   // (the times kept in this browser for those slides gave way to the file's)
      return true;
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
      onClick('btnPrint', () => printFrom({ slides: false, lines: 'lines', notes: true }[byId('printKind').value] ?? false));   // (one Print: slides, handout with writing lines, or with notes)
      onClick('btnPrintInk', () => ink.printPdf());   // the slides with the lines drawn in this talk (section 9)
      onClick('btnClearInk', () => { ink.clearAll(); this.render(); });
      ['Slides', 'Handout'].forEach(kind => { const box = byId('printWhite' + kind); if (box) box.addEventListener('change', () => printOnWhite.set(kind.toLowerCase(), box.checked)); });   // (Print on white, kept in this browser)
      if (hasPresenterView()) {   // the cue sheet: its start time and picture column are kept in this browser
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

    /** Each card's heading gets a small picture tile (SETTINGS_ICONS, by the heading's text key) and a place for its state (SETTINGS_STATES). */
    buildHeads() {
      this.element.querySelectorAll('#settingsSections section > h3').forEach(heading => {
        const head = document.createElement('div');
        head.className = 'settings-head';
        heading.before(head);
        head.insertAdjacentHTML('beforeend', uiIcon(SETTINGS_ICONS[heading.dataset.ui] || 'settings'));
        head.append(heading);
        const toggle = head.nextElementSibling;   // (a card that is one switch: the switch sits in the heading row, no state beside it)
        if (toggle && toggle.matches('.head-switch')) { head.append(toggle); return; }
        if (SETTINGS_STATES[heading.dataset.ui]) head.insertAdjacentHTML('beforeend', '<span class="settings-state" hidden></span>');
      });
    },
    /** The page list on the left (a tab strip on a phone): one button per page (SETTINGS_GROUPS); a press shows that page, the arrow keys move along the list. */
    buildNav() {
      const nav = byId('settingsNav');
      nav.innerHTML = SETTINGS_GROUPS.map(([page, icon, key]) => '<button type="button" data-page="' + page + '">' + uiIcon(icon) + '<span data-ui="' + key + '"></span><i class="settings-nav-dot" hidden></i></button>').join('');
      nav.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (byId('settingsSearch').value) this.search('');
        this.showPage(button.dataset.page);
      });
      nav.addEventListener('keydown', event => {   // (one Tab stop for the list: the arrows, Home and End move along it)
        const buttons = Array.from(nav.children).filter(button => !button.hidden), at = buttons.indexOf(document.activeElement);
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        if (at < 0 || (!step && event.key !== 'Home' && event.key !== 'End')) return;
        event.preventDefault();
        const next = buttons[event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (at + step + buttons.length) % buttons.length];
        buttons.forEach(button => { button.tabIndex = button === next ? 0 : -1; });
        next.focus();
      });
      nav.addEventListener('scroll', () => this.markNavEdge(), { passive: true });
      byId('settingsSearch').addEventListener('keydown', event => {   // (a search is a command list: the arrows move through the results, Enter uses the one marked; the results stay)
        if (!event.target.value.trim() || !this.results.length) return;
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (step) { event.preventDefault(); this.markResult((this.activeResult + step + this.results.length) % this.results.length); }
        else if (event.key === 'Enter') { event.preventDefault(); this.useResult(this.results[this.activeResult]); }
      });
      byId('settingsSections').addEventListener('change', () => this.renderStates());
      byId('settingsSearchSuggest').addEventListener('click', event => {
        const button = event.target.closest('button[data-ui-head]');
        if (button) { this.search(''); this.reveal(this.headOf(button.dataset.uiHead)); }
      });   // (a switch, choice or slider changed: the states and the chips follow)
      this.element.querySelector('.settings-now').addEventListener('click', event => {
        const chip = event.target.closest('button[data-jump]');
        if (chip) this.reveal(this.headOf(chip.dataset.jump));
      });
    },
    /** The page shown now (one of SETTINGS_GROUPS; Talk first). */
    page: 'talk',
    /** Shows the page `page` (the others hide) from its top. */
    showPage(page) {
      this.page = page;
      this.element.querySelectorAll('.settings-page').forEach(part => { part.hidden = part.dataset.page !== page; });
      if (!this.element.hidden) byId('settingsSections').scrollTop = 0;   // (a panel that opens starts at the top by itself: no layout forced before its first frame)
      if (page === 'talk' && this.rehearsalsStale) this.renderRehearsals();
      if (page === 'look' && this.lookStale) this.renderLook();
      if (page === 'voice') onDeviceModels.show(byId('modelsList'));   // (the On-device models card is open: its list is drawn with the page)
      this.renderNav();
      this.renderStates();   // (a card that showed itself meanwhile gets its state)
    },
    /** The heading row of the card whose heading has the text key `key`. */
    headOf(key) { const heading = this.element.querySelector('#settingsSections section > .settings-head > h3[data-ui="' + key + '"]'); return heading && heading.parentElement; },
    /** Shows the page of `target` (a card, its heading or a row), opens its folds, scrolls it into view, lights it up a moment and puts the keyboard on its first control. */
    reveal(target) {
      if (!target) return;
      const card = target.closest('section') || target, lit = target.matches('.settings-head') ? card : target;
      this.showPage(target.closest('.settings-page').dataset.page);
      if (target.closest('#rehearseSection')) this.drawRehearsals();   // (the place to go to is drawn first)
      for (let fold = target.closest('details'); fold; fold = fold.parentElement.closest('details')) fold.open = true;
      const tall = lit.offsetHeight > byId('settingsSections').clientHeight / 2;
      (tall ? card : lit).scrollIntoView({ block: tall ? 'start' : 'center', behavior: 'instant' });   // (a tall part, the rehearsal report: its card from the top)
      lit.classList.remove('is-flash');
      void lit.offsetWidth;   // (the light-up plays again on a second jump)
      lit.classList.add('is-flash');
      lit.addEventListener('animationend', () => lit.classList.remove('is-flash'), { once: true });
      const firstControl = part => part.querySelector('input:not([type=hidden], :disabled), select:not(:disabled), button:not([hidden], :disabled), summary');
      const control = target.matches('input, select, button') ? target : (lit !== card && firstControl(target)) || firstControl(card);
      if (control) control.focus({ preventScroll: true });
    },
    /** Opens the panel at the card that holds the element `id`, with the keyboard on it (Connect, Devices, See report). */
    openAt(id) {
      this.open();
      this.reveal(byId(id));
    },
    /** The list shows only the pages that have a card; the page shown is marked (aria-current); while searching, the pages with a match get a dot. Empty More folds and the models card without content hide. */
    renderNav() {
      const list = byId('settingsSections'), searching = list.classList.contains('is-searching');
      byId('modelsSection').hidden = !byId('settingsModels').childElementCount;   // (On-device models: shown once the list is drawn into it)
      list.querySelectorAll('.settings-more').forEach(more => { more.hidden = !more.querySelector('section:not([hidden], .is-filtered-out)'); });
      byId('settingsNav').classList.toggle('is-searching', searching);   // (one dot per page: the search's, not also the attention one)
      Array.from(byId('settingsNav').children).forEach(button => {
        const page = list.querySelector('.settings-page[data-page="' + button.dataset.page + '"]'), shown = page.querySelectorAll('section:not([hidden])'), current = !searching && button.dataset.page === this.page;
        button.hidden = !shown.length;
        button.lastElementChild.hidden = !searching || !Array.from(shown).some(card => !card.classList.contains('is-filtered-out'));
        button.classList.toggle('is-current', current);
        if (current) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
      });
      const buttons = Array.from(byId('settingsNav').children).filter(button => !button.hidden), stop = buttons.find(button => button.classList.contains('is-current')) || buttons[0];
      buttons.forEach(button => { button.tabIndex = button === stop ? 0 : -1; });   // (one Tab stop: the page shown)
      if (!this.element.hidden) this.fitNavStrip();   // (an opening panel measures it after its first layout: show)
    },
    /** A phone's tab strip shows the page you are on, and fades at the edge while more pages are out of sight. */
    fitNavStrip() {
      const nav = byId('settingsNav'), current = nav.querySelector('.is-current');
      if (current && nav.scrollWidth > nav.clientWidth) current.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      this.markNavEdge();
    },
    /** A phone's tab strip fades at the right edge while more pages are out of sight there. */
    markNavEdge() {
      const nav = byId('settingsNav');
      nav.classList.toggle('has-more', nav.scrollWidth - nav.clientWidth - nav.scrollLeft > 4);
    },
    /** Each card's state beside its heading, and the "What's on now" chips (the cards that are shown). */
    renderStates() {
      byId('btnResetLook').disabled = !this.lookChanged();
      const states = {};
      this.element.querySelectorAll('#settingsSections .settings-state').forEach(place => {
        const key = place.previousElementSibling.dataset.ui, card = place.closest('section');
        if (card.hidden) return;
        const [text, attention] = runSafely('settings state', () => SETTINGS_STATES[key]()) || [''];
        states[key] = [text, attention];
        place.textContent = text;
        place.hidden = !text;
        place.classList.toggle('is-attention', !!attention);
      });
      SETTINGS_NOW.forEach(([key]) => {   // (a card whose switch is in its heading has no state place: its chip still asks)
        const head = this.headOf(key);
        if (states[key] || !head || head.closest('section').hidden || !SETTINGS_STATES[key]) return;
        states[key] = runSafely('settings state', () => SETTINGS_STATES[key]()) || [''];
      });
      this.renderSource();   // (Kept in this browser: what is kept now)
      byId('btnResetEstimates').disabled = !this.talkChanged();
      byId('btnResetVoice').disabled = !Object.keys(liveCaptions.choices()).length;
      const chips = SETTINGS_NOW.filter(([key, , shows]) => states[key] && states[key][0] && (!shows || shows())).map(([key, label, , words]) => '<button type="button" class="settings-chip' + (states[key][1] ? ' is-attention' : '') + '" data-jump="' + key + '"><span>' +
        escapeHtml(ui(label)) + '</span> <b>' + escapeHtml(words ? words() : states[key][0]) + '</b></button>').join('');
      const now = byId('settingsNow');
      if (now.innerHTML !== chips) now.innerHTML = chips;
      byId('settingsNav').querySelector('[data-page="voice"]').classList.toggle('is-attention', !!(states['settings.captionsHeading'] || [])[1]);
    },

    /** The words a card is found by: its texts (headings, notes, labels) and its search words (data-keywords: English, Dutch and French). */
    cardText(card) { return this.ownText(card) + ' ' + (card.dataset.keywords ? interfaceTexts.everyLanguage(card.dataset.keywords) : ''); },
    /** The words a card shows (tiles, rows and switches too), without the lists of slides and models it holds. */
    ownText(card) {
      const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT, { acceptNode: node => node.parentElement.closest('.estimate-wrap, .models-list, .settings-state') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      const words = [];
      while (walker.nextNode()) words.push(walker.currentNode.nodeValue);
      return words.join(' ');
    },
    /** The rows of a card a search can light up: its heading, switches, sliders, choices, buttons and theme tiles. */
    rowsOf(card) { return Array.from(card.querySelectorAll('.settings-head, .check-field, .range-field, .theme-choice, .mic-choice, .settings-actions > button:not([hidden]), #themePane > .gallery-tile')); },
    /** The own name of search result `row`: a card's heading, a switch's or slider's bold words, a choice's label, a tile's or button's name. */
    resultName(row) {
      const name = row.matches('section, .settings-head') ? row.querySelector('h3') : row.querySelector(row.matches('.gallery-tile') ? '.gallery-name' : ':scope > span > b, :scope > span:first-child');   // (a tile's picture holds an "Aa" of its own)
      return (name || row).textContent;
    },
    /** How well search result `row` fits `query` (settingsScore: its own name first, then its card's name, then its other words). */
    resultScore(row, query) {
      const card = row.closest('section') || row, head = card.querySelector('h3');
      if (row === card || row.matches('.settings-head')) return settingsScore(query, { label: this.resultName(row), text: this.cardText(card) });
      return settingsScore(query, { label: this.resultName(row), title: head ? head.textContent : '', text: row.textContent });
    },
    /** The best result for Enter: the one that fits the words best (resultScore: a whole word of a row's or card's own name before a hint that holds it; page order breaks a tie). */
    firstHit() {
      const query = byId('settingsSearch').value;
      let best = null, bestScore = 0;
      this.results.forEach(row => {
        const score = this.resultScore(row, query);
        if (score > bestScore) { bestScore = score; best = row; }
      });
      return best;
    },
    /** No card found: up to three cards that hold the most of the words typed, as buttons (and a word on what only the editor changes). */
    renderSuggestions(query) {
      const box = byId('settingsSearchSuggest'), words = foldSearchText(query).split(' ').filter(Boolean);
      const scored = words.length ? Array.from(this.element.querySelectorAll('#settingsSections section:not([hidden])')).map(card => {
        const text = this.cardText(card);
        return { card, score: words.filter(word => settingsMatch(word, text) || (word.length >= 6 && settingsMatch(word.slice(0, word.length - 2), text))).length };   // (a longer word also by its start: "rehearsals" finds "rehears…")
      }).filter(item => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 3) : [];
      box.hidden = !query.trim() || !!this.element.querySelector('#settingsSections section:not([hidden], .is-filtered-out)');
      if (box.hidden) { box.replaceChildren(); return; }
      box.innerHTML = (scored.length ? '<span>' + escapeHtml(ui('settings.searchTry')) + '</span>' + scored.map(({ card }) => '<button type="button" data-ui-head="' + escapeHtml(card.querySelector('h3').dataset.ui) + '">' + escapeHtml(card.querySelector('h3').textContent) + '</button>').join('') : '') +
        (hasEditor() ? '<p class="settings-note">' + escapeHtml(ui('settings.searchEditor')) + '</p>' : '');
    },
    /** Shows, on every page at once, only the cards whose words hold the words typed in the search field (case and accents left out), and lights up the rows that hold them;
        the folds open while searching. Enter goes to the first one (buildNav). An empty search shows the page again (Esc in the field empties it: settingsPanelKey). */
    search(query) {
      const searching = !!query.trim(), list = byId('settingsSections');
      if (searching && this.lookStale) this.renderLook();   // (before the words are matched: the tiles hold theme and font names)
      byId('settingsSearch').value = query;
      list.classList.toggle('is-searching', searching);
      const cards = Array.from(this.element.querySelectorAll('#settingsSections section'));
      let found = 0;
      list.querySelectorAll('.is-search-hidden').forEach(part => part.classList.remove('is-search-hidden'));
      const results = [];
      cards.forEach(card => {
        const hit = settingsMatch(query, this.cardText(card));
        card.classList.toggle('is-filtered-out', !hit);
        if (hit && !card.hidden) found++;
        const rows = this.rowsOf(card);
        rows.forEach(row => row.classList.toggle('is-hit', searching && hit && settingsMatch(query, row.matches('.gallery-tile') ? this.resultName(row) : row.textContent)));   // (a theme tile by its name: its picture's "Aa" is no word)
        if (!searching || !hit || card.hidden) return;
        const head = rows.find(row => row.matches('.settings-head')), foundRows = rows.filter(row => row !== head && row.classList.contains('is-hit') && !card.contains(row.closest('[hidden]')));   // (a row hidden inside the card is no result; the pages are not shown yet)
        if (head && !head.classList.contains('is-hit') && foundRows.length) { this.onlyRows(card, foundRows); results.push(...foundRows); }   // (the words are in a switch or a choice: only that row shows, working, under the card's name)
        else results.push(head || card);
      });
      this.results = results;
      this.markResult(searching ? Math.max(0, results.indexOf(this.firstHit())) : -1);
      list.querySelectorAll('.settings-page').forEach(page => {   // (searching: every page shows, but one without a match)
        page.hidden = !searching && page.dataset.page !== this.page;
        page.classList.toggle('is-empty', !page.querySelector('section:not([hidden], .is-filtered-out)'));
      });
      this.element.querySelectorAll('.settings-more').forEach(more => { more.open = searching; });
      if (searching && this.rehearsalsStale) this.renderRehearsals();
      if (searching) this.element.querySelectorAll('#settingsSections .settings-fold').forEach(fold => { if (fold.querySelector('.is-hit')) fold.open = true; });   // (a fold inside a card opens for a row found in it)
      byId('settingsSearchStatus').textContent = !searching ? '' : found ? ui('settings.searchCount', { count: found }) : ui('settings.searchEmpty');
      this.renderSuggestions(query);
      list.scrollTop = 0;
      this.renderNav();
    },
    /** The results of the search shown now, in page order: the rows found, or a card's heading row when the card is found as a whole. */
    results: [],
    /** The result Enter uses (an index of results; -1 none). */
    activeResult: -1,
    /** In card `card`, hides everything but its heading and the rows `rows` (and what holds them): a search result shows the control itself. */
    onlyRows(card, rows) {
      const kept = new Set();
      rows.forEach(row => { for (let part = row; part && part !== card; part = part.parentElement) kept.add(part); });
      [card, ...kept].forEach(holder => {
        if (rows.includes(holder)) return;
        Array.from(holder.children).forEach(child => { if (!kept.has(child) && !child.matches('.settings-head')) child.classList.add('is-search-hidden'); });
      });
    },
    /** Marks result `index` as the one Enter uses (the field names it to a screen reader) and scrolls it into sight. */
    markResult(index) {
      this.element.querySelectorAll('#settingsSections .is-active-result').forEach(row => { row.classList.remove('is-active-result'); if (row.id === 'settingsActiveResult') row.removeAttribute('id'); });
      this.activeResult = index;
      const row = this.results[index], field = byId('settingsSearch');
      if (!row) { field.removeAttribute('aria-activedescendant'); return; }
      row.classList.add('is-active-result');
      if (!row.id) row.id = 'settingsActiveResult';
      field.setAttribute('aria-activedescendant', row.id);
      row.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    },
    /** Enter on a result: a switch turns over, a button is pressed, a choice, slider or field gets the keyboard; a card found as a whole opens on its page with the keyboard on its first control. The results of a row stay. */
    useResult(row) {
      if (!row) return;
      const control = row.matches('button') ? row : row.querySelector('input:not([type=hidden], :disabled), select:not(:disabled), button:not([hidden], :disabled)');
      const main = row.matches('.settings-head') && row.querySelector('.head-switch input[type=checkbox]:not(:disabled)');
      if (main) { this.undoBefore.set(main, this.valueOf(main)); main.click(); return; }   // (a card that is one switch: Enter turns it, the results stay)
      if (row.matches('.settings-head') || !control) { this.search(''); this.reveal(row); return; }   // (a whole card: to it, on its page)
      if (this.undoable(control)) this.undoBefore.set(control, this.valueOf(control));   // (its change gets the Undo message too)
      if (control.matches('button, input[type=checkbox], input[type=radio]')) control.click();
      else control.focus();
    },
    /** True when this browser keeps slide times or a talk length of its own. */
    talkChanged() { return Object.keys(storage.read(CONFIG.storageKeys.estimates) || {}).length > 0 || storage.read(CONFIG.storageKeys.talkMinutes) !== null; },
    /** Reset of the Talk page: the slide times and the talk length go back to the file's, with Undo in the message. */
    resetTalk() {
      if (!this.talkChanged()) return;
      const times = storage.read(CONFIG.storageKeys.estimates), minutes = storage.read(CONFIG.storageKeys.talkMinutes);
      timePlan.reset();
      storage.write(CONFIG.storageKeys.talkMinutes, null);
      showToast(ui('settings.talkReset'), undefined, { label: ui('toast.themeUndo'), run: () => {
        if (times) timePlan.setMany(times);
        if (minutes !== null) storage.write(CONFIG.storageKeys.talkMinutes, minutes);
        this.render();
        updatePresenterView();
      } });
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
    /** Reset of the Look page: after a yes, the theme and colours, the spotlight and calm motion go back to the file's (in the editor, the colours are one undo step). */
    resetLook() {
      if (!this.lookChanged() || !askToConfirm(ui('confirm.resetLook'))) return;
      colorSettings.reset();
      spotlightSettings.reset();
      pointerTools.applySpotlightSettings();
      calmMotion.set(false);
    },
    /** Reset of the Voice and captions page: the captions' language, pause, place, size, rows and translations go back as they start, with Undo in the message. */
    resetVoice() {
      const before = liveCaptions.choices();
      if (!Object.keys(before).length) return;
      liveCaptions.putChoices({}).then(() => this.redraw());
      this.undoToast(ui('settings.voiceReset'), () => liveCaptions.putChoices(before));
    },
    /** Draws the panel (when it is open) and the presenter view again. */
    redraw() {
      if (this.isOpen()) this.render();
      if (this.isOpen() && byId('settingsSearch').value.trim()) this.search(byId('settingsSearch').value);   // (an Undo while searching: the rows drawn again stay the results)
      updatePresenterView();
    },
    /** A message with Undo: `undo` puts the change back (it may wait for something), then the panel is drawn again. */
    undoToast(message, undo) {
      showToast(message, undefined, { label: ui('toast.themeUndo'), run: () => { this.undoing = true; Promise.resolve(runSafely('settings undo', undo)).finally(() => { this.undoing = false; this.redraw(); }); } });
    },
    /** The controls whose change gets an Undo message: switches, sliders, choices and number or time fields of the cards (not the search, a choice that reloads
        the page, nor the lists drawn by other parts: rehearsals, models, devices). */
    undoable(control) {
      return !!control && control.matches('input[type=checkbox], input[type=radio], input[type=range], input[type=number], select, .estimate-table input') && !control.matches('[data-no-undo]') &&
        !!control.closest('#settingsSections section') && !control.closest('#rehearsalView, #modelsList, #deviceList');
    },
    /** The value each control had before its change (wireUndo). */
    undoBefore: new WeakMap(),
    /** What a control holds now (a switch: true or false). */
    valueOf(control) { return control.matches('[type=checkbox], [type=radio]') ? control.checked : control.value; },
    /** Every change of a card's control gets a message "Name: value" with Undo (one step: back to the value before, through the control's own handler); typing in the search or a page change gets none. */
    wireUndo() {
      const sections = byId('settingsSections'), before = this.undoBefore;
      const controlOf = target => (target.closest('label') && target.closest('label').control) || target.closest('input, select');
      const remember = event => {   // (the value before a change: when the control gets the keyboard or a press; a field that is typed in only when it gets the keyboard)
        const control = controlOf(event.target);
        if (!this.undoable(control) || (event.type !== 'focusin' && control.matches('input[type=number], .estimate-table input'))) return;
        before.set(control, this.valueOf(control));
      };
      ['focusin', 'pointerdown', 'keydown'].forEach(type => sections.addEventListener(type, remember, true));
      sections.addEventListener('change', event => {
        const control = event.target;
        if (this.undoing || !this.undoable(control) || !before.has(control)) return;
        const was = before.get(control), now = this.valueOf(control);
        before.set(control, now);
        if (was === now) return;
        const find = this.finder(control);
        this.undoToast(ui('settings.undoChanged', { name: this.controlName(control), value: this.controlValue(control) }), () => {
          const target = control.isConnected ? control : find();   // (a list drawn again since: the same choice in it)
          if (!target) return;
          if (target.matches('[type=checkbox], [type=radio]')) target.checked = was; else target.value = was;
          before.set(target, was);
          if (target.matches('[type=range]')) target.dispatchEvent(new Event('input', { bubbles: true }));
          target.dispatchEvent(new Event('change', { bubbles: true }));
        });
      });
    },
    /** A way to find `control` again after its list was drawn anew (by its id, or its data-target in its list). */
    finder(control) {
      const holder = control.closest('[id]'), selector = control.id ? '#' + control.id : control.dataset.target && holder ? '#' + holder.id + ' [data-target="' + control.dataset.target + '"]' : '';
      return () => (selector ? this.element.querySelector(selector) : null);
    },
    /** The name of a control in its Undo message: its row's words (a slide's title for a time), else the card's heading. */
    controlName(control) {
      const slide = control.closest('tr');
      if (slide) return slide.children[1].textContent;
      const label = control.closest('label:not(.head-switch)'), words = label && (label.querySelector('b') || label.querySelector('span'));   // (a switch's bold name, not its hint)
      return ((words && words.textContent) || control.closest('section').querySelector('h3').textContent).trim();
    },
    /** What a control is set to, in words: On or Off, the choice, the slider's shown value or the field's text. */
    controlValue(control) {
      if (control.matches('[type=checkbox], [type=radio]')) return ui(control.checked ? 'settings.stateOn' : 'settings.stateOff');
      if (control.matches('select')) return control.selectedOptions[0] ? control.selectedOptions[0].text : control.value;
      const shown = control.matches('[type=range]') && control.parentElement.querySelector('output');
      return shown && shown.textContent ? shown.textContent : control.value;
    },
    /** True when the Look page has something of this browser's to reset. */
    lookChanged() { return !!storage.read(CONFIG.storageKeys.theme) || colorSettings.hasOverrides() || spotlightSettings.hasBrowserValues() || calmMotion.isOn(); },

