//@ Section 13: the settings panel (SETTINGS_GROUPS, SETTINGS_ICONS, foldSearchText, settingsMatch, settingsPanel: opening, wiring the cards, the section list, search, reset; the object continues in 13-settings-panel-2).
//@ uses: printOnWhite, byId, whenIdle, CONFIG, ui, showToast, timePlan, rehearsals, themeLibrary, colorSettings, downloadFile, downloadJson, exportFileName, buildRunReport, importFile, buildPresentationCopy, projectorCheck, colorPicker, textEditor, boothMode, narratedPlay, liveCaptions, captionControls, fileSlug (from 02-state, 01-config, 03-helpers, 04-texts, 03c-interface, 10-timer, 10-rehearsals, 13-themes, 13-files-import, 13-copy-policy, 13-projector-check, 13-colour-picker, 14-texts, 16-booth-captions, 16-live-captions, 16-caption-translation)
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
  /** A text as the settings search compares it: accents and case left out, every run of other signs (spaces, dashes, quotes, commas) one space. */
  function foldSearchText(text) { return String(text || '').normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
  /** True when every word typed (`query`) starts a word of `text`, case and accents left out ("phone" is not found in "microphone"; an empty query matches everything). */
  function settingsMatch(query, text) {
    const folded = ' ' + foldSearchText(text);
    return foldSearchText(query).split(' ').filter(Boolean).every(word => folded.includes(' ' + word));
  }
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
      if (this.element.hidden && editorIsOpen()) editor.openThemeStep();   // (one undo step for the colours and theme changed here)
      this.render();
      byId('themeFold').open = colorSettings.hasOverrides();   // (the colours and fonts stay folded until someone changed a colour)
      if (byId('settingsSearch').value) this.search('');
      this.element.hidden = false;
      byId('settingsSections').scrollTop = 0;
      this.renderNav();   // (after the panel is shown: the cards have a place)
      if (!matchMedia('(pointer: coarse)').matches) { byId('settingsSearch').focus(); return; }   // (the keyboard starts in Find a setting; a touch screen opens no keyboard by itself)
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
      this.buildEstimateFields();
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
      onClick('btnResetEstimates', () => timePlan.reset());
      onClick('btnFitTalk', () => { if (timePlan.fitToTalk()) { this.render(); updatePresenterView(); showToast(ui('settings.fitTalkDone', { minutes: timePlan.talkMinutes() })); } });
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
      onClick('btnPrintInk', () => ink.printPdf());   // the slides with the lines drawn in this talk (section 9)
      onClick('btnClearInk', () => { ink.clearAll(); this.render(); });
      ['Slides', 'Handout'].forEach(kind => { const box = byId('printWhite' + kind); if (box) box.addEventListener('change', () => printOnWhite.set(kind.toLowerCase(), box.checked)); });   // (Print on white, kept in this browser)
      if (byId('btnPrintHandout')) onClick('btnPrintHandout', () => printFrom(true));
      onClick('btnPrintLines', () => printFrom('lines'));   // (the handout for the audience: writing lines, no notes)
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
      buttons.forEach(button => { button.classList.toggle('is-current', button === current); if (button === current) button.setAttribute('aria-current', 'true'); else button.removeAttribute('aria-current'); });
      if (current && current.parentElement.scrollWidth > current.parentElement.clientWidth) current.scrollIntoView({ inline: 'nearest', block: 'nearest' });   // (a phone: the strip shows the section you are in)
    },

    /** Shows only the cards whose texts (headings, notes, labels) or search words (data-keywords: English, Dutch and French) hold the words typed
        in the search field, case and accents left out; the More folds open while searching. An empty search shows every card again (Esc in the field empties it: settingsPanelKey). */
    search(query) {
      const searching = !!query.trim();
      byId('settingsSearch').value = query;
      const cards = Array.from(this.element.querySelectorAll('#settingsSections section'));
      cards.forEach(card => {
        const text = Array.from(card.querySelectorAll('[data-ui]'), part => part.textContent).join(' ') + ' ' + (card.dataset.keywords ? interfaceTexts.everyLanguage(card.dataset.keywords) : '');
        card.classList.toggle('is-filtered-out', !settingsMatch(query, text));
      });
      this.element.querySelectorAll('.settings-more').forEach(more => { more.open = searching; });
      byId('settingsNoMatch').hidden = !searching || cards.some(card => !card.hidden && !card.classList.contains('is-filtered-out'));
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

