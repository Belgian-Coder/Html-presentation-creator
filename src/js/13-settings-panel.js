//@ Section 13: settingsPanel and projectorCheck.
//@ inside: const settingsPanel = { ... } (from 13-settings; the object ends here)
//@ uses: byId, CONFIG, colorSettings, themeLibrary, scenes, liveCaptions, showToast, formatMinutesSeconds (from 02-state, 01-config, 13-settings, 16-transcript-captions, 03-helpers, 10-timer-rehearsals)
//@ where: shared
    colorInputs: [],      // { token, input, hex }
    stopThemePreview: null,   // ends the preview of the theme under the pointer (watchGalleryPreview)
    estimateInputs: [],   // one per slide
    realizedLabels: [],   // "took 1:06" next to each time field
    estimateTitles: [],   // the slide title next to each time field

    isOpen() { return !this.element.hidden; },
    open() {
      if (this.element.hidden) this.returnFocus = focusReturn.take(this.element);   // (where the keyboard goes back to)
      this.render();
      this.element.hidden = false;
      byId('settingsSections').scrollTop = 0;
      this.renderNav();   // (after the panel is shown: the cards have a place)
      byId('btnCloseSettings').focus();
    },
    /** Closes the panel; the keyboard goes back to the control that opened it (`toSlides`: to the slides, as a clicker
        key closed it and goes on to the slides). */
    close(toSlides) {
      if (this.element.hidden) return;
      this.element.hidden = true;
      this.stopThemePreview();
      clicker.cancel();   // (set-up or test of a clicker stops with the panel: no key press is held back from the talk)
      const target = toSlides ? null : this.returnFocus;
      this.returnFocus = null;
      focusReturn.restore(target);
    },

    /** Creates the pickers, the time fields and the button actions once. */
    build() {
      this.buildNav();
      const card = this.element.querySelector('.settings-card');   // (a phone: Settings is a sheet from the bottom; the handle and the title pull it down, so does a tap beside it)
      [card.querySelector('.sheet-handle'), card.querySelector('.settings-header')].forEach(handle => pullSheet(handle, card, (dy, far) => { if (far && dy > 0) this.close(); }, () => phoneWidth.matches));
      this.element.addEventListener('pointerdown', event => { if (event.target === this.element) this.close(); });
      this.buildThemePane();
      this.buildColorPickers();
      this.buildEstimateFields();
      byId('routeSelect').addEventListener('change', event => talkRoutes.choose(event.target.value));   // the talk version presented (section 10)
      const onClick = (id, action) => byId(id).addEventListener('click', () => { action(); this.render(); updatePresenterView(); });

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
      byId('calmMotion').addEventListener('change', event => calmMotion.set(event.target.checked));   // (round 26B)

      // theme and colours (the tiles: buildThemePane)
      onClick('btnDeleteTheme', () => {
        const name = colorSettings.activeThemeName();
        if (!themeLibrary.isInBrowser(name)) return;
        themeLibrary.remove(name);
        colorSettings.reset();
        showToast(ui('toast.themeDeleted', { name }));
      });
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

      // time plan
      onClick('btnResetEstimates', () => timePlan.reset());
      onClick('btnUseRealizedTimes', () => {
        const secondsByName = realizedSecondsByName(buildRunReport());
        const count = Object.keys(secondsByName).length;
        const minimum = CONFIG.pace.minimumRealizedSeconds;
        if (!count) { showToast(ui('toast.noRealizedTimes', { seconds: minimum })); return; }
        if (!askToConfirm(ui('confirm.useRealizedTimes', { count, seconds: minimum }))) return;
        showToast(ui('import.runReport', { count: applyPlanSeconds(secondsByName) }) + '.');
      });

      // export and import
      onClick('btnExportPlan', () => downloadFile(exportFileName('time-plan', 'json'), JSON.stringify(buildTimePlanExport(), null, 2), 'application/json'));
      onClick('btnExportReportCsv', () => downloadFile(exportFileName('realized-times', 'csv'), runReportToSpreadsheet(buildRunReport()), 'text/csv'));
      onClick('btnExportReportJson', () => downloadFile(exportFileName('realized-times', 'json'), JSON.stringify(buildRunReport(), null, 2), 'application/json'));
      onClick('btnExportTexts', () => downloadFile(exportFileName('texts', 'json'), JSON.stringify(slideTexts.buildExport(), null, 2), 'application/json'));
      onClick('btnResetTexts', () => {
        if (!slideTexts.hasChanges() && !Object.keys(interfaceTexts.overrides()).length) return;
        if (!askToConfirm(ui('confirm.resetTexts'))) return;
        textEditor.resetAll();
      });
      onClick('btnExportTheme', () => {
        const theme = buildThemeExport();
        const slug = theme.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'theme';
        downloadFile(exportFileName('theme-' + slug, 'json'), JSON.stringify(theme, null, 2), 'application/json');
      });
      const fileInput = byId('importFile');
      byId('btnImport').addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', () => {
        if (fileInput.files[0]) importFile(fileInput.files[0]);
        fileInput.value = '';   // so the same file can be imported again
      });

      // presentation file
      onClick('btnPrintSlides', () => printSlides(false));
      onClick('btnPrintHandout', () => printSlides(true));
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
      byId('btnShowTemplates').hidden = !byId('slideTemplates');   // a copy without the editor has none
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

      clicker.setUp();   // Set up a clicker (round 17B)
      byId('btnProjectorCheck').addEventListener('click', () => { this.close(); projectorCheck.open(); });   // (a preview: nothing saved)
      if (hasPresenterView()) byId('btnTechCheck').addEventListener('click', () => { this.close(); openTechCheck(); });   // the Tech check (round 27B)
      byId('btnCloseSettings').addEventListener('click', () => this.close());
      // a click outside the card closes the panel (only when the press also started outside it,
      // so selecting text in a field and releasing outside does not close it)
      let pressStartedOutside = false;
      this.element.addEventListener('pointerdown', event => { pressStartedOutside = event.target === this.element; });
      this.element.addEventListener('click', event => {
        if (pressStartedOutside && event.target === this.element) this.close();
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
    /** The first card of a group that is shown now (a group of cards that are all hidden has none). */
    firstCard(group) { return this.element.querySelector('#settingsSections > section[data-group="' + group + '"]:not([hidden])'); },
    /** The list shows only the groups that have a card; the one at the top of the scrolled list is marked. */
    renderNav() {
      const list = byId('settingsSections');
      const buttons = Array.from(byId('settingsNav').children).filter(button => { button.hidden = !this.firstCard(button.dataset.group); return !button.hidden; });
      const atEnd = list.scrollTop + list.clientHeight >= list.scrollHeight - 4;
      const current = atEnd ? buttons[buttons.length - 1] : buttons.filter(button => this.firstCard(button.dataset.group).offsetTop <= list.scrollTop + 40).pop();
      buttons.forEach(button => { button.classList.toggle('is-current', button === current); button.toggleAttribute('aria-current', button === current); });
    },

    /** The theme tiles (a small slide in each theme's colours; the pointer or keyboard on one shows it for real until it leaves). */
    buildThemePane() {
      const pane = byId('themePane');
      this.stopThemePreview = watchGalleryPreview(pane, tile => colorSettings.preview(tile.dataset.preview));
      pane.addEventListener('click', event => {
        const tile = event.target.closest('[data-name]');
        if (!tile) return;
        const name = tile.dataset.name;
        this.stopThemePreview();   // (the theme shown by the pointer goes back first: the choice starts from the real one)
        if (colorSettings.hasOverrides() && !askToConfirm(ui('confirm.switchThemeLosesColours', { name }))) return;
        colorSettings.useTheme(name);
        this.render();
        pane.querySelector('.is-current')?.focus();
      });
    },

    buildColorPickers() {
      const pickers = byId('colorPickers');
      COLOR_SETTINGS.forEach(({ token, labelKey }) => {
        const row = document.createElement('label');
        row.className = 'swatch';
        const label = document.createElement('span');
        label.dataset.ui = labelKey;   // applyInterfaceTexts refills it after a text change
        label.textContent = ui(labelKey);
        const hex = document.createElement('output');
        const input = document.createElement('input');
        input.type = 'color';
        input.addEventListener('input', () => {   // live preview
          colorSettings.set(token, input.value);
          hex.textContent = input.value;
          this.renderThemeChoice();
        });
        row.append(input, label, hex);
        pickers.appendChild(row);
        this.colorInputs.push({ token, input, hex });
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
      byId('themeCurrent').textContent = ui('settings.themeLabel') + ': ' + (custom ? ui('theme.customNotSaved') : active);
      byId('btnDeleteTheme').disabled = custom || !themeLibrary.isInBrowser(active);
    },

    /** The realized times: refreshed every presenter tick while the panel is open. */
    renderRealized() {
      const hasRun = presenterTimer.initialized;
      ['btnExportReportCsv', 'btnExportReportJson', 'btnUseRealizedTimes'].forEach(id => { byId(id).disabled = !hasRun; });
      const report = buildRunReport();
      report.slides.forEach((slide, index) => {
        const label = this.realizedLabels[index];
        if (!label) return;   // backup slides have no time field
        const time = formatMinutesSeconds(slide.actualSeconds);
        label.textContent = slide.actualSeconds > 0 ? ui(slide.status === 'in progress' ? 'settings.realizedNow' : 'settings.realizedTook', { time }) : '';
        label.classList.toggle('is-over-time', slide.status === 'longer');
      });
      byId('realizedNote').textContent = hasRun
        ? ui('settings.realizedSoFar', { actual: formatMinutesSeconds(report.totals.actualSeconds), slides: report.totals.timedSlides,
          planned: formatMinutesSeconds(report.totals.plannedSecondsOfTimedSlides) })
        : ui('settings.realizedExplained');
    },

    /** Says where the current settings come from, so a surprise is explainable. */
    renderSource() {
      const fromBrowser = [];
      if (storage.read(CONFIG.storageKeys.theme) || colorSettings.hasOverrides()) fromBrowser.push(ui('source.colours'));
      const savedTimes = Object.keys(storage.read(CONFIG.storageKeys.estimates) || {}).length;
      if (savedTimes) fromBrowser.push(ui('source.slideTimes', { count: savedTimes }));
      if (spotlightSettings.hasBrowserValues()) fromBrowser.push(ui('source.spotlight'));
      const changedTexts = slideTexts.changeCount() + Object.keys(interfaceTexts.overrides()).length;
      if (changedTexts) fromBrowser.push(ui('source.texts', { count: changedTexts }));
      byId('settingsSource').textContent = fromBrowser.length
        ? ui('source.thisBrowser', { what: fromBrowser.join(ui('source.and')) })
        : ui('source.file');
    },

    /** Shows the current values. */
    render() {
      applyInterfaceTexts(this.element);
      this.estimateTitles.forEach((title, index) => { title.textContent = titleOf(scenes[index]); });
      talkRoutes.fillPicker(byId('routeSelect'), byId('routeSection'));
      this.estimateInputs.forEach((input, index) => input.closest('tr').classList.toggle('is-off-route', talkRoutes.isLeftOut(index)));   // (faint: not in the version presented)
      this.renderThemeChoice();
      this.colorInputs.forEach(({ token, input, hex }) => { input.value = hex.textContent = colorSettings.valueOf(token); });
      this.estimateInputs.forEach((input, index) => {
        if (input === document.activeElement) return;   // never overwrite what is being typed
        input.value = formatMinutesSeconds(timePlan.seconds[index]);
        input.classList.remove('is-invalid');
      });
      byId('estimateTotal').textContent = ui('settings.total', { time: formatMinutesSeconds(timePlan.totalMs() / 1000) });
      this.renderRealized();
      this.renderSource();
      this.renderNav();
      this.renderSpotlight();
      this.renderBoothAndCaptions();
      clicker.render();
      if (hasPresenterView()) { const cue = presenterView.cueOptions(); byId('cueStart').value = cue.start; byId('cueThumbs').checked = cue.thumbs; }   // (the cue sheet's fields)
      runSafely('rehearsals', () => rehearsals.renderView(byId('rehearsalView'), false));   // Settings › Rehearsals (section 10)
    },
    renderBoothAndCaptions() {
      byId('boothSeconds').value = boothMode.settings().slideSeconds;
      byId('narratedSection').hidden = !narratedPlay.hasAny();   // (Play narrated: only when a slide has a narration, round 24B)
      deckLanguages.renderSettings();   // (the language of the slides: only when the deck has a second language, round 25A)
      byId('captionsLanguage').value = liveCaptions.language();
      byId('captionsOn').checked = liveCaptions.on;
      byId('calmMotion').checked = calmMotion.isOn();
      byId('captionsOn').disabled = !liveCaptions.isSupported();
      byId('captionsUnsupported').hidden = liveCaptions.isSupported();
    },
    renderSpotlight() {
      const settings = spotlightSettings.current();
      byId('spotlightSize').value = settings.sizePercent;
      byId('spotlightSizeValue').textContent = settings.sizePercent + ' %';   // the slider shows a number, no text
      byId('spotlightDim').value = settings.dimPercent;
      byId('spotlightDimValue').textContent = settings.dimPercent + ' %';
      byId('spotlightFollow').checked = settings.followEnabled;
    },
  };

  /* ---- Projector check (Settings › Projector check): the slides as a washed-out projector shows them ----
     Lower contrast and raised blacks (a CSS filter on a still copy), a slight blur as seen from the back of the room,
     and the edges a projector may cut off (overscan). With the editor in the file each slide gets a size-and-contrast score
     from Check my slides' own contrast and size measures (editorTools.readingOf), worked out for the washed-out
     colours. Purely a preview: nothing is saved and nothing reaches the audience window. */
  const projectorCheck = {
    element: null,
    index: 0,
    options: { washed: true, blur: true, edges: true },
    look: { contrast: 0.62, brightness: 1.12, saturation: 0.8, blurPx: 2.4 },   // the projector (the score uses the same numbers)
    edgePercent: 5,                                                               // a projector may cut off this much at each edge

    isOpen() { return !!this.element && !this.element.hidden; },
    /** Opens the check on the current slide (in the editor: its selected slide). */
    open() {
      if (!this.element) this.build();
      let index = state.currentIndex;
      if (hasEditor() && editorIsOpen() && editor.selected) {
        const name = editor.selected.getAttribute('data-name');
        const found = scenes.findIndex(scene => scene.dataset.name === name);
        if (found >= 0) index = found;
      }
      modalWindow.show(this.element, this.element.querySelector('.projector-check-close'));
      this.show(Math.max(0, index));
    },
    close() {
      if (!this.isOpen()) return;
      modalWindow.hide(this.element);
      this.element.querySelector('.projector-check-stage').replaceChildren();
    },
    /** The overlay, once: the bar, the simulated screen with its edge frame, the slide buttons, options and score. */
    build() {
      const element = this.element = document.createElement('div');
      element.className = 'projector-check';
      element.hidden = true;
      element.setAttribute('aria-labelledby', 'projectorCheckTitle');
      modalWindow.wire(element);
      element.innerHTML =
        '<div class="projector-check-bar"><h2 id="projectorCheckTitle" data-ui="projector.title"></h2>' +
          '<span class="projector-check-note" data-ui="projector.note"></span>' +
          '<button class="projector-check-close" data-ui="projector.close"></button></div>' +
        '<div class="projector-check-view"><div class="projector-check-screen">' +
          '<div class="projector-check-stage still-slide"></div><div class="projector-check-edges" aria-hidden="true"></div></div></div>' +
        '<div class="projector-check-foot">' +
          '<button class="projector-check-previous" data-ui-title="projector.previous" data-ui-aria-label="projector.previous">‹</button>' +
          '<span class="projector-check-slide"></span>' +
          '<button class="projector-check-next" data-ui-title="projector.next" data-ui-aria-label="projector.next">›</button>' +
          ['washed', 'blur', 'edges'].map(option => '<label><input type="checkbox" data-option="' + option + '"> <span data-ui="projector.' + option + '"></span></label>').join('') +
          '<span class="projector-check-score" aria-live="polite"></span></div>';
      deck.appendChild(element);
      applyInterfaceTexts(element);
      element.querySelector('.projector-check-close').addEventListener('click', () => this.close());
      element.querySelector('.projector-check-previous').addEventListener('click', () => this.show(this.index - 1));
      element.querySelector('.projector-check-next').addEventListener('click', () => this.show(this.index + 1));
      element.querySelectorAll('[data-option]').forEach(input => {
        input.checked = this.options[input.dataset.option];
        input.addEventListener('change', () => {   // (the score and the edge marks follow what the preview shows)
          this.options[input.dataset.option] = input.checked;
          this.applyOptions();
          const copy = this.element.querySelector('.projector-check-stage > .scene');
          if (copy) this.renderScore(copy);
        });
      });
      window.addEventListener('resize', () => { if (this.isOpen()) this.fit(); });
    },
    /** Slide `index` (wraps around) as a still copy on the simulated screen, with its score. */
    show(index) {
      this.index = (index + scenes.length) % scenes.length;
      const scene = scenes[this.index];
      const stageBox = this.element.querySelector('.projector-check-stage');
      const copy = makeStillCopy(this.index);
      if (scene.hasAttribute('data-end-state')) copy.classList.add('is-finished');
      stageBox.dataset.slide = scene.dataset.name;
      stageBox.replaceChildren(copy);
      this.element.querySelector('.projector-check-slide').textContent = slideNumberText(this.index) + '. ' + titleOf(scene);
      this.applyOptions();
      this.fit();
      this.renderScore(copy);
    },
    /** The filter (washed-out, blur) and the edge frame, as the options say. */
    applyOptions() {
      const stageBox = this.element.querySelector('.projector-check-stage');
      const { contrast, brightness, saturation, blurPx } = this.look;
      const parts = (this.options.washed ? ['contrast(' + contrast + ')', 'brightness(' + brightness + ')', 'saturate(' + saturation + ')'] : [])
        .concat(this.options.blur ? ['blur(' + blurPx + 'px)'] : []);
      stageBox.style.filter = parts.join(' ');
      this.element.classList.toggle('shows-edges', this.options.edges);
      this.element.querySelector('.projector-check-edges').style.inset = this.edgePercent + '%';
    },
    /** The 1600 × 900 slide scaled to the simulated screen. */
    fit() {
      const screen = this.element.querySelector('.projector-check-screen');
      this.element.querySelector('.projector-check-stage').style.transform = 'scale(' + screen.clientWidth / CONFIG.stage.width + ')';
    },
    /** A colour as the washed-out projector shows it (the same steps as the CSS filter, without the saturation). */
    projected(colour) {
      const { contrast, brightness } = this.look;
      return [0, 1, 2].map(index => clamp(((colour[index] / 255 - 0.5) * contrast + 0.5) * brightness, 0, 1) * 255).concat(1);
    },
    /** The texts of the copy whose words reach into the edge a projector may cut off (marked on the copy). Measured on
        the words themselves (their line boxes), not on the element: a wide box with a short text is no problem. */
    textsAtEdge(copy) {
      copy.querySelectorAll('.is-at-projector-edge').forEach(element => element.classList.remove('is-at-projector-edge'));
      if (!this.options.edges) return [];
      const box = copy.getBoundingClientRect();
      const marginX = box.width * this.edgePercent / 100, marginY = box.height * this.edgePercent / 100;
      const found = [];
      const range = document.createRange();
      copy.querySelectorAll('*').forEach(element => {
        const left = element.closest('.speaker-notes, script, style, template, [aria-hidden="true"]');
        if ((left && left !== copy && copy.contains(left)) || found.some(outer => outer.contains(element))) return;   // (the copy itself is aria-hidden)
        const words = Array.from(element.childNodes).filter(node => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim());
        if (!words.length) return;
        const style = getComputedStyle(element);
        if (style.visibility === 'hidden' || Number(style.opacity) === 0) return;
        const atEdge = words.some(node => {
          range.selectNodeContents(node);
          return Array.from(range.getClientRects()).some(rect => rect.width > 0.5 && rect.height > 0.5 &&
            (rect.left < box.left + marginX || rect.right > box.right - marginX || rect.top < box.top + marginY || rect.bottom > box.bottom - marginY));
        });
        if (atEdge) found.push(element);
      });
      found.forEach(element => element.classList.add('is-at-projector-edge'));
      return found;
    },
    /** Size-and-contrast score 0-100 from Check my slides' measures of each text (size, and contrast on the projector), and why. */
    scoreOf(copy) {
      if (!hasEditor()) return null;
      const adjust = colour => this.options.washed ? this.projected(colour) : colour;   // (washed out off: the colours as they are)
      const texts = runSafely('projector check', () => editorTools.readingOfSlide(copy.dataset.name, adjust) || editorTools.readingOf(copy, adjust), []);
      if (!texts.length) return null;
      let total = 0, weight = 0, smallest = Infinity, lowest = Infinity;
      texts.forEach(text => {
        // size as read from the back of the room (px of the 1600 px wide slide), and the contrast left on the projector
        const size = text.px >= 28 ? 1 : text.px >= 22 ? 0.85 : text.px >= 18 ? 0.65 : 0.4;
        const contrast = text.projected === null ? 0.8 : Math.min(1, text.projected / text.need);   // (over a picture: not measured)
        const share = Math.sqrt(Math.max(1, text.chars));
        total += size * contrast * contrast * share;
        weight += share;
        smallest = Math.min(smallest, text.px);
        if (text.projected !== null) lowest = Math.min(lowest, text.projected);
      });
      return { score: Math.round(100 * total / weight), smallest: Math.round(smallest), lowest };
    },
    /** "Size and contrast 78 · hard at the back · smallest text 18 px · lowest contrast 2.9:1 · 1 text near the edge". */
    renderScore(copy) {
      const box = this.element.querySelector('.projector-check-score');
      const atEdge = this.textsAtEdge(copy).length;
      const result = this.scoreOf(copy);
      const parts = [];
      if (result) {
        const verdict = result.score >= 85 ? 'good' : result.score >= 65 ? 'fair' : 'poor';
        box.dataset.verdict = verdict;
        parts.push('<b>' + escapeHtml(ui('projector.score', { score: result.score })) + '</b> ' + escapeHtml(ui('projector.verdict_' + verdict)));
        parts.push(escapeHtml(ui('projector.smallest', { px: result.smallest })));
        if (result.lowest !== Infinity) parts.push(escapeHtml(ui('projector.lowest', { ratio: result.lowest.toFixed(1) })));
      } else {
        delete box.dataset.verdict;
        parts.push(escapeHtml(ui(hasEditor() ? 'projector.noText' : 'projector.noScore')));
      }
      if (atEdge) parts.push(escapeHtml(ui(atEdge === 1 ? 'projector.edgeOne' : 'projector.edgeMany', { count: atEdge })));
      box.innerHTML = parts.join(' · ');
      box.title = ui('projector.scoreHint');   // (what the number counts: size and contrast only)
    },
    /** Keys while it is open: arrows and a remote's buttons step through the slides, Esc closes; nothing reaches the slides. */
    onKey(event) {
      const active = document.activeElement;
      if (event.key === 'Escape') { event.preventDefault(); this.close(); return; }
      if (event.key === 'Tab') return;   // (the window keeps it inside: modalWindow)
      if ((event.key === ' ' || event.key === 'Enter') && active && this.element.contains(active) && active.matches('button, input')) return;   // (presses it)
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(event.key)) { event.preventDefault(); this.show(this.index + 1); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(event.key)) { event.preventDefault(); this.show(this.index - 1); }
      else if (event.key === 'Home') { event.preventDefault(); this.show(0); }
      else if (event.key === 'End') { event.preventDefault(); this.show(scenes.length - 1); }
    },
  };

  /** A setting changed in the other window (or another tab with this file). */
  function handleStorageChange(event) {
    if (event.key) storage.forget(event.key);
    if (event.key === clicker.STORE) clicker.load();   // the other window set up its clicker (round 17B)
    if (event.key === CONFIG.storageKeys.mediaCaptions) mediaCaptions.load();   // the other window switched the captions on or off (round 19A)
    const colorKeys = [CONFIG.storageKeys.colors, CONFIG.storageKeys.theme, CONFIG.storageKeys.themes];
    if (colorKeys.includes(event.key)) colorSettings.apply();
    if (event.key === CONFIG.storageKeys.spotlight) pointerTools.applySpotlightSettings();
    if (event.key === CONFIG.storageKeys.estimates) {
      timePlan.load();
      updatePresenterView();
    }
    if (event.key === CONFIG.storageKeys.slideTexts) slideTexts.reload();
    if (event.key === CONFIG.storageKeys.interfaceTexts) {
      interfaceTexts.reload();
      refreshInterfaceTexts();
    }
    if (settingsPanel.isOpen()) settingsPanel.render();
  }

