//@ Section 13: the settings panel, second part: the Look card (theme tiles, colours, palettes), the slide time fields and render.
//@ inside: const settingsPanel = { ... } (from 13-settings-panel-reset; the object ends here)
//@ uses: viewerPlace, calmMotion, printOnWhite, byId, CONFIG, storage, ui, timePlan, rehearsals, themeLibrary, colorSettings, paletteFrom, fontPairingAvailable, declaredFontFamilies, colorPicker, buildRunReport, boothMode, narratedPlay, liveCaptions, captionControls, formatMinutesSeconds, chapterMorph (from 08-chapter-morph, 02-state, 01-config, 03-helpers, 04-texts, 10-timer, 10-rehearsals, 13-themes, 13-colour-picker, 16-booth-captions, 16-live-captions, 16-caption-translation, 13-files-import, 16-narrated-play)
//@ where: shared
    /** The theme, palette and font tiles (the pointer or keyboard on one shows it for real until it leaves; a click keeps it). */
    buildThemePane() {
      const panes = [   // [id, the tile's value, keep it, try it out, [its card's name, its own name] for the Undo message]
        ['themePane', tile => tile.dataset.name, name => glide(() => this.keepTheme(name)),   // (a try-out begun while the fade waited, e.g. Tab to the next tile, ends first: the pick reads Match the system as it really is)
        name => colorSettings.tryOut(name), tile => [ui('settings.themeHeading'), themeLibrary.labelOf(tile.dataset.name)]],
        ['palettePane', tile => this.palettes()[tile.dataset.index].colors, colors => colorSettings.set(colors), colors => colorSettings.tryOut(colors), tile => [ui('theme.paletteHeading'), this.palettes()[tile.dataset.index].name]],
        ['fontPane', tile => fontPairingTokens(FONT_PAIRINGS[tile.dataset.index]), tokens => colorSettings.set(tokens), tokens => colorSettings.tryOut(tokens), tile => [ui('theme.fontsHeading'), fontPairingName(FONT_PAIRINGS[tile.dataset.index])]],
      ];
      const stops = panes.map(([id, valueOf, , tryOut]) => watchGalleryPreview(byId(id), tile => tryOut(valueOf(tile))));
      this.stopThemePreview = () => stops.forEach(stop => stop());
      panes.forEach(([id]) => watchGalleryArrows(byId(id)));   // (the arrows move along the tiles: each one the keyboard reaches is shown on the slide)
      panes.forEach(([id, valueOf, keep, , namesOf]) => byId(id).addEventListener('click', async event => {
        const tile = event.target.closest('.gallery-tile');
        if (!tile) return;
        this.stopThemePreview();   // (what the pointer showed goes back first: the choice, and the palettes made from the colours in use, start from the real one)
        const value = valueOf(tile), [name, chosen] = namesOf(tile);
        if (id === 'themePane' && colorSettings.hasOverrides() && !askToConfirm(ui('confirm.switchThemeLosesColours', { name: value }))) return;
        const before = this.themeState();
        await keep(value);
        if (!this.isOpen()) return;   // (closed while the fade ran: no redraw, focus or message)
        this.render();
        const query = byId('settingsSearch').value;
        if (query.trim()) this.search(query);   // (chosen from the search with Enter: the tiles were drawn again, the results stay and the keyboard stays in the field)
        else byId(id).querySelector('.is-current')?.focus();
        this.undoToast(ui('settings.undoChanged', { name, value: chosen }), () => this.putThemeState(before));
      }));
      byId('themeAuto').addEventListener('change', () => {   // Match the system: on follows the device's light or dark mode between two themes (a tile picked then sets that side); the message with Undo comes from wireUndo
        colorSettings.setAuto(byId('themeAuto').checked);
        this.render();
      });
      const startFrom = (base, dark) => { this.paletteBase = base; this.paletteDark = dark; this.renderLook(); };
      byId('paletteAccent').addEventListener('click', event => colorPicker.open(event.currentTarget, this.paletteSource().accent, value => startFrom(value, this.paletteSource().dark)));
      byId('paletteDark').addEventListener('click', () => startFrom(this.paletteSource().accent, true));
      byId('paletteLight').addEventListener('click', () => startFrom(this.paletteSource().accent, false));
    },

    /** A picked theme kept; when Settings closed before the fade reached it, the open editor gets it as an undo step of its own. */
    keepTheme(name) {
      this.stopThemePreview();
      const keep = () => (colorSettings.auto() ? colorSettings.chooseSide(name) : colorSettings.useTheme(name));
      if (!editorIsOpen() || this.isOpen()) { keep(); return; }
      editor.ownThemeStep(keep);
      editor.themeStep = null;
    },

    /** Easy reading: one press sets what helps most people read slides with ease (the High contrast theme, a plain open font, Calm motion); Undo puts it all back. Nothing is fetched. */
    easyReading() {
      const before = this.themeState(), calmBefore = calmMotion.isOn();
      const wasEasy = settingsQuick.easyOn();
      if (themeLibrary.colorsOf('High contrast')) colorSettings.useTheme('High contrast');   // (Match the system goes off: its light side would hide High contrast)
      colorSettings.set(fontPairingTokens(FONT_PAIRINGS.find(pairing => pairing[1] === 'Red Hat Text')));
      calmMotion.set(true);
      const kept = storage.read(CONFIG.storageKeys.easyReading);
      if (!(wasEasy && kept)) storage.write(CONFIG.storageKeys.easyReading, { theme: before, calm: calmBefore });   // (kept in this browser: Easy reading off after a reload still knows what it changed; a second press keeps the first)
      this.render();
      this.undoToast(ui('settings.easyDone'), () => { this.putThemeState(before); calmMotion.set(calmBefore); storage.write(CONFIG.storageKeys.easyReading, kept); this.render(); });
    },
    /** Easy reading off (the Quick tile's switch, round 255): only what Easy reading itself changed goes back (the theme, colours and Calm motion from before it was put on); a High contrast or Calm motion picked by hand stays. Undo puts it on again. */
    easyReadingOff() {
      const kept = storage.read(CONFIG.storageKeys.easyReading), now = this.themeState(), calmNow = calmMotion.isOn();
      if (kept && Array.isArray(kept.theme)) { this.putThemeState(kept.theme); calmMotion.set(!!kept.calm); }
      storage.write(CONFIG.storageKeys.easyReading, null);
      this.render();
      this.undoToast(ui('settings.easyOff'), () => { this.putThemeState(now); calmMotion.set(calmNow); storage.write(CONFIG.storageKeys.easyReading, kept); this.render(); });
    },
    /** The theme and single colours this browser keeps now (themeState and putThemeState: the Undo of a theme, palette, font or colour). */
    themeState() { return [storage.read(CONFIG.storageKeys.theme), storage.read(CONFIG.storageKeys.colors), storage.read(CONFIG.storageKeys.themeAuto)]; },
    /** Keeps the theme and colours of themeState again and shows them. */
    putThemeState([theme, colours, auto]) {
      storage.write(CONFIG.storageKeys.theme, theme);
      storage.write(CONFIG.storageKeys.colors, colours);
      storage.write(CONFIG.storageKeys.themeAuto, auto === undefined ? null : auto);
      colorSettings.choose();   // (the chosen tile holds the keyboard and tries its theme out: that ends here)
      colorSettings.apply();
      colorSettings.tell();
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
        chip.setAttribute('aria-label', ui(labelKey));
        chip.setAttribute('aria-haspopup', 'dialog');
        chip.addEventListener('click', () => {
          const before = this.themeState();   // (Undo: the colour as it was before the picker opened)
          colorPicker.open(chip, colorSettings.valueOf(token), value => {
            colorSettings.set({ [token]: value });
            this.renderLook();
            clearTimeout(this.colourUndoTimer);   // (one message when the picking rests, not one per move)
            const picked = JSON.stringify(this.themeState());   // (a theme, palette or reset chosen since: no message, its Undo would take that away)
            this.colourUndoTimer = setTimeout(() => { if (JSON.stringify(this.themeState()) === picked) this.undoToast(ui('settings.undoChanged', { name: ui(labelKey), value }), () => this.putThemeState(before)); }, 500);
          });
        });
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

    /** One time field per slide of the plan (planSlides: backup slides are not planned), with its title and the realized time; made again when the slides change (the editor's talk). */
    buildEstimateFields() {
      const slides = this.planNames(), names = slides.join('\n');   // (round 249: the names only; the headings are read when the fold opens, renderTimes)
      if (names === this.estimateNames) return;
      this.estimateNames = names;
      const list = byId('estimateInputs');
      this.estimateRows = slides.map((name, index) => {
        const row = document.createElement('tr'), group = document.createElement('tr');
        group.className = 'estimate-group'; group.hidden = true;   // (the chapter's name above its first slide: a muted row, filled by renderTimes)
        group.appendChild(document.createElement('td')).colSpan = 4;
        const [number, title, field, realized] = [1, 2, 3, 4].map(() => row.appendChild(document.createElement('td')));
        const input = document.createElement('input');
        number.textContent = index + 1;
        field.appendChild(input);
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
          input.value = formatMinutesSeconds(this.planSecondsByName()[name] || 0);
          input.classList.remove('is-invalid');
          input.setAttribute('aria-invalid', 'false');
        });
        input.addEventListener('change', event => {
          const seconds = parseMinutesSeconds(input.value);
          if (seconds === null) { event.stopPropagation(); return; }   // (keep the old value until the text is valid: nothing changed, so no Undo message)
          input.value = formatMinutesSeconds(seconds);   // "90" becomes "1:30"
          timePlan.setMany({ [name]: seconds });   // (with the editor open: in its slides too, one undo step)
          this.render();
          updatePresenterView();
        });
        return { name, row, group, input, title, realized };
      });
      list.replaceChildren(...this.estimateRows.flatMap(item => [item.group, item.row]));
    },
    /** The slides of the time plan: [{ name, title, seconds, off }]: the talk open in the editor (its slides, titles and times), else this page's main slides (off: left out of the version presented). */
    planSlides() {
      if (editorIsOpen()) return rehearsals.slideList(true).map(slide => ({ name: slide.name, title: slide.title, heading: slide.heading, seconds: slide.planSeconds, off: false }));
      return scenes.slice(0, mainSlideCount).map((scene, index) => ({ name: scene.dataset.name, title: titleOf(scene), heading: slideHeadingOf(scene), seconds: timePlan.seconds[index], off: talkRoutes.isLeftOut(index) }));
    },
    /** The names of the plan's slides, as planSlides gives them, without reading a heading (the rows are made at start-up). */
    planNames() { return editorIsOpen() ? this.planSlides().map(slide => slide.name) : scenes.slice(0, mainSlideCount).map(scene => scene.dataset.name); },
    /** The planned seconds of the plan's slides by name. */
    planSecondsByName() { return Object.fromEntries(this.planSlides().map(slide => [slide.name, slide.seconds])); },
    /** The planned length of the talk in seconds: the editor's talk while it is open (its presented slides), else this page's plan. */
    planTotalSeconds() { return editorIsOpen() ? editor.presentedScenes().reduce((sum, scene) => sum + plannedSeconds(scene), 0) : timePlan.totalMs() / 1000; },

    /** The theme tiles with the one in use marked ("Custom (not saved)" while single colours were changed). */
    renderThemeChoice() {
      const active = colorSettings.activeThemeName();
      const custom = colorSettings.hasOverrides() || !active;
      byId('themePane').innerHTML = themeLibrary.usableNames().map(name => themeLibrary.tileHtml(name, !custom && name === active, '')).join('');
      const auto = colorSettings.auto();   // (Match the system: a sun on the theme used in light mode, a moon on the one for dark mode)
      byId('themeAuto').checked = !!auto;
      byId('themeAutoHint').textContent = auto ? ui('settings.themeAutoHintOn', { light: themeLibrary.labelOf(auto.light), dark: themeLibrary.labelOf(auto.dark) }) : ui('settings.themeAutoHint');
      byId('themePane').classList.toggle('is-auto', !!auto);
      if (auto) [['sun', auto.light, 'settings.themeSideLight'], ['moon', auto.dark, 'settings.themeSideDark']].forEach(([icon, name, key]) => {
        const tile = Array.from(byId('themePane').querySelectorAll('.gallery-tile')).find(item => item.dataset.name === name);
        if (tile) { tile.insertAdjacentHTML('beforeend', '<span class="theme-side" aria-hidden="true">' + uiIcon(icon) + '</span>'); tile.title += ' (' + ui(key) + ')'; }
      });
      byId('themeCurrent').textContent = custom ? ui('settings.themeCurrent', { name: ui('theme.customNotSaved') }) : '';   // (a ticked tile already says which theme)
      const deletable = !custom && themeLibrary.isInBrowser(active);
      byId('btnDeleteTheme').disabled = byId('btnDeleteTheme').hidden = !deletable;   // (a built-in theme cannot be deleted: no button for it)
    },

    /** The editing area of the Look card: swatches with contrast badges, the palette suggestions and the font pairings, in the colours on screen. */
    renderLook() {
      this.lookStale = false;
      this.renderThemeChoice();
      this.paintColors();
      const { accent, dark } = this.paletteSource(), look = colorSettings.look();
      byId('paletteAccent').style.background = accent;
      byId('paletteAccent').setAttribute('aria-label', ui('theme.chipLabel', { name: ui('theme.paletteStart'), hex: accent }));
      byId('paletteDark').setAttribute('aria-pressed', dark);
      byId('paletteLight').setAttribute('aria-pressed', !dark);
      byId('palettePane').innerHTML = this.palettes().map(({ name, colors }, index) =>
        galleryTileHtml({ attrs: 'data-index="' + index + '"', name, preview: 'palette ' + index, demo: themeLibrary.demoHtml(Object.assign({}, look, colors)) })).join('');
      const families = declaredFontFamilies();
      byId('fontPane').innerHTML = FONT_PAIRINGS.map((pairing, index) => {
        if (!fontPairingAvailable(pairing, families)) return '';   // (a copy that left this pairing's fonts out: it would show in system fonts)
        const tokens = fontPairingTokens(pairing), font = token => ' style="font-family: ' + escapeHtml(tokens[token]) + '"';
        return galleryTileHtml({ attrs: 'data-index="' + index + '"', name: fontPairingName(pairing), preview: 'font ' + index,
          current: look['--font-display'] === tokens['--font-display'] && look['--font-body'] === tokens['--font-body'],
          demo: '<span class="gallery-demo gallery-fonts" aria-hidden="true"><b' + font('--font-display') + '>Aa</b><small' + font('--font-body') + '>' + escapeHtml(ui('theme.fontSample')) + '</small></span>' });
      }).join('');
      byId('fontPane').hidden = byId('fontPane').previousElementSibling.hidden = editorIsOpen() || !byId('fontPane').children.length;   // (in the editor: one place for fonts, its All slides tab)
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
      if (!byId('timesFold').open) return;   // (drawn when the fold opens: renderTimes)
      const hasRun = presenterTimer.initialized;
      ['btnExportReportCsv', 'btnExportReportJson'].forEach(id => { byId(id).disabled = !hasRun; });
      const report = buildRunReport();
      const byName = new Map(report.slides.map(slide => [slide.name, slide]));
      this.estimateRows.forEach(({ name, realized: label }) => {
        const slide = byName.get(name);
        if (!slide) { label.textContent = ''; return; }   // (a slide new in the editor: no time yet)
        const time = formatMinutesSeconds(slide.actualSeconds);
        label.textContent = slide.actualSeconds > 0 ? ui(slide.status === 'in progress' ? 'settings.realizedNow' : 'settings.realizedTook', { time }) : '';
        label.classList.toggle('is-over-time', slide.status === 'longer');
      });
      if (byId('realizedNote')) byId('realizedNote').textContent = hasRun
        ? ui('settings.realizedSoFar', { actual: formatMinutesSeconds(report.totals.actualSeconds), slides: report.totals.timedSlides,
          planned: formatMinutesSeconds(report.totals.plannedSecondsOfTimedSlides) })
        : ui('settings.realizedExplained');
    },

    /** What this browser keeps of its own for this presentation (the theme or colours, slide times, spotlight, the glide turned off, changed texts), as words. */
    browserValues() {
      const fromBrowser = [];
      if (storage.read(CONFIG.storageKeys.theme) || colorSettings.auto() || colorSettings.hasOverrides()) fromBrowser.push(ui('source.colours'));
      const savedTimes = this.keptVersionTimes().reduce((sum, [, kept]) => sum + Object.keys(kept).length, Object.keys(storage.read(CONFIG.storageKeys.estimates) || {}).length);
      if (savedTimes) fromBrowser.push(ui('source.slideTimes', { count: savedTimes }));
      if (spotlightSettings.hasBrowserValues()) fromBrowser.push(ui('source.spotlight'));
      if (!chapterMorph.isOn()) fromBrowser.push(ui('source.glide'));
      const changedTexts = slideTexts.changeCount() + Object.keys(interfaceTexts.overrides()).length;
      if (changedTexts) fromBrowser.push(ui('source.texts', { count: changedTexts }));
      if (calmMotion.isOn() || storage.read(CONFIG.storageKeys.talkMinutes) !== null || ['talk', 'look', 'voice', 'files', 'advanced'].some(page => this.extrasChanged(page))) fromBrowser.push(ui('source.options'));   // (round 273: the page switches and choices)
      const pictures = Array.from(imageSwaps.swapped.keys()).filter(key => imageSwaps.itemByKey(key)).length;
      if (pictures) fromBrowser.push(ui('source.pictures', { count: pictures }));
      if (viewerPlace.kept()) fromBrowser.push(ui('source.place'));   // (round 255: a copy for viewing: the slide to go on at and the slides seen)
      return fromBrowser;
    },
    /** Says where the current settings come from, so a surprise is explainable; Reset everything kept in this browser shows when there is something. */
    renderSource() {
      const fromBrowser = editorIsOpen() ? [] : this.browserValues();
      byId('btnResetBrowser').disabled = !fromBrowser.length;
      const themeNote = byId('settingsThemeNote');
      themeNote.dataset.ui = editorIsOpen() ? 'settings.themeNoteEditor' : 'settings.themeNote';   // (data-ui: a later applyInterfaceTexts keeps it)
      themeNote.textContent = ui(themeNote.dataset.ui);
      const themeMore = byId('settingsThemeNoteMore');   // (its How it works: saved in the file, in this browser, or also for the audience window)
      themeMore.dataset.ui = editorIsOpen() ? 'settings.themeNoteMoreEditor' : hasPresenterView() ? 'settings.themeNoteMore' : 'settings.themeNoteMoreViewer';
      themeMore.textContent = ui(themeMore.dataset.ui);
      byId('settingsSource').textContent = editorIsOpen() ? ui('source.editor') : fromBrowser.length
        ? ui('source.thisBrowser', { what: fromBrowser.join(ui('source.and')) })
        : ui('source.file');
    },

    /** Shows the current values. */
    /** One line at the top when this browser keeps nothing (storage blocked or full): what is set here goes when the page closes. */
    renderStorageNote() {
      let note = byId('storageBlockedNote');
      if (!storage.blocked()) { if (note) note.remove(); return; }
      if (!note) {
        note = document.createElement('p');
        note.id = 'storageBlockedNote';
        note.className = 'settings-note settings-storage-note';
        note.setAttribute('role', 'status');
        byId('settingsSections').prepend(note);
      }
      note.textContent = ui('settings.storageBlocked');
    },
    /** Draws the panel's texts, page labels and every card's state again (after a language, theme or content change). */
    render() {
      this.rendered = true;   // (round 255: Go to… reads the cards only after this: which apply to this copy is known then)
      applyInterfaceTexts(this.element);
      this.renderStorageNote();
      this.element.querySelectorAll('.settings-page').forEach(page => { page.dataset.label = ui(SETTINGS_GROUPS.find(([id]) => id === page.dataset.page)[2]); });   // (the page's name over its cards while searching)
      talkRoutes.fillPicker(byId('routeSelect'), byId('routeSection'));
      byId('printVersionField').hidden = !talkRoutes.active || editorIsOpen();   // (the version to print: the one that plays or all slides, only while one plays; the editor has its own choice)
      byId('printVersion').value = talkRoutes.printAll ? 'all' : 'this';
      rehearsals.drawVersionBars(byId('routeSection'));   // (round 252: each version's plan and its last rehearsal as a thin bar)
      if (this.page === 'look' || byId('settingsSections').classList.contains('is-searching')) this.renderLook();
      else this.lookStale = true;   // (the tiles are drawn when the Look page shows: showPage)
      byId('btnPrintInk').hidden = !ink.anyOnSlides(); byId('btnClearInk').hidden = !ink.any();   // (only after something was drawn in the talk; the PDF prints the slides' lines, not a board's)
      if (byId('printKindNotes')) {   // (a handout with notes needs a note of the speaker's own somewhere)
        byId('printKindNotes').hidden = byId('printKindNotes').disabled = !scenes.some(scene => notesOf(scene, false, 'handout'));
        if (byId('printKind').value === 'notes' && byId('printKindNotes').disabled) byId('printKind').value = 'slides';
      }
      this.renderTimes();
      const total = this.planTotalSeconds(), [totalKey, totalValues] = planTotalText(total, timePlan.talkMinutes());
      byId('estimateTotal').textContent = ui(totalKey, totalValues);
      byId('estimateTotal').classList.toggle('is-over-time', totalKey === 'settings.totalOver');
      const talkSeconds = timePlan.talkMinutes() * 60;   // (a plan that is 30 s or more off the talk length: Spread over N min)
      byId('btnFitTalk').hidden = !talkSeconds || Math.abs(total - talkSeconds) < 30;
      byId('btnFitTalk').textContent = ui('settings.fitTalk', { minutes: timePlan.talkMinutes() });
      if (byId('talkMinutes') !== document.activeElement) byId('talkMinutes').value = timePlan.talkMinutes() || '';
      byId('talkMinutes').placeholder = String(Math.max(1, Math.round(total / 60)));   // (no length set: the plan's, worked out again as slides come and go)
      const planSource = byId('planSource'), chosen = planSource.value;
      planSource.replaceChildren(...this.planSources().map(([value, label]) => new Option(label, value, false, value === chosen)));
      this.renderSource();
      this.renderNav();
      this.renderSpotlight();
      this.renderBoothAndCaptions();
      clicker.render();
      ['Slides', 'Handout'].forEach(kind => { const box = byId('printWhite' + kind); if (box) box.checked = printOnWhite.isOn(kind.toLowerCase()); });
      if (hasPresenterView()) { const cue = presenterView.cueOptions(); byId('cueStart').value = cue.start; byId('cueThumbs').checked = cue.thumbs; }   // (the cue sheet's fields)
      this.renderRehearsals();
      this.renderStates();
    },
    /** The time of each slide (title, plan, time taken), only while its fold is open: the opening of Settings stays short with many slides (the fold's toggle draws it). */
    renderTimes() {
      if (!byId('timesFold').open) return;
      this.buildEstimateFields();   // (the editor's talk may have other slides)
      const slides = this.planSlides(), starts = estimateGroups(slides);
      slides.forEach((slide, index) => {
        const { row, group, title, input } = this.estimateRows[index];
        title.textContent = slide.heading || slide.title;   // (the slide's own heading: the slides of one chapter differ)
        group.hidden = !starts[index]; group.firstChild.textContent = slide.title;
        row.classList.toggle('is-off-route', slide.off);   // (faint: not in the version presented)
        if (input === document.activeElement) return;   // never overwrite what is being typed
        input.value = formatMinutesSeconds(slide.seconds);
        input.classList.remove('is-invalid');
      });
      this.renderRealized();
    },
    /** Settings › Rehearsals (section 10), drawn once its page shows (or a search shows every page), after the panel's first
        frame: a long list of runs never holds up the opening. */
    renderRehearsals() {
      if (this.rehearsalsDue) return;
      this.rehearsalsDue = true;
      const drawn = this.rehearsalsDrawn;
      requestAnimationFrame(() => setTimeout(() => {
        this.rehearsalsDue = false;
        if (this.rehearsalsDrawn !== drawn) return;   // (drawn meanwhile, e.g. by See report: a second draw would take the keyboard off its button)
        if (this.element.hidden || (this.page !== 'talk' && !byId('settingsSections').classList.contains('is-searching'))) { this.rehearsalsStale = true; return; }
        this.drawRehearsals();
      }));
    },
    /** Draws Settings › Rehearsals now. */
    drawRehearsals() {
      this.rehearsalsStale = false;
      this.rehearsalsDrawn = (this.rehearsalsDrawn || 0) + 1;
      runSafely('rehearsals', () => rehearsals.renderView(byId('rehearsalView'), false));
    },
    /** Shows the booth mode, narration, slide language and live-caption cards in their current state. */
    renderBoothAndCaptions() {
      byId('boothSeconds').value = boothMode.settings().slideSeconds;
      byId('narratedSection').hidden = !narratedPlay.hasAny();   // (Play narrated: only when a slide has a narration)
      deckLanguages.renderSettings();   // (the language of the slides: only when the deck has a second language)
      byId('captionsLanguage').value = liveCaptions.language();
      byId('captionsOn').checked = liveCaptions.on;
      const pause = liveCaptions.pauseMs() / 1000;
      byId('captionsPause').value = pause;
      byId('captionsPlace').value = liveCaptions.placeChoice();
      byId('captionsNoFillers').checked = liveCaptions.hidesFillers();
      byId('captionsPauseValue').textContent = ui('settings.captionsPauseValue', { seconds: pause.toLocaleString(document.documentElement.lang || undefined) });
      const systemCalm = matchMedia('(prefers-reduced-motion: reduce)').matches && !calmMotion.isOn();   // (the system asks for less motion: the switch shows it on, with a hint)
      byId('calmMotion').checked = calmMotion.isOn() || systemCalm;
      byId('letterKeys').checked = letterKeys.isOn();
      byId('zoomReading').checked = zoomReading.isOn();
      byId('calmMotion').disabled = systemCalm;
      const calmHint = byId('calmHint');
      calmHint.dataset.ui = systemCalm ? 'settings.calmSystem' : 'settings.calmHint';   // (data-ui: a later applyInterfaceTexts keeps it)
      calmHint.textContent = ui(calmHint.dataset.ui);
      byId('captionsOn').disabled = !liveCaptions.isSupported();
      byId('captionsUnsupported').hidden = liveCaptions.isSupported();
      captionControls.refresh();
      transcriptKeeper.renderSettings();   // (Show captions on the slide, Keep a transcript)
      this.renderStates();
    },
    /** Shows the spotlight settings (size, dim, follow) and its little preview. */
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

