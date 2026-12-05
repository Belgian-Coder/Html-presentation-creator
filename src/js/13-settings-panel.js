//@ Section 13: settingsPanel and projectorCheck.
//@ inside: const settingsPanel = { ... } (from 13-settings; the object ends here)
//@ uses: byId, CONFIG, colorSettings, themeLibrary, scenes, liveCaptions, showToast, formatMinutesSeconds (from 02-state, 01-config, 13-settings, 16-transcript-captions, 03-helpers, 10-timer-rehearsals)
//@ where: shared
    colorRows: [],        // { token, chip, hex, badge, against, min }
    stopThemePreview: null,   // ends the preview of the theme, palette or font under the pointer (watchGalleryPreview)
    paletteBase: null,    // the accent the palette suggestions start from (null: the accent on screen)
    paletteDark: null,    // true or false: the suggestions are for a dark or a light page (null: as the page is now)
    estimateInputs: [],   // one per slide
    realizedLabels: [],   // "took 1:06" next to each time field
    estimateTitles: [],   // the slide title next to each time field

    isOpen() { return !this.element.hidden; },
    open() {
      if (this.element.hidden) this.returnFocus = focusReturn.take(this.element);   // (where the keyboard goes back to)
      if (this.element.hidden && editorIsOpen()) editor.openThemeStep();   // (one undo step for the colours and theme changed here)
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
      if (editorIsOpen()) editor.closeThemeStep();
      clicker.cancel();   // (set-up or test of a clicker stops with the panel: no key press is held back from the talk)
      const target = toSlides ? null : this.returnFocus;
      this.returnFocus = null;
      focusReturn.restore(target);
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
      if (byId('btnExportTexts')) onClick('btnExportTexts', () => downloadFile(exportFileName('texts', 'json'), JSON.stringify(slideTexts.buildExport(), null, 2), 'application/json'));
      if (byId('btnResetTexts')) onClick('btnResetTexts', () => {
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
      const printFrom = withNotes => (hasEditor() && editorIsOpen() ? editor.exportPdf(withNotes) : printSlides(withNotes));   // (inside the editor: its own PDF export)
      onClick('btnPrintSlides', () => printFrom(false));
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

    /** Each card's heading gets a small picture tile (SETTINGS_ICONS, by the heading's text key). */
    buildHeads() {
      this.element.querySelectorAll('#settingsSections > section > h3').forEach(heading => {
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
    /** The first card of a group that is shown now (a group of cards that are all hidden has none). */
    firstCard(group) { return this.element.querySelector('#settingsSections > section[data-group="' + group + '"]:not([hidden])'); },
    /** The list shows only the groups that have a card; the one at the top of the scrolled list is marked. */
    renderNav() {
      const list = byId('settingsSections');
      const buttons = Array.from(byId('settingsNav').children).filter(button => { button.hidden = !this.firstCard(button.dataset.group); return !button.hidden; });
      const atEnd = list.scrollTop + list.clientHeight >= list.scrollHeight - 4;
      const current = atEnd ? buttons[buttons.length - 1] : buttons.filter(button => this.firstCard(button.dataset.group).offsetTop <= list.scrollTop + 40).pop();
      buttons.forEach(button => { button.classList.toggle('is-current', button === current); button.toggleAttribute('aria-current', button === current); });
      if (current && current.parentElement.scrollWidth > current.parentElement.clientWidth) current.scrollIntoView({ inline: 'nearest', block: 'nearest' });   // (a phone: the strip shows the section you are in)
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
    },

    /** The chips, hex codes and contrast badges in the colours on screen. */
    paintColors() {
      const colors = colorSettings.current(), grades = ['theme.gradeAAA', 'theme.gradeAA', 'theme.gradeLarge', 'theme.gradeLow'];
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
      ['btnExportReportCsv', 'btnExportReportJson', 'btnUseRealizedTimes'].forEach(id => { byId(id).disabled = !hasRun; });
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

    /** Says where the current settings come from, so a surprise is explainable. */
    renderSource() {
      const fromBrowser = [];
      if (storage.read(CONFIG.storageKeys.theme) || colorSettings.hasOverrides()) fromBrowser.push(ui('source.colours'));
      const savedTimes = Object.keys(storage.read(CONFIG.storageKeys.estimates) || {}).length;
      if (savedTimes) fromBrowser.push(ui('source.slideTimes', { count: savedTimes }));
      if (spotlightSettings.hasBrowserValues()) fromBrowser.push(ui('source.spotlight'));
      const changedTexts = slideTexts.changeCount() + Object.keys(interfaceTexts.overrides()).length;
      if (changedTexts) fromBrowser.push(ui('source.texts', { count: changedTexts }));
      byId('settingsThemeNote').textContent = ui(editorIsOpen() ? 'settings.themeNoteEditor' : 'settings.themeNote');
      byId('settingsSource').textContent = editorIsOpen() ? ui('source.editor') : fromBrowser.length
        ? ui('source.thisBrowser', { what: fromBrowser.join(ui('source.and')) })
        : ui('source.file');
    },

    /** Shows the current values. */
    render() {
      applyInterfaceTexts(this.element);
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
      const systemCalm = matchMedia('(prefers-reduced-motion: reduce)').matches && !calmMotion.isOn();   // (the system asks for less motion: the switch shows it on, with a hint)
      byId('calmMotion').checked = calmMotion.isOn() || systemCalm;
      byId('calmMotion').disabled = systemCalm;
      byId('calmMotion').nextElementSibling.lastElementChild.textContent = ui(systemCalm ? 'settings.calmSystem' : 'settings.calmHint');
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
      const preview = byId('spotPreview').style;   // the little slide shows the circle for real
      preview.setProperty('--spot-size', settings.sizePercent);
      preview.setProperty('--spot-dim', settings.dimPercent / 100);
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
        const left = element.closest('.speaker-notes, script, style, template, [aria-hidden="true"], .sr-only, .fx-bar-race > table');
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

