//@ Section 17: editor methods for the panel's section folds, the transition tiles, the Slide tab, the themes gallery and panel changes, second half of 17-editor-panel.
//@ inside: const editor = { ... } (from 17-editor-panel-tabs)
//@ uses: slideChapters, editor, escapeHtml, editorTools, editorCanvas, deck, editorLayers, showToast, scenes, internetBadge, settingsPanel, whenIdle, fitHeroTitles, scaleThumbnailsNow (from 17-editor-core-editor, 03-helpers, 19-tools-animations-2, 18-editor-canvas, 02-state, 20-editor-extras, 03c-interface, 13-settings-panel, 07-cover-title, 17-editor-layouts)
//@ where: editor-only
    /** A click on a section's heading: folds or opens it, and remembers that. */
    toggleSection(head) {
      const folded = head.querySelector(':scope > button').getAttribute('aria-expanded') === 'true';
      this.setFolded(head, folded);
      const all = this.foldedSections();
      all[head.dataset.section] = folded;
      try { localStorage.setItem('presentation-editor.folded', JSON.stringify(all)); } catch (e) { /* not remembered */ }
    },
    /** Opens the folded section a field sits in (Ctrl+K found it there), without remembering it. */
    unfoldAround(control) {
      const details = control && control.closest('details');
      if (details && !details.open) details.open = true;   // (More text options)
      const section = control && control.closest('.editor-section');
      if (section && section.hidden && section.previousElementSibling) this.setFolded(section.previousElementSibling, false);
    },
    /** The Slide tab's notes field; folded under one line while the notes show under the slide (round 253: one place to type them at a time). */
    notesFieldHtml(scene) {
      const field = this.field('editor.slideNotes', '<textarea rows="8" data-slide-field="notes">' + escapeHtml(this.notesToText(scene)) + '</textarea>', ui('editor.slideNotesNote'));
      return editorNotesPane.shown() ? '<details class="editor-more-text" data-more="slideNotesField"><summary>' + escapeHtml(ui('editor.notesFieldFolded')) + '</summary>' + field + '</details>' : field;
    },
    /** A named field: its label, the control, an optional note that describes it and an optional Needs internet mark ('always' or 'first'). */
    field(label, inputHtml, note, internet) {
      const number = inputHtml.match(/<input type="number"[^>]*>/), scrubs = number && !/disabled|data-step-by/.test(number[0]);   // (a number's name can be dragged; a stepper's cannot)
      const name = '<span>' + escapeHtml(ui(label)) + internetBadge(internet) + '</span>';
      if (!note) return '<label class="editor-field' + (scrubs ? ' has-number' : '') + '">' + name + inputHtml + '</label>';
      const id = 'fieldNote' + (this.noteCount = (this.noteCount || 0) + 1);   // the note describes the field (aria-describedby); it is left out of the field's name
      const described = /aria-describedby/.test(inputHtml) ? inputHtml : inputHtml.replace(/<(input|select|textarea)\b/, match => match + ' aria-describedby="' + id + '"');
      return '<label class="editor-field' + (scrubs ? ' has-number' : '') + '">' + name + described + '<small id="' + id + '" aria-hidden="true">' + escapeHtml(note) + '</small></label>';
    },
    /** The name of a transition as people read it. */
    transitionLabel(value) { return ui('editor.transition' + (value || 'slide').replace(/^./, c => c.toUpperCase())); },
    /** The pane of the slide's transitions: a little demo of each (an old slide A, a new slide B). */
    transitionGalleryHtml() {
      const current = this.selected.getAttribute('data-transition') || '';
      return editorGallery.group(ui('editor.slideTransition'), TRANSITION_KINDS.map(value => editorGallery.tile({
        attrs: 'data-action="pick-transition" data-value="' + value + '" data-kind="' + (value || 'slide') + '"',
        demo: editorGallery.transitionDemo,
        name: this.transitionLabel(value).replace(/\s*\([^()]*\)$/, ''), current: value === current, preview: 't:' + value })).join(''));
    },
    /** The slide's transition (one undo step); the one it has already: it plays again. */
    setTransition(value) {
      const scene = this.selected;
      if (!scene) return;
      if ((scene.getAttribute('data-transition') || '') === value) { editorLayers.previewTransition(); return; }
      this.nextLabel = ui('editor.transitionPick');
      this.edit(() => { if (value) scene.setAttribute('data-transition', value); else scene.removeAttribute('data-transition'); }, { node: scene });
      editorLayers.previewTransition();   // you see it at once (section 20)
    },
    /** Two tiles under the slide's name: its picture (opens the layouts) and its transition playing (opens the transitions; the pictures of all are in its pane). */
    slideLookHtml(scene) {
      const kind = scene.getAttribute('data-transition') || '';
      const transition = this.transitionLabel(kind).replace(/\s*\([^()]*\)$/, '');
      return editorGallery.group(ui('editor.slideLookHeading'),
        editorGallery.tile({ attrs: 'data-action="change-layout" data-look="layout" data-ui-title="editor.changeLayoutTooltip" aria-label="' + escapeHtml(ui('editor.changeLayout')) + '"', current: null, name: ui('editor.layoutTileName'),
          demo: '<span class="gallery-demo gallery-slide-now" aria-hidden="true"><i class="editor-thumb still-slide"><i class="editor-thumb-stage"></i></i></span>' }) +
        editorGallery.tile({ attrs: 'data-action="bar-transition" data-look="transition" data-kind="' + (kind || 'slide') + '" aria-haspopup="true" data-ui-title="editor.chooseTransition" aria-label="' + escapeHtml(ui('editor.transitionTileLabel', { name: transition })) + '"', current: null, name: transition,
          demo: editorGallery.transitionDemo }), 2) + this.transitionControlsHtml(scene);
    },
    /** Under the transition tile: its speed, a preview, and the deck-wide actions. */
    transitionControlsHtml(scene) {
      return this.field('editor.transitionSpeed', '<select data-slide-field="transitionSpeed">' + ['slow', '', 'fast'].map(value => '<option value="' + value + '"' + (value === (scene.getAttribute('data-transition-speed') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.transitionSpeed_' + (value || 'normal'))) + '</option>').join('') + '</select>') +
        '<div class="editor-buttons"><button type="button" data-action="preview-transition" data-ui="editor.previewTransition" data-ui-title="editor.previewTransitionTooltip"></button></div>' +
        '<details class="editor-more-text" data-more="slideTransition"><summary>' + escapeHtml(ui('editor.moreTransitionOptions')) + '</summary>' +   // (the expert switches: a first-time author sees the speed and the preview only)
        '<label class="editor-check"><input type="checkbox" data-slide-field="opening"' + (scene.getAttribute('data-opening') === 'cinematic' ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.openingCinematic')) + '</span></label>' +
        '<label class="editor-check"><input type="checkbox" data-deck-field="smartTransitions"' + (this.model.getElementById('deck').hasAttribute('data-smart-transitions') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.smartTransitions')) + '</span></label>' +
        '<div class="editor-buttons"><button data-action="transition-all" title="' + escapeHtml(ui('editor.transitionAllTooltip')) + '">' + escapeHtml(this.pickedSlides() ? ui('editor.sameTransitionPicked', { count: this.pickedSlides().length }) : ui('editor.sameTransitionAll')) + '</button></div></details>';
    },
    /** The slide's own picture goes into the layout tile (after the panel is drawn). */
    mountLookPicture(body) {
      const tile = body.querySelector('[data-look="layout"]'), scene = this.selected;
      if (!tile || !scene) return;
      const mount = () => {   // (when the browser is idle: a slide opens without waiting for this picture)
        if (!tile.isConnected || this.selected !== scene) return;   // (the panel was drawn again, or another slide opened)
        const pictureStage = tile.querySelector('.editor-thumb-stage');
        pictureStage.appendChild(editorCanvas.stillCopyOf(scene, this.modelAssets()));
        scaleThumbnailsNow(tile, true);
        whenIdle(() => { if (tile.isConnected && tile.querySelector('.editor-thumb').clientWidth > 0) fitHeroTitles(pictureStage); }, 250);   // (its cover title fitted in a task of its own: each try lays the picture out)
      };
      if (typeof requestIdleCallback === 'function') requestIdleCallback(mount, { timeout: 250 }); else setTimeout(mount, 0);
    },
    /** The Slide tab: title, name, time, transition, notes and the slide's other settings. */
    slidePanelHtml() {
      const scene = this.selected;
      if (!scene) return '';
      const titled = editorLanguages.titleOf(scene), lang = this.model.documentElement.getAttribute('lang');
      const placeholder = [ui('editor.newTitle'), ui('editor.blankTitle'), this.sampleWord('New presentation', lang)].includes(titled.trim()) || this.layoutNames(lang).includes(titled.trim().toLowerCase());   // (still the layout's or the new talk's name: the field shows the slide's own heading, as the slide list does)
      return this.field('editor.slideTitle', '<input data-slide-field="title" value="' + escapeHtml(placeholder && editorLanguages.headingOf(scene) || titled) + '">', ui('editor.slideTitleNote')) + slideChapters.titleScopeHtml(scene, placeholder) +   // (round 254: the chapter's name, for all its slides or only this one)
        this.field('editor.slideName', '<input data-slide-field="name" value="' + escapeHtml(scene.getAttribute('data-name') || '') + '">', ui('editor.slideNameNote')) +
        this.slideLookHtml(scene) +
        // In the talk
        '<h4 data-ui="editor.sectionSlideTalk"></h4>' +
        this.notesFieldHtml(scene) +
        '<details class="editor-more-text" data-more="slideTalk"' + (['data-skip', 'data-backup', 'data-speaker', 'data-cues'].some(name => scene.hasAttribute(name)) || scene.hasAttribute('data-routes') ? ' open' : '') + '><summary>' + escapeHtml(ui('editor.moreSlideOptions')) + '</summary>' +
        '<label class="editor-check" title="' + escapeHtml(ui('editor.slideSkipTip')) + '"><input type="checkbox" data-slide-field="skip"' + (scene.hasAttribute('data-skip') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.slideSkip')) + '</span></label>' +
        '<label class="editor-check" title="' + escapeHtml(ui('editor.slideBackupTip')) + '"><input type="checkbox" data-slide-field="backup"' + (scene.hasAttribute('data-backup') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.slideBackup')) + '</span></label>' +
        editorRoutes.slideRowHtml(scene) +   // In versions: ☑ 10 min ☐ Workshop
        editorSpeakers.fieldHtml(scene) +    // Speaker of this chapter
        editorCues.fieldHtml(scene) + '</details>' +        // Production cues of this slide and the role of its speaker
        // Layout: what the slide shows besides its own content
        '<h4 data-ui="editor.sectionSlideLayout"></h4>' +
        '<label class="editor-check"><input type="checkbox" data-slide-field="noFooter"' + (scene.hasAttribute('data-no-footer') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.noFooterHere')) + '</span></label>' +
        '<label class="editor-check"><input type="checkbox" data-slide-field="hideLogo"' + (scene.hasAttribute('data-hide-logo') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.hideLogoHere')) + '</span></label>' +
        // Timing: the planned time and moving on by itself (the transition's speed, preview and deck-wide actions sit under its tile)
        '<h4 data-ui="editor.sectionSlideTiming"></h4>' +
        this.field('editor.slideTime', '<input data-slide-field="estimate" data-step-by="5" value="' + escapeHtml(secondsToField(plannedSeconds(scene))) + '">', ui('editor.slideTimeNote')) +
        this.field('editor.slideAdvance', '<input type="number" min="0" max="' + CONFIG.selfRunningMaxSeconds + '" step="1" data-step-by="5" data-slide-field="advance" placeholder="' + escapeHtml(ui('editor.slideAdvanceOff')) + '" value="' + escapeHtml(scene.getAttribute('data-advance') || '') + '">', ui('editor.slideAdvanceNote')) +
        '<div class="editor-buttons"><button data-action="advance-all" title="' + escapeHtml(ui('editor.advanceAllTooltip')) + '">' + escapeHtml(this.pickedSlides() ? ui('editor.sameTimingPicked', { count: this.pickedSlides().length }) : ui('editor.sameTimingAll')) + '</button></div>' +
        editorLesson.slideFieldHtml(scene) +   // Where extra help ends
        editorTools.slideSectionHtml(scene) +
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.slideHint')) + '</p>';
    },
    /** The themes as a gallery (All slides tab): each a small slide in its colours (its background, "Aa" in its text and
        accent colour, its four other colours as dots); a click uses it for the whole presentation (written into the file
        when it is saved, as Theme and colours… does). The one in use is marked. */
    /** The slides picked with Ctrl/Shift+click in the slide list (two or more, with the open one), or null. */
    pickedSlides() {
      if (!this.slidePicks || this.slidePicks.size < 2) return null;
      return this.modelScenes().filter(scene => this.slidePicks.has(scene.getAttribute('data-name')));
    },
    /** The slides a setting of the Slide tab changes: the picked slides when `scene` is one of them (one undo step), else `scene`. */
    slideTargets(scene) {
      const picked = this.pickedSlides();
      return picked && picked.includes(scene) ? picked : [scene];
    },
    /** The label of a button that copies a setting to other slides: the picked slides, else every slide. */
    everySlideLabel(everyKey) {   // (everyKey: what it copies, "Same transition on every slide"; else "Use on every slide")
      const picked = this.pickedSlides();
      return picked ? ui('editor.useOnPicked', { count: picked.length }) : ui(everyKey || 'editor.useOnEverySlide');
    },
    /** The Theme line of the All slides tab: the theme in use and the button of the pane with all of them. */
    themeGalleryHtml() {
      if (!themeLibrary.usableNames().length) return '<div class="editor-buttons"><button data-action="theme-settings" data-ui="editor.themeButton"></button></div>';   // (no themes: Theme and colours… still here)
      const active = colorSettings.hasOverrides() ? null : colorSettings.activeThemeName();
      return '<h4 data-ui="editor.sectionTheme"></h4>' + editorGallery.summary('<i class="gallery-dot" style="background: ' + escapeHtml(colorSettings.valueOf('--color-accent')) + '"></i>' + escapeHtml(active || ui('theme.customNotSaved')), 'bar-theme', 'editor.chooseTheme') +
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.themeGalleryNote')) + '</p>' +
        '<div class="editor-buttons"><button data-action="theme-settings" data-ui="editor.themeButton"></button><button data-action="brand-kit" data-ui="brand.button"></button></div>';   // (Theme and colours…: under the theme, where its note points; Theme from a brand…: js 20h)
    },
    /** The pane of the themes: each a small slide in its colours and fonts (themeLibrary.tileHtml). */
    themePaneHtml() {
      const active = colorSettings.hasOverrides() ? null : colorSettings.activeThemeName();
      return editorGallery.group(ui('editor.sectionTheme'), themeLibrary.usableNames().map(name => themeLibrary.tileHtml(name, name === active, 'data-action="pick-theme"')).join(''));
    },
    /** Colours and fonts…: Settings on its Look page, as a sheet at the side under the editor's top bar (the slide, Present and Save stay in sight), with only
        the themes and the colours and fonts (Customise opened at once), titled by what it is for. */
    openLook() {
      const bar = this.element && this.element.querySelector('.editor-bar'), panel = settingsPanel.element;
      settingsPanel.page = 'look';
      panel.classList.add('is-side-sheet');
      panel.style.setProperty('--sheet-top', (bar && bar.getClientRects().length ? Math.round(bar.getBoundingClientRect().bottom) : 0) + 'px');
      settingsPanel.open();
      byId('settingsTitle').textContent = ui('cmd.themeColours').replace(/…$/, '');   // (round 252: named as Format › Colours and fonts…; All slides says Theme and colours…)   // (after open: it writes the panel's texts)
      byId('themeFold').open = true;
      this.fitSlideBesideSheet(true);
      const keepInSight = () => {   // (the focused tile 12 px clear of the sections' top and inside their bottom; said again when the layout moved after the first scroll)
        const tile = document.activeElement, box = byId('settingsSections');
        if (panel.hidden || !tile || !panel.contains(tile) || !tile.classList.contains('gallery-tile')) return;
        const r = tile.getBoundingClientRect(), b = box.getBoundingClientRect();
        if (r.top < b.top + 12 || r.bottom > b.bottom) box.scrollTop += r.top - (b.top + 12);
      };
      requestAnimationFrame(() => {
        const fold = byId('themeFold');
        if (!fold || panel.hidden) return;
        fold.scrollIntoView({ block: 'start' });
        if (!panel.contains(document.activeElement)) { const tile = panel.querySelector('.gallery-tile.is-current') || panel.querySelector('.gallery-tile') || fold.querySelector('button, summary'); if (tile) { tile.scrollIntoView({ block: 'nearest' }); tile.focus({ preventScroll: true }); } }   // (round 251: the keyboard on the theme in use, never left on the page; round 252: in sight, WCAG 2.4.11)
        keepInSight();
        const again = () => requestAnimationFrame(keepInSight);   // (fonts and tile pictures that arrive late move the page: look again once they are in)
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(again); else setTimeout(again, 300);
        setTimeout(again, 400);
      });
    },
    /** While the Colours and fonts sheet is open the slide area ends where the sheet begins (the right column is as wide as the sheet), so the whole slide stays in sight; closing gives the column back. */
    fitSlideBesideSheet(on) {
      if (!this.element) return;
      const card = on && matchMedia('(min-width: 900px)').matches ? settingsPanel.element.querySelector('.settings-card') : null;
      if (card) this.element.style.setProperty('--right-width', Math.ceil(card.getBoundingClientRect().width + 16) + 'px'); else this.element.style.removeProperty('--right-width');
      editorCanvas.refitIfResized();   // (the slide is drawn smaller or larger at once)
    },
    /** Settings opens: remembers the theme and colours (closeThemeStep makes one undo step "Theme and colours" when they changed). */
    openThemeStep() { this.themeStep = this.snapshot(); },
    /** Settings closes: when the theme or colours changed, the snapshot becomes one undo step (named `label`), the file counts as changed
        and the panel is drawn again (an open Check my slides checks the new colours). */
    closeThemeStep(label) {
      if (settingsPanel.element.hidden && settingsPanel.element.classList.contains('is-side-sheet')) {   // (the next Settings opens as the usual window, with its own title; not while Fix makes a step of its own)
        settingsPanel.element.classList.remove('is-side-sheet');
        this.fitSlideBesideSheet(false);
        byId('settingsTitle').textContent = ui('settings.title');
      }
      const step = this.themeStep;
      this.themeStep = null;
      if (!step || step.themeState === this.snapshot().themeState) return;
      Object.assign(step, { label: label || ui('editor.historyThemeColours'), themeChange: true, time: Date.now(), where: '' });
      this.pushStep(step);
      this.changed();
      this.renderPanel();
    },
    /** A colour change in Settings (Fix) as an undo step of its own: the changes before it are a step, and so is this one. */
    ownThemeStep(work, label) {
      this.closeThemeStep();
      this.openThemeStep();
      work();
      this.closeThemeStep(label);
      this.openThemeStep();
    },
    /** A theme for the whole presentation: an undo step of its own (Ctrl+Z gives the theme before again). */
    async pickTheme(name, beforePick) {
      if (!themeLibrary.colorsOf(name)) return;
      let before = null;
      await glide(() => {   // (the fade starts from what the pointer shows: the real theme comes back and is recorded inside it, no flash of the old one)
        if (beforePick) beforePick();   // (a list that closes with the pick: inside the fade too)
        editorGallery.stopHover();
        before = colorSettings.hasOverrides() ? null : colorSettings.activeThemeName();   // (named in the message: a click on it goes back)
        this.nextLabel = ui('editor.historyTheme', { name });
        this.nextThemeChange = true;
        this.record();
        this.nextLabel = null;
        this.nextThemeChange = false;
        colorSettings.useTheme(name);
      });
      this.changed();   // (the file gets it when it is saved)
      this.renderPanel();
      const again = this.element.querySelector('.editor-panel-body [data-action="bar-theme"]');
      if (again) again.focus({ preventScroll: true });
      showToast(ui('editor.themeUsed', { name }) + (before && before !== name ? ' ' + ui('editor.themeBack', { name: before }) : ''));
    },
    /** The All slides tab: title, timings, fonts, footer, number format and the deck's other settings. */
    deckPanelHtml() {
      const deckElement = this.model.getElementById('deck');
      const style = deckElement.getAttribute('style') || '';
      const valueOf = name => { const match = style.match(new RegExp(name + ':\\s*(\\d+)ms')); return match ? match[1] : Math.round(cssTimeMs(deck, name)) || 0; };   // (none of its own: what the deck shows now)
      return this.field('editor.deckTitle', '<input data-deck-field="title" value="' + escapeHtml(this.model.title) + '">') +
        this.themeGalleryHtml() +
        '<h4 data-ui="editor.sectionFonts"></h4><div class="editor-row">' + ['fontHeadings', 'fontText'].map(field => {
          const current = deckElement.getAttribute(field === 'fontHeadings' ? 'data-font-headings' : 'data-font-text') || '';
          return this.field(field === 'fontHeadings' ? 'editor.fontAllHeadings' : 'editor.fontAllText', '<select data-deck-field="' + field + '">' +
            DECK_FONTS.filter(([value]) => value !== (field === 'fontHeadings' ? 'display' : 'body')).map(([value, label]) => '<option value="' + value + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('') + '</select>');
        }).join('') + '</div>' +
        // the text of every slide bigger, for a large room (css/05: the slides' layout grows with it)
        this.field('editor.textScale', '<select data-deck-field="textScale">' + ['', 'bigger', 'biggest'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-text-scale') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.textScale_' + (value || 'normal'))) + '</option>').join('') + '</select>', ui('editor.textScaleNote')) +
        // (the theme first, as people look for it here; then the timing of all slides, its two times together, then their footer, progress line and numbers)
        '<h4 data-ui="editor.sectionDeckTiming"></h4>' +
        this.field('editor.deckStagger', '<input type="number" min="0" max="2000" step="10" data-step-by="10" data-deck-field="stagger" value="' + valueOf('--reveal-stagger') + '">', ui('editor.deckStaggerNote')) +
        this.field('editor.deckEnterDelay', '<input type="number" min="0" max="3000" step="10" data-step-by="10" data-deck-field="enterDelay" value="' + valueOf('--scene-enter-delay') + '">', ui('editor.deckEnterDelayNote')) +
        '<label class="editor-check"><input type="checkbox" data-deck-field="loop"' + (deckElement.hasAttribute('data-loop') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.deckLoop')) + '</span></label>' +
        '<h4 data-ui="editor.sectionDeckFooter"></h4>' +
        this.field('editor.progressLine', '<select data-deck-field="progressLine">' + ['', 'top', 'bottom'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-progress-line') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.progressLine_' + (value || 'none'))) + '</option>').join('') + '</select>', ui('editor.progressLineNote')) +
        this.field('editor.deckFooter', '<select data-deck-field="footer">' + ['', 'number', 'text', 'both'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-footer') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.footer_' + (value || 'none'))) + '</option>').join('') + '</select>', ui('editor.deckFooterNote')) +
        (['text', 'both'].includes(deckElement.getAttribute('data-footer')) ? this.field('editor.deckFooterText', '<input data-deck-field="footerText" value="' + escapeHtml(deckElement.getAttribute('data-footer-text') || '') + '">') : '') +
        this.field('editor.deckDecimal', '<select data-deck-field="decimal">' + ['', '.', ',', ' ,'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-thousands') === ' ' ? ' ' : '') + (deckElement.getAttribute('data-decimal') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.decimal_' + ({ '': 'auto', '.': 'point', ',': 'comma', ' ,': 'spaceComma' })[value])) + '</option>').join('') + '</select>', ui('editor.deckDecimalNote')) +
        editorRoutes.deckSectionHtml() +   // Talk versions
        editorLayers.logoPanelHtml() +
        mediaInventory.panelHtml() +   // Pictures and media…
        linkMap.panelHtml() +   // Links between slides…
        editorTables.panelHtml() +   // Data tables… and Reusable blocks…
        editorTools.findReplaceHtml() +
        editorTools.checkHtml() +   // ✓ Check the presentation
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.deckNote', { id: deckElement.getAttribute('data-deck-id') || '' })) + '</p>';
    },
    /** Speaker notes as text: one line per paragraph, "2: text" for a line of click step 2 (noteLinesText). */
    notesToText(scene) {
      const notes = scene.querySelector(':scope > .speaker-notes');
      if (!notes) return '';
      const inLanguage = editorLanguages.notesTextOf(notes);   // (another language shown: its translation of the notes)
      if (inLanguage) return inLanguage.join('\n');
      return noteLinesText(noteLinesOfNotes(notes));   // (round 252: every word of the notes is a line, also bare words, headings and quotes)
    },
    /** Writes the speaker notes from the Notes field ("2: text" lights up on click 2). */
    textToNotes(scene, text) { this.writeNoteLines(scene, noteLinesOf(text)); },
    /** Writes the speaker notes from `lines` ([{ step, text }]): unchanged lines keep their formatting (mergeSpeakerNotes); the notes go only when no word at all is left in them. */
    writeNoteLines(scene, lines) {
      if (editorLanguages.writeNotes(scene, noteLinesText(lines))) return;   // (another language shown: the notes are its translation)
      const words = lines.some(line => String(line.text).trim());
      if (!words && !speakerNotesOf(scene)) return;
      const notes = ensureSpeakerNotes(scene, created => { if (editorLanguages.code()) created.setAttribute('data-tr-orig', ''); });   // (the canvas in another language: the notes made now are its translation)
      mergeSpeakerNotes(notes, lines);
      if (!words && !notes.textContent.trim() && !notes.querySelector('img, svg, video, audio, canvas, iframe')) removeSpeakerNotes(scene);   // (round 252: never while words the lines did not show are in them)
    },
    /** A panel field changed: a number is kept within its limits, and the undo step is named after the field. */
    onPanelChange(event) {
      const input = event.target;
      this.leftField = input;   // (Tab out of a field: the change comes after the keyboard left it; focusSignature)
      // a number outside what the field takes: it is kept within, and said (not corrected without a word)
      if (input.type === 'number' && input.value !== '' && ((input.min !== '' && Number(input.value) < Number(input.min)) || (input.max !== '' && Number(input.value) > Number(input.max))))
        showToast(ui('editor.numberKeptWithin', { min: input.min || '…', max: input.max || '…' }));
      const label = input.closest('.editor-field, .editor-check');   // the field's name names the undo step (History list)
      this.nextLabel = label ? historyLabel((label.querySelector('span') || label).textContent) : null;
      try { this.onPanelChangeNamed(event); } finally { this.nextLabel = null; }
    },
    /** Sends a panel change to the part it belongs to: the Code tab, the Slide tab, All slides, Copy to, or the element. */
    onPanelChangeNamed(event) {
      const input = event.target;
      if (editorTools.playStep >= 0) editorTools.stopPlaying();   // see runAction
      if (input.matches('textarea[data-code], select[data-code-snippet]')) { editorCode.onChange(input); return; }   // the Code tab (section 20e)
      if (input.matches('textarea[data-html]')) { editorCode.onHtmlChange(input); return; }
      if (input.matches('textarea[data-js], select[data-js-snippet]')) { editorCode.onJsChange(input); return; }
      const scene = this.selected;
      if (input.hasAttribute('data-route-slide') && scene) { editorRoutes.setSlide(Number(input.getAttribute('data-route-slide')), scene.getAttribute('data-name'), input.checked); return; }   // In versions (editorRoutes)
      if (input.hasAttribute('data-title-scope')) return;   // (round 254: read when the Chapter field changes)
      if (input.dataset.slideField && scene) {
        this.onSlideFieldChange(input, scene);
      } else if (input.dataset.logoField) {
        editorLayers.setLogo(input);
      } else if (input.hasAttribute('data-copy-all')) {   // Copy to other slides: all of them, or none
        input.closest('.editor-copy-to').querySelectorAll('[data-copy-slide]').forEach(box => {
          box.checked = input.checked;
          if (input.checked) editorTools.copyToTicked.add(box.getAttribute('data-copy-slide')); else editorTools.copyToTicked.delete(box.getAttribute('data-copy-slide'));
        });
      } else if (input.hasAttribute('data-copy-slide')) {   // (kept outside the panel: a redraw keeps the ticks)
        if (input.checked) editorTools.copyToTicked.add(input.getAttribute('data-copy-slide')); else editorTools.copyToTicked.delete(input.getAttribute('data-copy-slide'));
      } else if (input.dataset.deckField) {
        this.onDeckFieldChange(input);
      } else if (!editorTools.onPanelChange(event)) {
        editorCanvas.onPanelChange(event);
      }
    },
    /** A field of the Slide tab changed (data-slide-field): its name, time, title, transition, speaker, cues and the rest, one undo step each. */
    onSlideFieldChange(input, scene) {
      const field = input.dataset.slideField;
      const value = input.type === 'checkbox' ? input.checked : input.value;
      if (field === 'name') {
        const name = String(value).trim().toLowerCase();
        const taken = name !== scene.getAttribute('data-name') && this.modelScenes().some(other => other.getAttribute('data-name') === name);
        if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || taken) { showToast(ui(taken ? 'editor.nameTaken' : 'editor.badName')); this.renderPanel(); return; }
        const oldName = scene.getAttribute('data-name');
        this.edit(() => {
          scene.setAttribute('data-name', name);
          this.renameLinks(oldName, name);
        }, { node: scene });
      } else if (field === 'estimate') {
        const seconds = parseMinutesSeconds(value);
        if (seconds === null) { showToast(ui('editor.badTime')); this.renderPanel(); return; }
        this.edit(() => scene.setAttribute('data-estimate', seconds), { node: scene });
        this.forgetBrowserTimes([scene.getAttribute('data-name')]);   // the editor's time wins from now on
      } else if (field === 'title') slideChapters.retitle(scene, value, (input.closest('.editor-panel-body') || document).querySelector('[data-title-scope]'));   // (round 254: the chapter's name: the whole chapter or only this slide, one undo step)
      else if (field === 'transitionSpeed') {
        this.edit(() => { if (['fast', 'slow'].includes(value)) scene.setAttribute('data-transition-speed', value); else scene.removeAttribute('data-transition-speed'); }, { node: scene });
        editorLayers.previewTransition();   // you see it at once (section 20)
      }
      else if (field === 'advance') {   // Moves on by itself after … seconds (section 8)
        const seconds = Math.round(Number(value));
        this.edit(() => { if (seconds > 0) scene.setAttribute('data-advance', Math.min(seconds, CONFIG.selfRunningMaxSeconds)); else scene.removeAttribute('data-advance'); }, { node: scene });
      }
      else if (field === 'backup') { this.edit(() => this.slideTargets(scene).forEach(one => { one.toggleAttribute('data-backup', value); this.changedNodes.add(one); }), { node: scene }); showToast(ui(value ? 'editor.backupOn' : 'editor.backupOff')); }
      else if (field === 'speaker') editorSpeakers.assign(scene, value);   // the chapter's speaker
      else if (field === 'cues') editorCues.assign(scene, value);   // the production cues of the slide
      else if (field === 'speakerRole') editorCues.assignRole(scene, value);   // the role of the speaker, for the broadcast overlay
      else if (field === 'rejoin') editorLesson.assignRejoin(scene, value);   // where extra help ends
      else if (field === 'skip') { this.edit(() => this.slideTargets(scene).forEach(one => { one.toggleAttribute('data-skip', value); this.changedNodes.add(one); }), { node: scene }); this.renderAll(); }   // (its mark in the slide list)
      else if (field === 'opening') this.edit(() => { if (value) scene.setAttribute('data-opening', 'cinematic'); else scene.removeAttribute('data-opening'); }, { node: scene });   // the cinematic title opening (section 8)
      else if (field === 'hideLogo') this.edit(() => scene.toggleAttribute('data-hide-logo', value), { node: scene });
      else if (field === 'noFooter') this.edit(() => scene.toggleAttribute('data-no-footer', value), { node: scene });
      else if (field === 'notes') this.edit(() => this.textToNotes(scene, value), { node: scene });
    },
    /** A field of the All slides tab changed (data-deck-field): the title, looping, fonts, text size, progress line, number format, footer, timings. */
    onDeckFieldChange(input) {
      const field = input.dataset.deckField;
      if (field === 'title') { this.edit(() => { this.model.title = input.value; }); return; }
      const deckElement = this.model.getElementById('deck');
      if (field === 'loop') { this.edit(() => deckElement.toggleAttribute('data-loop', input.checked)); return; }   // self-running: after the last slide, the first again (section 8)
      if (field === 'smartTransitions') { this.edit(() => deckElement.toggleAttribute('data-smart-transitions', input.checked)); return; }   // a slide without a transition gets one from its context (section 8)
      if (field === 'fontHeadings' || field === 'fontText') {   // All slides › Fonts: every title, or all running text (css/05)
        const name = field === 'fontHeadings' ? 'data-font-headings' : 'data-font-text';
        this.edit(() => { if (DECK_FONTS.some(([value]) => value === input.value) && input.value) deckElement.setAttribute(name, input.value); else deckElement.removeAttribute(name); });
        return;
      }
      if (field === 'textScale') {   // All slides › Text size: bigger for a classroom or a large room
        this.edit(() => { if (['bigger', 'biggest'].includes(input.value)) deckElement.setAttribute('data-text-scale', input.value); else deckElement.removeAttribute('data-text-scale'); });
        editorCommands.checkOverflow();
        return;
      }
      if (field === 'progressLine') {   // a thin bar that grows with the talk (section 7)
        this.edit(() => { if (['top', 'bottom'].includes(input.value)) deckElement.setAttribute('data-progress-line', input.value); else deckElement.removeAttribute('data-progress-line'); });
        return;
      }
      if (field === 'decimal') {   // how numbers are written in charts and counted numbers (section 5, documentDecimalMark)
        this.edit(() => {   // (" ,": "1 234,5", a decimal comma and a narrow space between thousands)
          const mark = input.value.trim();
          if (['.', ','].includes(mark)) deckElement.setAttribute('data-decimal', mark); else deckElement.removeAttribute('data-decimal');
          if (input.value === ' ,') deckElement.setAttribute('data-thousands', ' '); else deckElement.removeAttribute('data-thousands');
        });
        this.renderAll();
        return;
      }
      if (field === 'footer' || field === 'footerText') {   // a footer on every slide (section 7)
        const attribute = field === 'footer' ? 'data-footer' : 'data-footer-text', value = input.value.trim();
        this.edit(() => { if (value) deckElement.setAttribute(attribute, value); else deckElement.removeAttribute(attribute); });
        this.renderAll();
        return;
      }
      const property = field === 'stagger' ? '--reveal-stagger' : '--scene-enter-delay';
      const ms = clamp(parseInt(input.value, 10) || 0, 0, 3000);
      this.edit(() => {
        const rest = (deckElement.getAttribute('style') || '').split(';').map(part => part.trim()).filter(part => part && !part.startsWith(property));
        rest.push(property + ': ' + ms + 'ms');
        deckElement.setAttribute('style', rest.join('; '));
      });
    },

