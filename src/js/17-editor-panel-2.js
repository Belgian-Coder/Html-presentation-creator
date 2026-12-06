//@ Section 17: editor methods for the panel's section folds, the transition tiles, the Slide tab and the themes gallery, second half of 17-editor-panel.
//@ inside: const editor = { ... } (from 17-editor-panel; the object ends here)
//@ uses: editor, escapeHtml, editorTools, editorCanvas, deck, editorLayers, showToast, scenes, internetBadge (from 17-editor-core, 03-helpers, 19-tools-animations-2, 18-editor-canvas, 02-state, 20-editor-extras, 03c-interface)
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
    /** A named field: its label, the control, an optional note that describes it and an optional Needs internet mark ('always' or 'first'). */
    field(label, inputHtml, note, internet) {
      const number = inputHtml.match(/<input type="number"[^>]*>/), scrubs = number && !/disabled|data-step-by/.test(number[0]);   // (a number's name can be dragged; a stepper's cannot)
      const name = '<span>' + escapeHtml(ui(label)) + internetBadge(internet) + '</span>';
      if (!note) return '<label class="editor-field' + (scrubs ? ' has-number' : '') + '">' + name + inputHtml + '</label>';
      const id = 'fieldNote' + (this.noteCount = (this.noteCount || 0) + 1);   // the note describes the field (aria-describedby); it is left out of the field's name
      const described = /aria-describedby/.test(inputHtml) ? inputHtml : inputHtml.replace(/<(input|select|textarea)\b/, match => match + ' aria-describedby="' + id + '"');
      return '<label class="editor-field' + (scrubs ? ' has-number' : '') + '">' + name + described + '<small id="' + id + '" aria-hidden="true">' + escapeHtml(note) + '</small></label>';
    },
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
        '<label class="editor-check"><input type="checkbox" data-slide-field="opening"' + (scene.getAttribute('data-opening') === 'cinematic' ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.openingCinematic')) + '</span></label>' +
        '<label class="editor-check"><input type="checkbox" data-deck-field="smartTransitions"' + (this.model.getElementById('deck').hasAttribute('data-smart-transitions') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.smartTransitions')) + '</span></label>' +
        '<div class="editor-buttons"><button type="button" data-action="preview-transition" data-ui="editor.previewTransition" data-ui-title="editor.previewTransitionTooltip"></button>' +
        '<button data-action="transition-all" title="' + escapeHtml(ui('editor.transitionAllTooltip')) + '">' + escapeHtml(this.pickedSlides() ? ui('editor.sameTransitionPicked', { count: this.pickedSlides().length }) : ui('editor.sameTransitionAll')) + '</button></div>';
    },
    /** The slide's own picture goes into the layout tile (after the panel is drawn). */
    mountLookPicture(body) {
      const tile = body.querySelector('[data-look="layout"]'), scene = this.selected;
      if (!tile || !scene) return;
      const mount = () => {   // (when the browser is idle: a slide opens without waiting for this picture, round 156)
        if (!tile.isConnected || this.selected !== scene) return;   // (the panel was drawn again, or another slide opened)
        tile.querySelector('.editor-thumb-stage').appendChild(editorCanvas.stillCopyOf(scene, this.modelAssets()));
        scaleThumbnailsNow(tile);
      };
      if (typeof requestIdleCallback === 'function') requestIdleCallback(mount, { timeout: 250 }); else setTimeout(mount, 0);
    },
    slidePanelHtml() {
      const scene = this.selected;
      if (!scene) return '';
      return this.field('editor.slideTitle', '<input data-slide-field="title" value="' + escapeHtml(editorLanguages.titleOf(scene)) + '">') +
        this.field('editor.slideName', '<input data-slide-field="name" value="' + escapeHtml(scene.getAttribute('data-name') || '') + '">', ui('editor.slideNameNote')) +
        this.slideLookHtml(scene) +
        // In the talk
        '<h4 data-ui="editor.sectionSlideTalk"></h4>' +
        this.field('editor.slideNotes', '<textarea rows="8" data-slide-field="notes">' + escapeHtml(this.notesToText(scene)) + '</textarea>', ui('editor.slideNotesNote')) +
        '<label class="editor-check"><input type="checkbox" data-slide-field="skip"' + (scene.hasAttribute('data-skip') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.slideSkip')) + '</span></label>' +
        '<label class="editor-check"><input type="checkbox" data-slide-field="backup"' + (scene.hasAttribute('data-backup') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.slideBackup')) + '</span></label>' +
        editorRoutes.slideRowHtml(scene) +   // In versions: ☑ 10 min ☐ Workshop
        editorSpeakers.fieldHtml(scene) +    // Speaker of this chapter (round 27B)
        editorCues.fieldHtml(scene) +        // Production cues of this slide and the role of its speaker (round 34B)
        // Layout: what the slide shows besides its own content
        '<h4 data-ui="editor.sectionSlideLayout"></h4>' +
        '<label class="editor-check"><input type="checkbox" data-slide-field="noFooter"' + (scene.hasAttribute('data-no-footer') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.noFooterHere')) + '</span></label>' +
        '<label class="editor-check"><input type="checkbox" data-slide-field="hideLogo"' + (scene.hasAttribute('data-hide-logo') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.hideLogoHere')) + '</span></label>' +
        // Timing: the planned time and moving on by itself (the transition's speed, preview and deck-wide actions sit under its tile)
        '<h4 data-ui="editor.sectionSlideTiming"></h4>' +
        this.field('editor.slideTime', '<input data-slide-field="estimate" data-step-by="5" value="' + escapeHtml(secondsToField(scene.getAttribute('data-estimate'))) + '">', ui('editor.slideTimeNote')) +
        this.field('editor.slideAdvance', '<input type="number" min="0" max="' + CONFIG.selfRunningMaxSeconds + '" step="1" data-step-by="5" data-slide-field="advance" placeholder="' + escapeHtml(ui('editor.slideAdvanceOff')) + '" value="' + escapeHtml(scene.getAttribute('data-advance') || '') + '">', ui('editor.slideAdvanceNote')) +
        '<div class="editor-buttons"><button data-action="advance-all" title="' + escapeHtml(ui('editor.advanceAllTooltip')) + '">' + escapeHtml(this.pickedSlides() ? ui('editor.sameTimingPicked', { count: this.pickedSlides().length }) : ui('editor.sameTimingAll')) + '</button></div>' +
        editorLesson.slideFieldHtml(scene) +   // Where extra help ends (round 33B)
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
    everySlideLabel(everyKey) {   // (everyKey: what it copies, "Same transition on every slide"; else "Use on every slide")
      const picked = this.pickedSlides();
      return picked ? ui('editor.useOnPicked', { count: picked.length }) : ui(everyKey || 'editor.useOnEverySlide');
    },
    /** The Theme line of the All slides tab: the theme in use and the button of the pane with all of them. */
    themeGalleryHtml() {
      if (!themeLibrary.usableNames().length) return '<div class="editor-buttons"><button data-action="settings" data-ui="editor.themeButton"></button></div>';   // (no themes: Theme and colours… still here)
      const active = colorSettings.hasOverrides() ? null : colorSettings.activeThemeName();
      return '<h4 data-ui="editor.sectionTheme"></h4>' + editorGallery.summary('<i class="gallery-dot" style="background: ' + escapeHtml(colorSettings.valueOf('--color-accent')) + '"></i>' + escapeHtml(active || ui('theme.customNotSaved')), 'bar-theme', 'editor.chooseTheme') +
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.themeGalleryNote')) + '</p>' +
        '<div class="editor-buttons"><button data-action="settings" data-ui="editor.themeButton"></button></div>';   // (Theme and colours…: under the theme, where its note points)
    },
    /** The pane of the themes: each a small slide in its colours and fonts (themeLibrary.tileHtml). */
    themePaneHtml() {
      const active = colorSettings.hasOverrides() ? null : colorSettings.activeThemeName();
      return inEnglish(() => editorGallery.group(ui('editor.sectionTheme'), themeLibrary.usableNames().map(name => themeLibrary.tileHtml(name, name === active, 'data-action="pick-theme"')).join('')));
    },
    /** Settings opens: remembers the theme and colours (closeThemeStep makes one undo step "Theme and colours" when they changed). */
    openThemeStep() {
      this.themeStep = this.snapshot();
    },
    /** Settings closes: when the theme or colours changed, the snapshot becomes one undo step (named `label`), the file counts as changed
        and the panel is drawn again (an open Check my slides checks the new colours). */
    closeThemeStep(label) {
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
    deckPanelHtml() {
      const deckElement = this.model.getElementById('deck');
      const style = deckElement.getAttribute('style') || '';
      const valueOf = (name, fallback) => { const match = style.match(new RegExp(name + ':\\s*(\\d+)ms')); return match ? match[1] : fallback; };
      return this.field('editor.deckTitle', '<input data-deck-field="title" value="' + escapeHtml(this.model.title) + '">') +
        this.themeGalleryHtml() +
        '<h4 data-ui="editor.sectionFonts"></h4><div class="editor-row">' + ['fontHeadings', 'fontText'].map(field => {
          const current = deckElement.getAttribute(field === 'fontHeadings' ? 'data-font-headings' : 'data-font-text') || '';
          return this.field(field === 'fontHeadings' ? 'editor.fontAllHeadings' : 'editor.fontAllText', '<select data-deck-field="' + field + '">' +
            DECK_FONTS.filter(([value]) => value !== (field === 'fontHeadings' ? 'display' : 'body')).map(([value, label]) => '<option value="' + value + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('') + '</select>');
        }).join('') + '</div>' +
        // the text of every slide bigger, for a large room (css/05: the slides' layout grows with it)
        this.field('editor.textScale', '<select data-deck-field="textScale">' + ['', 'bigger', 'biggest'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-text-scale') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.textScale_' + (value || 'normal'))) + '</option>').join('') + '</select>', ui('editor.textScaleNote')) +
        // (the theme first, as people look for it here; then the footer, timing and progress line of all slides)
        '<h4 data-ui="editor.sectionDeckPlay"></h4>' +
        this.field('editor.deckStagger', '<input type="number" min="0" max="2000" step="10" data-step-by="10" data-deck-field="stagger" value="' + valueOf('--reveal-stagger', 130) + '">', ui('editor.deckStaggerNote')) +
        this.field('editor.progressLine', '<select data-deck-field="progressLine">' + ['', 'top', 'bottom'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-progress-line') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.progressLine_' + (value || 'none'))) + '</option>').join('') + '</select>', ui('editor.progressLineNote')) +
        '<label class="editor-check"><input type="checkbox" data-deck-field="loop"' + (deckElement.hasAttribute('data-loop') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.deckLoop')) + '</span></label>' +
        this.field('editor.deckFooter', '<select data-deck-field="footer">' + ['', 'number', 'text', 'both'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-footer') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.footer_' + (value || 'none'))) + '</option>').join('') + '</select>', ui('editor.deckFooterNote')) +
        (['text', 'both'].includes(deckElement.getAttribute('data-footer')) ? this.field('editor.deckFooterText', '<input data-deck-field="footerText" value="' + escapeHtml(deckElement.getAttribute('data-footer-text') || '') + '">') : '') +
        this.field('editor.deckDecimal', '<select data-deck-field="decimal">' + ['', '.', ','].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-decimal') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.decimal_' + ({ '': 'auto', '.': 'point', ',': 'comma' })[value])) + '</option>').join('') + '</select>', ui('editor.deckDecimalNote')) +
        this.field('editor.deckEnterDelay', '<input type="number" min="0" max="3000" step="10" data-step-by="10" data-deck-field="enterDelay" value="' + valueOf('--scene-enter-delay', 300) + '">', ui('editor.deckEnterDelayNote')) +
        editorRoutes.deckSectionHtml() +   // Talk versions
        editorLayers.logoPanelHtml() +
        mediaInventory.panelHtml() +   // Pictures and media… (round 12A)
        linkMap.panelHtml() +   // Links between slides… (round 19A)
        editorTables.panelHtml() +   // Data tables… and Reusable blocks… (round 19B)
        editorTools.findReplaceHtml() +
        editorTools.checkHtml() +   // ✓ Check the presentation
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.deckNote', { id: deckElement.getAttribute('data-deck-id') || '' })) + '</p>';
    },
    /** Speaker notes as text: one line per paragraph, "2: text" for a line of click step 2. */
    notesToText(scene) {
      const notes = scene.querySelector(':scope > .speaker-notes');
      if (!notes) return '';
      const inLanguage = editorLanguages.notesTextOf(notes);   // (another language shown: its translation of the notes, round 25A)
      if (inLanguage) return inLanguage.join('\n');
      return Array.from(notes.querySelectorAll('p, li')).map(line => (line.hasAttribute('data-note-step') ? line.getAttribute('data-note-step') + ': ' : '') + line.textContent.trim()).join('\n');
    },
    textToNotes(scene, text) {
      if (editorLanguages.writeNotes(scene, text)) return;   // (another language shown: the notes are its translation, round 25A)
      let notes = scene.querySelector(':scope > .speaker-notes');
      const lines = String(text).split('\n').map(line => line.trim()).filter(Boolean);
      if (!lines.length) { if (notes) notes.remove(); return; }
      if (!notes) {
        notes = this.model.createElement('aside');
        notes.className = 'speaker-notes';
        scene.append(this.model.createTextNode('  '), notes, this.model.createTextNode('\n    '));
        if (editorLanguages.code()) notes.setAttribute('data-tr-orig', '');   // (the canvas in another language: the notes made now are its translation, round 25A)
      }
      notes.textContent = '';
      lines.forEach(line => {
        const paragraph = this.model.createElement('p');
        const step = line.match(/^(\d+):\s*(.*)$/);
        if (step) paragraph.setAttribute('data-note-step', step[1]);
        paragraph.textContent = step ? step[2] : line;
        notes.appendChild(paragraph);
      });
    },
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
    onPanelChangeNamed(event) {
      const input = event.target;
      if (editorTools.playStep >= 0) editorTools.stopPlaying();   // see runAction
      if (input.matches('textarea[data-code], select[data-code-snippet]')) { editorCode.onChange(input); return; }   // the Code tab (section 20e)
      if (input.matches('textarea[data-html]')) { editorCode.onHtmlChange(input); return; }
      if (input.matches('textarea[data-js], select[data-js-snippet]')) { editorCode.onJsChange(input); return; }
      const scene = this.selected;
      if (input.hasAttribute('data-route-slide') && scene) { editorRoutes.setSlide(Number(input.getAttribute('data-route-slide')), scene.getAttribute('data-name'), input.checked); return; }   // In versions (editorRoutes)
      if (input.dataset.slideField && scene) {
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
          const times = storage.read(CONFIG.storageKeys.estimates) || {};
          if (hasOwn(times, scene.getAttribute('data-name'))) {   // the editor's time wins from now on
            delete times[scene.getAttribute('data-name')];
            storage.write(CONFIG.storageKeys.estimates, Object.keys(times).length ? times : null);
          }
        } else if (field === 'title') this.edit(() => editorLanguages.writeTitle(scene, value), { node: scene });
        else if (field === 'transitionSpeed') {
          this.edit(() => { if (['fast', 'slow'].includes(value)) scene.setAttribute('data-transition-speed', value); else scene.removeAttribute('data-transition-speed'); }, { node: scene });
          editorLayers.previewTransition();   // you see it at once (section 20)
        }
        else if (field === 'advance') {   // Moves on by itself after … seconds (section 8)
          const seconds = Math.round(Number(value));
          this.edit(() => { if (seconds > 0) scene.setAttribute('data-advance', Math.min(seconds, CONFIG.selfRunningMaxSeconds)); else scene.removeAttribute('data-advance'); }, { node: scene });
        }
        else if (field === 'backup') { this.edit(() => scene.toggleAttribute('data-backup', value), { node: scene }); showToast(ui(value ? 'editor.backupOn' : 'editor.backupOff')); }
        else if (field === 'speaker') editorSpeakers.assign(scene, value);   // the chapter's speaker (round 27B)
        else if (field === 'cues') editorCues.assign(scene, value);   // the production cues of the slide (round 34B)
        else if (field === 'speakerRole') editorCues.assignRole(scene, value);   // the role of the speaker, for the broadcast overlay (round 34B)
        else if (field === 'rejoin') editorLesson.assignRejoin(scene, value);   // where extra help ends (round 33B)
        else if (field === 'skip') { this.edit(() => scene.toggleAttribute('data-skip', value), { node: scene }); this.renderAll(); }   // (its mark in the slide list)
        else if (field === 'opening') this.edit(() => { if (value) scene.setAttribute('data-opening', 'cinematic'); else scene.removeAttribute('data-opening'); }, { node: scene });   // the cinematic title opening (section 8)
        else if (field === 'hideLogo') this.edit(() => scene.toggleAttribute('data-hide-logo', value), { node: scene });
        else if (field === 'noFooter') this.edit(() => scene.toggleAttribute('data-no-footer', value), { node: scene });
        else if (field === 'notes') this.edit(() => this.textToNotes(scene, value), { node: scene });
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
          this.edit(() => { if (['.', ','].includes(input.value)) deckElement.setAttribute('data-decimal', input.value); else deckElement.removeAttribute('data-decimal'); });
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
      } else if (!editorTools.onPanelChange(event)) {
        editorCanvas.onPanelChange(event);
      }
    },

    fieldsTyped: new WeakSet(),   // panel fields typed in whose value has not gone in yet (a change event)
    /** True when Ctrl+Z / Ctrl+Y belong to the field that has the keyboard (its own typing), not to the editor's history:
        a text field typed in and not yet applied, or a slide text being typed in. Anything else (a field whose change went
        in, a list, a tick box, a slide text not typed in yet) undoes the editor's last change. */
    fieldUndoesItself(active, typing) {
      if (!typing || !active) return false;
      if (active.isContentEditable) return !active.closest('.editor-stage') || !!editorCanvas.typingRecorded;
      if (!active.matches('textarea, input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="url"], input[type="email"]')) return false;
      return this.fieldsTyped.has(active) || !this.element || !this.element.contains(active);
    },
    /* ---- Keys while the editor is open (section 9 sends every key here) ---- */
    onKeyDown(event) {
      this.byKeyboard = true;   // (renderPanel keeps the keyboard's place only for keyboard work)
      const active = document.activeElement;
      const typing = !!active && (active.isContentEditable || active.matches('input, textarea, select'));
      const withModifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (settingsPanel.isOpen()) {
        if (event.key === 'Escape') { event.preventDefault(); settingsPanel.close(); }
        else if (event.key === 'Tab') trapTab(settingsPanel.element, event);
        else if (withModifier && key === 's') { event.preventDefault(); settingsPanel.close(); if (event.shiftKey) this.saveAs(); else this.save(); }
        return;
      }
      if (editorTimeline.onKey(event)) return;   // the animation panel: Delete removes the selected keyframe (section 20d)
      if (event.key === 'Enter' && active && active.matches('[data-tool-field="newTextStyle"]')) { event.preventDefault(); editorLayers.saveTextStyle(active.value); return; }   // the style's name: saved
      if (editorCommands.onKey(event, typing)) return;   // Ctrl+K or /: find an action; its window has the keyboard (section 20c)
      if (event.key === 'F6' && !withModifier && !event.altKey && this.element.querySelector('.editor-dialog').hidden) {   // F6: the next part of the editor
        event.preventDefault();
        if (typing && active.isContentEditable) editorCanvas.finishTyping();
        this.cycleRegion(event.shiftKey);
        return;
      }
      if (editorCommands.onAppKey(event, typing)) return;   // F5, F10, Ctrl+M, Ctrl+Shift+D (section 20c)
      if (editorTools.onMenuKey(event)) return;   // the right-click menu has the keyboard
      if (editorLayers.onHistoryKey(event)) return;   // so has the History list (section 20)
      if (this.element.querySelector('.editor-dialog').hidden && editorTools.onZoomKey(event)) return;
      if (withModifier && key === 'p' && !event.altKey && !event.shiftKey) { event.preventDefault(); this.exportPdf(); return; }   // Ctrl+P: the slides, not the editor screen
      if (withModifier && key === 's') {
        event.preventDefault();
        if (typing && active.closest('.editor-panel-body')) active.blur();   // what you just typed goes in first
        if (event.shiftKey) this.saveAs(); else this.save();
        return;
      }
      if (withModifier && !event.altKey && (key === 'z' || key === 'y') && !this.fieldUndoesItself(active, typing)) {
        event.preventDefault();
        if (key === 'y' || event.shiftKey) this.redo(); else this.undo();
        return;
      }
      // (the "press Esc again" question only holds for the very next key: any other key, or an Esc used for something else, ends it)
      const escapeArmed = event.key === 'Escape' && this.escapeAt && Date.now() - this.escapeAt < CONFIG.editor.escapeAgainMs;
      this.escapeAt = 0;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (editorTools.pickingColour) return;   // it cancelled the colour picker
        if (typing && active.closest('.editor-panel-body') && (editorTools.playStep >= 0 || editorMotion.playhead !== null)) active.blur();   // its value goes in before the panel is drawn again
        if (editorMotion.closeEase(true)) return;   // the easing window (section 20b)
        if (editorLayers.closeHistory()) return;   // the History list
        if (editorLayers.transitionPreview) { editorLayers.stopPreview(); return; }   // Esc ends the transition preview first
        if (editorMotion.drawing) { editorMotion.setDrawing(false); this.renderPanel(); }   // ✎ Draw a path off again
        else if (editorCommands.closeMenu()) { /* a menu of the menu bar closed */ }
        else if (editorTools.closeMenu()) { /* the right-click menu closed */ }
        else if (!this.element.querySelector('.editor-dialog').hidden) this.closeDialog();
        else if (editorTouch.closeOnEscape()) { /* the Menu sheet or a drawer closed (narrow windows) */ }
        else if (editorMotion.recording || editorMotion.playhead !== null) editorTools.stopPlaying();   // Record and the paused slide (section 20b)
        else if (editorTools.playStep >= 0) editorTools.stopPlaying();
        else if (typing) { if (active.matches('[data-tool-field="newTextStyle"]')) active.value = ''; active.blur(); this.focusRegion(0, true); }   // Esc in the style name: no style
        else if (editorCanvas.selected) editorCanvas.selectElement(null);
        else if (this.slidePicks) { this.slidePicks = null; this.renderSlideList(); this.renderPanel(); }   // (picked slides: Esc ends the picking first)
        else if (editorHelp.closeNew()) { /* the What's new card (last: a dialog, typing or a menu go first) */ }
        else if (escapeArmed) this.close();
        else { this.escapeAt = Date.now(); showToast(ui('editor.escapeAgain')); }   // (one Esc too many never closes the editor by surprise)
        return;
      }
      if (typing || event.defaultPrevented) return;   // (defaultPrevented: the canvas already used the key, e.g. Tab out of a text)
      if (!this.element.querySelector('.editor-dialog').hidden) return;
      if (editorTools.playStep >= 0 && !['Shift', 'Control', 'Alt', 'Meta', 'PageUp', 'PageDown', '?'].includes(event.key) && !(event.key === ' ' && editorLayers.canPan()) && !(key === 'g' && !withModifier && !event.altKey && !event.shiftKey) && !((event.key === 'Enter' || event.key === ' ') && active && active.matches('button'))) editorTools.stopPlaying();   // see runAction (Space: pans; G: the grid)
      const onSlide = !active || active === document.body || active === this.element || this.element.querySelector('.editor-canvas').contains(active);
      // Shift+F10 or the menu key: the right-click menu of the selected element (nothing selected: of the slide), at its middle
      if ((event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !withModifier)) && editorCanvas.scene) {
        event.preventDefault();
        const target = editorCanvas.selected || editorCanvas.scene, box = target.getBoundingClientRect();
        editorTools.focusBeforePointer = null;
        editorTools.pointerDownAt = 0;
        editorTools.openMenu({ target, clientX: Math.round(box.left + Math.min(box.width / 2, 120)), clientY: Math.round(box.top + Math.min(box.height / 2, 80)), preventDefault() {} });
        return;
      }
      // Enter or F2 on a selected text: typing in it, the caret at the end (as F2 in Excel, Enter in PowerPoint)
      // (not the Enter that just finished a text: section 18 took it and gave the keyboard back)
      if ((event.key === 'Enter' || event.key === 'F2') && !event.defaultPrevented && !event.repeat && !withModifier && !event.altKey && !event.shiftKey && onSlide && editorCanvas.selected && editorTools.group.length <= 1) {
        const element = editorCanvas.selected;
        const host = element.isContentEditable ? element : element.querySelector('[contenteditable="true"]');
        if (host) {
          event.preventDefault();
          host.focus();
          const range = document.createRange();
          range.selectNodeContents(host);
          range.collapse(false);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          return;
        }
      }
      if (editorTools.onKey(event)) return;
      if (editorLayers.onKey(event)) return;
      if ((event.key === 'Delete' || event.key === 'Backspace') && editorCanvas.selected) {
        event.preventDefault();
        if (editorTools.group.length > 1) editorTools.deleteGroup(); else editor.withCommandLabel('delete', () => editorCanvas.runAction('delete'));
        return;
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && !event.repeat && this.pickedSlides() && (this.element.querySelector('.editor-slide-list').contains(active) || (onSlide && this.picksInHand))) { event.preventDefault(); this.deleteSlide(); return; }   // (slides picked in the list: they go, as with the trash)
      const grouped = editorTools.group.length > 1;
      // Alt+← / →: turn a freely placed element 15° (Alt+Shift: 1°)
      if (event.altKey && !withModifier && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && editorCanvas.selected && !grouped && editorCanvas.isFree(editorCanvas.selected)) {
        event.preventDefault();
        editorCanvas.turnBy((event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 1 : 15));
        return;
      }
      if (event.key.startsWith('Arrow') && editorCanvas.selected && (grouped ? editorTools.group.some(item => editorCanvas.isFree(item)) || editorCanvas.groupLayoutMembers().length > 0 : editorCanvas.isFree(editorCanvas.selected))) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
        if (grouped) editorTools.nudgeGroup(delta); else editorCanvas.nudge(delta);
        return;
      }
      if (onSlide && event.key.startsWith('Arrow') && editorCanvas.selected && !editorCanvas.selected.closest('table') && !grouped && !event.ctrlKey && !event.metaKey && !event.altKey && this.arrowHintFor !== editorCanvas.selected) {   // (an element of the layout: the arrows do not move it; said once)
        this.arrowHintFor = editorCanvas.selected;
        showToast(ui('editor.arrowsLayoutHint'));
      }
      if (event.key === 'PageDown' || event.key === 'PageUp') {
        event.preventDefault();
        const list = this.modelScenes();
        const index = list.indexOf(this.selected) + (event.key === 'PageDown' ? 1 : -1);
        if (list[index]) this.select(list[index]);
      }
    },
  };

