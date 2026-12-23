//@ Section 13: the settings panel, first part of the object: element, warm-up, show, close, open besides and build (the object continues in 13-settings-panel-nav, -search, -reset and -2).
//@ uses: printOnWhite, byId, whenIdle, CONFIG, ui, showToast, timePlan, rehearsals, rehearsalAudio, themeLibrary, colorSettings, downloadFile, downloadJson, exportFileName, buildRunReport, importFile, buildPresentationCopy, projectorCheck, colorPicker, textEditor, boothMode, narratedPlay, liveCaptions, captionControls, fileSlug, openWithTexts, deck, SHOW_TEMPLATES, scenes, clamp, isTouchScreen, hasEditor, hasPresenterView, editorIsOpen, askToConfirm, interfaceTexts, deckLanguages, calmMotion, spotlightSettings, pointerTools, ink, focusReturn, modalWindow, phoneWidth, pullSheet, letterKeys, clicker, controlTips, presenter, presenterTimer, paceTracker, talkRoutes, printSlides, updatePresenterView, openTechCheck, openConnect, presenterView, cleanThemeName, buildTimePlanExport, runReportToSpreadsheet, buildThemeExport, realizedSecondsByName, applyPlanSeconds, settingsQuick, slideTexts, transcriptKeeper, zoomReading, editor, fitTalk (from 13-themes, 02-state, 03-helpers, 01-config, 04-texts, 03c-interface, 10-timer, 10-rehearsals, 13-files-import, 13-copy-policy, 13-projector-check, 13-colour-picker, 14-texts, 16-booth-captions, 16-narrated-play, 16-live-captions, 16-caption-controls, 09-controls-modal, 04b-languages, 05-sync, 09-controls-pointer, 09-controls-ink, 09-controls-input, 09-controls-tips, 10-talk-routes, 10-stills-print, 10-presenter-bridges, 10b-presenter-more, 13-settings-quick, 16-transcript-keeper, 16c-zoom-reading, 17-editor-core-editor, 17-editor-fit-talk)
//@ where: shared
  const settingsPanel = {
    element: byId('settingsPanel'),
    colorRows: [],        // { token, chip, hex, badge, against, min }
    stopThemePreview: null,   // ends the preview of the theme, palette or font under the pointer (watchGalleryPreview)
    paletteBase: null,    // the accent the palette suggestions start from (null: the accent on screen)
    paletteDark: null,    // true or false: the suggestions are for a dark or a light page (null: as the page is now)
    estimateRows: [],     // one per slide of the plan: { name, row, input, title, realized ("took 1:06") }
    estimateNames: null,  // the slide names the rows were made for (buildEstimateFields makes them again when they change)

    isOpen() { return !this.element.hidden; },
    /** Lays the panel out once, unseen, so the first opening plays without long frames: when the pointer, a finger or the keyboard comes to the Settings button,
        else in an idle moment CONFIG.settingsWarmMs after start-up (round 247: not in the first seconds, when a slow device is still busy with the first slide). */
    warmUp() {
      const button = byId('btnSettings'), types = ['pointerenter', 'focus', 'touchstart'];
      let started = false;
      const start = () => { if (started) return; started = true; if (button) types.forEach(type => button.removeEventListener(type, start)); this.warmNow(); };
      if (button) types.forEach(type => button.addEventListener(type, start, { passive: true }));
      setTimeout(() => whenIdle(start), CONFIG.settingsWarmMs);
    },
    /** The warm-up itself, in an idle moment: the panel drawn and laid out hidden, then hidden again. */
    warmNow() {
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
    /** Opens the panel (openWithTexts makes its fixed texts once). */
    open() { openWithTexts(this, () => this.show()); },
    /** Shows the panel. */
    show() {
      if (this.element.hidden) { this.returnFocus = focusReturn.take(this.element); this.afterClose = modalWindow.claim(); }   // (where the keyboard goes back to; afterClose: the Connect window that sent us here)
      if (this.element.hidden && !editorIsOpen() && (!this.returnFocus || this.returnFocus === deck || !this.returnFocus.getClientRects().length)) this.returnFocus = byId(deck.classList.contains('is-phone-view') && byId('btnPhoneMore').getClientRects().length ? 'btnPhoneMore' : 'btnSettings');   // (opened with S from the slides: Esc goes back to the Settings button, a place on the page; from a phone's ⋯ menu, to the ⋯ button)
      if (this.element.hidden && editorIsOpen()) editor.openThemeStep();   // (one undo step for the colours and theme changed here)
      this.render();
      byId('themeFold').open = colorSettings.hasOverrides();   // (the colours and fonts stay folded until someone changed a colour)
      if (byId('settingsSearch').value) this.search('');
      this.showPage(this.page);   // (the page last shown, from its top; set while still hidden: the panel is laid out once, for its first frame)
      if (this.element.hidden) this.makePageInert();
      this.element.hidden = false;
      byId('btnSettings').setAttribute('aria-expanded', 'true');   // (round 271)
      requestAnimationFrame(() => this.fitNavStrip());
      this.element.firstElementChild.classList.remove('is-finding');
      if (!isTouchScreen() && !this.lowWindow()) { byId('settingsSearch').classList.add('is-fresh'); byId('settingsSearch').focus(); return; }   // (the keyboard starts in Find a setting, with a thin ring until a key is pressed; a touch screen opens no keyboard by itself)
      this.element.querySelector('.settings-card').focus({ preventScroll: true });   // (a touch screen: the dialog itself, without a ring that looks like a pressed button)
    },
    /** What Tab meets first in the panel, as it sits on top (round 251): Find a setting, the state chips, Close; then the page tabs and the page (trapTab). */
    tabHead() { return [byId('settingsSearch'), byId('btnSettingsFind'), ...(byId('settingsNow').inert ? [] : byId('settingsNow').querySelectorAll('button, [tabindex]')), this.element.querySelector('.settings-pin-close'), byId('btnCloseSettings')].filter(Boolean); },
    /** The panel is a modal dialog: the shown page parts beside it (not messages) go inert while it is open, so Tab and a screen reader's reading stay inside. */
    makePageInert() {
      this.inertBehind = Array.from(this.element.parentNode.children).filter(node => node !== this.element && !node.hidden && !node.inert && !node.matches('script, style, template, .toast, #srAnnouncer'));
      this.inertBehind.forEach(node => { node.inert = true; });
    },
    /** Gives the page parts back (the panel closes). */
    restorePage() {
      (this.inertBehind || []).forEach(node => { node.inert = false; });
      this.inertBehind = null;
    },
    /** True in a very low, narrow window (a page zoomed to 200%): the search waits behind the magnifier there (css 10), so it never takes the keyboard on opening. */
    lowWindow() { return matchMedia('(max-height: 450px) and (max-width: 760px)').matches; },
    /** Closes the panel; the keyboard goes back to the control that opened it (`toSlides`: to the slides, as a clicker
        key closed it and goes on to the slides). */
    close(toSlides) {
      if (this.element.hidden) return;
      byId('settingsSections').scrollTop = 0;   // (the next opening starts at the top)
      this.page = 'quick';   // (round 253: Settings opens on Quick every time; a card asked for (openAt) shows its own page)
      if (!byId('settingsSearch').value.trim()) byId('settingsSearchSuggest').hidden = true;   // (the places offered by an empty search: not there at the next opening)
      this.element.hidden = true;
      byId('btnSettings').setAttribute('aria-expanded', 'false');
      this.restorePage();
      this.keptChips.clear();
      this.stopThemePreview();
      this.dropUndoToasts();   // (the Undo messages of Settings go with it)
      if (editorIsOpen()) editor.closeThemeStep();
      rehearsalAudio.stopPlaying();   // (a recording never plays on into the talk)
      clicker.cancel();   // (set-up or test of a clicker stops with the panel: no key press is held back from the talk)
      const target = toSlides ? null : this.returnFocus, after = toSlides ? null : this.afterClose;
      this.returnFocus = this.afterClose = null;
      if (after) after();
      else focusReturn.restore(target);
      controlTips.hide();   // (the focus came back to the gear by a key: no tip of it over the progress dots)
    },

    /** Closes the panel for a window of its own (`run` opens it); when that window closes, the panel opens again at button `id` (like Connect). */
    openBesides(run, id) {
      const back = this.returnFocus, after = this.afterClose, page = this.page;
      this.close(true);
      modalWindow.thenReturn(() => {
        this.page = page;   // (back on the page of the button, not on Quick)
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
      if (!hasPresenterView()) this.element.querySelectorAll('[data-ui-viewer]').forEach(text => { text.dataset.ui = text.dataset.uiViewer; });   // (round 253: a viewer's own words, without the presenter view or the projector; the texts are made at the first opening)
      settingsQuick.build();
      this.buildEstimateFields();
      byId('timesFold').addEventListener('toggle', () => this.renderTimes());   // (the time of each slide: drawn when the fold opens)
      byId('routeSelect').addEventListener('change', event => { talkRoutes.choose(event.target.value); if (editorIsOpen()) editor.useTalkVersion(talkRoutes.activeId(), true); });   // the talk version presented (section 10; the editor, when open, works in it too, quietly: the switch's own message, Now presenting, is the one shown)
      this.wirePresenting();
      this.wireTheme();
      this.wireTimePlan();
      this.wireFiles();
      clicker.setUp();   // Set up a clicker
      byId('btnProjectorCheck').addEventListener('click', () => { this.close(); projectorCheck.open(); });   // (a preview: nothing saved)
      if (hasPresenterView()) byId('btnTechCheck').addEventListener('click', () => this.openBesides(openTechCheck, 'btnTechCheck'));   // the Tech check
      if (hasPresenterView()) byId('btnConnect').addEventListener('click', () => { this.close(); openConnect('settings'); });   // (closing it comes back here)   // the Connect window (section 12e)
      byId('btnCloseSettings').addEventListener('click', () => this.close());
      byId('settingsSearch').addEventListener('input', event => this.search(event.target.value));
      this.onClick('btnResetBrowser', () => this.resetBrowser());
      this.onClick('btnResetVoice', () => this.resetVoice());
      this.onClick('btnResetPrint', () => this.resetPrint());
      this.wireUndo();
      if (hasEditor()) byId('btnEditorFonts').addEventListener('click', () => { this.close(true); editor.showDeckFonts(); });   // (in the editor the fonts are the file's: All slides › Fonts)
      if (hasEditor()) byId('settingsShareMore').hidden = false;   // (round 287: the print block points to Share and export)
      if (hasEditor()) { byId('btnEditorRoutes').hidden = false; byId('btnEditorRoutes').addEventListener('click', () => { this.close(true); editor.showTalkVersions(); }); }   // (talk versions are made in the editor: one press there)
      // a click outside the card closes the panel (only when the press also started outside it,
      // so selecting text in a field and releasing outside does not close it)
      let pressStartedOutside = false;
      this.element.addEventListener('pointerdown', event => { pressStartedOutside = event.target === this.element; });
      this.element.addEventListener('click', event => {
        if (!pressStartedOutside || event.target !== this.element) return;
        const beside = this.element.classList.contains('is-side-sheet');
        this.close();
        const under = beside ? document.elementFromPoint(event.clientX, event.clientY) : null, button = under && under.closest('.editor-bar button');   // (round 296: the sheet beside the editor: a press on a button of the top bar, such as Undo, closes the sheet and does its work in the same click; any other button only closes it)
        if (button && !button.disabled && !button.matches('[data-action="close"], [data-action="delete"]')) button.click();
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
      byId('captionsOn').addEventListener('change', event => { if (event.target.checked) liveCaptions.start(); else { liveCaptions.stop(); transcriptKeeper.setStopped(true); } });
      byId('captionsPause').addEventListener('input', event => { liveCaptions.save({ pauseMs: Number(event.target.value) * 1000 }); this.renderBoothAndCaptions(); });
      byId('captionsPlace').addEventListener('change', event => { liveCaptions.save({ place: event.target.value }); liveCaptions.resend(); });
      byId('captionsNoFillers').addEventListener('change', event => liveCaptions.save({ noFillers: event.target.checked }));   // (the next words heard leave out um and euh)   // (top or bottom of the slide; the slide keeps its size)
      captionControls.wireSettings();   // offline state, download, translated languages (16-caption-controls)
      transcriptKeeper.wireSettings();   // Show captions on the slide, Keep a transcript, Transcripts… (16-transcript-keeper)
      byId('calmMotion').addEventListener('change', event => calmMotion.set(event.target.checked));
      byId('zoomReading').addEventListener('change', event => zoomReading.set(event.target.checked));   // (round 250: at high zoom, the words beside the slide)
      byId('btnEasyReading').addEventListener('click', () => this.easyReading());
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
        showToast(ui('settings.planUsed', { count: applyPlanSeconds(seconds, source !== 'talk' && !!talkRoutes.active) }));   // (a version's rehearsal becomes that version's times)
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
      const runs = rehearsals.shownRuns();
      return [['talk', ui('settings.planFromTalk')]].concat(runs.length > 1 ? [['average', ui('settings.planFromAverage')]] : [],
        runs.slice().reverse().map(run => ['run:' + run.at, ui('settings.planFromRun', { when: rehearsals.whenText(run.at) })]));
    },
    /** The seconds per slide name of a choice of planSources. */
    planSecondsOf(source) {
      if (source === 'talk') return realizedSecondsByName(buildRunReport());
      const runs = rehearsals.shownRuns();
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
      byId('printVersion').addEventListener('change', event => { talkRoutes.printAll = event.target.value === 'all'; });   // (Print from a presented copy: This version or All slides)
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

