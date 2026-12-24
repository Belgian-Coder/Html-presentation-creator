//@ Section 17: editor methods for the panel's section folds, the transition tiles, the Slide tab and the themes gallery, second half of 17-editor-panel (the object continues in 17-editor-panel-3).
//@ inside: const editor = { ... } (from 17-editor-panel-tabs)
//@ uses: themeTokensOf, runSafely, slideChapters, editor, escapeHtml, editorTools, editorCanvas, deck, editorLayers, showToast, internetBadge, settingsPanel, whenIdle, fitHeroTitles, scaleThumbnailsNow, editorNotesPane, editorTalkView (from 17-editor-core-editor, 03-helpers, 19-tools-animations-2, 18-editor-canvas, 02-state, 20-editor-extras, 03c-interface, 13-settings-panel, 07-cover-title, 17-editor-layouts, 20f-editor-notes-pane, 17-editor-routes-view)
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
      const field = this.field('editor.slideNotes', '<textarea rows="8" data-slide-field="notes"' + editorNotesPane.langAttribute() + '>' + escapeHtml(this.notesToText(scene)) + '</textarea>', ui('editor.slideNotesNote'));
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
      const pickedNote = this.slideTargets(scene).length > 1 ? '<p class="editor-note is-picked-note" data-picked-note>' + escapeHtml(ui('editor.appliesToPicked', { count: this.slideTargets(scene).length })) + ' <button type="button" data-action="clear-picks">' + escapeHtml(ui('editor.clearPicks')) + '</button></p>' : '';   // (round 296: always in sight while slides are picked, with Clear; not a tip, so no second About this)   // (round 284: time, footer, logo, speaker, cues and layout change all picked slides)
      const versions = editorRoutes.routes().length > 0;
      const chapterInput = '<input data-slide-field="title" value="' + escapeHtml(placeholder ? '' : titled) + '" placeholder="' + escapeHtml(titled.trim() || ui('editor.chapterNone')) + '">';   // (round 292: the stored chapter name, never the slide's heading; still the layout's name, or none: greyed as a hint, typing names it)
      return pickedNote + '<h4 data-ui="editor.sectionSlideBasics"></h4>' + this.field('editor.slideTitle', chapterInput, ui('editor.slideTitleNote')) + slideChapters.titleScopeHtml(scene, placeholder) +   // (round 254: the chapter's name, for all its slides or only this one)
        (versions ? editorTalkView.pillsHtml(scene) : '') +   // (round 304: with versions, In versions shows without opening the fold; round 305: under Chapter, in sight at 1366 x 768)
        this.slideLookHtml(scene) +
        // In the talk
        '<h4 data-ui="editor.sectionSlideTalk"></h4>' +
        this.notesFieldHtml(scene) +
        '<details class="editor-more-text" data-more="slideTalk"' + (['data-skip', 'data-backup', 'data-speaker', 'data-cues'].some(name => scene.hasAttribute(name)) ? ' open' : '') + '><summary>' + escapeHtml(ui('editor.moreSlideOptions')) + '</summary>' +
        this.field('editor.slideName', '<input data-slide-field="name" value="' + escapeHtml(scene.getAttribute('data-name') || '') + '">', ui('editor.slideNameNote')) +   // (round 305: the name in the address waits in the fold, so the first look at the tab is the chapter, the layout and the transition)
        '<label class="editor-check" title="' + escapeHtml(ui('editor.slideSkipTip')) + '"><input type="checkbox" data-slide-field="skip"' + (scene.hasAttribute('data-skip') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.slideSkip')) + '</span></label>' +
        '<label class="editor-check" title="' + escapeHtml(ui('editor.slideBackupTip')) + '"><input type="checkbox" data-slide-field="backup"' + (scene.hasAttribute('data-backup') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.slideBackup')) + '</span></label>' +
        (versions ? '' : editorTalkView.pillsHtml(scene)) +   // In versions (no version yet: the button that makes one)
        editorSpeakers.fieldHtml(scene) +    // Speaker of this chapter
        editorCues.fieldHtml(scene) + '</details>' +        // Production cues of this slide and the role of its speaker
        // Layout: what the slide shows besides its own content
        '<h4 data-ui="editor.sectionSlideLayout"></h4>' +
        editorCamera.fieldHtml(scene) +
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
    /** The Theme line of the All slides tab: the theme in use and the button of the pane with all of them. */
    themeGalleryHtml() {
      if (!themeLibrary.usableNames().length) return '<div class="editor-buttons"><button data-action="theme-settings" data-ui="editor.themeButton"></button></div>';   // (no themes: Theme and colours… still here)
      const active = colorSettings.hasOverrides() ? null : colorSettings.activeThemeName();
      return '<h4 data-ui="editor.sectionTheme"></h4><p class="editor-note is-tip is-card-note">' + escapeHtml(ui('editor.themeGalleryNote')) + '</p>' +   // (round 292: its About this sits in the card's heading: foldSections)
        '<div class="gallery-choose"><span>' + '<i class="gallery-dot" style="background: ' + escapeHtml(colorSettings.valueOf('--color-accent')) + '"></i>' + escapeHtml(active || ui('theme.customNotSaved')) + '</span></div>' +   // (round 296: the theme in use; its one button is Theme and colours…)
        '<div class="editor-buttons"><button class="is-primary" data-action="theme-settings" data-ui="editor.themeButton"></button><button data-action="brand-kit" data-ui="brand.button"></button></div>';   // (Theme and colours…: the card's one main button; Theme from a brand…: js 20h)
    },
    /** Theme and colours…: Settings on its Look page, as a sheet at the side under the editor's top bar (the slide, Present and Save stay in sight), with only
        the themes and the colours and fonts (Customise opened at once), titled by what it is for. */
    openLook() {
      const bar = this.element && this.element.querySelector('.editor-bar'), panel = settingsPanel.element;
      settingsPanel.page = 'look';
      panel.classList.add('is-side-sheet');
      panel.style.setProperty('--sheet-top', (bar && bar.getClientRects().length ? Math.round(bar.getBoundingClientRect().bottom) : 0) + 'px');
      settingsPanel.open();
      const title = byId('settingsTitle');   // (round 296: one name, Theme and colours, in the menu, the panel and this title; data-ui too, so a redraw of the texts keeps it)
      title.dataset.ui = 'editor.themeSheetTitle';
      title.textContent = ui('editor.themeSheetTitle');
      byId('themeFold').open = true;
      this.fitSlideBesideSheet(true);
      this.drawThemeTiles();
      if (!this.themeTileWatch && typeof MutationObserver === 'function') {   // (Settings draws its tiles again after every pick: they get the slide again)
        this.themeTileWatch = new MutationObserver(() => this.drawThemeTiles());
        this.themeTileWatch.observe(byId('themePane'), { childList: true });
        document.addEventListener('editor-changed', () => { this.themeTileStill = null; });   // (the slide changed: the next tiles copy it again)
        document.addEventListener('editor-selection', () => { if (this.themeTileStill && this.themeTileStill.scene !== this.selected) this.drawThemeTiles(); });   // (another slide chosen while the sheet is open: its tiles show that slide)
      }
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
    /** Theme and colours… (round 305): each theme tile shows the slide being edited in that theme's colours, fonts and shapes (its tokens set on the picture), not a sample; Settings opened on its own keeps its samples. */
    drawThemeTiles() {
      const panel = settingsPanel.element, scene = this.selected, pane = byId('themePane');
      if (!scene || !pane || panel.hidden || !panel.classList.contains('is-side-sheet')) return;
      if (!this.themeTileStill || this.themeTileStill.scene !== scene) {   // (one still copy of the slide, cloned for every tile: not one copy per theme per pick)
        const still = editorCanvas.stillCopyOf(scene, this.modelAssets());
        still.querySelectorAll('video').forEach(video => { video.removeAttribute('autoplay'); video.removeAttribute('src'); video.preload = 'none'; });   // (a tile shows the poster: no clip loads for a picture this small)
        this.themeTileStill = { scene, still };
      }
      const pictures = [], still = this.themeTileStill.still;
      pane.querySelectorAll('.gallery-tile[data-name] > .gallery-demo.gallery-theme').forEach(demo => runSafely('theme tile picture', () => {
        const name = demo.parentElement.dataset.name, tokens = themeTokensOf(name);
        if (!tokens) return;
        const thumb = document.createElement('span');
        thumb.className = 'editor-thumb still-slide';
        Object.entries(tokens).forEach(([token, value]) => {
          thumb.style.setProperty(token, value);
          const kept = token.replace(/^--color-/, '--deck-').replace(/^--ink-on-accent$/, '--deck-ink-on-accent').replace(/^--font-(display|body|mono)$/, '--font-theme-$1');
          if (kept !== token) thumb.style.setProperty(kept, value);   // (the editor gives a slide picture the deck's own colours and fonts, --deck-* and --font-theme-*, read at the root: the theme's own here)
        });
        thumb.innerHTML = '<span class="editor-thumb-stage"></span>';
        thumb.firstChild.appendChild(still.cloneNode(true));
        demo.replaceChildren(thumb);
        demo.classList.add('has-slide');
        pictures.push(thumb);
      }));
      if (!pictures.length) return;
      scaleThumbnailsNow(pane, true);
      whenIdle(() => pictures.forEach(thumb => { if (thumb.isConnected && thumb.clientWidth > 0) fitHeroTitles(thumb.firstChild); }), 250);
    },
    /** While the Theme and colours sheet is open the slide area ends where the sheet begins (the right column is as wide as the sheet), so the whole slide stays in sight; closing gives the column back. */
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
        byId('settingsTitle').dataset.ui = 'settings.title';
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
    async pickTheme(name, beforePick, signal) {
      if (!themeLibrary.colorsOf(name)) return;
      let before = null, stopped = false;
      const fade = this.modelScenes().length <= CONFIG.editor.themeFadeSlides ? glide : change => { change(); return Promise.resolve(); };   // (round 292: a big deck changes at once, in one style pass)
      await fade(() => {   // (the fade starts from what the pointer shows: the real theme comes back and is recorded inside it, no flash of the old one)
        if (signal && signal.aborted) { stopped = true; return; }   // (the assistant's Stop, pressed before the fade began)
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
      if (stopped) throw new DOMException('Stopped', 'AbortError');
      this.changed();   // (the file gets it when it is saved)
      this.renderPanel();
      const again = this.element.querySelector('.editor-panel-body [data-action="theme-settings"]');
      if (again) again.focus({ preventScroll: true });
      showToast(ui('editor.themeUsed', { name }) + (before && before !== name ? ' ' + ui('editor.themeBack', { name: before }) : ''));
    },
